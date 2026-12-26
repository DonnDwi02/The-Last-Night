import { TouchPanel } from './TouchPanel';
import type { TouchLayout } from './TouchLayout';

export function touchDevice(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

export class TouchControls {
  private readonly panel = new TouchPanel();
  private readonly root = this.panel.root;
  private readonly stick = this.panel.items.get('Stick')!;
  private readonly knob = this.panel.knob;
  private readonly stanceButtons = new Map<string, HTMLElement>();
  private layout: TouchLayout = {};
  private crouchPointer?: { id: number; x: number; y: number };
  private moving?: number;
  private looking?: number;
  private lastX = 0;
  private lastY = 0;
  x = 0;
  y = 0;
  private stance = '';

  get holdingCrouch(): boolean { return !!this.crouchPointer; }

  constructor(canvas: HTMLCanvasElement, press: (code: string, event: Event) => void,
    look: (dx: number, dy: number) => void, private readonly releaseCrouch: () => void) {
    canvas.parentElement!.append(this.root);
    for (const [code, button] of this.panel.items) {
      if (code === 'Stick') continue;
      if (code === 'KeyC' || code === 'ShiftLeft') {
        this.stanceButtons.set(code, button);
        button.setAttribute('aria-pressed', 'false');
      }
      if (code === 'KeyC') {
        // The right thumb can still aim while the left thumb moves the stick.
        button.onpointermove = event => {
          const pointer = this.crouchPointer;
          if (!pointer || pointer.id !== event.pointerId) return;
          if (this.looking === undefined) look(event.clientX - pointer.x, event.clientY - pointer.y);
          pointer.x = event.clientX;
          pointer.y = event.clientY;
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = event => {
          if (this.crouchPointer?.id !== event.pointerId) return;
          this.crouchPointer = undefined;
          this.releaseCrouch();
        };
      }
      button.onpointerdown = event => {
        event.preventDefault();
        if (code === 'KeyC') {
          if (this.crouchPointer) return;
          button.setPointerCapture(event.pointerId);
          this.crouchPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }
        press(code, event);
      };
    }
    this.setLayout({});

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
  }

  setLayout(layout: TouchLayout): void {
    this.layout = layout;
    if (this.root.clientWidth && this.root.clientHeight) this.panel.arrange(layout);
  }

  showStance(code: 'KeyC' | 'ShiftLeft' | ''): void {
    if (this.stance === code) return;
    this.stance = code;
    this.stanceButtons.forEach((button, action) => button.setAttribute('aria-pressed', String(action === code)));
  }

  private center(): void {
    this.moving = undefined;
    this.x = this.y = 0;
    this.knob.style.transform = '';
  }

  reset(locked?: boolean): void {
    this.center();
    this.looking = undefined;
    this.crouchPointer = undefined;
    this.showStance('');
    if (locked !== undefined) this.root.hidden = locked;
    if (!this.root.hidden) this.setLayout(this.layout);
  }

  dispose(canvas: HTMLCanvasElement): void {
    canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null;
    this.root.remove();
  }
}
