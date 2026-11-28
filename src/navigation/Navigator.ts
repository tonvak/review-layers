import * as path from "node:path";
import * as vscode from "vscode";

import { Span } from "../core/Span";

import type { ReviewModel } from "../model/ReviewModel";
import { BaseContentProvider } from "../providers/BaseContentProvider";

import type { FileRow } from "../core/model/rows";
import type {
  FileNode,
  HunkNode,
  Node,
  ThreadNode,
} from "../views/model/nodes";

import { FileTree } from "../core/FileTree";
import { Paths } from "../util/Paths";
export class Navigator {
  private current: HunkNode | undefined;

  constructor(
    private readonly model: ReviewModel,
    private readonly view: vscode.TreeView<Node>,
  ) {}

  async openFile(node: FileNode): Promise<void> {
    const row = this.model.fileRow(node.key, node.file);
    if (!row) return;
    const first = row.pending[0];
    this.current = first && {
      kind: "hunk",
      key: node.key,
      file: node.file,
      hunkId: first.id,
    };
    await this.openDiff(node.key, row, first ? Span.linesChangedBy(first).start : 1);
  }

  async openHunk(node: HunkNode): Promise<void> {
    const row = this.model.fileRow(node.key, node.file);
    const hunk = this.model.hunk(node.key, node.file, node.hunkId);
    if (!row || !hunk) return;
    this.current = node;
    await this.openDiff(node.key, row, Span.linesChangedBy(hunk).start);
  }

  async openThread(node: ThreadNode): Promise<void> {
    const row = this.model.fileRow(node.key, node.file);
    if (row) await this.openDiff(node.key, row, node.line);
  }

  async step(direction: 1 | -1): Promise<void> {
    const key =
      this.current?.key ??
      this.model.rows.find((row) => row.files.some((f) => !f.reviewed))?.key;
    if (key === undefined) {
      vscode.window.setStatusBarMessage("Layers: nothing left to review", 3000);
      return;
    }
    const all = this.pendingHunks(key);
    const index = this.current
      ? all.findIndex(
          (n) =>
            n.hunkId === this.current?.hunkId && n.file === this.current.file,
        )
      : -1;
    const next = index === -1 ? all[0] : all[index + direction];
    if (!next) {
      vscode.window.setStatusBarMessage(
        `Layers: no ${direction === 1 ? "more" : "earlier"} changes in this layer`,
        3000,
      );
      return;
    }
    await this.openHunk(next);
    const row: Node = { kind: "file", key: next.key, file: next.file };
    await this.view.reveal(row, { select: true, focus: false });
  }

  private pendingHunks(key: string): HunkNode[] {
    const rows = this.model.row(key)?.files ?? [];
    const order = FileTree.filesInOrder(FileTree.fileTree(rows.map((f) => f.file)));
    return order.flatMap((file) =>
      (rows.find((f) => f.file === file)?.pending ?? []).map(
        (hunk): HunkNode => ({ kind: "hunk", key, file, hunkId: hunk.id }),
      ),
    );
  }

  private async openDiff(
    key: string,
    row: FileRow,
    line: number,
  ): Promise<void> {
    const { file } = row;
    const left = BaseContentProvider.leftSideOfLayerDiff(file, key);
    const right =
      row.kind === "deleted"
        ? BaseContentProvider.emptyDocument(file)
        : vscode.Uri.file(Paths.toFsPath(this.model.root, file));
    const layerName = this.model.row(key)?.name ?? "";
    const position = new vscode.Position(Math.max(line - 1, 0), 0);
    const options: vscode.TextDocumentShowOptions = {
      preview: true,
      selection: new vscode.Range(position, position),
    };
    await vscode.commands.executeCommand(
      "vscode.diff",
      left,
      right,
      `${path.posix.basename(file)} — ${layerName}`,
      options,
    );
  }
}
