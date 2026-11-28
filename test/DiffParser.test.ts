import { describe, expect, it } from "vitest";
import { DiffParser } from "../src/core/DiffParser";
// A hand-written sample of `git diff -U0` output, covering each case the parser handles:
// 1. src/a.ts      a modified file with two hunks (one with an omitted line count)
// 2. gone.txt      a deleted file
// 3. img.png       a binary file, which has no hunks and must be skipped
// 4. my file.txt   a path with a space (git appends a tab) and "no newline" markers
const DIFF = `diff --git a/src/a.ts b/src/a.ts
index 1111111..2222222 100644
--- a/src/a.ts
+++ b/src/a.ts
@@ -2 +2 @@ function a() {
-old
+new
@@ -5,0 +6,2 @@
+added 1
+added 2
diff --git a/gone.txt b/gone.txt
deleted file mode 100644
index 3333333..0000000
--- a/gone.txt
+++ /dev/null
@@ -1,2 +0,0 @@
-x
-y
diff --git a/img.png b/img.png
index 4444444..5555555 100644
Binary files a/img.png and b/img.png differ
diff --git a/my file.txt b/my file.txt
index 6666666..7777777 100644
--- a/my file.txt\t
+++ b/my file.txt\t
@@ -1 +1 @@
-a
\\ No newline at end of file
+b
\\ No newline at end of file
`;

describe("parseDiff", () => {
  const files = DiffParser.parse(DIFF);

  it("reads files and drops binary ones", () => {
    expect(files.map((f) => f.file)).toEqual([
      "src/a.ts",
      "gone.txt",
      "my file.txt",
    ]);
  });

  it("reads hunk positions, defaulting omitted counts to 1", () => {
    const [first, second] = files[0]!.hunks;
    expect(first).toMatchObject({
      oldStart: 2,
      oldLines: 1,
      newStart: 2,
      newLines: 1,
      body: ["-old", "+new"],
    });
    expect(second).toMatchObject({
      oldStart: 5,
      oldLines: 0,
      newStart: 6,
      newLines: 2,
    });
  });

  it("keeps the header lines for building patches", () => {
    expect(files[0]!.header).toEqual([
      "diff --git a/src/a.ts b/src/a.ts",
      "index 1111111..2222222 100644",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
    ]);
  });

  it("detects deleted files", () => {
    expect(files[1]).toMatchObject({ file: "gone.txt", kind: "deleted" });
  });

  it('handles paths with spaces and "no newline" markers', () => {
    expect(files[2]!.hunks[0]!.body).toEqual([
      "-a",
      "\\ No newline at end of file",
      "+b",
      "\\ No newline at end of file",
    ]);
  });

  it("unquotes escaped paths", () => {
    const quoted = DiffParser.parse(`diff --git "a/q\\"x.txt" "b/q\\"x.txt"
--- "a/q\\"x.txt"
+++ "b/q\\"x.txt"
@@ -1 +1 @@
-a
+b
`);
    expect(quoted[0]!.file).toBe('q"x.txt');
  });

  it("returns nothing for an empty diff", () => {
    expect(DiffParser.parse("")).toEqual([]);
  });
});
