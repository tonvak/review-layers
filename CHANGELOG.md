# Changelog

## 0.1.0

First release.

- Group uncommitted changes into flows ("layers"); one file, or one new file, can be split across flows by line range.
- Open a file in a flow as a diff that shows only that flow's changes, with your real file editable on the right.
- Side-by-side or inline diffs.
- Review threads in the code: `REVIEW:` from you, `ANSWER:` / `FIX:` from your agent. Reply and resolve from the tree or the editor.
- Add a review comment from the gutter, a hover link, the line-number menu or `Ctrl+Alt+R`; files save automatically after you edit a thread.
- Mark a file reviewed to resolve its threads and stage exactly that flow's lines. Stage a whole flow at once.
- Status at a glance: needs fixing, waiting for you, reviewed. Hide reviewed files with the eye toggle.
- Prompts to have your agent generate the flows and follow the review-thread convention.
- Git safety: only read commands and `git apply --cached`.
