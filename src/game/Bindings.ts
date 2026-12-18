// Logical actions use the original keyboard codes and standard Gamepad indices.
// Only physical inputs are exchanged, so menu, keypad and game share one layout.
export const keyActions = {
  KeyW: 'Maju', KeyS: 'Mundur', KeyA: 'Ke kiri', KeyD: 'Ke kanan',
  ShiftLeft: 'Lari', ShiftRight: 'Lari alternatif', KeyC: 'Merunduk',
  KeyE: 'Interaksi / sembunyi', KeyF: 'Senter', KeyQ: 'Alat kejut', KeyG: 'Jatuhkan barang',
  Digit1: 'Slot 1', Digit2: 'Slot 2', Digit3: 'Slot 3', Digit4: 'Slot 4',
  KeyI: 'Inventaris', Tab: 'Inventaris alternatif', KeyJ: 'Jurnal', KeyM: 'Ukuran peta', Escape: 'Jeda',
};
export type KeyAction = keyof typeof keyActions;
export const keyList = Object.keys(keyActions) as KeyAction[];
export type KeyboardLayout = Readonly<Record<KeyAction, string>>;
export const defaultKeys = Object.fromEntries(keyList.map(key => [key, key])) as KeyboardLayout;

export const padActions = [
  'Interaksi / pilih', 'Merunduk / kembali', 'Senter / hapus kode', 'Jurnal / kirim kode',
  'Slot / kategori sebelumnya', 'Slot / kategori berikutnya', 'Lari', 'Alat kejut',
  'Inventaris', 'Jeda / kembali', 'Lari alternatif', 'Jatuhkan barang',
  'Ukuran peta / menu atas', 'Menu bawah', 'Menu kiri', 'Menu kanan',
];
const padNames = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'];
export const defaultButtons: readonly number[] = padActions.map((_, i) => i);
export function padLabel(buttons: readonly number[], logical: number): string {
  return padNames[buttons[logical]];
}

const names: Record<string, string> = {
  Mouse0: 'Klik kiri', Mouse1: 'Klik tengah', Mouse2: 'Klik kanan', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
  ShiftLeft: 'Shift kiri', ShiftRight: 'Shift kanan', Escape: 'Esc', Space: 'Spasi',
  Backquote: '`', Minus: '−', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};
export function keyLabel(code: string): string {
  return names[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

export function supportedKey(code: unknown): code is string {
  return typeof code === 'string' && (Object.hasOwn(names, code) ||
    /^(Key[A-Z]|Digit[0-9]|Numpad([0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter)|Tab|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown)$/.test(code));
}

export function readKeys(value: unknown): KeyboardLayout {
  if (!value || typeof value !== 'object') return defaultKeys;
  const layout = { ...defaultKeys };
  for (const action of keyList) {
    const code = (value as Record<string, unknown>)[action];
    if (!supportedKey(code) || (code === 'Escape' && action !== 'Escape')) return defaultKeys;
    layout[action] = code;
  }
  return new Set(Object.values(layout)).size === keyList.length ? layout : defaultKeys;
}

export function readButtons(value: unknown): readonly number[] {
  return Array.isArray(value) && value.length === defaultButtons.length &&
    value.every(i => defaultButtons.includes(i)) && new Set(value).size === value.length ? value : defaultButtons;
}
