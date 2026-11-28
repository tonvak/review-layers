export type FileKind = "modified" | "added" | "deleted" | "untracked";

export type FileMode = "100644" | "100755";

export interface Hunk {
  id: string;
  file: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  body: string[];
}

export interface FileDiff {
  file: string;
  kind: FileKind;
  header: string[];
  hunks: Hunk[];
}

export const NO_NEWLINE_MARKER = "\\ No newline at end of file";

export const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

export const MAX_UNTRACKED_FILES = 500;

export const MAX_UNTRACKED_BYTES = 1024 * 1024;
