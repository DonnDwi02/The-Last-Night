import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/systems/Ending.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { EndingSystem } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

test('escape ending requires Fuse and Master Key and only completes once', () => {
  const ending = new EndingSystem();

  assert.equal(ending.completeEscape(false, true), false);
  assert.equal(ending.completeEscape(true, false), false);
  assert.equal(ending.current, 'none');
  assert.equal(ending.completeEscape(true, true), true);
  assert.equal(ending.completeEscape(true, true), false);
  assert.equal(ending.current, 'escape');
});

test('restored escape ending remains completed and cannot trigger again', () => {
  const ending = new EndingSystem();
  ending.restore('escape');

  assert.equal(ending.completeEscape(true, true), false);
  assert.equal(ending.current, 'escape');
});
