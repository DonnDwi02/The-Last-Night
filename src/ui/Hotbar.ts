import { itemName } from './PlayerText';

export const icons: Record<string, string> = {
  Flashlight: '<g transform="rotate(38 16 16)"><path fill="#b9d5d4" d="M9 3h14v6l-3 5v15h-8V14L9 9z"/><path fill="#434d52" d="M13 15h6v12h-6zM10 7h12l-3 5h-6z"/><path stroke="#ffb65e" stroke-width="2" d="M12 14h8"/></g>',
  'Stun Device': '<rect x="9" y="4" width="14" height="24" rx="5" fill="#65797a" stroke="#bed2d4"/><path stroke="#e4c792" stroke-width="2" d="M8 8h16M8 12h16"/><path fill="#ffcb6e" d="M17 14l-5 7h4l-1 5 5-8h-4z"/>',
  'Master Key': '<path stroke="#e1ae60" stroke-width="3.5" fill="none" d="M15 17L5 27m3-3 4 4m-1-7 3 3"/><circle cx="20" cy="12" r="6.5" fill="none" stroke="#f7d289" stroke-width="3.5"/>',
  Fuse: '<g transform="rotate(37 16 16)"><path fill="#e7dbbf" d="M11 6h10v20H11z"/><path fill="#bb894e" d="M10 3h12v6H10zM10 23h12v6H10z"/><path stroke="#793f2c" fill="none" d="M16 10l-2 3 4 6-2 3"/></g>',
};

export const SLOT_COUNT = 4;

export function stunStatus(charges: number, seconds: number): string {
  const state = !charges ? 'Habis' : seconds > 0 ? 'Mendingin' : 'Siap';
  return charges + '/3 daya · ' + state + (seconds > 0 ? ' · ' + Math.ceil(seconds) + ' dtk' : '');
}

export class Hotbar {
  readonly element = document.createElement('div');

  private badge?: HTMLElement;
  private caption?: HTMLElement;
  private lastStatus = '';

  updateStun(charges: number, seconds: number): void {
    if (!this.badge) return;
    const status = stunStatus(charges, seconds);
    if (this.lastStatus === status) return;
    this.lastStatus = status;
    this.badge.textContent = charges + '/3' + (seconds > 0 ? ' ' + Math.ceil(seconds) + ' dtk' : '');
    this.badge.parentElement?.setAttribute('aria-label', 'Alat Kejut · ' + status);
    if (this.caption) this.caption.textContent = 'Alat Kejut · ' + status;
  }

  constructor(private readonly select: (index: number) => void) {
    this.element.className = 'hotbar';
    this.element.setAttribute('aria-label', 'Inventaris');
  }

  render(items: readonly string[], active: number, charges: number, lit: boolean, cooldown: number, keys?: string[]): void {
    this.badge = this.caption = undefined;
    this.lastStatus = '';
    this.element.replaceChildren();
    const label = document.createElement('span');
    label.textContent = items[active] ? itemName(items[active]) : 'Kosong';
    if (items[active] === 'Stun Device') this.caption = label;
    if (items[active] === 'Flashlight') label.textContent += lit ? ' · Menyala' : ' · Mati';
    this.element.append(label);
    for (let i = 0; i < SLOT_COUNT; i++) {
      const slot = document.createElement('button');
      slot.type = 'button';
      const name = items[i];
      slot.className = 'slot';
      slot.setAttribute('aria-current', String(i === active));
      const shortcut = keys?.[i] ?? String(i + 1);
      slot.setAttribute('aria-label', `${shortcut} ${name ? itemName(name) : 'Kosong'}`);
      const key = document.createElement('small');
      key.textContent = shortcut;
      key.title = shortcut;
      slot.disabled = !name;
      if (name) {
        slot.title = itemName(name);
        slot.addEventListener('click', () => this.select(i));
        slot.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' + icons[name] + '</svg>';
        const badge = document.createElement('b');
        if (name === 'Stun Device') this.badge = badge;
        if (name === 'Flashlight') badge.textContent = lit ? 'NYALA' : 'MATI';
        slot.append(badge);
      }
      slot.append(key);
      this.element.append(slot);
    }
    this.updateStun(charges, cooldown);
  }
}
