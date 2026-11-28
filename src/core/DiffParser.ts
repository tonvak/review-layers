import { GitPath } from "./GitPath";
import { TextUtils } from "./TextUtils";

import type { FileDiff, Hunk } from "./model/diff";

import { HUNK_HEADER } from "./model/diff";
export class DiffParser {

  private readonly files: FileDiff[] = [];
  private file: FileDiff | undefined;
  private hunk: Hunk | undefined;

  private constructor() {}

  static parse(text: string): FileDiff[] {
    const parser = new DiffParser();
    for (const line of TextUtils.splitLines(text)) parser.readLine(line);
    return parser.files.filter((f) => f.file !== "" && f.hunks.length > 0);
  }

  private readLine(line: string): void {
    if (line.startsWith("diff --git ")) {
      this.startFile(line);
    } else if (!this.file) {
      return;
    } else if (line.startsWith("@@")) {
      this.startHunk(this.file, line);
    } else if (this.hunk) {
      this.hunk.body.push(line);
    } else {
      this.readHeader(this.file, line);
    }
  }

  private startFile(line: string): void {
    this.file = { file: "", kind: "modified", header: [line], hunks: [] };
    this.hunk = undefined;
    this.files.push(this.file);
  }

  private readHeader(file: FileDiff, line: string): void {
    file.header.push(line);
    if (line.startsWith("new file mode")) {
      file.kind = "added";
    } else if (line.startsWith("deleted file mode")) {
      file.kind = "deleted";
    } else if (line.startsWith("--- ") || line.startsWith("+++ ")) {
      file.file = GitPath.fromDiffHeader(line.slice(4)) ?? file.file;
    }
  }

  private startHunk(file: FileDiff, line: string): void {
    const match = HUNK_HEADER.exec(line);
    if (!match) throw new Error(`Unrecognised hunk header: ${line}`);
    const [, oldStart, oldLines, newStart, newLines] = match;
    const old = {
      start: Number(oldStart),
      lines: oldLines === undefined ? 1 : Number(oldLines),
    };
    this.hunk = {
      id: `${file.file}:${old.start},${old.lines}`,
      file: file.file,
      oldStart: old.start,
      oldLines: old.lines,
      newStart: Number(newStart),
      newLines: newLines === undefined ? 1 : Number(newLines),
      body: [],
    };
    file.hunks.push(this.hunk);
  }
}
