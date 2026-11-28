import * as vscode from "vscode";
import { LayerManager } from "../core/LayerManager";

import type { LayerStore } from "../store/LayerStore";

import type { LineEdit } from "../core/model/layers";
import { Paths } from "../util/Paths";

import { LAYERS_FILE_NAME } from "../core/model/layers";
export class EditTracker implements vscode.Disposable {
  private readonly pending = new Map<string, LineEdit[]>();
  private readonly disposables: vscode.Disposable[];

  constructor(
    private readonly root: string,
    private readonly store: LayerStore,
  ) {
    this.disposables = [
      vscode.workspace.onDidChangeTextDocument((event) => this.onChange(event)),
      vscode.workspace.onDidSaveTextDocument((document) =>
        this.flush(document),
      ),
      vscode.workspace.onDidCloseTextDocument((document) =>
        this.discard(document),
      ),
    ];
  }

  dispose(): void {
    vscode.Disposable.from(...this.disposables).dispose();
  }

  private onChange(event: vscode.TextDocumentChangeEvent): void {
    const file = this.fileOf(event.document);
    if (file === undefined || event.contentChanges.length === 0) return;
    const edits = EditTracker.toLineEdits(event.contentChanges);
    if (edits.length > 0)
      this.pending.set(file, [...(this.pending.get(file) ?? []), ...edits]);
    if (!event.document.isDirty) this.flush(event.document);
  }

  private flush(document: vscode.TextDocument): void {
    const file = this.fileOf(document);
    if (file === undefined) return;
    const edits = this.pending.get(file);
    this.pending.delete(file);
    if (!edits || !LayerManager.of(this.store.layers).referencesFile(file))
      return;
    this.store.updateUnlessFileIsInvalid(
      (layers) => LayerManager.of(layers).shift(file, edits),
      "soon",
    );
  }

  private discard(document: vscode.TextDocument): void {
    const file = this.fileOf(document);
    if (file !== undefined) this.pending.delete(file);
  }

  private fileOf(document: vscode.TextDocument): string | undefined {
    if (document.uri.scheme !== "file") return undefined;
    const file = Paths.toRepoPath(this.root, document.uri.fsPath);
    return file === LAYERS_FILE_NAME ? undefined : file;
  }

  private static toLineEdits(
    changes: readonly vscode.TextDocumentContentChangeEvent[],
  ): LineEdit[] {
    return [...changes]
      .sort((a, b) => b.range.start.compareTo(a.range.start))
      .map((change) => {
        const removed = change.range.end.line - change.range.start.line;
        const added = change.text.split("\n").length - 1;
        return {
          startLine: change.range.start.line + 1,
          endLine: change.range.end.line + 1,
          delta: added - removed,
        };
      })
      .filter((edit) => edit.delta !== 0);
  }
}
