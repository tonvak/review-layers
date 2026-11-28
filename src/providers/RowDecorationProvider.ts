import * as vscode from 'vscode';

import type { RowState } from '../views/model/editor';

import { ROW_SCHEME, ROW_DECORATIONS } from '../views/model/editor';
export class RowDecorationProvider implements vscode.FileDecorationProvider {
  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (uri.scheme !== ROW_SCHEME) return undefined;
    return ROW_DECORATIONS[uri.query as RowState];
  }

  static rowUri(path: string, state: RowState): vscode.Uri {
    return vscode.Uri.from({ scheme: ROW_SCHEME, path: `/${path}`, query: state });
  }
}
