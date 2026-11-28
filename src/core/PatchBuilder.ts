import type { FileDiff, Hunk } from './model/diff';

import { NO_NEWLINE_MARKER } from './model/diff';
export class PatchBuilder {
  static buildPatch(files: readonly FileDiff[], include: (hunk: Hunk) => boolean): string {
    const lines: string[] = [];
    for (const file of files) {
      const chosen = file.hunks.filter(include);
      if (chosen.length === 0) continue;
      lines.push(...file.header);
      lines.push(...(file.kind === 'untracked' ? PatchBuilder.newFileBody(chosen) : PatchBuilder.renumberedHunks(chosen)));
    }
    return lines.length === 0 ? '' : `${lines.join('\n')}\n`;
  }

  private static renumberedHunks(hunks: readonly Hunk[]): string[] {
    const lines: string[] = [];
    let delta = 0;
    for (const hunk of [...hunks].sort((a, b) => a.oldStart - b.oldStart)) {
      const linesBefore = (hunk.oldLines > 0 ? hunk.oldStart - 1 : hunk.oldStart) + delta;
      const newStart = hunk.newLines > 0 ? linesBefore + 1 : linesBefore;
      lines.push(`@@ -${hunk.oldStart},${hunk.oldLines} +${newStart},${hunk.newLines} @@`, ...hunk.body);
      delta += hunk.newLines - hunk.oldLines;
    }
    return lines;
  }

  private static newFileBody(hunks: readonly Hunk[]): string[] {
    const body = [...hunks].sort((a, b) => a.newStart - b.newStart).flatMap((hunk) => hunk.body);
    // The "no newline" marker is only valid after the file's very last line.
    const cleaned = body.filter((line, i) => line !== NO_NEWLINE_MARKER || i === body.length - 1);
    const added = cleaned.filter((line) => line !== NO_NEWLINE_MARKER).length;
    return [`@@ -0,0 +1,${added} @@`, ...cleaned];
  }
}
