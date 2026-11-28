import type { Assignment, FileGroup, LayerGroup } from './model/groups';
import type { FileNotes, FileRow, LayerRow } from './model/rows';

export class ReviewRows {
  static buildRows(all: Assignment, pending: Assignment, notes: FileNotes): LayerRow[] {
    const pendingByKey = new Map(pending.layers.map((group) => [group.key, group]));
    const rows = all.layers.map((group) => ReviewRows.layerRow(group, pendingByKey.get(group.key), notes));
    const unsorted = ReviewRows.layerRow(all.unsorted, pending.unsorted, notes);
    return unsorted.files.length > 0 ? [...rows, unsorted] : rows;
  }

  static isFullyReviewed(row: LayerRow): boolean {
    return row.files.length > 0 && row.files.every((file) => file.reviewed);
  }

  static fileNeedsFixing(file: FileRow): boolean {
    return file.flagged || file.threads.some((thread) => thread.status === "open");
  }

  static fileWaitsOnYou(file: FileRow): boolean {
    return file.threads.some((thread) => thread.status !== "open");
  }

  static needsFixing(row: LayerRow): boolean {
    return row.status === 'needs-fixing' || row.files.some((file) => ReviewRows.fileNeedsFixing(file));
  }

  private static layerRow(all: LayerGroup, pending: LayerGroup | undefined, notes: FileNotes): LayerRow {
    const allFiles = ReviewRows.byFile(all.files);
    const pendingFiles = ReviewRows.byFile(pending?.files ?? []);
    const names = [...new Set([...allFiles.keys(), ...pendingFiles.keys()])].sort();
    const files = names.map((file): FileRow => {
      const hunks = pendingFiles.get(file)?.hunks ?? [];
      const kind = (allFiles.get(file) ?? pendingFiles.get(file))?.kind ?? 'modified';
      return { file, kind, pending: hunks, reviewed: hunks.length === 0, ...notes(all.key, file) };
    });
    return { key: all.key, name: all.name, status: all.status, files };
  }

  private static byFile(files: readonly FileGroup[]): Map<string, FileGroup> {
    return new Map(files.map((f) => [f.file, f]));
  }
}
