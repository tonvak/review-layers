# Layers

VS Code extension for reviewing uncommitted changes one flow ("layer") at a time. See README.md.

- `npm run check` runs typecheck, lint, tests, build and the bundle load check. Run it before packaging.
- `npm run package` builds `review-layers-0.1.0.vsix`; install with `code --install-extension review-layers-0.1.0.vsix --force`.
- Git: the extension may only read and stage (see `src/git/allowlist.ts`). Don't add other git commands.
- Files whose main export is a class are named after the class (`GitClient.ts`).

## Code review threads

I review code with review threads written as comments in the code, in the file's own comment syntax. An example thread
(in backticks here; in code the lines are plain comments):

    `// REVIEW: Move consts to the end of the file`
    `// FIX: Moved GLOBAL_ARGS and DIFF_FLAGS below runGit.`
    `//   Kept them module-level so the class stays small.`

- REVIEW: lines are mine. Never edit, move or delete them.
- Find open threads by searching for comment lines starting with "REVIEW:". A thread is open when its last
  message is a REVIEW: line.
- Reply on the lines directly below the thread's last line, with the same indentation and comment syntax:
  - ANSWER: when I asked a question, or the request is unclear. Don't change code for an ANSWER.
  - FIX: when you changed code. Say what you changed and why.
- To continue a message on the next line, start the comment with two extra spaces: "//   more text".
- Never resolve (delete) a thread. I resolve it after reading your ANSWER: or FIX:.
- Keep each thread together: don't put other code or blank lines inside it.
