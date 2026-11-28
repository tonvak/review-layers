import * as vscode from "vscode";

import { BASE_SCHEME, IN_LAYER_DIFF_CONTEXT_KEY } from "./model/editor";
export class LayerDiffView {

  static isActive(document?: vscode.TextDocument): boolean {
    const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
    if (
      !(input instanceof vscode.TabInputTextDiff) ||
      input.original.scheme !== BASE_SCHEME
    )
      return false;
    return !document || input.modified.toString() === document.uri.toString();
  }

  static trackContext(): vscode.Disposable {
    const update = () =>
      void vscode.commands.executeCommand(
        "setContext",
        IN_LAYER_DIFF_CONTEXT_KEY,
        LayerDiffView.isActive(),
      );
    update();
    return vscode.Disposable.from(
      vscode.window.tabGroups.onDidChangeTabs(update),
      vscode.window.tabGroups.onDidChangeTabGroups(update),
    );
  }

  static async setSideBySide(sideBySide: boolean): Promise<void> {
    await vscode.workspace
      .getConfiguration("diffEditor")
      .update(
        "renderSideBySide",
        sideBySide,
        vscode.ConfigurationTarget.Global,
      );
  }
}
