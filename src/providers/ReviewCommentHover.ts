import * as vscode from "vscode";
import { LayerDiffView } from "../views/LayerDiffView";

import { ADD_REVIEW_COMMENT_COMMAND } from "../views/model/editor";
export class ReviewCommentHover implements vscode.HoverProvider {
  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    if (!LayerDiffView.isActive(document)) return undefined;
    const args = encodeURIComponent(JSON.stringify([{ uri: document.uri.toString(), lineNumber: position.line + 1 }]));
    const link = new vscode.MarkdownString(`[$(comment) Add review comment](command:${ADD_REVIEW_COMMENT_COMMAND}?${args})`, true);
    link.isTrusted = { enabledCommands: [ADD_REVIEW_COMMENT_COMMAND] };
    return new vscode.Hover(link);
  }
}
