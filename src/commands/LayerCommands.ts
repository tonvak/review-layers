import * as vscode from 'vscode';
import { LayerManager } from '../core/LayerManager';
import { UNSORTED_KEY } from '../core/model/groups';

import type { CommandContext } from './context';

import type { FileNode, LayerNode } from '../views/model/nodes';

import { Pickers } from './Pickers';
export class LayerCommands {
  static async newLayer({ store }: CommandContext): Promise<void> {
    const name = await Pickers.askLayerName(store, 'Name of the new layer');
    if (name && !store.updateUnlessFileIsInvalid((layers) => LayerManager.of(layers).add(name))) Pickers.showBlockedByProblem(store);
  }

  static async renameLayer({ model, store }: CommandContext, node?: LayerNode): Promise<void> {
    const key = node?.key ?? (await Pickers.pickLayer(model, 'Rename which layer?', { includeUnsorted: false }));
    if (!key) return;
    const name = await Pickers.askLayerName(store, 'New name', key);
    if (name && name !== key && !store.updateUnlessFileIsInvalid((layers) => LayerManager.of(layers).rename(key, name))) Pickers.showBlockedByProblem(store);
  }

  static async deleteLayer({ model, store }: CommandContext, node?: LayerNode): Promise<void> {
    const key = node?.key ?? (await Pickers.pickLayer(model, 'Delete which layer?', { includeUnsorted: false }));
    if (!key) return;
    const choice = await vscode.window.showWarningMessage(
      `Delete layer "${key}"?`,
      { modal: true, detail: 'Its changes move to Unsorted. Your code is not touched.' },
      'Delete Layer',
    );
    if (choice === 'Delete Layer' && !store.updateUnlessFileIsInvalid((layers) => LayerManager.of(layers).remove(key))) Pickers.showBlockedByProblem(store);
  }

  static toggleFileNeedsFixing({ store }: CommandContext, node?: FileNode): void {
    if (!node || node.key === UNSORTED_KEY) {
      void vscode.window.showInformationMessage('Layers: only files inside a layer can be flagged. Move it to a layer first.');
      return;
    }
    if (!store.updateUnlessFileIsInvalid((layers) => LayerManager.of(layers).toggleFileNeedsFixing(node.key, node.file))) Pickers.showBlockedByProblem(store);
  }

  static async toggleNeedsFixing({ model, store }: CommandContext, node?: LayerNode): Promise<void> {
    const key = node?.key ?? (await Pickers.pickLayer(model, 'Toggle "needs fixing" on which layer?', { includeUnsorted: false }));
    if (!key) return;
    const current = store.layers.find((layer) => layer.name === key)?.status;
    const next = current === 'needs-fixing' ? 'unreviewed' : 'needs-fixing';
    if (!store.updateUnlessFileIsInvalid((layers) => LayerManager.of(layers).setStatus(key, next))) Pickers.showBlockedByProblem(store);
  }
}
