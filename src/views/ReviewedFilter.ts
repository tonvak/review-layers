import * as vscode from "vscode";
import { ReviewRows } from "../core/ReviewRows";
import type { FileRow } from "../core/model/rows";
import { HIDE_REVIEWED_CONTEXT_KEY, HIDE_REVIEWED_STATE_KEY } from "./model/editor";

export class ReviewedFilter implements vscode.Disposable {
  private hidingValue: boolean;
  private readonly changed = new vscode.EventEmitter<void>();

  readonly onDidChange = this.changed.event;

  constructor(private readonly state: vscode.Memento) {
    this.hidingValue = state.get<boolean>(HIDE_REVIEWED_STATE_KEY, false);
    void this.publish();
  }

  get hiding(): boolean {
    return this.hidingValue;
  }

  async setHiding(hide: boolean): Promise<void> {
    this.hidingValue = hide;
    await this.state.update(HIDE_REVIEWED_STATE_KEY, hide);
    await this.publish();
    this.changed.fire();
  }

  shows(file: FileRow): boolean {
    if (!this.hidingValue) return true;
    return !file.reviewed || ReviewRows.fileNeedsFixing(file) || ReviewRows.fileWaitsOnYou(file);
  }

  dispose(): void {
    this.changed.dispose();
  }

  private async publish(): Promise<void> {
    await vscode.commands.executeCommand("setContext", HIDE_REVIEWED_CONTEXT_KEY, this.hidingValue);
  }
}
