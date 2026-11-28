export const MARKERS = ["REVIEW", "ANSWER", "FIX"] as const;
export type Marker = (typeof MARKERS)[number];

export type ThreadStatus = "open" | "answered" | "fixed";

export interface ThreadMessage {
  marker: Marker;
  line: number;
  text: string;
}

export interface ReviewThread {
  startLine: number;
  endLine: number;
  messages: ThreadMessage[];
  status: ThreadStatus;
}

export interface CommentSyntax {
  line?: string;
  block?: [open: string, close: string];
}

export const STATUS_AFTER_MARKER: Record<Marker, ThreadStatus> = { REVIEW: "open", ANSWER: "answered", FIX: "fixed" };

// A marker must be the first word of a comment: after indentation and a comment token
// (//, #, --, <!--, /*, *, ;, %) and nothing else. So mentions in code, strings, prose,
// object keys ("REVIEW: {...}") and markdown bullets ("- REVIEW:") don't count.
export const THREAD_MESSAGE_PATTERN = /^\s*([^\p{L}\p{N}"'`\s]+)\s*(REVIEW|ANSWER|FIX):[ \t]*(.*)$/u;

export const BULLET_TOKENS = new Set(["-", "+"]);

export const COMMENT_CLOSERS = /\s*(?:-->|\*\/|\*\)|#\}|%\}|--\}|\]\])\s*$/;

export const FALLBACK_COMMENT_TOKEN = "#";
