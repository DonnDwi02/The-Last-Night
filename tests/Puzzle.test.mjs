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
const { KeypadEntry, PuzzleSystem } = puzzleModule;

test('fixed code 8714 solves the puzzle; malformed input does not spend attempts', () => {
  const puzzle = new PuzzleSystem();

  assert.equal(puzzle.submitCode('871'), 'invalid');
  assert.equal(puzzle.getState().attemptsRemaining, 5);
  assert.equal(puzzle.submitCode('8714'), 'correct');
  assert.equal(puzzle.isSolved, true);
  assert.equal(puzzle.submitCode('0000'), 'solved');
});

test('keypad entry supports Clear and submits a four digit code with Enter', () => {
  const puzzle = new PuzzleSystem();
  const entry = new KeypadEntry();
  entry.appendDigit('9');
  entry.appendDigit('9');
  entry.clear();
  assert.equal(entry.value, '');

  for (const digit of '8714') {
    assert.equal(entry.appendDigit(digit), true);
  }
  assert.equal(entry.appendDigit('5'), false);
  assert.equal(entry.value, '8714');
  assert.equal(entry.submit((code) => puzzle.submitCode(code)), 'correct');
  assert.equal(entry.value, '');
});

test('keypad entry supports correcting the last typed digit', () => {
  const entry = new KeypadEntry();
  for (const digit of '8715') entry.appendDigit(digit);

  entry.removeLast();
  assert.equal(entry.value, '871');
  entry.appendDigit('4');
  assert.equal(entry.value, '8714');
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

test('wrong keypad attempts remain progress when puzzle state is restored', () => {
  const beforeLoad = new PuzzleSystem();
  beforeLoad.submitCode('0000');
  beforeLoad.submitCode('1111');

  const afterLoad = new PuzzleSystem();
  afterLoad.restoreProgress(beforeLoad.exportProgress());
  assert.equal(afterLoad.getState().attemptsRemaining, 3);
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

test('solved puzzle and examined clues persist through exported respawn progress', () => {
  const beforeRespawn = new PuzzleSystem();
  beforeRespawn.examineClue('note');
  assert.equal(beforeRespawn.submitCode('8714'), 'correct');

  const afterRespawn = new PuzzleSystem();
  afterRespawn.restoreProgress(beforeRespawn.exportProgress());

  assert.equal(afterRespawn.isSolved, true);
  assert.equal(afterRespawn.submitCode('0000'), 'solved');
  assert.equal(afterRespawn.getClues()[0]?.examined, true);
});
