import type { Hunk } from "../src/core/model/diff";
import type { Layer } from "../src/core/model/layers";

export function hunk(
  partial: Partial<Hunk> &
    Pick<Hunk, "oldStart" | "oldLines" | "newStart" | "newLines">,
): Hunk {
  const file = partial.file ?? "a.txt";
  return {
    id: `${file}:${partial.oldStart},${partial.oldLines}`,
    file,
    body: [],
    ...partial,
  };
}

export function layer(
  name: string,
  ranges: [file: string, start: number, end: number][],
): Layer {
  return {
    name,
    status: "unreviewed",
    ranges: ranges.map(([file, start, end]) => ({ file, start, end })),
  };
}
