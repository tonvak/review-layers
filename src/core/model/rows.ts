import type { FileKind, Hunk } from "./diff";
import type { Status } from "./layers";
import type { ReviewThread } from "./threads";
export interface FileRow {
  file: string;
  kind: FileKind;
  pending: Hunk[];
  reviewed: boolean;
  threads: ReviewThread[];
  flagged: boolean;
}

export interface LayerRow {
  key: string;
  name: string;
  status: Status | undefined;
  files: FileRow[];
}

export type FileNotes = (key: string, file: string) => { threads: ReviewThread[]; flagged: boolean };
