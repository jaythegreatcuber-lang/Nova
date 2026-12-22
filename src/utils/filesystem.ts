import type { FileNode } from '../types/os';

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, exp);
  return `${val < 10 && exp > 0 ? val.toFixed(1) : Math.round(val)} ${units[exp]}`;
}

export function getMimeType(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'txt':
    case 'log':
      return 'text/plain';
    case 'md':
      return 'text/markdown';
    case 'json':
      return 'application/json';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'css':
      return 'text/css';
    case 'js':
    case 'ts':
    case 'kt':
      return 'text/plain';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'zip':
      return 'application/zip';
    case 'mp3':
    case 'wav':
    case 'ogg':
      return 'audio/mpeg';
    case 'mp4':
    case 'webm':
      return 'video/mp4';
    default:
      return 'application/octet-stream';
  }
}

export function listChildren(files: FileNode[], parentId: string | null): FileNode[] {
  return files.filter((f) => !f.trashed && f.parentId === parentId);
}

export function listTrashed(files: FileNode[]): FileNode[] {
  return files.filter((f) => f.trashed);
}

export function getBreadcrumbTrail(files: FileNode[], folderId: string): FileNode[] {
  const map = new Map(files.map((f) => [f.id, f]));
  const trail: FileNode[] = [];
  let current = map.get(folderId);
  let guard = 0;
  while (current && guard < 32) {
    trail.unshift(current);
    current = current.parentId ? map.get(current.parentId) : undefined;
    guard++;
  }
  return trail;
}

export function getPathString(files: FileNode[], folderId: string): string {
  const trail = getBreadcrumbTrail(files, folderId);
  if (trail.length === 0) return '/';
  return '/' + trail.slice(1).map((n) => n.name).join('/');
}

export function resolvePath(files: FileNode[], currentFolderId: string, rawPath: string): FileNode | null {
  const path = rawPath.trim();
  if (!path || path === '.') return files.find((f) => f.id === currentFolderId && !f.trashed) ?? null;
  if (path === '/' || path === '~') return files.find((f) => f.id === 'root') ?? null;

  const isAbsolute = path.startsWith('/') || path.startsWith('~/');
  const cleaned = path.replace(/^~\/?/, '').replace(/^\/+/, '').replace(/\/+$/, '');
  const parts = cleaned ? cleaned.split('/').filter(Boolean) : [];

  let cursor = isAbsolute
    ? files.find((f) => f.id === 'root') ?? null
    : files.find((f) => f.id === currentFolderId && !f.trashed) ?? null;

  if (!cursor) return null;

  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      if (cursor.parentId) {
        cursor = files.find((f) => f.id === cursor!.parentId && !f.trashed) ?? cursor;
      }
      continue;
    }
    const next = files.find(
      (f) => !f.trashed && f.parentId === cursor!.id && f.name.toLowerCase() === part.toLowerCase()
    );
    if (!next) return null;
    cursor = next;
  }

  return cursor;
}

export function uniqueName(files: FileNode[], parentId: string | null, desired: string): string {
  const siblings = new Set(
    listChildren(files, parentId).map((f) => f.name.toLowerCase())
  );
  if (!siblings.has(desired.toLowerCase())) return desired;

  const dotIdx = desired.lastIndexOf('.');
  const base = dotIdx > 0 ? desired.slice(0, dotIdx) : desired;
  const ext = dotIdx > 0 ? desired.slice(dotIdx) : '';

  let counter = 2;
  while (counter < 999) {
    const candidate = `${base} (${counter})${ext}`;
    if (!siblings.has(candidate.toLowerCase())) return candidate;
    counter++;
  }
  return `${base}-${Date.now()}${ext}`;
}

export function createNode(
  files: FileNode[],
  params: {
    parentId: string;
    name: string;
    type: 'folder' | 'file';
    content?: string;
    mimeType?: string;
    size?: number;
    storageVolume?: 'internal' | 'sdcard';
  }
): { files: FileNode[]; created: FileNode } {
  const now = Date.now();
  const safeName = uniqueName(files, params.parentId, params.name.trim() || (params.type === 'folder' ? 'New Folder' : 'Untitled.txt'));
  const content = params.type === 'file' ? params.content ?? '' : undefined;
  const size =
    params.type === 'folder'
      ? 0
      : typeof params.size === 'number'
      ? params.size
      : new TextEncoder().encode(content ?? '').length;

  const created: FileNode = {
    id: `node-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: safeName,
    type: params.type,
    parentId: params.parentId,
    mimeType: params.type === 'folder' ? 'inode/directory' : params.mimeType ?? getMimeType(safeName),
    size,
    content,
    createdAt: now,
    updatedAt: now,
    storageVolume: params.storageVolume ?? 'internal',
  };

  return { files: [...files, created], created };
}

export function renameNode(files: FileNode[], nodeId: string, newName: string): FileNode[] {
  const trimmed = newName.trim();
  if (!trimmed) return files;
  return files.map((f) =>
    f.id === nodeId && !f.isSystem
      ? {
          ...f,
          name: trimmed,
          mimeType: f.type === 'folder' ? 'inode/directory' : getMimeType(trimmed),
          updatedAt: Date.now(),
        }
      : f
  );
}

export function trashNodes(files: FileNode[], ids: string[]): FileNode[] {
  const idSet = new Set(ids);
  return files.map((f) => {
    if (!idSet.has(f.id) || f.isSystem) return f;
    return {
      ...f,
      trashed: true,
      originalParentId: f.parentId,
      updatedAt: Date.now(),
    };
  });
}

export function restoreNodes(files: FileNode[], ids: string[]): FileNode[] {
  const idSet = new Set(ids);
  return files.map((f) => {
    if (!idSet.has(f.id) || !f.trashed) return f;
    const parentExists = files.some((p) => p.id === f.originalParentId && !p.trashed);
    return {
      ...f,
      trashed: false,
      parentId: parentExists ? f.originalParentId ?? 'root' : 'root',
      updatedAt: Date.now(),
    };
  });
}

export function deleteNodesPermanently(files: FileNode[], ids: string[]): FileNode[] {
  const idSet = new Set(ids);
  // Collect descendants of deleted folders as well
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of files) {
      if (f.parentId && idSet.has(f.parentId) && !idSet.has(f.id)) {
        idSet.add(f.id);
        changed = true;
      }
    }
  }
  return files.filter((f) => f.isSystem || !idSet.has(f.id));
}

export function emptyTrash(files: FileNode[]): FileNode[] {
  const trashedIds = files.filter((f) => f.trashed).map((f) => f.id);
  return deleteNodesPermanently(files, trashedIds);
}

export function moveNodes(files: FileNode[], ids: string[], targetFolderId: string): FileNode[] {
  const target = files.find((f) => f.id === targetFolderId && f.type === 'folder' && !f.trashed);
  if (!target) return files;
  const idSet = new Set(ids);
  return files.map((f) => {
    if (!idSet.has(f.id) || f.isSystem || f.id === targetFolderId) return f;
    return { ...f, parentId: targetFolderId, updatedAt: Date.now() };
  });
}

export function copyNodes(files: FileNode[], ids: string[], targetFolderId: string): FileNode[] {
  const target = files.find((f) => f.id === targetFolderId && f.type === 'folder' && !f.trashed);
  if (!target) return files;

  let next = [...files];
  const cloneSubtree = (nodeId: string, destParentId: string) => {
    const src = files.find((f) => f.id === nodeId);
    if (!src || src.trashed) return;
    const desiredName =
      src.parentId === destParentId ? `${src.name.replace(/(\.[^.]+)?$/, ' - Copy$1')}` : src.name;
    const { files: updated, created } = createNode(next, {
      parentId: destParentId,
      name: desiredName,
      type: src.type,
      content: src.content,
      mimeType: src.mimeType,
      size: src.size,
      storageVolume: src.storageVolume,
    });
    next = updated;
    if (src.type === 'folder') {
      for (const child of listChildren(files, src.id)) {
        cloneSubtree(child.id, created.id);
      }
    }
  };

  for (const id of ids) {
    cloneSubtree(id, targetFolderId);
  }
  return next;
}

export function searchFiles(files: FileNode[], query: string): FileNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return files.filter(
    (f) => !f.trashed && f.id !== 'root' && (f.name.toLowerCase().includes(q) || (f.content && !f.content.startsWith('data:') && f.content.toLowerCase().includes(q)))
  );
}

export function sortFiles(
  nodes: FileNode[],
  sortBy: 'name' | 'date' | 'size' | 'type',
  asc: boolean
): FileNode[] {
  const dir = asc ? 1 : -1;
  return [...nodes].sort((a, b) => {
    // Folders always first
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    switch (sortBy) {
      case 'size':
        return (a.size - b.size) * dir;
      case 'date':
        return (a.updatedAt - b.updatedAt) * dir;
      case 'type':
        return a.mimeType.localeCompare(b.mimeType) * dir;
      case 'name':
      default:
        return a.name.localeCompare(b.name, undefined, { numeric: true }) * dir;
    }
  });
}

export function computeFolderSize(files: FileNode[], folderId: string): number {
  let total = 0;
  for (const child of listChildren(files, folderId)) {
    total += child.type === 'folder' ? computeFolderSize(files, child.id) : child.size;
  }
  return total;
}

export function computeUsedStorage(files: FileNode[]): number {
  return files.reduce((sum, f) => sum + (f.type === 'file' ? f.size : 0), 0);
}
