import * as vscode from "vscode";
import { TextUtils } from "../core/TextUtils";
import { LayersFileFormat } from "../core/LayersFileFormat";
import type { Layer } from "../core/model/layers";
import { Debouncer } from "../util/Debouncer";

import { LAYERS_FILE_NAME } from "../core/model/layers";
export class LayerStore implements vscode.Disposable {
  private current: readonly Layer[] = [];
  private invalidReason: string | undefined;
  private textLastReadOrWritten: string | undefined;
  private readonly changed = new vscode.EventEmitter<void>();
  private readonly disposables: vscode.Disposable[] = [this.changed];
  private readonly saveShortly = new Debouncer(
    () => void this.writeToDisk(),
    500,
  );

  readonly onDidChange = this.changed.event;

  constructor(readonly uri: vscode.Uri) {
    const folder = vscode.Uri.joinPath(uri, "..");
    const watcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(folder, LAYERS_FILE_NAME),
    );
    const reload = () => void this.reloadFromDisk();
    this.disposables.push(
      watcher,
      watcher.onDidCreate(reload),
      watcher.onDidChange(reload),
      watcher.onDidDelete(reload),
    );
  }

  get layers(): readonly Layer[] {
    return this.current;
  }

  get whyFileIsInvalid(): string | undefined {
    return this.invalidReason;
  }

  async reloadFromDisk(): Promise<void> {
    let text: string | undefined;
    try {
      text = await LayerStore.readTextIfExists(this.uri);
    } catch (error) {
      this.replaceLayers(
        [],
        `Could not read ${LAYERS_FILE_NAME}: ${TextUtils.errorMessage(error)}`,
      );
      return;
    }
    if (text === this.textLastReadOrWritten) return; // our own write coming back
    this.textLastReadOrWritten = text;
    this.saveShortly.cancel(); // the file on disk wins over unsaved range shifts

    if (text === undefined || text.trim() === "") {
      this.replaceLayers([], undefined);
      return;
    }
    const result = LayersFileFormat.parse(text);
    if (result.ok) this.replaceLayers(result.value.layers, undefined);
    else
      this.replaceLayers(
        [],
        `${LAYERS_FILE_NAME} is invalid. ${result.error}`,
      );
  }

  // Returns false and changes nothing while the file is invalid, so a broken hand edit is never overwritten.
  updateUnlessFileIsInvalid(
    change: (layers: readonly Layer[]) => readonly Layer[],
    save: "now" | "soon" = "now",
  ): boolean {
    if (this.invalidReason) return false;
    this.replaceLayers(change(this.current), undefined);
    if (save === "soon") {
      this.saveShortly.run();
    } else {
      this.saveShortly.cancel();
      void this.writeToDisk();
    }
    return true;
  }

  dispose(): void {
    this.saveShortly.cancel();
    vscode.Disposable.from(...this.disposables).dispose();
  }

  private replaceLayers(
    layers: readonly Layer[],
    invalidReason: string | undefined,
  ): void {
    this.current = layers;
    this.invalidReason = invalidReason;
    this.changed.fire();
  }

  private async writeToDisk(): Promise<void> {
    const text = LayersFileFormat.serialize({
      version: 1,
      layers: [...this.current],
    });
    if (text === this.textLastReadOrWritten) return;
    this.textLastReadOrWritten = text;
    try {
      await vscode.workspace.fs.writeFile(
        this.uri,
        new TextEncoder().encode(text),
      );
    } catch (error) {
      void vscode.window.showErrorMessage(
        `Layers: could not save ${LAYERS_FILE_NAME}: ${TextUtils.errorMessage(error)}`,
      );
    }
  }

  private static async readTextIfExists(
    uri: vscode.Uri,
  ): Promise<string | undefined> {
    try {
      const bytes = await vscode.workspace.fs.readFile(uri);
      return new TextDecoder().decode(bytes).replace(/^﻿/, "");
    } catch (error) {
      if (
        error instanceof vscode.FileSystemError &&
        error.code === "FileNotFound"
      )
        return undefined;
      throw error;
    }
  }
}
