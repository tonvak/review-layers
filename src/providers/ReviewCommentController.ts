import * as vscode from "vscode";
import { ReviewCommentCommand } from "../commands/ReviewCommentCommand";
import type { ReviewThread } from "../core/model/threads";
import { ThreadParser } from "../core/ThreadParser";
import { Debouncer } from "../util/Debouncer";
import { Paths } from "../util/Paths";
import type { FileThreads } from "../views/model/editor";

import { COMMENT_AUTHOR, THREAD_WIDGET_LABEL } from "../views/model/labels";
export class ReviewCommentController implements vscode.Disposable {
  private readonly controller = vscode.comments.createCommentController(
    "layers.review",
    "Layers review",
  );
  private readonly widgetsByFile = new Map<string, FileThreads>();
  private readonly rebuildTimers = new Map<string, Debouncer>();
  private readonly disposables: vscode.Disposable[] = [this.controller];

  constructor(private readonly root: string) {
    this.controller.options = {
      prompt: "Add review comment",
      placeHolder: "Ctrl+Enter to write it in the code (or type it here first)",
    };
    this.controller.commentingRangeProvider = {
      provideCommentingRanges: (document) =>
        this.isRepoFile(document)
          ? [new vscode.Range(0, 0, Math.max(document.lineCount - 1, 0), 0)]
          : [],
    };
    this.disposables.push(
      vscode.workspace.onDidOpenTextDocument((d) =>
        this.rebuildWidgetsIfThreadsChanged(d),
      ),
      vscode.workspace.onDidChangeTextDocument((e) =>
        this.rebuildWidgetsShortly(e.document),
      ),
      vscode.workspace.onDidCloseTextDocument((d) => this.removeWidgets(d.uri)),
    );
    vscode.workspace.textDocuments.forEach((d) =>
      this.rebuildWidgetsIfThreadsChanged(d),
    );
  }

  async writeReplyOrNewComment({
    thread,
    text,
  }: vscode.CommentReply): Promise<void> {
    const document = await vscode.workspace.openTextDocument(thread.uri);
    const existing = this.threadBehind(thread);
    if (existing) {
      await ReviewCommentCommand.replyToThread(document, existing, text);
    } else {
      const line = thread.range.start.line;
      thread.dispose();
      await ReviewCommentCommand.insertReviewComment(document, line, text);
    }
    if (text.trim() === "")
      await vscode.commands.executeCommand(
        "workbench.action.focusActiveEditorGroup",
      );
  }

  // Only a new "+" box can be thrown away; threads from the code stay until resolved.
  discardNewCommentBox(thread: vscode.CommentThread): void {
    if (!this.threadBehind(thread)) thread.dispose();
  }

  async resolveThreadInCode(thread: vscode.CommentThread): Promise<void> {
    const existing = this.threadBehind(thread);
    if (existing)
      await ReviewCommentCommand.resolveThread(
        await vscode.workspace.openTextDocument(thread.uri),
        existing,
      );
  }

  dispose(): void {
    this.rebuildTimers.forEach((timer) => timer.cancel());
    this.widgetsByFile.forEach((_, uri) =>
      this.removeWidgets(vscode.Uri.parse(uri)),
    );
    vscode.Disposable.from(...this.disposables).dispose();
  }

  private rebuildWidgetsShortly(document: vscode.TextDocument): void {
    const key = document.uri.toString();
    let timer = this.rebuildTimers.get(key);
    if (!timer) {
      timer = new Debouncer(
        () => this.rebuildWidgetsIfThreadsChanged(document),
        300,
      );
      this.rebuildTimers.set(key, timer);
    }
    timer.run();
  }

  private rebuildWidgetsIfThreadsChanged(document: vscode.TextDocument): void {
    if (!this.isRepoFile(document)) return;
    const key = document.uri.toString();
    const threads = ThreadParser.parse(document.getText());
    const signature = JSON.stringify(threads);
    if (this.widgetsByFile.get(key)?.signature === signature) return;

    this.removeWidgets(document.uri);
    const widgets = new Map<vscode.CommentThread, ReviewThread>();
    for (const thread of threads)
      widgets.set(this.createWidget(document.uri, thread), thread);
    this.widgetsByFile.set(key, { signature, widgets });
  }

  private createWidget(
    uri: vscode.Uri,
    thread: ReviewThread,
  ): vscode.CommentThread {
    const range = new vscode.Range(
      thread.startLine - 1,
      0,
      thread.endLine - 1,
      0,
    );
    const comments: vscode.Comment[] = thread.messages.map((message) => ({
      body: message.text || "(empty)",
      mode: vscode.CommentMode.Preview,
      author: { name: COMMENT_AUTHOR[message.marker] },
    }));
    const widget = this.controller.createCommentThread(uri, range, comments);
    widget.label = THREAD_WIDGET_LABEL[thread.status];
    widget.contextValue = thread.status;
    widget.canReply = true;
    widget.collapsibleState = vscode.CommentThreadCollapsibleState.Collapsed;
    return widget;
  }

  private removeWidgets(uri: vscode.Uri): void {
    const key = uri.toString();
    this.widgetsByFile
      .get(key)
      ?.widgets.forEach((_, widget) => widget.dispose());
    this.widgetsByFile.delete(key);
  }

  private threadBehind(widget: vscode.CommentThread): ReviewThread | undefined {
    return this.widgetsByFile.get(widget.uri.toString())?.widgets.get(widget);
  }

  private isRepoFile(document: vscode.TextDocument): boolean {
    return (
      document.uri.scheme === "file" &&
      Paths.toRepoPath(this.root, document.uri.fsPath) !== undefined
    );
  }
}
