import * as vscode from "vscode";

import type { Marker, ReviewThread } from "../core/model/threads";
import type { LineTarget } from "../views/model/editor";

import { ThreadParser } from "../core/ThreadParser";
import { CommentSyntaxLookup } from "../language/CommentSyntaxLookup";
export class ReviewCommentCommand {
  static async addReviewComment(target?: LineTarget): Promise<void> {
    const where = await ReviewCommentCommand.resolve(target);
    if (!where) {
      void vscode.window.showInformationMessage("Layers: put the cursor in a file first.");
      return;
    }
    await ReviewCommentCommand.insertReviewComment(where.document, where.line);
  }

  static insertReviewComment(document: vscode.TextDocument, line: number, text = ""): Promise<boolean> {
    return ReviewCommentCommand.insertMessage(document, { before: line, indentOf: line }, "REVIEW", text);
  }

  static replyToThread(document: vscode.TextDocument, thread: ReviewThread, text = ""): Promise<boolean> {
    return ReviewCommentCommand.insertMessage(document, { before: thread.endLine, indentOf: thread.startLine - 1 }, "REVIEW", text);
  }

  static resolveThread(document: vscode.TextDocument, thread: ReviewThread): Promise<boolean> {
    return ReviewCommentCommand.resolveThreads(document, [thread]);
  }

  static async resolveThreads(document: vscode.TextDocument, threads: readonly ReviewThread[]): Promise<boolean> {
    if (threads.length === 0) return true;
    const edit = new vscode.WorkspaceEdit();
    for (const thread of threads) {
      const start = new vscode.Position(thread.startLine - 1, 0);
      const end =
        thread.endLine < document.lineCount
          ? new vscode.Position(thread.endLine, 0)
          : document.lineAt(document.lineCount - 1).range.end;
      edit.delete(document.uri, new vscode.Range(start, end));
    }
    return (await vscode.workspace.applyEdit(edit)) && document.save();
  }

  private static async insertMessage(
    document: vscode.TextDocument,
    { before, indentOf }: { before: number; indentOf: number },
    marker: Marker,
    text: string,
  ): Promise<boolean> {
    const model = document.lineAt(Math.min(indentOf, document.lineCount - 1));
    const indent = model.text.slice(0, model.firstNonWhitespaceCharacterIndex);
    const comment = `${indent}${ThreadParser.formatMessage(await CommentSyntaxLookup.commentSyntaxFor(document.languageId), marker, text)}`;
    const eol = document.eol === vscode.EndOfLine.CRLF ? "\r\n" : "\n";

    const edit = new vscode.WorkspaceEdit();
    if (before < document.lineCount) {
      edit.insert(document.uri, new vscode.Position(before, 0), `${comment}${eol}`);
    } else {
      edit.insert(document.uri, document.lineAt(document.lineCount - 1).range.end, `${eol}${comment}`);
    }
    if (!(await vscode.workspace.applyEdit(edit))) return false;
    if (text.trim() === "") ReviewCommentCommand.placeCursorAfterMarker(document, Math.min(before, document.lineCount - 1), marker);
    return true;
  }

  private static placeCursorAfterMarker(document: vscode.TextDocument, line: number, marker: Marker): void {
    const editor = ReviewCommentCommand.editorShowing(document.uri);
    if (!editor) return;
    const text = document.lineAt(line).text;
    const at = text.indexOf(`${marker}:`) + marker.length + 2;
    const cursor = new vscode.Position(line, Math.min(at, text.length));
    editor.selection = new vscode.Selection(cursor, cursor);
    editor.revealRange(new vscode.Range(cursor, cursor));
  }

  private static async resolve(target?: LineTarget): Promise<{ document: vscode.TextDocument; line: number } | undefined> {
    if (target?.uri && target.lineNumber) {
      const uri = typeof target.uri === "string" ? vscode.Uri.parse(target.uri) : target.uri;
      const document = ReviewCommentCommand.editorShowing(uri)?.document ?? (await vscode.workspace.openTextDocument(uri));
      return { document, line: Math.min(target.lineNumber - 1, document.lineCount - 1) };
    }
    const editor = vscode.window.activeTextEditor;
    return editor && { document: editor.document, line: editor.selection.active.line };
  }

  private static editorShowing(uri: vscode.Uri): vscode.TextEditor | undefined {
    const same = (e: vscode.TextEditor) => e.document.uri.toString() === uri.toString();
    const active = vscode.window.activeTextEditor;
    return active && same(active) ? active : vscode.window.visibleTextEditors.find(same);
  }
}
