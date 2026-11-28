import { describe, expect, it } from 'vitest';
import { ForbiddenGitCommandError } from '../src/git/ForbiddenGitCommandError';
import { GitAllowlist } from '../src/git/GitAllowlist';
import { GIT_STAGE_ARGS } from '../src/core/model/git';

describe('git allowlist', () => {
  it.each([
    ['rev-parse', '--show-toplevel'],
    ['diff', '-U0', '--no-color'],
    ['show', ':src/a.ts'],
    ['ls-files', '--others', '--exclude-standard', '-z'],
    [...GIT_STAGE_ARGS],
  ])('allows %s', (...args) => {
    expect(() => GitAllowlist.assertAllowed(args)).not.toThrow();
  });

  it.each([
    ['checkout', '--', 'a.txt'],
    ['restore', 'a.txt'],
    ['reset', '--hard'],
    ['commit', '-m', 'x'],
    ['stash'],
    ['clean', '-fd'],
    ['add', '.'],
    ['rm', 'a.txt'],
    ['push'],
    ['apply', '-'],
    ['apply', '--index', '-'],
    ['apply', '--cached', '--reverse', '-'],
    ['diff', '--output=evil.txt'],
    ['diff', '--output', 'evil.txt'],
    ['show', '--ext-diff'],
    [],
  ])('refuses %s', (...args) => {
    expect(() => GitAllowlist.assertAllowed(args)).toThrow(ForbiddenGitCommandError);
  });
});
