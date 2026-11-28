import { ForbiddenGitCommandError } from "./ForbiddenGitCommandError";

import { GIT_READ_COMMANDS, GIT_FORBIDDEN_READ_FLAGS, GIT_STAGE_ARGS } from "../core/model/git";
export class GitAllowlist {

  static assertAllowed(args: readonly string[]): void {
    const [command, ...rest] = args;
    if (command !== undefined && GIT_READ_COMMANDS.has(command)) {
      const writes = rest.some((arg) =>
        GIT_FORBIDDEN_READ_FLAGS.some(
          (flag) => arg === flag || arg.startsWith(`${flag}=`),
        ),
      );
      if (!writes) return;
    } else if (GitAllowlist.isStageCommand(args)) {
      return;
    }
    throw new ForbiddenGitCommandError(args);
  }

  private static isStageCommand(args: readonly string[]): boolean {
    return (
      args.length === GIT_STAGE_ARGS.length &&
      args.every((arg, i) => arg === GIT_STAGE_ARGS[i])
    );
  }
}

