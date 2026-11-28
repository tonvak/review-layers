import { describe, expect, it } from 'vitest';
import { LayerManager } from '../src/core/LayerManager';
import { UNSORTED_KEY } from '../src/core/model/groups';

import { hunk, layer } from './helpers';

import type { FileDiff } from '../src/core/model/diff';
const file: FileDiff = {
  file: 'a.txt',
  kind: 'modified',
  header: [],
  hunks: [
    hunk({ oldStart: 2, oldLines: 1, newStart: 2, newLines: 1 }),
    hunk({ oldStart: 10, oldLines: 1, newStart: 10, newLines: 1 }),
    hunk({ oldStart: 30, oldLines: 1, newStart: 30, newLines: 1 }),
  ],
};

describe('assignHunks', () => {
  it('splits one file across several layers by line range', () => {
    const result = LayerManager.of([layer('Auth', [['a.txt', 1, 5]]), layer('Billing', [['a.txt', 8, 12]])]).assign([file]);
    expect(result.layers.map((g) => [g.name, g.hunkCount])).toEqual([
      ['Auth', 1],
      ['Billing', 1],
    ]);
    expect(result.unsorted.hunkCount).toBe(1);
    expect(result.keyOfHunkId.get(file.hunks[2]!.id)).toBe(UNSORTED_KEY);
  });

  it('gives an overlapped hunk to the first layer', () => {
    const result = LayerManager.of([layer('A', [['a.txt', 2, 2]]), layer('B', [['a.txt', 1, 3]])]).assign([file]);
    expect(result.keyOfHunkId.get(file.hunks[0]!.id)).toBe('A');
  });

  it('keeps empty layers so their status stays visible', () => {
    const result = LayerManager.of([layer('Done', [])]).assign([]);
    expect(result.layers).toHaveLength(1);
    expect(result.layers[0]!.hunkCount).toBe(0);
  });
});
