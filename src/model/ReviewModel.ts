import { promises as fs } from "node:fs";
import * as vscode from "vscode";
import { DiffParser } from "../core/DiffParser";
import { HunkApplier } from "../core/HunkApplier";
import { LayerManager } from "../core/LayerManager";
import type { FileDiff, FileMode, Hunk } from "../core/model/diff";
import {
  UNSORTED_KEY,
  type Assignment,
  type FileGroup,
  type LayerGroup,
} from "../core/model/groups";
import type { Layer } from "../core/model/layers";
import type { FileRow, LayerRow } from "../core/model/rows";
import type { ReviewThread } from "../core/model/threads";
import { ReviewRows } from "../core/ReviewRows";
import { TextUtils } from "../core/TextUtils";
import { ThreadParser } from "../core/ThreadParser";
import { UntrackedFile } from "../core/UntrackedFile";
import type { GitClient } from "../git/GitClient";
import type { LayerStore } from "../store/LayerStore";
import { Paths } from "../util/Paths";

import { MAX_UNTRACKED_FILES, MAX_UNTRACKED_BYTES } from "../core/model/diff";
import { LAYERS_FILE_NAME } from "../core/model/layers";
export class ReviewModel implements vscode.Disposable {
  private unstagedDiffs: FileDiff[] = [];
  private diffsSinceLastCommit: FileDiff[] = [];
  private untrackedFiles: UntrackedFile[] = [];
  private threadsByFile = new Map<string, ReviewThread[]>();
  private loadError: string | undefined;

  private pendingFiles: FileDiff[] = [];
  private allFiles: FileDiff[] = [];
  private unstagedByLayer: Assignment = LayerManager.of([]).assign([]);
  private allByLayer: Assignment = LayerManager.of([]).assign([]);
  private layerRows: LayerRow[] = [];

  private reloadInProgress: Promise<void> | undefined;
  private reloadAgain = false;

  private readonly changed = new vscode.EventEmitter<void>();
  private readonly disposables: vscode.Disposable[] = [this.changed];
  readonly onDidChange = this.changed.event;

  constructor(
    private readonly git: GitClient,
    private readonly store: LayerStore,
    private readonly log: vscode.OutputChannel,
  ) {
    this.disposables.push(store.onDidChange(() => this.regroupByLayer()));
  }

  get root(): string {
    return this.git.root;
  }

  get fileDiffs(): readonly FileDiff[] {
    return this.pendingFiles;
  }

  get rows(): readonly LayerRow[] {
    return this.layerRows;
  }

  get problem(): string | undefined {
    return this.store.whyFileIsInvalid ?? this.loadError;
  }

  row(key: string): LayerRow | undefined {
    return this.layerRows.find((row) => row.key === key);
  }

  fileRow(key: string, file: string): FileRow | undefined {
    return this.row(key)?.files.find((f) => f.file === file);
  }

  group(key: string): LayerGroup | undefined {
    if (key === UNSORTED_KEY) return this.unstagedByLayer.unsorted;
    return this.unstagedByLayer.layers.find((group) => group.key === key);
  }

  fileGroup(key: string, file: string): FileGroup | undefined {
    return this.group(key)?.files.find((f) => f.file === file);
  }

  hunk(key: string, file: string, hunkId: string): Hunk | undefined {
    return this.fileGroup(key, file)?.hunks.find((h) => h.id === hunkId);
  }

  groupKeyOf(hunk: Hunk): string {
    return this.unstagedByLayer.keyOfHunkId.get(hunk.id) ?? UNSORTED_KEY;
  }

  refresh(): Promise<void> {
    if (this.reloadInProgress) {
      this.reloadAgain = true;
      return this.reloadInProgress;
    }
    this.reloadInProgress = this.reloadUntilSettled().finally(() => {
      this.reloadInProgress = undefined;
    });
    return this.reloadInProgress;
  }

  // Left side of a layer diff: the last commit plus every *other* layer's changes,
  // so comparing it with the real file shows only this layer's changes.
  async baseContent(key: string, file: string): Promise<string> {
    const diff = this.allFiles.find((f) => f.file === file);
    const isNew = diff?.kind === "untracked" || diff?.kind === "added";
    const lastCommitted = isNew
      ? ""
      : await this.git.lastCommittedContentOrEmpty(file);
    const otherLayersHunks = (diff?.hunks ?? []).filter(
      (hunk) => this.allKeyOf(hunk) !== key,
    );
    return HunkApplier.applyHunks(lastCommitted, otherLayersHunks);
  }

  dispose(): void {
    vscode.Disposable.from(...this.disposables).dispose();
  }

  private async reloadUntilSettled(): Promise<void> {
    do {
      this.reloadAgain = false;
      await this.reloadFromGit();
    } while (this.reloadAgain);
  }

  private async reloadFromGit(): Promise<void> {
    try {
      const [unstaged, sinceLastCommit, untracked] = await Promise.all([
        this.git.unstagedDiff(),
        this.git.diffSinceLastCommit(),
        this.git.untrackedFiles(),
      ]);
      this.unstagedDiffs = ReviewModel.withoutLayersFile(
        DiffParser.parse(unstaged),
      );
      this.diffsSinceLastCommit = ReviewModel.withoutLayersFile(
        DiffParser.parse(sinceLastCommit),
      );
      this.untrackedFiles = await this.readUntrackedFiles(
        untracked.filter((f) => f !== LAYERS_FILE_NAME),
      );
      this.threadsByFile = await this.readThreads();
      this.loadError = undefined;
    } catch (error) {
      this.loadError = `Could not read changes from git: ${TextUtils.errorMessage(error)}`;
      this.log.appendLine(this.loadError);
    }
    this.regroupByLayer();
  }

  private regroupByLayer(): void {
    const layers = this.store.layers;
    const untracked = this.untrackedFiles.flatMap(
      (file) => file.toDiff(layers) ?? [],
    );
    this.pendingFiles = ReviewModel.sortedByPath([
      ...this.unstagedDiffs,
      ...untracked,
    ]);
    this.allFiles = ReviewModel.sortedByPath([
      ...this.diffsSinceLastCommit,
      ...untracked,
    ]);
    this.unstagedByLayer = LayerManager.of(layers).assign(this.pendingFiles);
    this.allByLayer = LayerManager.of(layers).assign(this.allFiles);
    this.layerRows = ReviewRows.buildRows(
      this.allByLayer,
      this.unstagedByLayer,
      (key, file) => ({
        threads: this.threadsOwnedBy(layers, key, file),
        flagged: ReviewModel.isFlaggedByHand(layers, key, file),
      }),
    );
    this.changed.fire();
  }

  // A thread belongs to the layer that owns its first line.
  private threadsOwnedBy(
    layers: readonly Layer[],
    key: string,
    file: string,
  ): ReviewThread[] {
    const owner = LayerManager.of(layers);
    return (this.threadsByFile.get(file) ?? []).filter(
      (thread) => owner.ownerOfLine(file, thread.startLine) === key,
    );
  }

  private allKeyOf(hunk: Hunk): string {
    return this.allByLayer.keyOfHunkId.get(hunk.id) ?? UNSORTED_KEY;
  }

  private async readThreads(): Promise<Map<string, ReviewThread[]>> {
    const changedFiles = this.diffsSinceLastCommit
      .filter((f) => f.kind !== "deleted")
      .map((f) => f.file);
    const files = [
      ...new Set([...changedFiles, ...this.untrackedFiles.map((f) => f.file)]),
    ];
    const entries = await Promise.all(
      files.map(
        async (file): Promise<[string, ReviewThread[]]> => [
          file,
          ThreadParser.parse(await this.readTrackedOrNew(file)),
        ],
      ),
    );
    return new Map(entries.filter(([, threads]) => threads.length > 0));
  }

  private async readTrackedOrNew(file: string): Promise<string> {
    const untracked = this.untrackedFiles.find((f) => f.file === file);
    if (untracked) return untracked.content;
    return fs.readFile(Paths.toFsPath(this.root, file), "utf8").catch(() => "");
  }

  private async readUntrackedFiles(files: string[]): Promise<UntrackedFile[]> {
    if (files.length > MAX_UNTRACKED_FILES) {
      this.log.appendLine(
        `Showing the first ${MAX_UNTRACKED_FILES} of ${files.length} new files.`,
      );
    }
    const read = await Promise.all(
      files
        .slice(0, MAX_UNTRACKED_FILES)
        .map((file) => this.readUntrackedFile(file)),
    );
    return read.filter((file): file is UntrackedFile => file !== undefined);
  }

  private async readUntrackedFile(
    file: string,
  ): Promise<UntrackedFile | undefined> {
    try {
      const fsPath = Paths.toFsPath(this.root, file);
      const stat = await fs.stat(fsPath);
      if (!stat.isFile() || stat.size > MAX_UNTRACKED_BYTES) return undefined;
      const bytes = await fs.readFile(fsPath);
      if (ReviewModel.looksBinary(bytes)) return undefined;
      return new UntrackedFile(
        file,
        bytes.toString("utf8"),
        ReviewModel.modeOf(stat.mode),
      );
    } catch {
      return undefined;
    }
  }

  private static withoutLayersFile(diffs: FileDiff[]): FileDiff[] {
    return diffs.filter((f) => f.file !== LAYERS_FILE_NAME);
  }

  private static sortedByPath(diffs: FileDiff[]): FileDiff[] {
    return diffs.sort((a, b) => a.file.localeCompare(b.file));
  }

  private static isFlaggedByHand(
    layers: readonly Layer[],
    key: string,
    file: string,
  ): boolean {
    return (
      layers.find((layer) => layer.name === key)?.needsFixing?.includes(file) ??
      false
    );
  }

  private static looksBinary(bytes: Buffer): boolean {
    return bytes.subarray(0, 8000).includes(0);
  }

  private static modeOf(statMode: number): FileMode {
    const executable = process.platform !== "win32" && (statMode & 0o111) !== 0;
    return executable ? "100755" : "100644";
  }
}
