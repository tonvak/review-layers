import * as vscode from 'vscode';
import { LayerManager } from '../core/LayerManager';
import { UNSORTED_KEY } from '../core/model/groups';
import type { ReviewModel } from '../model/ReviewModel';
import type { LayerStore } from '../store/LayerStore';

import { NEW_LAYER_PICK } from '../views/model/editor';
import { STATUS_LABEL, STATUS_CODICON } from '../views/model/labels';
export class Pickers {
  static async pickLayer(
    model: ReviewModel,
    placeHolder: string,
    options: { includeUnsorted: boolean },
  ): Promise<string | undefined> {
    const groups = model.rows.filter((group) => options.includeUnsorted || group.key !== UNSORTED_KEY);
    if (groups.length === 0) {
      void vscode.window.showInformationMessage('Layers: there are no layers yet.');
      return undefined;
    }
    const picked = await vscode.window.showQuickPick(
      groups.map((group) => ({
        label: group.status ? `$(${STATUS_CODICON[group.status]}) ${group.name}` : `$(inbox) ${group.name}`,
        description: group.status && STATUS_LABEL[group.status],
        key: group.key,
      })),
      { placeHolder },
    );
    return picked?.key;
  }

  static async pickTarget(store: LayerStore): Promise<string | undefined> {
    const items: (vscode.QuickPickItem & { target: string | typeof NEW_LAYER_PICK })[] = [
      ...store.layers.map((layer) => ({
        label: `$(${STATUS_CODICON[layer.status]}) ${layer.name}`,
        target: layer.name,
      })),
      { label: '$(add) New layer…', target: NEW_LAYER_PICK },
      { label: '$(inbox) Unsorted', description: 'remove from its layer', target: UNSORTED_KEY },
    ];
    const picked = await vscode.window.showQuickPick(items, { placeHolder: 'Move to which layer?' });
    if (!picked) return undefined;
    return picked.target === NEW_LAYER_PICK ? Pickers.askLayerName(store, 'Name of the new layer') : picked.target;
  }

  static askLayerName(store: LayerStore, prompt: string, current?: string): Thenable<string | undefined> {
    return vscode.window
      .showInputBox({
        prompt,
        value: current,
        validateInput: (name) => LayerManager.of(store.layers).validateName(name, current),
      })
      .then((name) => name?.trim());
  }

  static showBlockedByProblem(store: LayerStore): void {
    void vscode.window.showWarningMessage(`Layers: fix .layers.json first. ${store.whyFileIsInvalid ?? ''}`, 'Open File').then(
      (choice) => choice && vscode.commands.executeCommand('layers.openLayersFile'),
    );
  }
}
