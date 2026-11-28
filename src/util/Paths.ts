import * as path from 'node:path';

export class Paths {
  static toRepoPath(root: string, fsPath: string): string | undefined {
    const relative = path.relative(root, fsPath);
    if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      return undefined;
    }
    return relative.split(path.sep).join('/');
  }

  static toFsPath(root: string, file: string): string {
    return path.join(root, ...file.split('/'));
  }
}
