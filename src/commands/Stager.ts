import * as vscode from "vscode";

import { TextUtils } from "../core/TextUtils";

import type { CommandContext } from "./context";

import type { Hunk } from "../core/model/diff";
import type { LayerNode, Node } from "../views/model/nodes";

import { PatchBuilder } from "../core/PatchBuilder";
import { Paths } from "../util/Paths";
import { Pickers } from "./Pickers";
import { Selection } from "./Selection";
import { ReviewCommentCommand } from "./ReviewCommentCommand";
import { ThreadParser } from "../core/ThreadParser";
export class Stager {
  constructor(private readonly ctx: CommandContext) {}

  async markReviewed(node?: Node, selected?: readonly Node[]): Promise<void> {
    const nodes = Selection.selectedNodes(node, selected).filter(
      (n) => n.kind === "file" || n.kind === "folder",
    );
    const parts = new Set(
      Selection.hunksOf(this.ctx.model, nodes).map((hunk) => this.part(hunk)),
    );
    if (parts.size === 0) {
      void vscode.window.showInformationMessage(
        "Layers: select a file in the Layers view first.",
      );
      return;
    }
    const files = [...parts].map((p) => p.slice(p.indexOf("\n") + 1));
    if (!(await this.resolveThreadsOf([...parts]))) return;
    await this.stage(
      files,
      (hunk) => parts.has(this.part(hunk)),
      `${TextUtils.plural(new Set(files).size, "file")} reviewed`,
    );
  }

  async stageLayer(node?: LayerNode): Promise<void> {
    const { model } = this.ctx;
    const key =
      node?.key ??
      (await Pickers.pickLayer(model, "Stage which layer?", {
        includeUnsorted: true,
      }));
    if (key === undefined) return;
    const files = (model.group(key)?.files ?? []).map((f) => f.file);
    const name = model.group(key)?.name ?? key;
    await this.stage(
      files,
      (hunk) => model.groupKeyOf(hunk) === key,
      `Staged ${name}`,
    );
  }

  private part(hunk: Hunk): string {
    return `${this.ctx.model.groupKeyOf(hunk)}\n${hunk.file}`;
  }

  private async resolveThreadsOf(parts: readonly string[]): Promise<boolean> {
    const targets = parts.map((p) => {
      const [key = "", file = ""] = p.split("\n");
      return { file, threads: this.ctx.model.fileRow(key, file)?.threads ?? [] };
    });
    const open = targets.flatMap((t) => t.threads).filter((t) => t.status === "open").length;
    if (open > 0) {
      const choice = await vscode.window.showWarningMessage(
        `${TextUtils.plural(open, "review thread")} still ${open === 1 ? "waits" : "wait"} for the agent. Resolve and mark reviewed anyway?`,
        { modal: true, detail: "Marking reviewed removes the file's review threads from the code." },
        "Resolve and Mark Reviewed",
      );
      if (choice !== "Resolve and Mark Reviewed") return false;
    }
    for (const { file, threads } of targets) {
      if (threads.length === 0) continue;
      const uri = vscode.Uri.file(Paths.toFsPath(this.ctx.model.root, file));
      const document = await vscode.workspace.openTextDocument(uri);
      const wanted = new Set(threads.map((t) => t.startLine));
      const current = ThreadParser.parse(document.getText()).filter((t) => wanted.has(t.startLine));
      if (!(await ReviewCommentCommand.resolveThreads(document, current))) return false;
    }
    return true;
  }

  private async stage(
    files: readonly string[],
    include: (hunk: Hunk) => boolean,
    done: string,
  ): Promise<void> {
    if (!(await this.saveFiles(files))) return;

    // Git stages what is on disk, so read the latest changes before building the patch.
    await this.ctx.model.refresh();
    const patch = PatchBuilder.buildPatch(this.ctx.model.fileDiffs, include);
    if (patch === "") {
      void vscode.window.showInformationMessage(
        "Layers: nothing left to stage here.",
      );
      return;
    }
    await this.ctx.git.stagePatch(patch);
    await this.ctx.model.refresh();
    vscode.window.setStatusBarMessage(`$(check) ${done}`, 4000);
  }

  private async saveFiles(files: readonly string[]): Promise<boolean> {
    const wanted = new Set(files);
    const dirty = vscode.workspace.textDocuments.filter((document) => {
      const file =
        document.uri.scheme === "file"
          ? Paths.toRepoPath(this.ctx.model.root, document.uri.fsPath)
          : undefined;
      return document.isDirty && file !== undefined && wanted.has(file);
    });
    if (dirty.length === 0) return true;

    const choice = await vscode.window.showWarningMessage(
      `${TextUtils.plural(dirty.length, "file")} ${dirty.length === 1 ? "has" : "have"} unsaved changes. Save before staging?`,
      { modal: true },
      "Save and Stage",
    );
    if (choice !== "Save and Stage") return false;
    for (const document of dirty) await document.save();
    return true;
  }
}
