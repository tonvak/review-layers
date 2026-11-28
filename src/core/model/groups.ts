import type { FileKind, Hunk } from "./diff";
import type { Status } from "./layers";

export const UNSORTED_KEY = "";

export interface FileGroup {
  file: string;
  kind: FileKind;
  hunks: Hunk[];
}

export interface LayerGroup {
  key: string;
  name: string;
  status: Status | undefined;
  files: FileGroup[];
  hunkCount: number;
}

export interface Assignment {
  layers: LayerGroup[];
  unsorted: LayerGroup;
  keyOfHunkId: ReadonlyMap<string, string>;
}
