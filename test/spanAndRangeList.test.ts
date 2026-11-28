import { describe, expect, it } from 'vitest';
import { RangeList } from '../src/core/RangeList';
import { Span } from '../src/core/Span';

import { hunk } from './helpers';

import type { LineEdit } from '../src/core/model/layers';
const range = (start: number, end: number, file = 'a.txt') => ({ file, start, end });
const shift = (ranges: ReturnType<typeof range>[], edit: LineEdit) => new RangeList(ranges).followEdit('a.txt', edit).toArray();

describe('Span.linesChangedBy', () => {
  it('covers the new lines of a change', () => {
    expect(Span.linesChangedBy(hunk({ oldStart: 3, oldLines: 1, newStart: 4, newLines: 3 }))).toEqual(new Span(4, 6));
  });

  it('pins a pure deletion to the line above it', () => {
    expect(Span.linesChangedBy(hunk({ oldStart: 5, oldLines: 2, newStart: 4, newLines: 0 }))).toEqual(new Span(4, 4));
    expect(Span.linesChangedBy(hunk({ oldStart: 1, oldLines: 2, newStart: 0, newLines: 0 }))).toEqual(new Span(1, 1));
  });

  it('knows when it overlaps another span', () => {
    expect(new Span(1, 5).overlaps({ start: 5, end: 9 })).toBe(true);
    expect(new Span(1, 5).overlaps({ start: 6, end: 9 })).toBe(false);
  });
});

describe('RangeList.followEdit', () => {
  it('moves a range when lines are added above it', () => {
    expect(shift([range(10, 20)], { startLine: 3, endLine: 3, delta: 2 })).toEqual([range(12, 22)]);
  });

  it('moves a range when lines are deleted right above it', () => {
    // Lines 8–9 deleted: the selection runs from line 8 to the start of line 10.
    expect(shift([range(10, 20)], { startLine: 8, endLine: 10, delta: -2 })).toEqual([range(8, 18)]);
  });

  it('leaves a range alone when the edit is below it', () => {
    expect(shift([range(10, 20)], { startLine: 25, endLine: 25, delta: 5 })).toEqual([range(10, 20)]);
  });

  it('grows a range when lines are added inside it', () => {
    expect(shift([range(10, 20)], { startLine: 15, endLine: 15, delta: 3 })).toEqual([range(10, 23)]);
  });

  it('never shrinks a range below one line', () => {
    expect(shift([range(10, 12)], { startLine: 10, endLine: 30, delta: -20 })).toEqual([range(10, 10)]);
  });

  it('only touches ranges of the edited file', () => {
    const other = range(10, 20, 'b.txt');
    expect(shift([other], { startLine: 1, endLine: 1, delta: 5 })).toEqual([other]);
  });
});

describe('RangeList.removeLines / addLinesMerging', () => {
  it('splits a range around the removed span', () => {
    expect(new RangeList([range(1, 10)]).removeLines('a.txt', new Span(4, 6)).toArray()).toEqual([range(1, 3), range(7, 10)]);
  });

  it('removes a range that is fully covered', () => {
    expect(new RangeList([range(4, 6)]).removeLines('a.txt', new Span(1, 10)).toArray()).toEqual([]);
  });

  it('merges touching and overlapping ranges', () => {
    expect(new RangeList([range(1, 3), range(8, 9)]).addLinesMerging('a.txt', new Span(4, 8)).toArray()).toEqual([range(1, 9)]);
  });

  it('keeps ranges of other files', () => {
    const other = range(1, 2, 'b.txt');
    expect(new RangeList([other]).addLinesMerging('a.txt', new Span(5, 6)).toArray()).toEqual([other, range(5, 6)]);
  });
});
