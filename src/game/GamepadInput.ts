// Standard browser mapping. Button positions match Xbox and PlayStation pads.
export class GamepadInput {
  buttons: readonly number[] = [];
  swapSticks = false;
  deadzone = 0.18;
  active = false;
  x = 0;
  y = 0;
  lookX = 0;
  lookY = 0;
  dx = 0;
  dy = 0;
  private index = -1;
  private held = 0;
  private edges = 0;
  private direction = 0;
  private blocked = false;
  private ignored = 0;
  private waitMove = false;
  private waitLook = false;

  requireNeutral(): void {
    this.ignored = this.held;
    this.waitMove = !!(this.x || this.y);
    this.waitLook = !!(this.lookX || this.lookY);
    this.x = this.y = this.lookX = this.lookY = 0;
  }

  physicalPressed(button: number): boolean { return !!(this.edges & (1 << button)); }
  pressed(button: number): boolean { return this.physicalPressed(this.buttons[button] ?? button); }
  down(button: number): boolean { return !!(this.held & ~this.ignored & (1 << (this.buttons[button] ?? button))); }

  poll(): void {
    this.edges = this.dx = this.dy = 0;
    this.x = this.y = this.lookX = this.lookY = 0;
    if (this.blocked || !navigator.getGamepads || !document.hasFocus() || document.hidden) {
      this.reset();
      return;
    }
    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads();
    } catch (error) {
      this.blocked = true;
      this.reset();
      console.warn('Gamepad input is unavailable in this browser context.', error);
      return;
    }
    const pad = pads.find(p => p?.connected && p.mapping === 'standard' && p.index === this.index)
      ?? pads.find(p => p?.connected && p.mapping === 'standard');
    if (!pad) return this.reset();
    if (pad.index !== this.index) {
      this.index = pad.index;
      this.held = this.direction = 0;
      this.active = false;
    }
    const buttons = pad.buttons.reduce((mask, b, i) => b.pressed ? mask | (1 << i) : mask, 0);
    this.edges = buttons & ~this.held;
    this.held = buttons;
    this.ignored &= buttons;
    const [lx = 0, ly = 0, rightX = 0, rightY = 0] = pad.axes;
    const [x, y, rx, ry] = this.swapSticks ? [rightX, rightY, lx, ly] : [lx, ly, rightX, rightY];
    const move = gain(x, y, this.deadzone);
    const look = gain(rx, ry, this.deadzone);
    this.waitMove &&= !!move;
    this.waitLook &&= !!look;
    this.x = x * move;
    this.y = y * move;
    this.lookX = rx * look;
    this.lookY = ry * look;
    if (this.waitMove) this.x = this.y = 0;
    if (this.waitLook) this.lookX = this.lookY = 0;
    if (this.edges || move || look) this.active = true;

    // One menu step per tilt, including when a direction stays held.
    const direction = this.down(12) ? 12 : this.down(13) ? 13 : this.down(14) ? 14 : this.down(15) ? 15
      : Math.max(Math.abs(x), Math.abs(y)) < 0.55 ? 0
      : Math.abs(x) > Math.abs(y) ? (x < 0 ? 14 : 15) : (y < 0 ? 12 : 13);
    if (direction !== this.direction) {
      this.dx = Number(direction === 15) - Number(direction === 14);
      this.dy = Number(direction === 13) - Number(direction === 12);
    }
    this.direction = direction;
  }

  private reset(): void {
    this.index = -1;
    this.ignored = 0;
    this.waitMove = this.waitLook = false;
    this.held = this.direction = 0;
    this.active = false;
  }
}

function gain(x: number, y: number, deadzone: number): number {
  const length = Math.hypot(x, y);
  return length <= deadzone ? 0 : (Math.min(length, 1) - deadzone) / ((1 - deadzone) * length);
}
