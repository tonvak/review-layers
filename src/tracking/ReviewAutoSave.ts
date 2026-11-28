import * as vscode from "vscode";

import type { PendingFile } from "../views/model/editor";

import { ThreadParser } from "../core/ThreadParser";
import { Debouncer } from "../util/Debouncer";
import { Paths } from "../util/Paths";
import { AUTO_SAVE_DELAY_MS, AUTO_SAVE_SETTING } from "../views/model/editor";
export class ReviewAutoSave implements vscode.Disposable {
  private readonly pending = new Map<string, PendingFile>();
  private readonly subscription: vscode.Disposable;

  constructor(private readonly root: string) {
    this.subscription = vscode.workspace.onDidChangeTextDocument((event) =>
      this.onChange(event),
    );
  }

  dispose(): void {
    this.pending.forEach((file) => file.check.cancel());
    this.subscription.dispose();
  }

  private onChange({
    document,
    contentChanges,
  }: vscode.TextDocumentChangeEvent): void {
    if (
      contentChanges.length === 0 ||
      !this.enabled() ||
      !this.inRepo(document)
    )
      return;
    const file = this.pendingFor(document);
    for (const change of contentChanges) {
      const first = change.range.start.line + 1;
      const added = change.text.split("\n").length - 1;
      for (let line = first; line <= first + added; line++)
        file.lines.add(line);
    }
    file.check.run();
  }

  private pendingFor(document: vscode.TextDocument): PendingFile {
    const key = document.uri.toString();
    let file = this.pending.get(key);
    if (!file) {
      const created: PendingFile = {
        lines: new Set(),
        check: new Debouncer(
          () => void this.saveIfThreadEdited(document, created),
          AUTO_SAVE_DELAY_MS,
        ),
      };
      this.pending.set(key, created);
      file = created;
    }
    return file;
  }

  private async saveIfThreadEdited(
    document: vscode.TextDocument,
    file: PendingFile,
  ): Promise<void> {
    const touched = [...file.lines];
    file.lines.clear();
    if (!document.isDirty || document.isClosed) return;
    const threads = ThreadParser.parse(document.getText());
    const editedThread = touched.some((line) =>
      threads.some((t) => t.startLine <= line && line <= t.endLine),
    );
    if (editedThread) await document.save();
  }

  private enabled(): boolean {
    return vscode.workspace
      .getConfiguration("layers")
      .get<boolean>(AUTO_SAVE_SETTING, true);
  }

  private inRepo(document: vscode.TextDocument): boolean {
    return (
      document.uri.scheme === "file" &&
      Paths.toRepoPath(this.root, document.uri.fsPath) !== undefined
    );
  }
}
