import * as vscode from 'vscode';
import { UNSORTED_KEY } from '../core/model/groups';
import { Span } from '../core/Span';

import { TextUtils } from '../core/TextUtils';

import type { ReviewThread, ThreadMessage } from '../core/model/threads';
import type { FileRow, LayerRow } from '../core/model/rows';
import type { Hunk } from '../core/model/diff';
import type { FileNode, MessageNode, ThreadNode, FolderNode, HunkNode, LayerNode, ProblemNode } from './model/nodes';
import { ReviewRows } from '../core/ReviewRows';
import { RowDecorationProvider } from '../providers/RowDecorationProvider';
import { TreeNodes } from './TreeNodes';
import { StatusStyle } from './StatusStyle';

import { STATUS_LABEL, KIND_LABEL, THREAD_LOOK, SPEAKER } from './model/labels';
export class TreeItemFactory {

  static layerItem(node: LayerNode, row: LayerRow): vscode.TreeItem {
    const item = new vscode.TreeItem(row.name, row.files.length > 0 ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
    item.id = TreeNodes.nodeId(node);
    item.contextValue = row.key === UNSORTED_KEY ? 'unsorted' : 'layer';
    item.iconPath = TreeItemFactory.layerIcon(row);

    const reviewed = row.files.filter((f) => f.reviewed).length;
    const progress = row.files.length === 0 ? 'No changes' : `${reviewed} of ${TextUtils.plural(row.files.length, 'file')} reviewed`;
    const status = ReviewRows.needsFixing(row) ? 'needs-fixing' : row.status;
    const about = status ? STATUS_LABEL[status] : 'Changes that no layer covers yet';
    item.tooltip = `${row.name}\n${about} · ${progress}`;
    return item;
  }

  static folderItem(node: FolderNode): vscode.TreeItem {
    const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.Expanded);
    item.id = TreeNodes.nodeId(node);
    item.contextValue = 'folder';
    item.resourceUri = RowDecorationProvider.rowUri(node.path, 'pending');
    item.iconPath = vscode.ThemeIcon.Folder;
    item.tooltip = node.path;
    return item;
  }

  static fileItem(node: FileNode, row: FileRow): vscode.TreeItem {
    const fixing = ReviewRows.fileNeedsFixing(row);
    const expandable = row.threads.length > 0;
    const state = fixing ? 'needsFixing' : ReviewRows.fileWaitsOnYou(row) ? 'waitsOnYou' : row.reviewed ? 'reviewed' : 'pending';
    const item = new vscode.TreeItem(RowDecorationProvider.rowUri(node.file, state), expandable ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
    item.id = TreeNodes.nodeId(node);
    // "file" / "reviewedFile" pick the inline buttons; the suffix picks the needs-fixing toggle's look.
    item.contextValue = `${row.reviewed ? 'reviewedFile' : 'file'}${row.flagged ? '.flagged' : ''}`;
    const lines = [
      node.file,
      row.reviewed
        ? `${KIND_LABEL[row.kind]} · Reviewed (staged)`
        : `${KIND_LABEL[row.kind]} · ${TextUtils.plural(row.pending.length, 'change')} to review · ${TreeItemFactory.countLines(row.pending)}`,
    ];
    if (row.flagged) lines.push('Needs fixing (flagged)');
    const open = row.threads.filter((t) => t.status === 'open').length;
    const yours = row.threads.length - open;
    if (open > 0) lines.push(`Needs fixing · ${TextUtils.plural(open, 'open thread')}`);
    if (yours > 0) lines.push(`Waiting for you · ${TextUtils.plural(yours, 'answered or fixed thread')}`);
    item.tooltip = lines.join('\n');
    item.command = { command: 'layers.openFile', title: 'Open File in Layer', arguments: [node] };
    return item;
  }

  static threadItem(node: ThreadNode, thread: ReviewThread): vscode.TreeItem {
    const look = THREAD_LOOK[thread.status];
    const first = TreeItemFactory.firstLine(thread.messages[0]?.text) || '(empty review comment)';
    const item = new vscode.TreeItem(first, thread.messages.length > 1 ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
    item.id = TreeNodes.nodeId(node);
    // "thread.open" / "thread.answered" / "thread.fixed" pick the inline buttons.
    item.contextValue = `thread.${thread.status}`;
    item.iconPath = new vscode.ThemeIcon(look.icon, new vscode.ThemeColor(look.color));
    item.tooltip = new vscode.MarkdownString(
      [`**${look.label}** · line ${thread.startLine}`, ...thread.messages.map((m) => `**${SPEAKER[m.marker].name}:** ${m.text}`)].join(
        '\n\n',
      ),
    );
    item.command = { command: 'layers.openThread', title: 'Open Thread', arguments: [node] };
    return item;
  }

  static messageItem(node: MessageNode, message: ThreadMessage): vscode.TreeItem {
    const speaker = SPEAKER[message.marker];
    const item = new vscode.TreeItem(TreeItemFactory.firstLine(message.text) || '(empty)', vscode.TreeItemCollapsibleState.None);
    item.id = TreeNodes.nodeId(node);
    item.contextValue = 'message';
    item.iconPath = new vscode.ThemeIcon(speaker.icon);
    item.tooltip = `${speaker.name}: ${message.text}`;
    const thread: ThreadNode = { kind: 'thread', key: node.key, file: node.file, line: node.line };
    item.command = { command: 'layers.openThread', title: 'Open Thread', arguments: [thread] };
    return item;
  }

  private static firstLine(text: string | undefined): string {
    return text?.split('\n')[0] ?? '';
  }

  static hunkItem(node: HunkNode, hunk: Hunk): vscode.TreeItem {
    const item = new vscode.TreeItem(TreeItemFactory.hunkLabel(hunk), vscode.TreeItemCollapsibleState.None);
    item.id = TreeNodes.nodeId(node);
    item.contextValue = 'hunk';
    const added = hunk.body.filter((line) => line.startsWith('+')).length;
    const removed = hunk.body.filter((line) => line.startsWith('-')).length;
    item.iconPath = new vscode.ThemeIcon(added === 0 ? 'diff-removed' : removed === 0 ? 'diff-added' : 'diff-modified');
    item.tooltip = TreeItemFactory.hunkPreview(hunk, TreeItemFactory.countLines([hunk]));
    item.command = { command: 'layers.openHunk', title: 'Open Change', arguments: [node] };
    return item;
  }

  static problemItem(node: ProblemNode): vscode.TreeItem {
    const item = new vscode.TreeItem(node.message, vscode.TreeItemCollapsibleState.None);
    item.id = TreeNodes.nodeId(node);
    item.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('list.errorForeground'));
    item.tooltip = node.message;
    item.command = { command: 'layers.openLayersFile', title: 'Open .layers.json' };
    return item;
  }

  private static layerIcon(row: LayerRow): vscode.ThemeIcon {
    if (ReviewRows.needsFixing(row)) return StatusStyle.statusIcon('needs-fixing');
    if (ReviewRows.isFullyReviewed(row)) return new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('gitDecoration.addedResourceForeground'));
    return row.status ? StatusStyle.statusIcon(row.status) : new vscode.ThemeIcon('inbox');
  }

  private static hunkLabel(hunk: Hunk): string {
    if (hunk.newLines === 0) return `Removed after line ${hunk.newStart}`;
    const { start, end } = Span.linesChangedBy(hunk);
    return start === end ? `Line ${start}` : `Lines ${start}–${end}`;
  }

  private static countLines(hunks: readonly Hunk[]): string {
    const lines = hunks.flatMap((hunk) => hunk.body);
    const added = lines.filter((line) => line.startsWith('+')).length;
    const removed = lines.filter((line) => line.startsWith('-')).length;
    return [added > 0 ? `+${added}` : '', removed > 0 ? `−${removed}` : ''].filter(Boolean).join(' ');
  }

  private static hunkPreview(hunk: Hunk, counts: string): vscode.MarkdownString {
    const shown = hunk.body.slice(0, 15);
    const more = hunk.body.length > shown.length ? `\n… ${hunk.body.length - shown.length} more` : '';
    return new vscode.MarkdownString(counts).appendCodeblock(shown.join('\n') + more, 'diff');
  }
}
