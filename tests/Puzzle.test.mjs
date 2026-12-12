import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/systems/Puzzle.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    verbatimModuleSyntax: true,
  },
});
const puzzleModule = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const { PuzzleSystem } = puzzleModule;

test('fixed code 8714 solves the puzzle; malformed input does not spend attempts', () => {
  const puzzle = new PuzzleSystem();

  assert.equal(puzzle.submitCode('871'), 'invalid');
  assert.equal(puzzle.getState().attemptsRemaining, 5);
  assert.equal(puzzle.submitCode('8714'), 'correct');
  assert.equal(puzzle.isSolved, true);
  assert.equal(puzzle.submitCode('0000'), 'solved');
});

test('Easy difficulty allows unlimited incorrect attempts', () => {
  const puzzle = new PuzzleSystem();
  puzzle.setDifficulty('easy');

  for (let attempt = 0; attempt < 20; attempt += 1) {
    assert.equal(puzzle.submitCode('0000', attempt), 'incorrect');
  }

  assert.equal(puzzle.getState(20).attemptsRemaining, null);
  assert.equal(puzzle.getState(20).lockoutMilliseconds, 0);
});

test('Normal difficulty locks after five failures and resets after ten seconds', () => {
  const puzzle = new PuzzleSystem();

  for (let attempt = 0; attempt < 4; attempt += 1) {
    assert.equal(puzzle.submitCode('0000', 1000 + attempt), 'incorrect');
  }
  assert.equal(puzzle.getState(1004).attemptsRemaining, 1);
  assert.equal(puzzle.submitCode('0000', 1004), 'incorrect');
  assert.equal(puzzle.getState(1004).lockoutMilliseconds, 10_000);
  assert.equal(puzzle.submitCode('8714', 10_000), 'locked');
  assert.equal(puzzle.submitCode('0000', 11_004), 'incorrect');
  assert.equal(puzzle.getState(11_004).attemptsRemaining, 4);
});

test('Hard difficulty locks after three failures', () => {
  const puzzle = new PuzzleSystem();
  puzzle.setDifficulty('hard');

  assert.equal(puzzle.submitCode('0000', 0), 'incorrect');
  assert.equal(puzzle.submitCode('0000', 1), 'incorrect');
  assert.equal(puzzle.submitCode('0000', 2), 'incorrect');
  assert.equal(puzzle.getState(2).lockoutMilliseconds, 10_000);
  assert.equal(puzzle.getState(2).attemptsRemaining, 0);
});

test('clue interactables record Note, Photograph, and Calendar as examined', () => {
  const puzzle = new PuzzleSystem();
  const object = {};
  const note = puzzle.createClueInteractable(object, 'note');
  const photo = puzzle.createClueInteractable({}, 'photograph');
  const calendar = puzzle.createClueInteractable({}, 'calendar');

  note.onInteract();
  photo.onInteract();
  calendar.onInteract();

  assert.deepEqual(puzzle.getClues().map((clue) => clue.examined), [true, true, true]);
  assert.equal(puzzle.getState().cluesExamined, 3);
  assert.equal(puzzle.correctCode, '8714');
});
