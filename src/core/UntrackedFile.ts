import { LayerManager } from "./LayerManager";
import { Span } from "./Span";
import { TextUtils } from "./TextUtils";

import type { FileDiff, FileMode, Hunk } from "./model/diff";
import type { Layer } from "./model/layers";

import { NO_NEWLINE_MARKER } from "./model/diff";
export class UntrackedFile {
  private readonly lines: string[];
  private readonly missingFinalNewline: boolean;

  constructor(
    readonly file: string,
    readonly content: string,
    readonly mode: FileMode,
  ) {
    this.lines = TextUtils.splitLines(content);
    this.missingFinalNewline = !content.endsWith("\n");
  }

  toDiff(layers: readonly Layer[]): FileDiff | undefined {
    if (this.lines.length === 0) return undefined;
    return {
      file: this.file,
      kind: "untracked",
      header: [
        `diff --git a/${this.file} b/${this.file}`,
        `new file mode ${this.mode}`,
        "--- /dev/null",
        `+++ b/${this.file}`,
      ],
      hunks: this.runsByOwner(layers).map((run) => this.hunk(run)),
    };
  }

  private runsByOwner(layers: readonly Layer[]): Span[] {
    const runs: { start: number; end: number; owner: string }[] = [];
    for (let line = 1; line <= this.lines.length; line++) {
      const owner = LayerManager.of(layers).ownerOfLine(this.file, line);
      const last = runs[runs.length - 1];
      if (last && last.owner === owner) last.end = line;
      else runs.push({ start: line, end: line, owner });
    }
    return runs.map((run) => new Span(run.start, run.end));
  }

  private hunk({ start, end }: Span): Hunk {
    const body = this.lines.slice(start - 1, end).map((line) => `+${line}`);
    if (end === this.lines.length && this.missingFinalNewline)
      body.push(NO_NEWLINE_MARKER);
    return {
      id: `${this.file}:new:${start}`,
      file: this.file,
      oldStart: 0,
      oldLines: 0,
      newStart: start,
      newLines: end - start + 1,
      body,
    };
  }
}
