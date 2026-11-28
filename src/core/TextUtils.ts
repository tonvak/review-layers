export class TextUtils {
  static splitLines(text: string): string[] {
    if (text === "") return [];
    const lines = text.split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    return lines;
  }

  static plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
  }

  static errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
