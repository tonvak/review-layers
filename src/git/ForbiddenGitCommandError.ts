export class ForbiddenGitCommandError extends Error {
  constructor(args: readonly string[]) {
    super(
      `Refusing to run "git ${args.join(" ")}": Layers only reads from git and stages changes.`,
    );
    this.name = "ForbiddenGitCommandError";
  }
}
