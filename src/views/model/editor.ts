import * as vscode from "vscode";
import type { ReviewThread } from "../../core/model/threads";
import type { Debouncer } from "../../util/Debouncer";

export type RowState = 'pending' | 'reviewed' | 'needsFixing' | 'waitsOnYou';;

export interface LineTarget {
  uri?: vscode.Uri | string;
  lineNumber?: number;
}

export interface FileThreads {
  signature: string;
  widgets: Map<vscode.CommentThread, ReviewThread>;
}

export interface PendingFile {
  lines: Set<number>;
  check: Debouncer;
}

export const BASE_SCHEME = "layers-base";

export const BASE_LAYER_QUERY_KEY = "layer";

export const BASE_EMPTY_QUERY_KEY = "empty";

export const ROW_SCHEME = 'layers-row';

export const ROW_DECORATIONS: Partial<Record<RowState, vscode.FileDecoration>> = {
  reviewed: new vscode.FileDecoration('✓', 'Reviewed (staged)', new vscode.ThemeColor('gitDecoration.addedResourceForeground')),
  needsFixing: new vscode.FileDecoration('!', 'Needs fixing: a review thread is waiting for the agent', new vscode.ThemeColor('list.warningForeground')),
  waitsOnYou: new vscode.FileDecoration('●', 'Waiting for you: the agent answered or fixed something', new vscode.ThemeColor('charts.blue')),
};

export const ADD_REVIEW_COMMENT_COMMAND = "layers.addReviewComment";

export const AUTO_SAVE_DELAY_MS = 800;

export const AUTO_SAVE_SETTING = "autoSaveReviewComments";

export const IN_LAYER_DIFF_CONTEXT_KEY = "layers.inLayerDiff";

export const NEW_LAYER_PICK = Symbol('new layer');

export const HIDE_REVIEWED_STATE_KEY = "layers.hideReviewed";

export const HIDE_REVIEWED_CONTEXT_KEY = "layers.hideReviewed";
