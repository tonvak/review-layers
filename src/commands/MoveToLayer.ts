import * as vscode from 'vscode';
import { LayerManager } from '../core/LayerManager';
import { UNSORTED_KEY } from '../core/model/groups';
import { Span } from '../core/Span';

import type { CommandContext } from './context';

import type { Node } from '../views/model/nodes';

import { Pickers } from './Pickers';
import { Selection } from './Selection';
export class MoveToLayer {
  static async moveToLayer({ model, store }: CommandContext, node?: Node, selected?: readonly Node[]): Promise<void> {
    const nodes = Selection.selectedNodes(node, selected).filter((n) => n.kind !== 'layer');
    const hunks = Selection.hunksOf(model, nodes);
    if (hunks.length === 0) {
      void vscode.window.showInformationMessage('Layers: select a change, file or folder in the Layers view first.');
      return;
    }

    const target = await Pickers.pickTarget(store);
    if (target === undefined) return;

    const moved = store.updateUnlessFileIsInvalid((layers) => {
      const isNew = target !== UNSORTED_KEY && !layers.some((layer) => layer.name === target);
      let next = isNew ? LayerManager.of(layers).add(target) : [...layers];
      for (const hunk of hunks) next = LayerManager.of(next).moveSpan(hunk.file, Span.linesChangedBy(hunk), target);
      return next;
    });
    if (!moved) Pickers.showBlockedByProblem(store);
  }
}
