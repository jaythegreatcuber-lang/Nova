import test from 'node:test';
import assert from 'node:assert/strict';
import { clampWindowRect, detectEdgeSnapZone, getSnapRect } from './snap';
import {
  copyNodes,
  createNode,
  deleteNodesPermanently,
  emptyTrash,
  formatBytes,
  getPathString,
  listChildren,
  listTrashed,
  moveNodes,
  renameNode,
  resolvePath,
  restoreNodes,
  searchFiles,
  sortFiles,
  trashNodes,
} from './filesystem';
import { evaluateExpression } from './calculator';
import { runTerminalCommand } from './terminal';
import {
  clampDesktopItems,
  findFreeDesktopSlot,
  getDesktopGridMetrics,
  normalizeDesktopItems,
} from './desktop';
import { extractYouTubeVideoId, isLikelyFrameBlocked, parseBrowserInput } from './browser';
import { subscribeAndroidNotifications } from './androidBridge';
import type { DesktopItem, FileNode } from '../types/os';

test('snap layouts compute accurate halves and quarters', () => {
  const left = getSnapRect('left', 1440, 900, 48);
  assert.deepEqual(left, { x: 0, y: 0, width: 720, height: 852 });

  const bottomRight = getSnapRect('bottom-right', 1440, 900, 48);
  assert.deepEqual(bottomRight, { x: 720, y: 426, width: 720, height: 426 });

  const max = getSnapRect('maximize', 1280, 800, 48);
  assert.deepEqual(max, { x: 0, y: 0, width: 1280, height: 752 });
});

test('edge snap detection maps corners and edges', () => {
  assert.equal(detectEdgeSnapZone(5, 5, 1280, 800), 'top-left');
  assert.equal(detectEdgeSnapZone(1275, 5, 1280, 800), 'top-right');
  assert.equal(detectEdgeSnapZone(640, 4, 1280, 800), 'maximize');
  assert.equal(detectEdgeSnapZone(8, 300, 1280, 800), 'left');
  assert.equal(detectEdgeSnapZone(1275, 300, 1280, 800), 'right');
  assert.equal(detectEdgeSnapZone(500, 400, 1280, 800), null);
});

test('clampWindowRect keeps window inside usable desktop bounds', () => {
  const clamped = clampWindowRect({ x: 5000, y: -100, width: 100, height: 80 }, 320, 240, 1024, 768, 48);
  assert.equal(clamped.width, 320);
  assert.equal(clamped.height, 240);
  assert.equal(clamped.y, 0);
  assert.ok(clamped.x <= 1024 - 80);
});

test('filesystem lifecycle: create, rename, copy, move, trash, restore, empty', () => {
  const base: FileNode[] = [
    { id: 'root', name: 'Internal Storage', type: 'folder', parentId: null, mimeType: 'inode/directory', size: 0, createdAt: 1, updatedAt: 1, isSystem: true },
    { id: 'docs', name: 'Documents', type: 'folder', parentId: 'root', mimeType: 'inode/directory', size: 0, createdAt: 1, updatedAt: 1, isSystem: true },
  ];

  const folderRes = createNode(base, { parentId: 'docs', name: 'Projects', type: 'folder' });
  const fileRes = createNode(folderRes.files, { parentId: 'docs', name: 'notes.txt', type: 'file', content: 'hello nexus' });
  let files = fileRes.files;

  assert.equal(listChildren(files, 'docs').length, 2);
  assert.equal(getPathString(files, folderRes.created.id), '/Documents/Projects');

  files = renameNode(files, fileRes.created.id, 'plan.txt');
  assert.equal(files.find((f) => f.id === fileRes.created.id)?.name, 'plan.txt');

  files = copyNodes(files, [fileRes.created.id], folderRes.created.id);
  assert.equal(listChildren(files, folderRes.created.id).length, 1);

  files = moveNodes(files, [fileRes.created.id], 'root');
  assert.equal(resolvePath(files, 'root', '/plan.txt')?.id, fileRes.created.id);

  assert.equal(searchFiles(files, 'hello nexus').length, 2);

  files = trashNodes(files, [fileRes.created.id]);
  assert.equal(listTrashed(files).length, 1);

  files = restoreNodes(files, [fileRes.created.id]);
  assert.equal(listTrashed(files).length, 0);

  files = trashNodes(files, [fileRes.created.id]);
  files = emptyTrash(files);
  assert.equal(files.some((f) => f.id === fileRes.created.id), false);

  const sorted = sortFiles(listChildren(files, 'root'), 'name', true);
  assert.equal(sorted[0].type, 'folder');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(deleteNodesPermanently(files, ['root']).some((f) => f.id === 'root'), true);
});

test('calculator evaluates arithmetic and scientific expressions safely', () => {
  assert.equal(evaluateExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateExpression('(10 - 2) / 4'), 2);
  assert.equal(evaluateExpression('2^10'), 1024);
  assert.equal(evaluateExpression('sqrt(81) + 5!'), 129);
  assert.equal(evaluateExpression('sin(90)', true), 1);
  assert.equal(evaluateExpression('log(1000)'), 3);
  assert.throws(() => evaluateExpression('5 / 0'));
});

test('terminal executes filesystem and utility commands', () => {
  const base: FileNode[] = [
    { id: 'root', name: 'Internal Storage', type: 'folder', parentId: null, mimeType: 'inode/directory', size: 0, createdAt: 1, updatedAt: 1, isSystem: true },
  ];
  const ctx = {
    cwdId: 'root',
    files: base,
    userName: 'Alex',
    theme: 'dark' as const,
    openWindowsCount: 1,
    estimatedRamUsedMb: 120,
    history: [],
  };

  const mk = runTerminalCommand('mkdir Work', ctx);
  assert.ok(mk.nextFiles);
  assert.match(mk.output, /Created folder: Work/);

  const echo = runTerminalCommand('echo "hello world" > hello.txt', { ...ctx, files: mk.nextFiles! });
  assert.ok(echo.nextFiles);

  const cat = runTerminalCommand('cat hello.txt', { ...ctx, files: echo.nextFiles! });
  assert.equal(cat.output, 'hello world');

  const calc = runTerminalCommand('calc 12*12', ctx);
  assert.equal(calc.output, '144');

  const openRes = runTerminalCommand('open calculator', ctx);
  assert.equal(openRes.openAppId, 'calculator');
});

test('desktop grid keeps icons and new folders inside visible viewport bounds', () => {
  const metrics = getDesktopGridMetrics(800, 480, 'comfortable', 48);
  assert.equal(metrics.maxRows, 4);
  assert.equal(metrics.maxCols, 8);

  const raw: DesktopItem[] = [
    { id: 'a', type: 'folder', label: 'Off Top', targetPath: 'docs', col: -2, row: -5 },
    { id: 'b', type: 'folder', label: 'Off Bottom', targetPath: 'docs', col: 0, row: 99 },
    { id: 'c', type: 'app', label: 'Browser', appId: 'browser', col: 0, row: 0 },
  ];

  const clamped = clampDesktopItems(normalizeDesktopItems(raw), metrics.maxCols, metrics.maxRows);
  for (const it of clamped) {
    assert.ok(it.col >= 0 && it.col < metrics.maxCols);
    assert.ok(it.row >= 0 && it.row < metrics.maxRows);
  }
  const slots = new Set(clamped.map((it) => `${it.col}:${it.row}`));
  assert.equal(slots.size, clamped.length);
  assert.equal(clamped.find((it) => it.id === 'c')?.label, 'Chrome');

  const next = findFreeDesktopSlot(clamped, metrics.maxCols, metrics.maxRows);
  assert.ok(!slots.has(`${next.col}:${next.row}`));
  assert.ok(next.row >= 0 && next.row < metrics.maxRows);
});

test('browser parser handles youtube links, embeds, and frame-blocked domains', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/abc12345XYZ'), 'abc12345XYZ');

  const ytHome = parseBrowserInput('youtube.com');
  assert.equal(ytHome.kind, 'youtube-home');

  const ytVideo = parseBrowserInput('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(ytVideo.kind, 'youtube-embed');
  if (ytVideo.kind === 'youtube-embed') {
    assert.equal(ytVideo.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=0&rel=0');
  }

  const searchNav = parseBrowserInput('Samsung Galaxy Tab A7 Lite');
  assert.equal(searchNav.kind, 'search');
  if (searchNav.kind === 'search') {
    assert.equal(searchNav.query, 'Samsung Galaxy Tab A7 Lite');
    assert.match(searchNav.url, /google\.com\/search\?q=Samsung/);
  }

  assert.equal(isLikelyFrameBlocked('https://www.youtube.com'), true);
  assert.equal(isLikelyFrameBlocked('https://en.wikipedia.org/wiki/Main_Page'), false);
});

test('androidBridge subscribeAndroidNotifications handles sync, async, and throwing Capacitor handles', async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  try {
    let removedCount = 0;
    const listeners: Record<string, (data: Record<string, unknown>) => void> = {};

    // Case 1: Capacitor 7 raw proxy returns synchronous { remove } object (NOT a Promise)
    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        isNativePlatform: () => true,
        Plugins: {
          NexusLauncher: {
            addListener: (event: string, fn: (data: Record<string, unknown>) => void) => {
              listeners[event] = fn;
              return {
                remove: () => {
                  removedCount += 1;
                },
              };
            },
          },
        },
      },
    };

    const posted: string[] = [];
    const removed: string[] = [];
    const unsub1 = subscribeAndroidNotifications(
      (n) => posted.push(n.title),
      (id) => removed.push(id)
    );
    listeners.notificationPosted?.({ id: 'n1', title: 'Hello Tab', body: 'World', timestamp: 123 });
    listeners.notificationRemoved?.({ id: 'n1' });
    await Promise.resolve();
    unsub1();
    assert.deepEqual(posted, ['Hello Tab']);
    assert.deepEqual(removed, ['n1']);
    assert.equal(removedCount, 2);

    // Case 2: Promise-wrapped handle
    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        isNativePlatform: () => true,
        Plugins: {
          NexusLauncher: {
            addListener: async () => ({
              remove: async () => {
                removedCount += 1;
              },
            }),
          },
        },
      },
    };
    const unsub2 = subscribeAndroidNotifications(() => {}, () => {});
    await new Promise((r) => setTimeout(r, 10));
    unsub2();
    assert.equal(removedCount, 4);

    // Case 3: Throwing addListener must never crash app boot
    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        isNativePlatform: () => true,
        Plugins: {
          NexusLauncher: {
            addListener: () => {
              throw new Error('Bridge unavailable');
            },
          },
        },
      },
    };
    const unsub3 = subscribeAndroidNotifications(() => {}, () => {});
    assert.doesNotThrow(() => unsub3());
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
