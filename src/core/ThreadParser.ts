//   `// REVIEW: Move consts to the end of the file`           you
//   `// FIX: Moved them below runGit.`                         the agent changed code
//   `//   Kept them module-level so the class stays small.`    continuation (2+ spaces)
//   `// REVIEW: Also group them in one block.`                 you again: reopened

import type { CommentSyntax, Marker, ReviewThread, ThreadMessage } from "./model/threads";

import { STATUS_AFTER_MARKER, THREAD_MESSAGE_PATTERN, BULLET_TOKENS, COMMENT_CLOSERS, FALLBACK_COMMENT_TOKEN } from "./model/threads";
export class ThreadParser {
  private readonly threads: ReviewThread[] = [];
  private current: { thread: ReviewThread; token: string } | undefined;

  private constructor() {}

  static parse(content: string): ReviewThread[] {
    const parser = new ThreadParser();
    content.split("\n").forEach((raw, index) => parser.readLine(raw.replace(/\r$/, ""), index + 1));
    return parser.threads;
  }

  private readLine(text: string, line: number): void {
    const message = THREAD_MESSAGE_PATTERN.exec(text);
    if (message && !BULLET_TOKENS.has(message[1] ?? "")) {
      const [, token = "", marker, body = ""] = message;
      this.addMessage(token, { marker: marker as Marker, line, text: ThreadParser.clean(body) });
    } else if (!this.continueMessage(text, line)) {
      this.current = undefined;
    }
  }

  private addMessage(token: string, message: ThreadMessage): void {
    if (!this.current || this.current.thread.endLine !== message.line - 1) {
      const thread: ReviewThread = { startLine: message.line, endLine: message.line, messages: [], status: "open" };
      this.threads.push(thread);
      this.current = { thread, token };
    }
    const { thread } = this.current;
    thread.messages.push(message);
    thread.endLine = message.line;
    thread.status = STATUS_AFTER_MARKER[message.marker];
  }

  private continueMessage(text: string, line: number): boolean {
    const current = this.current;
    if (!current?.token || current.thread.endLine !== line - 1) return false;
    const trimmed = text.trimStart();
    if (!trimmed.startsWith(current.token)) return false;
    const rest = trimmed.slice(current.token.length);
    if (!/^( {2,}|\t)\S/.test(rest)) return false;
    const last = current.thread.messages[current.thread.messages.length - 1];
    if (!last) return false;
    last.text = `${last.text}\n${ThreadParser.clean(rest)}`.trim();
    current.thread.endLine = line;
    return true;
  }

  static formatMessage(syntax: CommentSyntax | undefined, marker: Marker, text: string): string {
    const body = `${marker}: ${text.replace(/\s*\n\s*/g, " ").trim()}`;
    if (syntax?.line) return `${syntax.line} ${body}`;
    if (syntax?.block) return `${syntax.block[0]} ${body} ${syntax.block[1]}`;
    return `${FALLBACK_COMMENT_TOKEN} ${body}`;
  }

  private static clean(text: string): string {
    return text.replace(COMMENT_CLOSERS, "").trim();
  }
}
