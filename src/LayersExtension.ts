import * as path from 'node:path';
import { TextUtils } from './core/TextUtils';
import * as vscode from 'vscode';
import { CommandRegistry } from './commands/CommandRegistry';
import { GitClient } from './git/GitClient';

import { ReviewModel } from './model/ReviewModel';
import { Navigator } from './navigation/Navigator';
import { BaseContentProvider } from './providers/BaseContentProvider';
import { ReviewCommentController } from './providers/ReviewCommentController';
import { ReviewCommentHover } from './providers/ReviewCommentHover';
import { RowDecorationProvider } from './providers/RowDecorationProvider';
import { LayerStore } from './store/LayerStore';
import { EditTracker } from './tracking/EditTracker';
import { ReviewAutoSave } from './tracking/ReviewAutoSave';

import { LayerDiffView } from './views/LayerDiffView';
import { LayerTreeProvider } from './views/LayerTreeProvider';
import { ReviewedFilter } from './views/ReviewedFilter';

import { RefreshTriggers } from './model/RefreshTriggers';

import { LAYERS_FILE_NAME } from './core/model/layers';
import { BASE_SCHEME } from './views/model/editor';
export class LayersExtension {
  static async activate(context: vscode.ExtensionContext): Promise<void> {
    const log = vscode.window.createOutputChannel('Layers');
    context.subscriptions.push(log);

    const git = await LayersExtension.openRepository(log);
    if (!git) {
      await LayersExtension.setState('noRepo');
      return;
    }

    const store = new LayerStore(vscode.Uri.file(path.join(git.root, LAYERS_FILE_NAME)));
    const model = new ReviewModel(git, store, log);
    const reviewedFilter = new ReviewedFilter(context.workspaceState);
    const tree = new LayerTreeProvider(model, reviewedFilter);
    const view = vscode.window.createTreeView('layers.view', { treeDataProvider: tree, canSelectMany: true, showCollapseAll: true });
    const navigator = new Navigator(model, view);
    const baseContent = new BaseContentProvider(model);
    const reviewComments = new ReviewCommentController(git.root);

    context.subscriptions.push(
      store,
      model,
      reviewedFilter,
      tree,
      view,
      baseContent,
      reviewComments,
      vscode.languages.registerHoverProvider({ scheme: 'file' }, new ReviewCommentHover()),
      vscode.workspace.registerTextDocumentContentProvider(BASE_SCHEME, baseContent),
      vscode.window.registerFileDecorationProvider(new RowDecorationProvider()),
      new EditTracker(git.root, store),
      new ReviewAutoSave(git.root),
      LayerDiffView.trackContext(),
      RefreshTriggers.watchForChanges(git.root, () => void model.refresh()),
      CommandRegistry.registerCommands({ model, store, git, navigator, reviewComments, reviewedFilter }),
    );

    await store.reloadFromDisk();
    await model.refresh();
    await LayersExtension.setState('ready');
  }

  static deactivate(): void {
    // Everything is disposed through context.subscriptions.
  }

  private static async openRepository(log: vscode.OutputChannel): Promise<GitClient | undefined> {
    const active = vscode.window.activeTextEditor?.document.uri;
    const folder = (active && vscode.workspace.getWorkspaceFolder(active)) ?? vscode.workspace.workspaceFolders?.[0];
    if (!folder || folder.uri.scheme !== 'file') return undefined;
    try {
      return await GitClient.open(folder.uri.fsPath);
    } catch (error) {
      log.appendLine(`Not using Layers here: ${TextUtils.errorMessage(error)}`);
      return undefined;
    }
  }

  private static setState(state: 'noRepo' | 'ready'): Thenable<unknown> {
    return vscode.commands.executeCommand('setContext', 'layers.state', state);
  }
}
