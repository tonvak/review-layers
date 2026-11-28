import type { LineEdit, LineRange } from "./model/layers";
import type { Span } from "./Span";

export class RangeList {
  constructor(private readonly ranges: readonly LineRange[]) {}

  toArray(): LineRange[] {
    return [...this.ranges];
  }

  followEdit(file: string, edit: LineEdit): RangeList {
    return new RangeList(
      this.ranges.map((range) =>
        range.file === file ? RangeList.moveWithEdit(range, edit) : range,
      ),
    );
  }

  removeLines(file: string, span: Span): RangeList {
    return new RangeList(
      this.ranges.flatMap((range) => {
        if (range.file !== file || !span.overlaps(range)) return [range];
        const pieces: LineRange[] = [];
        if (range.start < span.start)
          pieces.push({ ...range, end: span.start - 1 });
        if (range.end > span.end)
          pieces.push({ ...range, start: span.end + 1 });
        return pieces;
      }),
    );
  }

  addLinesMerging(file: string, span: Span): RangeList {
    const otherFiles = this.ranges.filter((range) => range.file !== file);
    const sameFile = [
      ...this.ranges.filter((range) => range.file === file),
      { file, start: span.start, end: span.end },
    ];
    const merged: LineRange[] = [];
    for (const range of sameFile.sort((a, b) => a.start - b.start)) {
      const last = merged[merged.length - 1];
      if (last && range.start <= last.end + 1)
        last.end = Math.max(last.end, range.end);
      else merged.push({ ...range });
    }
    return new RangeList([...otherFiles, ...merged]);
  }

  private static moveWithEdit(range: LineRange, edit: LineEdit): LineRange {
    if (edit.delta === 0) return range;
    if (RangeList.isAbove(edit, range))
      return {
        ...range,
        start: range.start + edit.delta,
        end: range.end + edit.delta,
      };
    if (RangeList.isBelow(edit, range)) return range;
    const start = Math.min(range.start, edit.startLine);
    const endNeverBeforeStart = Math.max(start, range.end + edit.delta);
    return { ...range, start, end: endNeverBeforeStart };
  }

  private static isAbove(edit: LineEdit, range: LineRange): boolean {
    return edit.endLine < range.start;
  }

  private static isBelow(edit: LineEdit, range: LineRange): boolean {
    return edit.startLine > range.end;
  }
}
