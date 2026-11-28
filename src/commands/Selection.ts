import type { ReviewModel } from '../model/ReviewModel';

import type { Hunk } from '../core/model/diff';
import type { Node } from '../views/model/nodes';

export class Selection {
  static selectedNodes(node?: Node, selected?: readonly Node[]): readonly Node[] {
    return selected && selected.length > 0 ? selected : node ? [node] : [];
  }

  static hunksOf(model: ReviewModel, nodes: readonly Node[]): Hunk[] {
    const hunks = new Map<string, Hunk>();
    const add = (list: readonly Hunk[]) => list.forEach((hunk) => hunks.set(hunk.id, hunk));
    for (const node of nodes) {
      if (node.kind === 'hunk') {
        const hunk = model.hunk(node.key, node.file, node.hunkId);
        if (hunk) add([hunk]);
      } else if (node.kind === 'file') {
        add(model.fileGroup(node.key, node.file)?.hunks ?? []);
      } else if (node.kind === 'folder') {
        const files = model.group(node.key)?.files ?? [];
        add(files.filter((f) => f.file.startsWith(`${node.path}/`)).flatMap((f) => f.hunks));
      } else if (node.kind === 'layer') {
        add((model.group(node.key)?.files ?? []).flatMap((f) => f.hunks));
      }
    }
    return [...hunks.values()];
  }
}
