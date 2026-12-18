import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/game/GamepadInput.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const url = `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
const { GamepadInput } = await import(url);

test('gamepad held buttons are reset on blur and register again when focus returns', () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalDocument = globalThis.document;
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  const pad = {
    connected: true,
    mapping: 'standard',
    index: 0,
    buttons,
    axes: [0, 0, 0, 0],
  };
  let focused = true;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { getGamepads: () => [pad] },
  });
  globalThis.document = {
    hasFocus: () => focused,
    hidden: false,
  };

  try {
    const input = new GamepadInput();
    input.poll();
    buttons[0].pressed = true;
    input.poll();
    assert.equal(input.pressed(0), true);
    assert.equal(input.down(0), true);

    focused = false;
    input.poll();
    assert.equal(input.active, false);
    assert.equal(input.down(0), false);

    focused = true;
    input.poll();
    assert.equal(input.active, true);
    assert.equal(input.pressed(0), true);
    assert.equal(input.down(0), true);
  } finally {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    } else {
      delete globalThis.navigator;
    }
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
