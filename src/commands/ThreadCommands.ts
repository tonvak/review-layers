import * as vscode from "vscode";

import type { CommandContext } from "./context";

import type { ReviewThread } from "../core/model/threads";
import type { ThreadNode } from "../views/model/nodes";

import { ThreadParser } from "../core/ThreadParser";
import { Paths } from "../util/Paths";
import { ReviewCommentCommand } from "./ReviewCommentCommand";
export class ThreadCommands {
  static async replyFromTree(ctx: CommandContext, node?: ThreadNode): Promise<void> {
    const found = node && (await ThreadCommands.findThread(ctx, node));
    if (!found) return;
    await ctx.navigator.openThread(node);
    await ReviewCommentCommand.replyToThread(found.document, found.thread);
  }

  static async resolveFromTree(ctx: CommandContext, node?: ThreadNode): Promise<void> {
    const found = node && (await ThreadCommands.findThread(ctx, node));
    if (found) await ReviewCommentCommand.resolveThread(found.document, found.thread);
  }

  private static async findThread(
    { model }: CommandContext,
    node: ThreadNode,
  ): Promise<{ document: vscode.TextDocument; thread: ReviewThread } | undefined> {
    const document = await vscode.workspace.openTextDocument(vscode.Uri.file(Paths.toFsPath(model.root, node.file)));
    const thread = ThreadParser.parse(document.getText()).find((t) => t.startLine === node.line);
    if (!thread) void vscode.window.showInformationMessage("Layers: that thread has changed. Refresh and try again.");
    return thread && { document, thread };
  }
}
