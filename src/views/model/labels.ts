import * as vscode from "vscode";
import type { FileKind } from "../../core/model/diff";
import type { Status } from "../../core/model/layers";
import type { ReviewThread, ThreadMessage } from "../../core/model/threads";

export const COMMENT_AUTHOR: Record<ThreadMessage["marker"], string> = {
  REVIEW: "You",
  ANSWER: "Agent",
  FIX: "Agent · fix",
};

export const THREAD_WIDGET_LABEL: Record<ReviewThread["status"], string> = {
  open: "Waiting for the agent",
  answered: "Answered: reply or resolve",
  fixed: "Fixed: confirm and resolve, or reply",
};

export const STATUS_LABEL: Record<Status, string> = {
  unreviewed: 'Unreviewed',
  'needs-fixing': 'Needs fixing',
};

export const STATUS_CODICON: Record<Status, string> = {
  unreviewed: 'circle-large-outline',
  'needs-fixing': 'wrench',
};

export const STATUS_COLOR: Record<Status, vscode.ThemeColor | undefined> = {
  unreviewed: undefined,
  'needs-fixing': new vscode.ThemeColor('list.warningForeground'),
};

export const KIND_LABEL: Record<FileKind, string> = {
  modified: 'Modified',
  added: 'New file',
  untracked: 'New file',
  deleted: 'Deleted',
};

export const THREAD_LOOK: Record<ReviewThread['status'], { icon: string; color: string; label: string }> = {
  open: { icon: 'comment', color: 'list.warningForeground', label: 'Open: waiting for the agent' },
  answered: { icon: 'comment-discussion', color: 'charts.blue', label: 'Answered: reply or resolve' },
  fixed: { icon: 'pass', color: 'charts.blue', label: 'Fixed: confirm and resolve, or reply' },
};

export const SPEAKER: Record<ThreadMessage['marker'], { name: string; icon: string }> = {
  REVIEW: { name: 'You', icon: 'account' },
  ANSWER: { name: 'Agent', icon: 'hubot' },
  FIX: { name: 'Agent (fix)', icon: 'tools' },
};
