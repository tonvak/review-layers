import * as vscode from "vscode";
import type { ReviewModel } from "../model/ReviewModel";

import { BASE_SCHEME, BASE_LAYER_QUERY_KEY, BASE_EMPTY_QUERY_KEY } from "../views/model/editor";
export class BaseContentProvider
  implements vscode.TextDocumentContentProvider, vscode.Disposable
{

  static leftSideOfLayerDiff(file: string, layerKey: string): vscode.Uri {
    return BaseContentProvider.uri(file, {
      [BASE_LAYER_QUERY_KEY]: layerKey,
    });
  }

  static emptyDocument(file: string): vscode.Uri {
    return BaseContentProvider.uri(file, {
      [BASE_EMPTY_QUERY_KEY]: "1",
    });
  }

  private readonly changed = new vscode.EventEmitter<vscode.Uri>();
  private readonly subscription: vscode.Disposable;

  readonly onDidChange = this.changed.event;

  constructor(private readonly model: ReviewModel) {
    this.subscription = model.onDidChange(() => this.refreshOpenLeftSides());
  }

  provideTextDocumentContent(uri: vscode.Uri): Promise<string> | string {
    const query = new URLSearchParams(uri.query);
    if (query.has(BASE_EMPTY_QUERY_KEY)) return "";
    const layerKey = query.get(BASE_LAYER_QUERY_KEY) ?? "";
    const file = uri.path.slice(1);
    return this.model.baseContent(layerKey, file);
  }

  dispose(): void {
    this.subscription.dispose();
    this.changed.dispose();
  }

  private refreshOpenLeftSides(): void {
    for (const document of vscode.workspace.textDocuments) {
      if (document.uri.scheme === BASE_SCHEME)
        this.changed.fire(document.uri);
    }
  }

  private static uri(file: string, query: Record<string, string>): vscode.Uri {
    return vscode.Uri.from({
      scheme: BASE_SCHEME,
      path: `/${file}`,
      query: new URLSearchParams(query).toString(),
    });
  }
}
