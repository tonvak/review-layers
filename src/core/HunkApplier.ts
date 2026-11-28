import type { Hunk } from "./model/diff";

export class HunkApplier {
  static applyHunks(original: string, hunks: readonly Hunk[]): string {
    const lines = original.split("\n");
    let offset = 0;
    const ordered = [...hunks].sort(
      (a, b) => a.oldStart - b.oldStart || a.newStart - b.newStart,
    );
    for (const hunk of ordered) {
      const added = hunk.body
        .filter((line) => line.startsWith("+"))
        .map((line) => line.slice(1));
      // With zero context, a pure insertion's oldStart is the line it goes after.
      const at =
        (hunk.oldLines > 0 ? hunk.oldStart - 1 : hunk.oldStart) + offset;
      lines.splice(at, hunk.oldLines, ...added);
      offset += added.length - hunk.oldLines;
    }
    return lines.join("\n");
  }
}
