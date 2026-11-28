import * as vscode from 'vscode';
import { TextUtils } from '../core/TextUtils';

import type { CommandContext } from './context';

import { LayerDiffView } from '../views/LayerDiffView';

import { Stager } from './Stager';

import type { FileNode, HunkNode, LayerNode, Node, ThreadNode } from '../views/model/nodes';
import type { LineTarget } from '../views/model/editor';

import { ReviewCommentCommand } from './ReviewCommentCommand';
import { ThreadCommands } from './ThreadCommands';
import { FileCommands } from './FileCommands';
import { LayerCommands } from './LayerCommands';
import { MoveToLayer } from './MoveToLayer';
export class CommandRegistry {
  static registerCommands(ctx: CommandContext): vscode.Disposable {
    const stager = new Stager(ctx);
    return vscode.Disposable.from(
      CommandRegistry.register('layers.refresh', () => ctx.model.refresh()),
      CommandRegistry.register('layers.hideReviewed', () => ctx.reviewedFilter.setHiding(true)),
      CommandRegistry.register('layers.showReviewed', () => ctx.reviewedFilter.setHiding(false)),
      CommandRegistry.register('layers.openFile', (node: FileNode) => ctx.navigator.openFile(node)),
      CommandRegistry.register('layers.openHunk', (node: HunkNode) => ctx.navigator.openHunk(node)),
      CommandRegistry.register('layers.openThread', (node: ThreadNode) => ctx.navigator.openThread(node)),
      CommandRegistry.register('layers.replyToThread', (node?: ThreadNode) => ThreadCommands.replyFromTree(ctx, node)),
      CommandRegistry.register('layers.resolveThread', (node?: ThreadNode) => ThreadCommands.resolveFromTree(ctx, node)),
      CommandRegistry.register('layers.resolveCommentThread', (thread: vscode.CommentThread) => ctx.reviewComments.resolveThreadInCode(thread)),
      CommandRegistry.register('layers.addReviewComment', (target?: LineTarget) => ReviewCommentCommand.addReviewComment(target)),
      CommandRegistry.register('layers.submitReviewComment', (reply: vscode.CommentReply) => ctx.reviewComments.writeReplyOrNewComment(reply)),
      CommandRegistry.register('layers.cancelReviewComment', (reply: vscode.CommentReply) => ctx.reviewComments.discardNewCommentBox(reply.thread)),
      CommandRegistry.register('layers.diffSideBySide', () => LayerDiffView.setSideBySide(true)),
      CommandRegistry.register('layers.diffInline', () => LayerDiffView.setSideBySide(false)),
      CommandRegistry.register('layers.nextChange', () => ctx.navigator.step(1)),
      CommandRegistry.register('layers.previousChange', () => ctx.navigator.step(-1)),
      CommandRegistry.register('layers.stageLayer', (node?: LayerNode) => stager.stageLayer(node)),
      CommandRegistry.register('layers.markReviewed', (node?: Node, selected?: Node[]) => stager.markReviewed(node, selected)),
      CommandRegistry.register('layers.toggleNeedsFixing', (node?: LayerNode) => LayerCommands.toggleNeedsFixing(ctx, node)),
      CommandRegistry.register('layers.toggleFileNeedsFixing', (node?: FileNode) => LayerCommands.toggleFileNeedsFixing(ctx, node)),
      CommandRegistry.register('layers.newLayer', () => LayerCommands.newLayer(ctx)),
      CommandRegistry.register('layers.renameLayer', (node?: LayerNode) => LayerCommands.renameLayer(ctx, node)),
      CommandRegistry.register('layers.deleteLayer', (node?: LayerNode) => LayerCommands.deleteLayer(ctx, node)),
      CommandRegistry.register('layers.moveToLayer', (node?: Node, selected?: Node[]) => MoveToLayer.moveToLayer(ctx, node, selected)),
      CommandRegistry.register('layers.copyAgentPrompt', () => FileCommands.copyAgentPrompt()),
      CommandRegistry.register('layers.copyReviewInstructions', () => FileCommands.copyReviewInstructions()),
      CommandRegistry.register('layers.openLayersFile', () => FileCommands.openLayersFile(ctx)),
    );
  }

  private static register<Args extends unknown[]>(id: string, run: (...args: Args) => unknown): vscode.Disposable {
    return vscode.commands.registerCommand(id, async (...args: Args) => {
      try {
        await run(...args);
      } catch (error) {
        void vscode.window.showErrorMessage(`Layers: ${TextUtils.errorMessage(error)}`);
      }
    });
  }
}
