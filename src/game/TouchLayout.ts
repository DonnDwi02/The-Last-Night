export const touchLabels = {
  Stick: 'Joystick', ShiftLeft: 'Lari', KeyC: 'Runduk', KeyE: 'Aksi',
  KeyF: 'Senter', KeyQ: 'Kejut', KeyG: 'Taruh',
  KeyI: 'Tas', KeyJ: 'Jurnal', KeyM: 'Peta', Escape: 'Jeda',
} as const;

export type TouchId = keyof typeof touchLabels;
export const touchIds = Object.keys(touchLabels) as TouchId[];
export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
type Positions = Partial<Record<TouchId, Point>>;
export type TouchLayout = Partial<Record<'portrait' | 'landscape', Positions>>;

export function readTouchLayout(value: unknown): TouchLayout {
  const layout: TouchLayout = {};
  if (!value || typeof value !== 'object') return layout;
  for (const orientation of ['portrait', 'landscape'] as const) {
    const positions = (value as TouchLayout)[orientation];
    for (const id of touchIds) {
      const point = positions?.[id];
      if (point && [point.x, point.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
        (layout[orientation] ??= {})[id] = { x: point.x, y: point.y };
      }
    }
  }
  return layout;
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w + 3 && a.x + a.w + 3 > b.x &&
    a.y < b.y + b.h + 3 && a.y + a.h + 3 > b.y;
}

export function clampPosition(box: Box, width: number, height: number): Box {
  return { ...box, x: Math.max(0, Math.min(box.x, width - box.w)),
    y: Math.max(0, Math.min(box.y, height - box.h)) };
}

// Coordinates are fractions of each control's available travel, excluding screen cutouts.
export function normalizePosition(box: Box, width: number, height: number): Point {
  return { x: box.x / Math.max(1, width - box.w), y: box.y / Math.max(1, height - box.h) };
}

// Browser chrome and split-screen can reduce the available space after a layout is saved.
// Try the closest free edge without changing the stored preference.
function nearestFree(box: Box, occupied: Box[], width: number, height: number): Box | undefined {
  const free = (candidate: Box) => !occupied.some(other => overlaps(candidate, other));
  if (free(box)) return box;
  const xs = [box.x, 0, width - box.w];
  const ys = [box.y, 0, height - box.h];
  for (const other of occupied) {
    xs.push(other.x - box.w - 5, other.x + other.w + 5);
    ys.push(other.y - box.h - 5, other.y + other.h + 5);
  }
  let best: Box | undefined;
  let distance = Infinity;
  for (const x of xs) for (const y of ys) {
    if (x < 0 || y < 0 || x + box.w > width || y + box.h > height) continue;
    const d = (x - box.x) ** 2 + (y - box.y) ** 2;
    if (d < distance && free({ ...box, x, y })) {
      best = { ...box, x, y };
      distance = d;
    }
  }
  return best;
}

export function arrangeTouch(width: number, height: number, layout: TouchLayout) {
  const wide = width > height;
  const orientation: keyof TouchLayout = wide ? 'landscape' : 'portrait';
  const custom = layout[orientation] ?? {};
  const scale = Math.min(1, width / (wide ? 532 : 292), height / (wide ? 270 : 440));
  const w = width / scale, h = height / scale;
  const gap = 9;
  const bottom = wide ? 8 : Math.max(86, 80 / scale);
  const right = wide ? 6 : 0;
  const slotsWidth = wide ? Math.min(220, width * .42) : 220;
  // Leave a thumb's reach on each side of the hotbar, including on short tablets.
  const sideSpace = (w - slotsWidth / scale) / 2;
  const size = Math.min(Math.round(Math.max(48, Math.min(64, wide ? h * .17 : w * .155))),
    wide ? Math.floor((sideSpace - right - gap - 5) / 2.42) : 64);
  const stick = Math.max(84, Math.round(Math.min(144, wide ? Math.min(w * .18, h * .35) :
    Math.min(w * .34, h - bottom - size - gap - 158 / scale))));
  const main = Math.round(size * 1.42);
  const tool = Math.round(Math.min(52, Math.max(44, w * .06)));
  const strip = tool * 5 + 32;
  const toolsX = wide ? w - strip : (w - strip) / 2;
  const square = (x: number, y: number, side: number): Box =>
    ({ x: x * scale, y: y * scale, w: side * scale, h: side * scale });
  const boxes: Record<TouchId, Box> = {
    Stick: square(wide ? 10 : 0, h - bottom - stick, stick),
    ShiftLeft: square(stick * .65, h - bottom - stick - gap - size, size),
    KeyE: square(w - right - main, h - bottom - main, main),
    KeyC: square(w - right - main - gap - size, h - bottom - size, size),
    KeyF: square(w - right - 2 * size - gap - 6, h - bottom - main - gap - size, size),
    KeyQ: square(w - right - size - 6, h - bottom - main - gap - size, size),
    KeyG: square(toolsX, 0, tool),
    KeyI: square(toolsX + tool + 14, 0, tool),
    KeyJ: square(toolsX + tool * 2 + 20, 0, tool),
    KeyM: square(toolsX + tool * 3 + 26, 0, tool),
    Escape: square(toolsX + tool * 4 + 32, 0, tool),
  };
  const reserved = {
    slots: { x: (width - slotsWidth) / 2, y: height - 74, w: slotsWidth, h: 74 },
    aim: { x: width / 2 - 13, y: height / 2 - 13, w: 26, h: 26 },
    objective: { x: 0, y: wide ? 0 : 60, w: Math.min(300, width * (wide ? .42 : .59)), h: wide ? 76 : 92 },
    map: { x: width - Math.min(width * .27, height * .33, 166), y: 60,
      w: Math.min(width * .27, height * .33, 166), h: Math.min(width * .16, height * .20, 96) },
  };
  const defaults = { ...boxes };
  const occupied: Box[] = [...Object.values(reserved), ...touchIds.filter(id => !custom[id]).map(id => boxes[id])];
  for (const id of touchIds) {
    const p = custom[id];
    if (!p) continue;
    const { w, h } = boxes[id];
    const box = nearestFree({ x: p.x * (width - w), y: p.y * (height - h), w, h }, occupied, width, height);
    if (!box) return { boxes: defaults, reserved, orientation, width, height };
    boxes[id] = box;
    occupied.push(box);
  }
  return { boxes, reserved, orientation, width, height };
}
