import type * as vscode from 'vscode';
import { LayersExtension } from './LayersExtension';

export function activate(context: vscode.ExtensionContext): Promise<void> {
  return LayersExtension.activate(context);
}

export function deactivate(): void {
  LayersExtension.deactivate();
}
