import { type Box, type TouchId, type TouchLayout, clampPosition, normalizePosition, overlaps, touchIds } from '../game/TouchLayout';
import { TouchPanel, place } from '../game/TouchPanel';

export class TouchLayoutEditor {
  private readonly dialog = document.createElement('dialog');
  private readonly panel = new TouchPanel();
  private readonly layout: TouchLayout;
  private readonly title = document.createElement('strong');
  private readonly hint = document.createElement('span');
  private readonly tools = document.createElement('footer');
  private readonly objective = document.createElement('div');
  private readonly map = document.createElement('div');
  private state!: ReturnType<TouchPanel['arrange']>;
  private drag?: { pointer: number; id: TouchId; startX: number; startY: number; box: Box };

  constructor(initial: TouchLayout, private readonly finish: (layout?: TouchLayout) => void) {
    this.layout = { ...initial };
    this.dialog.className = 'layout-editor';
    this.dialog.setAttribute('aria-label', 'Atur posisi tombol');
    this.dialog.oncancel = event => { event.preventDefault(); this.finish(); };
    const help = document.createElement('div');
    help.className = 'layout-help';
    this.hint.setAttribute('role', 'status');
    help.append(this.title, this.hint);
    this.objective.className = this.map.className = 'layout-zone';
    this.objective.textContent = 'Tujuan';
    this.map.textContent = 'Peta mini';
    const button = (text: string, action: () => void) => {
      const el = document.createElement('button');
      el.textContent = text;
      el.onclick = action;
      this.tools.append(el);
    };
    button('Batal', () => this.finish());
    button('Reset', () => {
      delete this.layout[this.state.orientation];
      this.draw();
      this.hint.textContent = 'Posisi awal untuk arah layar ini.';
    });
    button('Selesai', () => this.finish(this.layout));
    this.panel.root.append(this.objective, this.map, help, this.tools);
    this.dialog.append(this.panel.root);
    document.body.append(this.dialog);
    this.dialog.showModal();
    this.panel.items.forEach((item, id) => {
      item.onpointerdown = event => {
        event.preventDefault();
        if (this.drag || event.button !== 0) return;
        item.setPointerCapture(event.pointerId);
        this.drag = { pointer: event.pointerId, id, startX: event.clientX, startY: event.clientY, box: this.state.boxes[id] };
        item.classList.add('dragging');
      };
      item.onpointermove = event => {
        const drag = this.drag;
        if (!drag || drag.pointer !== event.pointerId) return;
        const { width, height, boxes } = this.state;
        const box = clampPosition({ ...boxes[id], x: boxes[id].x + event.clientX - drag.startX,
          y: boxes[id].y + event.clientY - drag.startY }, width, height);
        drag.box = box;
        place(item, box);
        const blocked = this.blocked(id, box);
        item.classList.toggle('blocked', blocked);
        this.hint.textContent = blocked ? 'Pilih area kosong' : 'Lepaskan untuk menempatkan';
      };
      item.onpointerup = event => {
        const drag = this.drag;
        if (!drag || drag.pointer !== event.pointerId) return;
        const { orientation, width, height, boxes } = this.state;
        const blocked = this.blocked(id, drag.box);
        if (drag.box !== boxes[id] && !blocked) {
          this.layout[orientation] = { ...this.layout[orientation], [id]: normalizePosition(drag.box, width, height) };
        }
        this.draw();
        if (blocked) this.hint.textContent = 'Area terpakai. Coba posisi lain.';
      };
      item.onlostpointercapture = item.onpointercancel = event => {
        if (this.drag?.pointer === event.pointerId) this.draw();
      };
    });
    this.draw();
    window.addEventListener('resize', this.draw);
  }

  private blocked(id: TouchId, box: Box): boolean {
    return touchIds.some(other => id !== other && overlaps(box, this.state.boxes[other])) ||
      Object.values(this.state.reserved).some(zone => overlaps(box, zone));
  }

  private readonly draw = (): void => {
    if (this.drag) this.panel.items.get(this.drag.id)!.classList.remove('dragging', 'blocked');
    this.drag = undefined;
    this.state = this.panel.arrange(this.layout);
    const { orientation, reserved } = this.state;
    place(this.tools, reserved.slots);
    place(this.map, reserved.map);
    place(this.objective, reserved.objective);
    this.title.textContent = orientation === 'portrait' ? 'Potret' : 'Lanskap';
    this.hint.textContent = 'Seret tombol atau joystick';
  };

  dispose(): void {
    window.removeEventListener('resize', this.draw);
    this.dialog.close();
    this.dialog.remove();
  }
}
