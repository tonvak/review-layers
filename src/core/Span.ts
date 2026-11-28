import type { Hunk } from "./model/diff";

export class Span {
  constructor(
    readonly start: number,
    readonly end: number,
  ) {}

  static linesChangedBy(hunk: Hunk): Span {
    if (hunk.newLines > 0)
      return new Span(hunk.newStart, hunk.newStart + hunk.newLines - 1);
    return Span.lineAboveDeletion(hunk);
  }

  overlaps(other: { start: number; end: number }): boolean {
    return this.start <= other.end && other.start <= this.end;
  }

  private static lineAboveDeletion(hunk: Hunk): Span {
    const line = Math.max(hunk.newStart, 1);
    return new Span(line, line);
  }
}
