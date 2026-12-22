import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { FileNode } from '../types/os';
import { createNode, getMimeType, listChildren } from './filesystem';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function createZipFromNodes(files: FileNode[], nodeIds: string[]): Uint8Array {
  const entries: Record<string, Uint8Array> = {};

  const addNode = (node: FileNode, prefix: string) => {
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.type === 'folder') {
      const children = listChildren(files, node.id);
      if (children.length === 0) {
        entries[`${path}/`] = new Uint8Array(0);
      } else {
        for (const c of children) addNode(c, path);
      }
    } else if (node.content) {
      if (node.content.startsWith('data:')) {
        entries[path] = base64ToBytes(node.content);
      } else if (node.content.startsWith('/src/')) {
        entries[path] = strToU8(`Reference asset: ${node.content}`);
      } else {
        entries[path] = strToU8(node.content);
      }
    } else {
      entries[path] = new Uint8Array(0);
    }
  };

  for (const id of nodeIds) {
    const n = files.find((f) => f.id === id);
    if (n) addNode(n, '');
  }

  return zipSync(entries, { level: 6 });
}

export function zipBytesToDataUrl(bytes: Uint8Array): string {
  return `data:application/zip;base64,${bytesToBase64(bytes)}`;
}

export function extractZipIntoFolder(
  files: FileNode[],
  zipNode: FileNode,
  destParentId: string
): { files: FileNode[]; extractedCount: number; folderName: string } {
  const rawBytes = zipNode.content?.startsWith('data:')
    ? base64ToBytes(zipNode.content)
    : new Uint8Array(0);

  const unzipped = unzipSync(rawBytes);
  const folderName = zipNode.name.replace(/\.zip$/i, '') || 'Extracted Archive';
  let next = files;

  const rootRes = createNode(next, {
    parentId: destParentId,
    name: folderName,
    type: 'folder',
  });
  next = rootRes.files;
  const folderCache = new Map<string, string>();
  folderCache.set('', rootRes.created.id);

  let extractedCount = 0;

  for (const [entryPath, data] of Object.entries(unzipped)) {
    const cleanPath = entryPath.replace(/^\/+/, '');
    if (!cleanPath) continue;
    const isDir = cleanPath.endsWith('/');
    const parts = cleanPath.replace(/\/$/, '').split('/').filter(Boolean);
    if (parts.length === 0) continue;

    let parentId = rootRes.created.id;
    let builtKey = '';
    const limit = isDir ? parts.length : parts.length - 1;

    for (let i = 0; i < limit; i++) {
      builtKey = builtKey ? `${builtKey}/${parts[i]}` : parts[i];
      const existing = folderCache.get(builtKey);
      if (existing) {
        parentId = existing;
      } else {
        const res = createNode(next, {
          parentId,
          name: parts[i],
          type: 'folder',
        });
        next = res.files;
        parentId = res.created.id;
        folderCache.set(builtKey, res.created.id);
      }
    }

    if (!isDir) {
      const fileName = parts[parts.length - 1];
      const mimeType = getMimeType(fileName);
      const isText =
        mimeType.startsWith('text/') ||
        mimeType === 'application/json' ||
        mimeType === 'image/svg+xml';
      const content = isText
        ? strFromU8(data)
        : `data:${mimeType};base64,${bytesToBase64(data)}`;
      const res = createNode(next, {
        parentId,
        name: fileName,
        type: 'file',
        content,
        mimeType,
        size: data.length,
      });
      next = res.files;
      extractedCount++;
    }
  }

  return { files: next, extractedCount, folderName: rootRes.created.name };
}
