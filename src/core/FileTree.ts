import type { FolderEntry, TreeEntry } from './model/fileTree';

export class FileTree {
  static fileTree(files: readonly string[]): TreeEntry[] {
    const root: FolderEntry = { kind: 'folder', path: '', name: '', children: [] };
    for (const file of files) FileTree.insert(root, file);
    return root.children.map((e) => FileTree.compact(e)).sort((a, b) => FileTree.foldersFirst(a, b));
  }

  static filesInOrder(entries: readonly TreeEntry[]): string[] {
    return entries.flatMap((entry) => (entry.kind === 'file' ? [entry.path] : FileTree.filesInOrder(entry.children)));
  }

  static findFolder(entries: readonly TreeEntry[], path: string): FolderEntry | undefined {
    for (const entry of entries) {
      if (entry.kind !== 'folder') continue;
      if (entry.path === path) return entry;
      const found = FileTree.findFolder(entry.children, path);
      if (found) return found;
    }
    return undefined;
  }

  static parentFolder(entries: readonly TreeEntry[], path: string): FolderEntry | undefined {
    for (const entry of entries) {
      if (entry.kind !== 'folder') continue;
      if (entry.children.some((child) => child.path === path)) return entry;
      const found = FileTree.parentFolder(entry.children, path);
      if (found) return found;
    }
    return undefined;
  }

  private static insert(root: FolderEntry, file: string): void {
    let folder = root;
    for (const part of file.split('/').slice(0, -1)) {
      const path = folder.path === '' ? part : `${folder.path}/${part}`;
      let next = folder.children.find((child): child is FolderEntry => child.kind === 'folder' && child.path === path);
      if (!next) {
        next = { kind: 'folder', path, name: part, children: [] };
        folder.children.push(next);
      }
      folder = next;
    }
    folder.children.push({ kind: 'file', path: file });
  }

  private static compact(entry: TreeEntry): TreeEntry {
    if (entry.kind === 'file') return entry;
    let folder = entry;
    for (;;) {
      const [only, ...rest] = folder.children;
      if (!only || rest.length > 0 || only.kind !== 'folder') break;
      folder = { ...only, name: `${folder.name}/${only.name}` };
    }
    return { ...folder, children: folder.children.map((e) => FileTree.compact(e)).sort((a, b) => FileTree.foldersFirst(a, b)) };
  }

  private static foldersFirst(a: TreeEntry, b: TreeEntry): number {
    if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
    return a.path.localeCompare(b.path);
  }
}
