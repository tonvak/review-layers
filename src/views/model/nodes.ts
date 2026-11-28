export interface LayerNode {
  kind: "layer";
  key: string;
}

export interface FolderNode {
  kind: "folder";
  key: string;
  path: string;
  name: string;
}

export interface FileNode {
  kind: "file";
  key: string;
  file: string;
}

export interface HunkNode {
  kind: "hunk";
  key: string;
  file: string;
  hunkId: string;
}

export interface ThreadNode {
  kind: "thread";
  key: string;
  file: string;
  line: number;
}

export interface MessageNode {
  kind: "message";
  key: string;
  file: string;
  line: number;
  index: number;
}

export interface ProblemNode {
  kind: "problem";
  message: string;
}

export type Node = LayerNode | FolderNode | FileNode | HunkNode | ThreadNode | MessageNode | ProblemNode;
