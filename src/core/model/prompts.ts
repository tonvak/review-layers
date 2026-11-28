//   "Copy Review Instructions for Agent", to paste into AGENTS.md.
//   watching for review threads and answer them.

export const REVIEW_INSTRUCTIONS = `## Code review threads

I review code with review threads written as comments in the code, in the file's own comment syntax. An example thread
(in backticks here; in code the lines are plain comments):

  \`// REVIEW: Move consts to the end of the file\`
  \`// FIX: Moved GLOBAL_ARGS and DIFF_FLAGS below runGit.\`
  \`//   Kept them module-level so the class stays small.\`

- REVIEW: lines are mine. Never edit, move or delete them.
- Find open threads by searching for comment lines starting with "REVIEW:". A thread is open when its last
message is a REVIEW: line.
- Reply on the lines directly below the thread's last line, with the same indentation and comment syntax:
- ANSWER: when I asked a question, or the request is unclear. Don't change code for an ANSWER.
- FIX: when you changed code. Say what you changed and why.
- To continue a message on the next line, start the comment with two extra spaces: "//   more text".
- Never resolve (delete) a thread. I resolve it after reading your ANSWER: or FIX:.
- Keep each thread together: don't put other code or blank lines inside it.
`;

export const AGENT_PROMPT = `Group my unstaged git changes into review layers (one layer per flow or feature) and write them to .layers.json in the repo root.

Read the changes with read-only commands only. Do not stage, commit, or change anything in git.
- git diff -U0 --no-color
Each "@@ -a,b +c,d @@" header is one change. Its lines in the working tree are c..c+d-1.
If d is 0 (a pure deletion), use c..c (or 1..1 when c is 0).
- git ls-files --others --exclude-standard
These are new files. Read them and assign their lines; one new file may be split across layers.

Format:
{
"version": 1,
"layers": [
  {
    "name": "Auth flow",
    "status": "unreviewed",
    "ranges": [
      { "file": "src/auth.ts", "start": 10, "end": 42 },
      { "file": "src/auth.ts", "start": 80, "end": 95 }
    ]
  }
]
}

Rules:
- "file" is relative to the repo root, with forward slashes.
- "start" and "end" are 1-based, inclusive line numbers in the current working-tree file.
- One file can appear in several layers with different line ranges.
- Layer names must be unique. List layers in the order I should review them.
- "status" is "unreviewed" or "needs-fixing". Use "unreviewed" for new layers.
- If .layers.json already exists, keep its layers and statuses, and only place changes that no layer covers yet.

Then keep watching for review threads while I review:
- I leave comments starting with REVIEW: in the code. Reply to them as described below.
- Don't poll by spending turns. Start a background shell loop that checks every ~10 seconds
(for example with grep for comment lines starting with "REVIEW:") and only exits when a thread's
last message is a REVIEW: line. When it exits, handle those threads, then start it again.
- Ignore threads you already answered: their last message is your FIX: or ANSWER:.

${REVIEW_INSTRUCTIONS}`;
