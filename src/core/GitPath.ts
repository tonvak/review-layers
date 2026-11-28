import { GIT_PATH_ESCAPES } from "./model/git";

export class GitPath {
  static fromDiffHeader(raw: string): string | undefined {
    // Git appends a tab to paths that contain spaces.
    let path = raw.replace(/\t$/, "");
    if (path === "/dev/null") return undefined;
    if (path.startsWith('"')) path = GitPath.unquote(path);
    return path.slice(2);
  }

  private static unquote(quoted: string): string {
    const body = quoted.slice(1, -1);
    const bytes: number[] = [];
    const encoder = new TextEncoder();
    for (let i = 0; i < body.length; i++) {
      const char = body.charAt(i);
      if (char !== "\\") {
        bytes.push(...encoder.encode(char));
        continue;
      }
      const octal = /^[0-7]{3}/.exec(body.slice(i + 1));
      if (octal) {
        bytes.push(parseInt(octal[0], 8));
        i += 3;
      } else {
        const next = body.charAt(i + 1);
        bytes.push(...encoder.encode(GIT_PATH_ESCAPES[next] ?? next));
        i += 1;
      }
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  }
}
