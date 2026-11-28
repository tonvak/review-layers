import { spawn } from "node:child_process";
import * as path from "node:path";

import { GitError } from "./GitError";

import { GitAllowlist } from "./GitAllowlist";
import { EMPTY_TREE, GIT_DIFF_FLAGS, GIT_GLOBAL_ARGS, GIT_STAGE_ARGS } from "../core/model/git";
export class GitClient {
  private constructor(readonly root: string) {}

  static async open(folder: string): Promise<GitClient> {
    const root = await GitClient.executeAllowedGitCommand(folder, [
      "rev-parse",
      "--show-toplevel",
    ]);
    return new GitClient(path.resolve(root.trim()));
  }

  unstagedDiff(): Promise<string> {
    return GitClient.executeAllowedGitCommand(this.root, [
      "diff",
      ...GIT_DIFF_FLAGS,
    ]);
  }

  async diffSinceLastCommit(): Promise<string> {
    return GitClient.executeAllowedGitCommand(this.root, [
      "diff",
      await this.lastCommitOrEmptyTree(),
      ...GIT_DIFF_FLAGS,
    ]);
  }

  async lastCommittedContentOrEmpty(file: string): Promise<string> {
    try {
      return await GitClient.executeAllowedGitCommand(this.root, [
        "show",
        `HEAD:${file}`,
      ]);
    } catch (error) {
      if (error instanceof GitError) return "";
      throw error;
    }
  }

  async untrackedFiles(): Promise<string[]> {
    const output = await GitClient.executeAllowedGitCommand(this.root, [
      "ls-files",
      "--others",
      "--exclude-standard",
      "-z",
    ]);
    return output.split("\0").filter((file) => file !== "");
  }

  async stagedContentOrEmpty(file: string): Promise<string> {
    try {
      return await GitClient.executeAllowedGitCommand(this.root, [
        "show",
        `:${file}`,
      ]);
    } catch (error) {
      if (error instanceof GitError) return "";
      throw error;
    }
  }

  async stagePatch(patch: string): Promise<void> {
    await GitClient.executeAllowedGitCommand(this.root, GIT_STAGE_ARGS, patch);
  }

  private async lastCommitOrEmptyTree(): Promise<string> {
    try {
      await GitClient.executeAllowedGitCommand(this.root, [
        "rev-parse",
        "--verify",
        "--quiet",
        "HEAD",
      ]);
      return "HEAD";
    } catch (error) {
      if (error instanceof GitError) return EMPTY_TREE;
      throw error;
    }
  }

  private static executeAllowedGitCommand(
    cwd: string,
    args: readonly string[],
    input?: string,
  ): Promise<string> {
    GitAllowlist.assertAllowed(args);
    return new Promise((resolve, reject) => {
      const child = spawn("git", [...GIT_GLOBAL_ARGS, ...args], {
        cwd,
        windowsHide: true,
        // Stop read commands from taking index locks or rewriting the index.
        env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
      });
      const stdout: Buffer[] = [];
      const stderr: Buffer[] = [];
      child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
      child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
      // If git exits before reading stdin, the exit code below reports the real problem.
      child.stdin.on("error", () => {});
      child.on("error", reject);
      child.on("close", (code) => {
        const errorText = Buffer.concat(stderr).toString("utf8");
        if (code === 0) {
          resolve(Buffer.concat(stdout).toString("utf8"));
          return;
        }
        const reason = errorText.trim() || `exit code ${code}`;
        reject(new GitError(`git ${args[0]} failed: ${reason}`, errorText));
      });
      child.stdin.end(input ?? "");
    });
  }
}
