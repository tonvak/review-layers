import * as vscode from "vscode";

import type { ReviewModel } from "../model/ReviewModel";

import type { FolderEntry, TreeEntry } from "../core/model/fileTree";
import type { ReviewThread } from "../core/model/threads";
import type { Node } from "./model/nodes";
import { FileTree } from "../core/FileTree";
import { TreeItemFactory } from "./TreeItemFactory";
import type { ReviewedFilter } from "./ReviewedFilter";
export class LayerTreeProvider
  implements vscode.TreeDataProvider<Node>, vscode.Disposable
{
  private readonly changed = new vscode.EventEmitter<Node | undefined>();
  private readonly subscription: vscode.Disposable;

  readonly onDidChangeTreeData = this.changed.event;

  constructor(
    private readonly model: ReviewModel,
    private readonly filter: ReviewedFilter,
  ) {
    this.subscription = vscode.Disposable.from(
      model.onDidChange(() => this.changed.fire(undefined)),
      filter.onDidChange(() => this.changed.fire(undefined)),
    );
  }

  getChildren(node?: Node): Node[] {
    if (!node) {
      const layers: Node[] = this.model.rows.map((row) => ({
        kind: "layer",
        key: row.key,
      }));
      const problem = this.model.problem;
      return problem
        ? [{ kind: "problem", message: problem }, ...layers]
        : layers;
    }
    switch (node.kind) {
      case "layer":
        return this.toNodes(node.key, this.treeOf(node.key));
      case "folder":
        return this.toNodes(
          node.key,
          FileTree.findFolder(this.treeOf(node.key), node.path)?.children ?? [],
        );
      case "file": {
        const row = this.model.fileRow(node.key, node.file);
        if (!row) return [];
        return row.threads.map((t) => ({
          kind: "thread",
          key: node.key,
          file: node.file,
          line: t.startLine,
        }));
      }
      case "thread": {
        const thread = this.threadOf(node);
        return (thread?.messages ?? []).map((_, index) => ({
          kind: "message",
          key: node.key,
          file: node.file,
          line: node.line,
          index,
        }));
      }
      default:
        return [];
    }
  }

  getParent(node: Node): Node | undefined {
    switch (node.kind) {
      case "hunk":
      case "thread":
        return { kind: "file", key: node.key, file: node.file };
      case "message":
        return {
          kind: "thread",
          key: node.key,
          file: node.file,
          line: node.line,
        };
      case "file":
        return this.containerOf(node.key, node.file);
      case "folder":
        return this.containerOf(node.key, node.path);
      default:
        return undefined;
    }
  }

  getTreeItem(node: Node): vscode.TreeItem {
    switch (node.kind) {
      case "problem":
        return TreeItemFactory.problemItem(node);
      case "folder":
        return TreeItemFactory.folderItem(node);
      case "layer": {
        const row = this.model.row(node.key);
        return row
          ? TreeItemFactory.layerItem(node, row)
          : new vscode.TreeItem("(gone)");
      }
      case "file": {
        const row = this.model.fileRow(node.key, node.file);
        return row
          ? TreeItemFactory.fileItem(node, row)
          : new vscode.TreeItem("(gone)");
      }
      case "hunk": {
        const hunk = this.model.hunk(node.key, node.file, node.hunkId);
        return hunk
          ? TreeItemFactory.hunkItem(node, hunk)
          : new vscode.TreeItem("(gone)");
      }
      case "thread": {
        const thread = this.threadOf(node);
        return thread
          ? TreeItemFactory.threadItem(node, thread)
          : new vscode.TreeItem("(gone)");
      }
      case "message": {
        const message = this.threadOf(node)?.messages[node.index];
        return message
          ? TreeItemFactory.messageItem(node, message)
          : new vscode.TreeItem("(gone)");
      }
    }
  }

  dispose(): void {
    this.subscription.dispose();
    this.changed.dispose();
  }

  private threadOf(node: {
    key: string;
    file: string;
    line: number;
  }): ReviewThread | undefined {
    return this.model
      .fileRow(node.key, node.file)
      ?.threads.find((t) => t.startLine === node.line);
  }

  private treeOf(key: string): TreeEntry[] {
    const files = (this.model.row(key)?.files ?? []).filter((f) => this.filter.shows(f));
    return FileTree.fileTree(files.map((f) => f.file));
  }

  private containerOf(key: string, path: string): Node {
    const folder = FileTree.parentFolder(this.treeOf(key), path);
    return folder
      ? LayerTreeProvider.folderNode(key, folder)
      : { kind: "layer", key };
  }

  private static folderNode(key: string, folder: FolderEntry): Node {
    return { kind: "folder", key, path: folder.path, name: folder.name };
  }

  private toNodes(key: string, entries: readonly TreeEntry[]): Node[] {
    return entries.map((entry) =>
      entry.kind === "folder"
        ? LayerTreeProvider.folderNode(key, entry)
        : { kind: "file", key, file: entry.path },
    );
  }
}
