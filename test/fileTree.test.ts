import { describe, expect, it } from 'vitest';

import type { TreeEntry } from '../src/core/model/fileTree';
import { FileTree } from '../src/core/FileTree';
/** Compact picture of a tree: folders as "name/" with children, files as their path. */
function shape(entries: readonly TreeEntry[]): unknown[] {
  return entries.map((e) => (e.kind === 'file' ? e.path : { [`${e.name}/`]: shape(e.children) }));
}

describe('fileTree', () => {
  const files = ['README.md', 'src/git/allowlist.ts', 'src/git/gitClient.ts', 'test/allowlist.test.ts', 'eslint.config.mjs'];
  const tree = FileTree.fileTree(files);

  it('nests files in folders, folders first, and compacts single-folder chains', () => {
    expect(shape(tree)).toEqual([
      { 'src/git/': ['src/git/allowlist.ts', 'src/git/gitClient.ts'] },
      { 'test/': ['test/allowlist.test.ts'] },
      'eslint.config.mjs',
      'README.md',
    ]);
  });

  it('keeps a folder separate when it has files next to its subfolders', () => {
    expect(shape(FileTree.fileTree(['src/a.ts', 'src/core/b.ts']))).toEqual([{ 'src/': [{ 'core/': ['src/core/b.ts'] }, 'src/a.ts'] }]);
  });

  it('finds folders and parents by path', () => {
    expect(FileTree.findFolder(tree, 'src/git')?.name).toBe('src/git');
    expect(FileTree.parentFolder(tree, 'src/git/gitClient.ts')?.path).toBe('src/git');
    expect(FileTree.parentFolder(tree, 'README.md')).toBeUndefined();
  });
});
