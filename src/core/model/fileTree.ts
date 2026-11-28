export interface FolderEntry {
  kind: 'folder';
  path: string;
  name: string;
  children: TreeEntry[];
}

export interface FileEntry {
  kind: 'file';
  path: string;
}

export type TreeEntry = FolderEntry | FileEntry;
