import type { Node } from "./model/nodes";

export class TreeNodes {
  static nodeId(node: Node): string {
    switch (node.kind) {
      case "layer":
        return `layer|${node.key}`;
      case "folder":
        return `folder|${node.key}|${node.path}`;
      case "file":
        return `file|${node.key}|${node.file}`;
      case "hunk":
        return `hunk|${node.key}|${node.file}|${node.hunkId}`;
      case "thread":
        return `thread|${node.key}|${node.file}|${node.line}`;
      case "message":
        return `message|${node.key}|${node.file}|${node.line}|${node.index}`;
      case "problem":
        return "problem";
    }
  }
}
