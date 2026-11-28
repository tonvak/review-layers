import * as path from 'node:path';
import * as vscode from 'vscode';

import { Debouncer } from '../util/Debouncer';
import { Paths } from '../util/Paths';
import { LAYERS_FILE_NAME } from '../core/model/layers';
export class RefreshTriggers {
  static watchForChanges(root: string, refresh: () => void): vscode.Disposable {
    const refreshSoon = new Debouncer(refresh, 300);
    const refreshLater = () => refreshSoon.run();

    const onFileEvent = (uri: vscode.Uri) => {
      const file = Paths.toRepoPath(root, uri.fsPath);
      if (file === undefined || file === LAYERS_FILE_NAME) return;
      if (file.startsWith('.git/') && file !== '.git/index') return;
      refreshSoon.run();
    };

    const files = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(root), '**/*'));
    const index = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(vscode.Uri.file(path.join(root, '.git')), 'index'),
    );

    return vscode.Disposable.from(
      files,
      index,
      files.onDidCreate(onFileEvent),
      files.onDidChange(onFileEvent),
      files.onDidDelete(onFileEvent),
      index.onDidCreate(refreshLater),
      index.onDidChange(refreshLater),
      vscode.window.onDidChangeWindowState((state) => state.focused && refreshSoon.run()),
      { dispose: () => refreshSoon.cancel() },
    );
  }
}
