# Contributing

Thanks for helping! Issues and pull requests are welcome.

## Setup

```
npm install
npm run check      # typecheck, lint, tests, build, bundle check
```

Press **F5** in VS Code to start a window with the extension loaded. Open any Git repository with uncommitted
changes in it to try things out.

## Ground rules

- **Git safety.** The extension may only read from git and stage (`git apply --cached`). All git calls go through
  `src/git/GitClient.ts` and are checked by `src/git/GitAllowlist.ts`. Pull requests that add other git commands
  won't be merged.
- **Code style.** One class per file, named after the class. Types and constants live in the model files
  (`src/core/model/`, `src/views/model/`). Keep comments for things the code can't say: non-obvious git or
  VS Code behaviour, and safety rules.
- **Tests.** Pure logic lives in `src/core/` and is unit tested with Vitest. Add a test with every fix.

## Reporting a bug

Please include your VS Code version, what you did, what you expected and what happened. The **Layers** output
channel (View → Output → Layers) often has the error. If it's about grouping or staging, the relevant part of
`.layers.json` and `git diff -U0` output helps a lot.

## Releasing

Bump `version` in `package.json`, add an entry to `CHANGELOG.md`, commit, then tag and push:

```
git tag v0.2.0
git push origin v0.2.0
```

The release workflow checks, packages and publishes the GitHub Release, and the Marketplace and Open VSX
listings when their tokens are set up.
