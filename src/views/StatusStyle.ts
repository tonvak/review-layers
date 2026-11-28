import * as vscode from 'vscode';

import type { Status } from '../core/model/layers';

import { STATUS_CODICON, STATUS_COLOR } from './model/labels';
export class StatusStyle {

  static statusIcon(status: Status): vscode.ThemeIcon {
    return new vscode.ThemeIcon(STATUS_CODICON[status], STATUS_COLOR[status]);
  }
}
