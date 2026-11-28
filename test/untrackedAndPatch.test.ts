import { describe, expect, it } from 'vitest';

import { UntrackedFile } from '../src/core/UntrackedFile';

import { hunk, layer } from './helpers';

import type { FileDiff } from '../src/core/model/diff';
import { HunkApplier } from '../src/core/HunkApplier';
import { PatchBuilder } from '../src/core/PatchBuilder';
describe('UntrackedFile', () => {
  const layers = [layer('Auth', [['new.ts', 1, 2]]), layer('Billing', [['new.ts', 4, 5]])];

  it('splits a new file into one hunk per run of lines with the same layer', () => {
    const diff = new UntrackedFile('new.ts', 'a\nb\nc\nd\ne\n', '100644').toDiff(layers)!;
    expect(diff.hunks.map((h) => [h.newStart, h.newLines])).toEqual([
      [1, 2],
      [3, 1],
      [4, 2],
    ]);
  });

  it('ignores empty files', () => {
    expect(new UntrackedFile('empty.ts', '', '100644').toDiff([])).toBeUndefined();
  });

  it('stages just one layer of a new file as a smaller new file', () => {
    const diff = new UntrackedFile('new.ts', 'a\nb\nc\nd\ne', '100644').toDiff(layers)!;
    const billing = diff.hunks[2]!;
    expect(PatchBuilder.buildPatch([diff], (h) => h === billing)).toBe(
      ['diff --git a/new.ts b/new.ts', 'new file mode 100644', '--- /dev/null', '+++ b/new.ts', '@@ -0,0 +1,2 @@', '+d', '+e', '\\ No newline at end of file', ''].join('\n'),
    );
  });

  it('drops the "no newline" marker when the last line is not staged', () => {
    const diff = new UntrackedFile('new.ts', 'a\nb\nc\nd\ne', '100644').toDiff(layers)!;
    const patch = PatchBuilder.buildPatch([diff], (h) => h === diff.hunks[0]);
    expect(patch).toContain('@@ -0,0 +1,2 @@\n+a\n+b\n');
    expect(patch).not.toContain('No newline');
  });

  it('builds the left side of a new file from the other layers only', () => {
    const diff = new UntrackedFile('new.ts', 'a\nb\nc\nd\ne\n', '100644').toDiff(layers)!;
    expect(HunkApplier.applyHunks('', [diff.hunks[0]!, diff.hunks[1]!])).toBe('a\nb\nc\n');
  });
});

describe('buildPatch for tracked files', () => {
  const file: FileDiff = {
    file: 'a.txt',
    kind: 'modified',
    header: ['diff --git a/a.txt b/a.txt', '--- a/a.txt', '+++ b/a.txt'],
    hunks: [
      hunk({ oldStart: 3, oldLines: 0, newStart: 4, newLines: 2, body: ['+x', '+y'] }),
      hunk({ oldStart: 7, oldLines: 1, newStart: 10, newLines: 0, body: ['-gone'] }),
    ],
  };

  it('renumbers later hunks when earlier ones are left out', () => {
    expect(PatchBuilder.buildPatch([file], (h) => h === file.hunks[1])).toBe(
      ['diff --git a/a.txt b/a.txt', '--- a/a.txt', '+++ b/a.txt', '@@ -7,1 +6,0 @@', '-gone', ''].join('\n'),
    );
  });

  it('returns an empty patch when nothing is chosen', () => {
    expect(PatchBuilder.buildPatch([file], () => false)).toBe('');
  });
});
