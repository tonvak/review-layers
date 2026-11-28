// Runs the real git against a throwaway repository: proves that staging a layer
// stages exactly its changes and never modifies the working tree.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LayerManager } from '../src/core/LayerManager';

import { DiffParser } from '../src/core/DiffParser';

import { UntrackedFile } from '../src/core/UntrackedFile';
import { GitClient } from '../src/git/GitClient';
import { layer } from './helpers';

import { HunkApplier } from '../src/core/HunkApplier';
import { PatchBuilder } from '../src/core/PatchBuilder';
let dir: string;
const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
const write = (file: string, lines: string[]) => writeFileSync(join(dir, file), `${lines.join('\n')}\n`);
const numbered = (count: number) => Array.from({ length: count }, (_, i) => `line ${i + 1}`);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'layers-test-'));
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'core.autocrlf', 'false');
  write('a.txt', numbered(10));
  git('add', 'a.txt');
  git('-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'init');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('GitClient with a real repository', () => {
  it('stages one layer of a file and leaves the other layer unstaged', async () => {
    const lines = numbered(10);
    lines[1] = 'auth change'; // line 2
    lines.splice(4, 0, 'billing insert'); // new line 5
    lines.splice(9, 1); // removes old line 9 (now at index 9)
    write('a.txt', lines);
    const before = readFileSync(join(dir, 'a.txt'), 'utf8');

    const client = await GitClient.open(dir);
    const files = DiffParser.parse(await client.unstagedDiff());
    const layers = [layer('Auth', [['a.txt', 1, 2]]), layer('Billing', [['a.txt', 5, 10]])];
    const { keyOfHunkId } = LayerManager.of(layers).assign(files);

    await client.stagePatch(PatchBuilder.buildPatch(files, (h) => keyOfHunkId.get(h.id) === 'Billing'));

    const staged = git('diff', '--cached', '-U0');
    expect(staged).toContain('+billing insert');
    expect(staged).toContain('-line 9');
    expect(staged).not.toContain('auth change');
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe(before);

    const remaining = DiffParser.parse(await client.unstagedDiff());
    expect(remaining[0]!.hunks.map((h) => h.body)).toEqual([['-line 2', '+auth change']]);
  });

  it('builds a left side that hides only the chosen layer', async () => {
    const lines = numbered(10);
    lines[1] = 'auth change';
    lines[7] = 'billing change';
    write('a.txt', lines);

    const client = await GitClient.open(dir);
    const [file] = DiffParser.parse(await client.unstagedDiff());
    const [auth, billing] = file!.hunks;
    const left = HunkApplier.applyHunks(await client.stagedContentOrEmpty('a.txt'), [billing!]);
    expect(left).toContain('line 2');
    expect(left).toContain('billing change');
    expect(auth).toBeDefined();
  });

  it('still sees staged changes in the diff against the last commit', async () => {
    const lines = numbered(10);
    lines[1] = 'auth change';
    write('a.txt', lines);
    git('add', 'a.txt');

    const client = await GitClient.open(dir);
    expect(DiffParser.parse(await client.unstagedDiff())).toEqual([]);
    const vsHead = DiffParser.parse(await client.diffSinceLastCommit());
    expect(vsHead[0]!.hunks.map((h) => h.body)).toEqual([['-line 2', '+auth change']]);
    expect(await client.lastCommittedContentOrEmpty('a.txt')).toBe(`${numbered(10).join('\n')}\n`);
  });

  it('diffs against an empty tree before the first commit', async () => {
    const fresh = mkdtempSync(join(tmpdir(), 'layers-test-'));
    try {
      execFileSync('git', ['init', '-q'], { cwd: fresh });
      writeFileSync(join(fresh, 'b.txt'), 'one\ntwo\n');
      execFileSync('git', ['add', 'b.txt'], { cwd: fresh });
      const client = await GitClient.open(fresh);
      expect(DiffParser.parse(await client.diffSinceLastCommit())[0]).toMatchObject({ file: 'b.txt', kind: 'added' });
      expect(await client.lastCommittedContentOrEmpty('b.txt')).toBe('');
    } finally {
      rmSync(fresh, { recursive: true, force: true });
    }
  });

  it('stages a new file one layer at a time', async () => {
    write('new.txt', ['auth 1', 'auth 2', 'billing 1', 'billing 2']);
    const layers = [layer('Auth', [['new.txt', 1, 2]]), layer('Billing', [['new.txt', 3, 4]])];

    const client = await GitClient.open(dir);
    expect(await client.untrackedFiles()).toEqual(['new.txt']);
    const content = readFileSync(join(dir, 'new.txt'), 'utf8');
    const diff = new UntrackedFile('new.txt', content, '100644').toDiff(layers)!;
    const authOnly = diff.hunks.filter((h) => h.newStart <= 2);

    await client.stagePatch(PatchBuilder.buildPatch([diff], (h) => authOnly.includes(h)));
    expect(git('show', ':new.txt')).toBe('auth 1\nauth 2\n');
    expect(await client.untrackedFiles()).toEqual([]);

    // The rest is now an ordinary unstaged change, owned by Billing.
    const files = DiffParser.parse(await client.unstagedDiff());
    const { keyOfHunkId } = LayerManager.of(layers).assign(files);
    await client.stagePatch(PatchBuilder.buildPatch(files, (h) => keyOfHunkId.get(h.id) === 'Billing'));
    expect(git('show', ':new.txt')).toBe(content);
  });
});
