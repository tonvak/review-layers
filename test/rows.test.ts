import { describe, expect, it } from 'vitest';
import { LayerManager } from '../src/core/LayerManager';

import { hunk, layer } from './helpers';

import type { FileDiff } from '../src/core/model/diff';
import { ReviewRows } from '../src/core/ReviewRows';
const noComments = () => ({ threads: [], flagged: false });

const diff = (file: string, newStart: number): FileDiff => ({
  file,
  kind: 'modified',
  header: [],
  hunks: [hunk({ file, oldStart: newStart, oldLines: 1, newStart, newLines: 1 })],
});

describe('buildRows', () => {
  const layers = [layer('Auth', [['a.ts', 1, 10], ['b.ts', 1, 10]])];

  it('keeps staged files in the layer and marks them reviewed', () => {
    // vs HEAD both files changed; only b.ts still has unstaged changes.
    const all = LayerManager.of(layers).assign([diff('a.ts', 2), diff('b.ts', 3)]);
    const pending = LayerManager.of(layers).assign([diff('b.ts', 3)]);
    const [auth] = ReviewRows.buildRows(all, pending, noComments);
    expect(auth!.files.map((f) => [f.file, f.reviewed, f.pending.length])).toEqual([
      ['a.ts', true, 0],
      ['b.ts', false, 1],
    ]);
    expect(ReviewRows.isFullyReviewed(auth!)).toBe(false);
  });

  it('is fully reviewed once nothing is pending', () => {
    const all = LayerManager.of(layers).assign([diff('a.ts', 2)]);
    const [auth] = ReviewRows.buildRows(all, LayerManager.of(layers).assign([]), noComments);
    expect(ReviewRows.isFullyReviewed(auth!)).toBe(true);
  });

  it('shows Unsorted only when it has files', () => {
    expect(ReviewRows.buildRows(LayerManager.of(layers).assign([]), LayerManager.of(layers).assign([]), noComments).map((r) => r.name)).toEqual(['Auth']);
    const stray = LayerManager.of(layers).assign([diff('c.ts', 1)]);
    expect(ReviewRows.buildRows(stray, stray, noComments).map((r) => r.name)).toEqual(['Auth', 'Unsorted']);
  });
});

describe('needsFixing', () => {
  it('is true when a file has review comments in the layer', () => {
    const layers = [layer('Auth', [['a.ts', 1, 10]])];
    const all = LayerManager.of(layers).assign([diff('a.ts', 2)]);
    const comments = (key: string, file: string) => ({
      threads:
        key === 'Auth' && file === 'a.ts'
          ? [{ startLine: 2, endLine: 2, status: 'open' as const, messages: [{ marker: 'REVIEW' as const, line: 2, text: 'fix me' }] }]
          : [],
      flagged: false,
    });
    const [auth] = ReviewRows.buildRows(all, all, comments);
    expect(auth!.files[0]!.threads).toHaveLength(1);
    expect(ReviewRows.needsFixing(auth!)).toBe(true);
  });

  it('is true when a file is flagged by hand', () => {
    const layers = [layer('Auth', [['a.ts', 1, 10]])];
    const all = LayerManager.of(layers).assign([diff('a.ts', 2)]);
    const [auth] = ReviewRows.buildRows(all, all, () => ({ threads: [], flagged: true }));
    expect(ReviewRows.needsFixing(auth!)).toBe(true);
  });
});
