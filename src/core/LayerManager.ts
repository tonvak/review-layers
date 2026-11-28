import type { Assignment, FileGroup, LayerGroup } from "./model/groups";
import { UNSORTED_KEY } from "./model/groups";
import { RangeList } from "./RangeList";
import { Span } from "./Span";

import type { FileDiff, Hunk } from "./model/diff";
import type { Layer, LineEdit, Status } from "./model/layers";
export class LayerManager {
  private constructor(readonly layers: readonly Layer[]) {}

  static of(layers: readonly Layer[]): LayerManager {
    return new LayerManager(layers);
  }

  validateName(name: string, current?: string): string | undefined {
    const trimmed = name.trim();
    if (trimmed === "") return "Enter a layer name.";
    if (
      trimmed !== current &&
      this.layers.some((layer) => layer.name === trimmed)
    )
      return "A layer with this name already exists.";
    return undefined;
  }

  add(name: string): Layer[] {
    return [
      ...this.layers,
      { name: name.trim(), status: "unreviewed", ranges: [] },
    ];
  }

  rename(from: string, to: string): Layer[] {
    return this.layers.map((layer) =>
      layer.name === from ? { ...layer, name: to.trim() } : layer,
    );
  }

  remove(name: string): Layer[] {
    return this.layers.filter((layer) => layer.name !== name);
  }

  setStatus(name: string, status: Status): Layer[] {
    return this.layers.map((layer) =>
      layer.name === name ? { ...layer, status } : layer,
    );
  }

  toggleFileNeedsFixing(name: string, file: string): Layer[] {
    return this.layers.map((layer) => {
      if (layer.name !== name) return layer;
      const flagged = layer.needsFixing ?? [];
      const next = flagged.includes(file)
        ? flagged.filter((f) => f !== file)
        : [...flagged, file].sort();
      return { ...layer, needsFixing: next.length > 0 ? next : undefined };
    });
  }

  moveSpan(file: string, span: Span, target: string): Layer[] {
    return this.layers.map((layer) => {
      const without = new RangeList(layer.ranges).removeLines(file, span);
      const ranges =
        layer.name === target && target !== UNSORTED_KEY
          ? without.addLinesMerging(file, span)
          : without;
      return { ...layer, ranges: ranges.toArray() };
    });
  }

  shift(file: string, edits: readonly LineEdit[]): Layer[] {
    return this.layers.map((layer) => ({
      ...layer,
      ranges: edits
        .reduce(
          (ranges, edit) => ranges.followEdit(file, edit),
          new RangeList(layer.ranges),
        )
        .toArray(),
    }));
  }

  referencesFile(file: string): boolean {
    return this.layers.some((layer) =>
      layer.ranges.some((range) => range.file === file),
    );
  }

  ownerOfLine(file: string, line: number): string {
    const owner = this.layers.find((layer) =>
      layer.ranges.some(
        (r) => r.file === file && r.start <= line && line <= r.end,
      ),
    );
    return owner?.name ?? UNSORTED_KEY;
  }

  assign(files: readonly FileDiff[]): Assignment {
    const groups = new Map(
      this.layers.map((layer) => [
        layer.name,
        LayerManager.emptyGroup(layer.name, layer.name, layer.status),
      ]),
    );
    const unsorted = LayerManager.emptyGroup(
      UNSORTED_KEY,
      "Unsorted",
      undefined,
    );
    const keyOfHunkId = new Map<string, string>();
    for (const file of files) {
      for (const hunk of file.hunks) {
        const owner = this.ownerOfHunk(hunk);
        const group = (owner && groups.get(owner.name)) || unsorted;
        LayerManager.addToGroup(group, file, hunk);
        keyOfHunkId.set(hunk.id, group.key);
      }
    }
    return { layers: [...groups.values()], unsorted, keyOfHunkId };
  }

  private ownerOfHunk(hunk: Hunk): Layer | undefined {
    const span = Span.linesChangedBy(hunk);
    return this.layers.find((layer) =>
      layer.ranges.some(
        (range) => range.file === hunk.file && span.overlaps(range),
      ),
    );
  }

  private static emptyGroup(
    key: string,
    name: string,
    status: Status | undefined,
  ): LayerGroup {
    return { key, name, status, files: [], hunkCount: 0 };
  }

  private static addToGroup(
    group: LayerGroup,
    file: FileDiff,
    hunk: Hunk,
  ): void {
    let fileGroup: FileGroup | undefined = group.files.find(
      (f) => f.file === file.file,
    );
    if (!fileGroup) {
      fileGroup = { file: file.file, kind: file.kind, hunks: [] };
      group.files.push(fileGroup);
    }
    fileGroup.hunks.push(hunk);
    group.hunkCount++;
  }
}
