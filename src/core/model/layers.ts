export const STATUSES = ["unreviewed", "needs-fixing"] as const;
export type Status = (typeof STATUSES)[number];

export interface LineRange {
  file: string;
  start: number;
  end: number;
}

export interface LineEdit {
  startLine: number;
  endLine: number;
  delta: number;
}

export interface Layer {
  name: string;
  status: Status;
  ranges: LineRange[];
  needsFixing?: string[];
}

export interface LayersFile {
  version: 1;
  layers: Layer[];
}

export type ParseResult =
  | { ok: true; value: LayersFile }
  | { ok: false; error: string };

export const LAYERS_FILE_NAME = ".layers.json";
