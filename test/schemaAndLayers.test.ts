import { describe, expect, it } from 'vitest';
import { LayerManager } from '../src/core/LayerManager';
import { UNSORTED_KEY } from '../src/core/model/groups';

import { LayersFileFormat } from '../src/core/LayersFileFormat';
import { Span } from '../src/core/Span';
import { layer } from './helpers';

describe('parseLayersFile', () => {
  it('fills in defaults', () => {
    const result = LayersFileFormat.parse('{ "version": 1, "layers": [{ "name": "Auth" }] }');
    expect(result).toEqual({ ok: true, value: { version: 1, layers: [{ name: 'Auth', status: 'unreviewed', ranges: [] }] } });
  });

  it('rejects duplicate names', () => {
    const result = LayersFileFormat.parse('{ "version": 1, "layers": [{ "name": "A" }, { "name": "A" }] }');
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('Duplicate layer name');
  });

  it('rejects unknown statuses and backwards ranges', () => {
    expect(LayersFileFormat.parse('{ "version": 1, "layers": [{ "name": "A", "status": "done" }] }').ok).toBe(false);
    const backwards = '{ "version": 1, "layers": [{ "name": "A", "ranges": [{ "file": "a", "start": 5, "end": 2 }] }] }';
    expect(LayersFileFormat.parse(backwards).ok).toBe(false);
  });

  it('reports broken JSON', () => {
    expect(LayersFileFormat.parse('{').ok).toBe(false);
  });

  it('round-trips through serializeLayersFile', () => {
    const file = { version: 1 as const, layers: [layer('Auth', [['src/a.ts', 1, 3]]), layer('Empty', [])] };
    expect(LayersFileFormat.parse(LayersFileFormat.serialize(file))).toEqual({ ok: true, value: file });
  });
});

describe('layer operations', () => {
  it('moves lines from one layer to another', () => {
    const layers = [layer('A', [['a.txt', 1, 10]]), layer('B', [])];
    expect(LayerManager.of(layers).moveSpan('a.txt', new Span(4, 5), 'B')).toEqual([
      layer('A', [
        ['a.txt', 1, 3],
        ['a.txt', 6, 10],
      ]),
      layer('B', [['a.txt', 4, 5]]),
    ]);
  });

  it('moves lines to Unsorted by removing them everywhere', () => {
    const layers = [layer('A', [['a.txt', 4, 5]])];
    expect(LayerManager.of(layers).moveSpan('a.txt', new Span(4, 5), UNSORTED_KEY)).toEqual([layer('A', [])]);
  });

  it('applies a sequence of edits', () => {
    const layers = [layer('A', [['a.txt', 10, 12]])];
    const edits = [
      { startLine: 1, endLine: 1, delta: 2 },
      { startLine: 1, endLine: 1, delta: 1 },
    ];
    expect(LayerManager.of(layers).shift('a.txt', edits)).toEqual([layer('A', [['a.txt', 13, 15]])]);
  });

  it('validates names', () => {
    const layers = [layer('A', [])];
    expect(LayerManager.of(layers).validateName('  ')).toBeDefined();
    expect(LayerManager.of(layers).validateName('A')).toBeDefined();
    expect(LayerManager.of(layers).validateName('A', 'A')).toBeUndefined();
    expect(LayerManager.of(layers).validateName('B')).toBeUndefined();
  });
});

describe('per-file needs fixing', () => {
  it('toggles a file and round-trips through the layers file', () => {
    const flagged = LayerManager.of([layer('A', [])]).toggleFileNeedsFixing('A', 'src/a.ts');
    expect(flagged[0]!.needsFixing).toEqual(['src/a.ts']);
    expect(LayersFileFormat.parse(LayersFileFormat.serialize({ version: 1, layers: flagged }))).toEqual({
      ok: true,
      value: { version: 1, layers: flagged },
    });
    expect(LayerManager.of(flagged).toggleFileNeedsFixing('A', 'src/a.ts')[0]!.needsFixing).toBeUndefined();
  });
});
