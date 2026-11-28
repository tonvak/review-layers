<img src="images/icon.png" alt="" width="60" align="right">

# Review Layers

**Review your AI agent's changes one flow at a time.**

[![Latest release](https://img.shields.io/github/v/release/tonvak/review-layers)](https://github.com/tonvak/review-layers/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Your agent just changed 30 files. Reviewing that as one big diff means you skim it, and you stop owning the code.
Review Layers splits the changes into flows ("Auth flow", "Billing refactor") so you can read them one logical
piece at a time, push back right in the code, and stage each piece once you're happy with it.

![The Layers view: flows with their files, a file flagged as needing fixing, and a review thread with the agent's fix](docs/images/layers-tree.png)

- **Per-flow diffs.** Open a file in a flow and see only that flow's changes. The right side is your real file, so fix things on the spot.
- **Review threads in the code.** Leave a `REVIEW:` comment; your agent answers with `ANSWER:` or `FIX:` right below it. Works in any language, with any agent.
- **Stage as you review.** Mark a file reviewed and exactly that flow's lines are staged. One file can belong to several flows.
- **Safe by design.** Only reads from git and stages. It never touches commits, branches or your working tree.

A _layer_ is a named group of changes. One file can be split across several layers by line range, and so can a
brand-new file. Your agent can generate the layers for you (see below).

## Install

1. Download the `.vsix` file from the [latest release](https://github.com/tonvak/review-layers/releases/latest).
2. In VS Code (or Cursor), open the **Extensions** view, click **⋯** at the top, choose **Install from VSIX…**, and pick the file.

Or from a terminal, in the folder you downloaded it to:

```
code --install-extension review-layers-v0.1.0.vsix
```

Use the file name you downloaded. To update, install the newer `.vsix` the same way; it replaces the old version.
Then open a Git repository and find **Layers** in the Source Control sidebar.

## Using it

The **Layers** view sits in the Source Control sidebar.

```
Layers
├─ ◯ Auth flow                [needs fixing] [stage]
│  ├─ 📁 src/auth
│  │  ├─ auth.ts              [move] [reviewed]
│  │  │  ├─ Lines 10–42
│  │  │  └─ Lines 80–95
│  │  └─ login.ts             (one change: no children)
│  └─ README.md
├─ 🔧 Billing
└─ 📥 Unsorted
```

Rows show just a name and an icon. Hover a row for its details (status, counts, path, a preview of the change).

- **Click a file or change:** opens a diff showing only that layer's changes. The right side is the real file, so edit away.
- **Next / Previous change** (↓ ↑ in the view title, or `Ctrl+Alt+PageDown` / `Ctrl+Alt+PageUp`): steps through the current layer.
- **Mark Reviewed** (✓ on a file or folder): stages that file's changes _in this layer_. The file stays in the layer, shown green with a ✓. Other layers' changes in the same file stay unstaged.
- **Needs fixing** (wrench on a file or a layer): flags it by hand; click again to clear. Saved in `.layers.json`. Flagged files show an orange `!`.
- **Add Review Comment** (the gutter **+**, the hover link in a layer diff, right-click a line number, or `Ctrl+Alt+R`): inserts `REVIEW: ` above the line in the file's own comment syntax, ready to type. With the **+**, press `Ctrl+Enter` with nothing typed to write in the code, or type in the box first.
- **Stage** (+ on a layer): stages the whole layer at once.
- Unsaved files are saved first, after asking you.
- **Move to Layer…** (on a change, file or folder; multi-select works): reassigns changes, or creates a new layer.
- **New / Rename / Delete layer:** only edit `.layers.json`. Your code is never touched.

Changes that no layer covers show up under **Unsorted**.

## Review threads

A review conversation lives in the code as consecutive comment lines, so it moves with the code whatever edits it:

- `// REVIEW: Move consts to the end of the file`
- `// FIX: Moved GLOBAL_ARGS and DIFF_FLAGS below runGit.`
- `//   Kept them module-level so the class stays small.`

| Last line | Meaning                              | Whose turn | Shown as                  |
| --------- | ------------------------------------ | ---------- | ------------------------- |
| `REVIEW:` | your question or request             | the agent  | orange `!` (needs fixing) |
| `ANSWER:` | the agent replied, no code changed   | yours      | blue `●`                  |
| `FIX:`    | the agent changed code, and says why | yours      | blue `●`                  |

A comment line starting with two extra spaces (`//   more`) continues the message above it.
Threads show under their file in the tree and as comment threads in the editor:

- **Reply:** adds a `REVIEW:` line under the thread, which hands it back to the agent.
- **Resolve** (✓, on answered or fixed threads): deletes the thread's lines from the code.

Run **Layers: Copy Review Instructions for Agent** (view `…` menu) and paste the result into your project's
`AGENTS.md` (or your agent's instructions file), so your agent answers with `ANSWER:` / `FIX:` and never resolves threads itself.

## Generating layers with an agent

Run **Layers: Copy Prompt for Agent** (in the view's `…` menu) and paste the prompt into your coding agent.
The agent reads the diff with read-only git commands and writes `.layers.json`. The view updates as soon as the file changes.

## `.layers.json`

Lives at the repo root. VS Code validates it as you type.

```json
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
```

- `file`: repo-relative, forward slashes.
- `start` / `end`: 1-based, inclusive line numbers in the **working-tree** file.
- A change belongs to the first layer with a range that overlaps it.
- When you edit in VS Code, ranges follow your edits each time you save.

Commit `.layers.json` or add it to `.gitignore`, whichever you prefer. Layers never shows it as a change.

## Git safety

Layers only **reads** from git and **stages**. It never changes your working tree, commits, branches or history.

| What              | Git command                                                      |
| ----------------- | ---------------------------------------------------------------- |
| Find the repo     | `git rev-parse --show-toplevel`, `git rev-parse --verify HEAD`   |
| Read changes      | `git diff -U0 …`, `git diff HEAD -U0 …`, `git ls-files --others` |
| Read old versions | `git show HEAD:<file>`, `git show :<file>`                       |
| Stage             | `git apply --cached --unidiff-zero -` (index only)               |

Today's code can't produce anything else: every command is a fixed argument list in `src/git/GitClient.ts`,
run without a shell, and the only variable parts are file paths (after a `:`, so they can't act as options)
and the patch, which goes in on stdin. The allowlist in `src/git/allowlist.ts` is there for **future** changes:
if a later edit ever adds a dangerous command, it fails loudly instead of running. A lint rule stops any other
file from starting processes, and `test/allowlist.test.ts` checks that everything else is refused.
To undo a stage, unstage from the Source Control view.

### New files

A new file is treated as all-added lines and can be split across layers like any other file.
Staging one layer of it puts the file in the index with only that layer's lines. The rest then shows
up as ordinary unstaged changes and stays in its own layer.

## Limits (MVP)

- Works on the repository of the folder you have open. In a multi-folder workspace, it uses the folder of the
  file you're editing when VS Code starts (otherwise the first folder).
- Edits made outside VS Code to files that aren't open (for example by another tool) don't move the ranges.
  Their changes may land in Unsorted. Move them back, or ask your agent to update `.layers.json`.
- Binary files, empty new files, and new files over 1 MB are not shown.

## Development

```
npm install
npm run check      # typecheck + lint + tests
npm run build      # bundle to dist/
npm run package    # build a .vsix to install
```

Press **F5** in VS Code to run the extension in a new window.

```
src/
├─ extension.ts        wires everything together
├─ core/               pure logic, no VS Code or Node (unit tested)
│  ├─ diffParser.ts    git diff -U0 → files and hunks
│  ├─ untracked.ts     new files → hunks, split by layer
│  ├─ assign.ts        hunks → layers (+ Unsorted)
│  ├─ content.ts       left side of a layer diff
│  ├─ patch.ts         patch for staging one layer
│  ├─ ranges.ts        line-range maths
│  ├─ layers.ts        add / rename / move / shift layers
│  └─ schema.ts        read / validate / write .layers.json
├─ git/                the only place that runs git, behind an allowlist
├─ store/              .layers.json on disk
├─ model/              current changes + layers, and when to refresh
├─ tracking/           moves ranges as you edit
├─ providers/          serves the left side of diffs
├─ views/              the tree
├─ navigation/         opening diffs, next / previous
└─ commands/           one file per group of commands
```

<!-- REVIEW: Can you add some screenshots here as well? -->
<!-- ANSWER: Yes, but I can't take them from here: I have no way to capture your VS Code window.
       If you save a few to docs/ (e.g. docs/layers-panel.png, docs/layer-diff.png,
       docs/review-thread.png), I'll add them to this README with short captions. -->

