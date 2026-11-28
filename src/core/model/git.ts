export const GIT_PATH_ESCAPES: Record<string, string> = {
  n: "\n",
  t: "\t",
  '"': '"',
  "\\": "\\",
};

export const GIT_READ_COMMANDS = new Set([
  "rev-parse",
  "diff",
  "show",
  "ls-files",
]);

export const GIT_FORBIDDEN_READ_FLAGS = ["--output", "--ext-diff"];

export const GIT_STAGE_ARGS = [
  "apply",
  "--cached",
  "--unidiff-zero",
  "--whitespace=nowarn",
  "-",
] as const;

// Print non-ASCII paths as-is instead of octal-escaping them.
export const GIT_GLOBAL_ARGS = ["-c", "core.quotePath=false"];

export const GIT_DIFF_FLAGS = [
  "-U0",
  "--no-color",
  "--no-ext-diff",
  "--no-renames",
  "--src-prefix=a/",
  "--dst-prefix=b/",
];

// Git's well-known empty tree: what we compare against before the first commit.
export const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
