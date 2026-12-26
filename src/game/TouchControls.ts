export function touchDevice(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

export class TouchControls {
  private readonly root = document.createElement('div');
  private readonly stick = document.createElement('div');
  private readonly knob = document.createElement('span');
  private readonly toggles = new Map<string, HTMLButtonElement>();
  private moving?: number;
  private looking?: number;
  private lastX = 0;
  private lastY = 0;
  x = 0;
  y = 0;
  mode = '';

  constructor(canvas: HTMLCanvasElement, press: (code: string, event: Event) => void,
    look: (dx: number, dy: number) => void) {
    this.root.className = 'touch-controls';
    this.stick.className = 'touch-stick';
    this.stick.append(this.knob);
    this.root.append(this.stick);
    canvas.parentElement!.append(this.root);

    const group = (name: string, actions: Record<string, string>) => {
      const row = document.createElement('div');
      row.className = name;
      for (const [code, label] of Object.entries(actions)) {
        const button = document.createElement('button');
        button.textContent = label;
        button.dataset.action = code;
        if (code === 'KeyC' || code === 'ShiftLeft') {
          this.toggles.set(code, button);
          button.setAttribute('aria-pressed', 'false');
        }
        button.onpointerdown = event => {
          event.preventDefault();
          if (this.toggles.has(code)) this.setMode(this.mode === code ? '' : code);
          else press(code, event);
        };
        row.append(button);
      }
      this.root.append(row);
    };
    group('touch-tools', { KeyI: 'Tas', KeyJ: 'Jurnal', KeyM: 'Peta', Escape: 'Jeda' });
    group('touch-stance', { ShiftLeft: 'Lari', KeyC: 'Runduk' });
    group('touch-actions', { KeyF: 'Senter', KeyQ: 'Kejut', KeyG: 'Jatuh', KeyE: 'Aksi' });

    const move = (e: PointerEvent) => {
      const box = this.stick.getBoundingClientRect();
      const radius = box.width / 2;
      const dx = e.clientX - box.left - radius;
      const dy = e.clientY - box.top - radius;
      const length = Math.hypot(dx, dy);
      const scale = length < radius * .12 ? 0 : 1 / Math.max(radius * .65, length);
      this.x = dx * scale;
      this.y = dy * scale;
      this.knob.style.transform = `translate(${this.x * radius * .59}px,${this.y * radius * .59}px)`;
    };
    this.stick.onpointerdown = e => {
      if (this.moving !== undefined) return;
      this.stick.setPointerCapture(this.moving = e.pointerId);
      move(e);
    };
    this.stick.onpointermove = e => { if (this.moving === e.pointerId) move(e); };
    this.stick.onlostpointercapture = e => { if (this.moving === e.pointerId) this.center(); };

    canvas.onpointerdown = e => {
      if (this.root.hidden || this.looking !== undefined) return;
      canvas.setPointerCapture(this.looking = e.pointerId);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };
    canvas.onpointermove = e => {
      if (this.looking !== e.pointerId) return;
      look(e.clientX - this.lastX, e.clientY - this.lastY);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };
    canvas.onlostpointercapture = e => { if (this.looking === e.pointerId) this.looking = undefined; };
    window.addEventListener('resize', this.reset);
  }

  private setMode(code: string): void {
    this.mode = code;
    this.toggles.forEach((button, action) => button.setAttribute('aria-pressed', String(action === code)));
  }

  private center(): void {
    this.moving = undefined;
    this.x = this.y = 0;
    this.knob.style.transform = '';
  }

  readonly reset = (): void => {
    this.center();
    this.looking = undefined;
    this.setMode('');
  };

  lock(locked: boolean): void {
    this.reset();
    this.root.hidden = locked;
  }

  dispose(canvas: HTMLCanvasElement): void {
    window.removeEventListener('resize', this.reset);
    canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null;
    this.root.remove();
  }
}
