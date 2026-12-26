import { touchDevice } from '../game/TouchControls';
import { TouchLayoutEditor } from './TouchLayoutEditor';
import type { GamepadInput } from '../game/GamepadInput';
import { defaultButtons, keyActions, keyLabel, keyList, padActions, padLabel, supportedKey, type KeyAction } from '../game/Bindings';
import { defaults, controlsDefault, difficulties, qualities, ranges, type RangeKey, type Settings } from './Settings';
import './SettingsMenu.css';

const categories = ['Permainan', 'Grafis', 'Audio', 'Kontrol', 'Aksesibilitas'];
type Action = { element: HTMLButtonElement | HTMLInputElement; adjust?: (step: number) => void };
type SwitchKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

export interface SettingsHost {
  values: Settings;
  preview(values: Settings): void;
  apply(values: Settings): boolean;
}

export class SettingsMenu {
  private readonly draft: Settings;
  private readonly root = document.createElement('section');
  private readonly status = document.createElement('p');
  private actions: Action[] = [];
  private index = 0;
  private category = 0;
  private confirm?: 'discard' | 'reset' | 'controls';
  private fullscreenButton?: HTMLButtonElement;
  private pending = false;
  private layoutEditor?: TouchLayoutEditor;
  private device?: 'keyboard' | 'pad';
  private binding?: KeyAction | number;
  private returnIndex = 0;

  constructor(parent: HTMLElement, private host: SettingsHost, private playing: boolean, private leave: () => void) {
    this.draft = { ...host.values };
    this.root.className = 'settings-sheet';
    this.status.className = 'settings-status';
    this.status.setAttribute('role', 'status');
    parent.replaceChildren(this.root);
    document.addEventListener('fullscreenchange', this.syncFullscreen);
    this.draw();
  }

  dispose(): void {
    this.layoutEditor?.dispose();
    document.removeEventListener('fullscreenchange', this.syncFullscreen);
    this.fullscreenButton = undefined;
  }

  private get dirty(): boolean {
    return (Object.keys(defaults) as (keyof Settings)[]).some(key =>
      this.host.values[key] !== this.draft[key] && JSON.stringify(this.host.values[key]) !== JSON.stringify(this.draft[key]));
  }

  private change(): void {
    this.host.preview(this.draft);
    this.status.textContent = this.dirty ? 'Perubahan belum diterapkan.' : '';
  }

  private focus(index: number): void {
    this.index = (index + this.actions.length) % this.actions.length;
    this.actions[this.index].element.focus();
  }

  private move(dx: number, dy: number): void {
    if (this.device && this.binding === undefined && window.matchMedia?.('(min-width: 621px)').matches) {
      // Two columns followed by one full-width Back button.
      const end = this.actions.length - 1;
      if (dx) this.focus(this.index + dx);
      else if (this.index === end) this.focus(dy > 0 ? 0 : end - 1);
      else {
        const next = this.index + dy * 2;
        this.focus(next < 0 ? end : Math.min(end, next));
      }
    } else if (dy || this.device) this.focus(this.index + (dy || dx));
    else this.actions[this.index].adjust?.(dx);
  }

  private register(element: Action['element'], adjust?: Action['adjust']): void {
    const i = this.actions.length;
    this.actions.push({ element, adjust });
    element.addEventListener('focus', () => { this.index = i; });
  }

  private button(parent: HTMLElement, text: string, click: () => void, adjust?: Action['adjust']): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', click);
    this.register(button, adjust);
    parent.append(button);
    return button;
  }

  private slider(parent: HTMLElement, key: RangeKey, name: string): void {
    const [min, max] = ranges[key];
    const label = document.createElement('label');
    const input = document.createElement('input');
    const output = document.createElement('output');
    label.textContent = name;
    input.type = 'range';
    input.setAttribute('aria-label', name);
    input.min = String(min);
    input.max = String(max);
    input.value = String(this.draft[key]);
    output.textContent = input.value + '%';
    const update = (value: number) => {
      this.draft[key] = Math.max(min, Math.min(max, value));
      input.value = String(this.draft[key]);
      output.textContent = input.value + '%';
      this.change();
    };
    input.addEventListener('input', () => update(Number(input.value)));
    this.register(input, step => update(this.draft[key] + step));
    label.append(input, output);
    parent.append(label);
  }

  private choice(parent: HTMLElement, label: string, options: string[], current: string, pick: (i: number) => void): void {
    let i = options.indexOf(current);
    const change = (step: number) => {
      i = (i + step + options.length) % options.length;
      pick(i);
      button.textContent = label + ' · ' + options[i];
      this.change();
    };
    const button = this.button(parent, label + ' · ' + current, () => change(1), change);
  }

  private toggle(parent: HTMLElement, key: SwitchKey, label: string): void {
    this.choice(parent, label, ['Nonaktif', 'Aktif'], this.draft[key] ? 'Aktif' : 'Nonaktif', i => { this.draft[key] = !!i; });
  }

  private info(parent: HTMLElement, text: string): void {
    const p = document.createElement('p');
    p.textContent = text;
    parent.append(p);
  }

  private readonly syncFullscreen = (): void => {
    if (this.fullscreenButton) this.fullscreenButton.textContent = document.fullscreenElement ? 'Keluar dari layar penuh' : 'Layar penuh';
  };

  private async fullscreen(): Promise<void> {
    if (this.pending) return;
    this.pending = true;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      this.status.textContent = 'Browser menolak layar penuh. Coba klik langsung tombol layar penuh.';
    } finally {
      this.pending = false;
      this.syncFullscreen();
    }
  }

  private content(body: HTMLElement): void {
    const s = this.draft;
    switch (this.category) {
      case 0:
        if (this.playing) this.info(body, 'Kesulitan · ' + difficulties[s.difficulty] + ' (tetap selama permainan)');
        else this.choice(body, 'Kesulitan', Object.values(difficulties), difficulties[s.difficulty],
          i => { s.difficulty = (Object.keys(difficulties) as Settings['difficulty'][])[i]; });
        this.info(body, 'Easy · 5 nyawa, percobaan tanpa batas. Musuh lebih mudah dihindari.\nNormal · 3 nyawa, 5 percobaan. Direkomendasikan.\nHard · 2 nyawa, 3 percobaan. Musuh lebih agresif.');
        this.info(body, 'Setelah batas tercapai, keypad terkunci 10 detik. Kesulitan hanya berlaku untuk Mulai Baru. Lanjutkan mengikuti simpanan.');
        this.toggle(body, 'minimap', 'Peta mini');
        this.toggle(body, 'keyMarkers', 'Penanda kunci di peta');
        this.toggle(body, 'objective', 'Tujuan');
        this.toggle(body, 'crosshair', 'Titik bidik');
        this.toggle(body, 'hints', 'Petunjuk kontrol');
        this.toggle(body, 'hud', 'Nyawa, titik simpan dan slot');
        break;
      case 1:
        this.choice(body, 'Kualitas', Object.values(qualities), qualities[s.quality],
          i => { s.quality = (Object.keys(qualities) as Settings['quality'][])[i]; });
        this.info(body, 'Rendah mengurangi resolusi dan detail bayangan. Sedang mempertahankan tampilan asli. Tinggi memperhalus bayangan dengan beban grafis lebih besar.');
        this.slider(body, 'renderScale', 'Skala resolusi');
        this.slider(body, 'brightness', 'Kecerahan');
        this.choice(body, 'Batas FPS', ['Tanpa batas', '30', '60'], s.fps ? String(s.fps) : 'Tanpa batas', i => { s.fps = [0, 30, 60][i]; });
        if (document.fullscreenEnabled && typeof document.documentElement?.requestFullscreen === 'function' && typeof document.exitFullscreen === 'function') {
          this.fullscreenButton = this.button(body, '', () => void this.fullscreen());
          this.syncFullscreen();
          this.info(body, 'Layar penuh berlaku langsung untuk jendela ini. Pengaturan grafis lainnya berlaku setelah diterapkan.');
        } else this.info(body, 'Layar penuh tidak tersedia di browser ini.');
        break;
      case 2:
        this.slider(body, 'volume', 'Volume umum');
        this.info(body, 'Mengatur seluruh musik dan efek suara. Geser ke 0% untuk membisukan permainan.');
        break;
      case 3:
        if (touchDevice()) {
          this.button(body, 'Atur posisi tombol', () => {
            this.layoutEditor = new TouchLayoutEditor(s.touchLayout, layout => {
              this.layoutEditor?.dispose();
              this.layoutEditor = undefined;
              if (layout) {
                s.touchLayout = layout;
                this.draw(undefined, true);
                this.change();
                if (this.dirty) this.status.textContent = 'Pilih Terapkan untuk menyimpan posisi tombol.';
              }
            });
          }).className = 'layout-launch';
          this.info(body, 'Geser tombol dan joystick. Posisi potret dan lanskap disimpan terpisah.');
        }
        this.slider(body, 'sensitivity', touchDevice() ? 'Sensitivitas usapan' : 'Sensitivitas mouse');
        this.slider(body, 'controllerSensitivity', 'Sensitivitas kontroler');
        this.choice(body, 'Mode jongkok', ['Tahan', 'Tekan sekali'], s.toggleCrouch ? 'Tekan sekali' : 'Tahan',
          i => { s.toggleCrouch = i === 1; });
        this.info(body, 'Tahan tombol selama jongkok atau tekan sekali untuk jongkok dan sekali lagi untuk berdiri. Berlaku untuk keyboard, mouse, kontroler dan layar sentuh.');
        this.toggle(body, 'invertMouse', touchDevice() ? 'Balik sumbu Y usapan' : 'Balik sumbu Y mouse');
        this.toggle(body, 'invertController', 'Balik sumbu Y kontroler');
        this.slider(body, 'deadzone', 'Zona mati stik');
        this.toggle(body, 'swapSticks', 'Tukar stik gerak dan kamera');
        this.button(body, 'Atur keyboard dan mouse', () => this.bindings('keyboard'));
        this.button(body, 'Atur tombol kontroler', () => this.bindings('pad'));
        this.button(body, 'Reset kontrol', () => this.draw('controls'));
        this.info(body, 'Pilih perangkat untuk mengubah tombol. Tekan Terapkan untuk menyimpan.');
        break;
      case 4:
        this.slider(body, 'textSize', 'Ukuran teks');
        this.slider(body, 'hudSize', 'Ukuran HUD');
        this.slider(body, 'crosshairSize', 'Ukuran titik bidik');
        this.toggle(body, 'crosshair', 'Titik bidik');
        this.toggle(body, 'reducedMotion', 'Kurangi animasi menu dan getaran kamera');
        this.toggle(body, 'contrast', 'Kontras tinggi');
    }
  }

  private bindings(device: 'keyboard' | 'pad', message = ''): void {
    this.device = device;
    this.binding = undefined;
    this.actions = [];
    const heading = document.createElement('h2');
    heading.textContent = device === 'pad' ? 'Tombol kontroler' : 'Keyboard dan mouse';
    this.root.replaceChildren(heading);
    this.info(this.root, device === 'pad'
      ? 'Pilih aksi lalu tekan tombol kontroler. Pemetaan juga berlaku di menu dan keypad.'
      : 'Pilih aksi lalu tekan tombol keyboard atau gunakan area klik mouse. Esc selalu bisa menjeda permainan.');
    this.info(this.root, 'Tombol yang sudah dipakai akan ditukar. Kembali ke Kontrol untuk menerapkan perubahan.');
    this.status.textContent = message;
    this.root.append(this.status);
    const list = document.createElement('div');
    list.className = 'binding-list';
    const row = (id: KeyAction | number, name: string, label: string) => {
      this.button(list, name + ' · ' + label, () => this.listen(id, name));
    };
    if (device === 'pad') padActions.forEach((name, i) => row(i, name, padLabel(this.draft.buttons, i)));
    else for (const id of keyList) row(id, keyActions[id], keyLabel(this.draft.keyboard[id]));
    this.root.append(list);
    this.button(this.root, 'Kembali ke Kontrol', () => this.back());
    this.focus(this.returnIndex);
  }

  private listen(id: KeyAction | number, name: string): void {
    this.binding = id;
    this.returnIndex = this.index;
    this.actions = [];
    const heading = document.createElement('h2');
    heading.textContent = name;
    this.root.replaceChildren(heading);
    if (typeof id === 'number') {
      this.info(this.root, 'Tekan tombol kontroler atau pilih di bawah. Tekan tombol yang sama untuk mempertahankannya.');
      const choices = document.createElement('div');
      choices.className = 'binding-choices';
      defaultButtons.forEach(i => {
        const button = this.button(choices, padLabel(defaultButtons, i), () => this.assignButton(id, i));
        button.setAttribute('aria-pressed', String(this.draft.buttons[id] === i));
      });
      this.root.append(choices);
    } else {
      this.info(this.root, 'Tekan tombol keyboard atau klik kotak di bawah dengan tombol mouse yang diinginkan. Esc untuk membatalkan.');
      const area = document.createElement('div');
      area.className = 'binding-mouse';
      area.textContent = 'Klik di sini untuk memakai tombol mouse';
      area.addEventListener('contextmenu', e => e.preventDefault());
      area.addEventListener('mousedown', e => {
        e.preventDefault();
        this.assignKey(id, 'Mouse' + e.button);
      });
      this.root.append(area);
    }
    this.status.textContent = 'Menunggu tombol…';
    this.root.append(this.status);
    this.button(this.root, 'Batal', () => this.back());
    this.focus(typeof id === 'number' ? this.draft.buttons[id] : 0);
  }

  private assignKey(id: KeyAction, code: string): void {
    if (!supportedKey(code) || code === 'Escape') {
      this.status.textContent = 'Tombol tidak didukung. Coba tombol lain.';
      return;
    }
    const layout = { ...this.draft.keyboard };
    const other = keyList.find(key => layout[key] === code && key !== id);
    if (other && layout[id] === 'Escape') {
      this.status.textContent = 'Esc dicadangkan. Pilih tombol jeda yang belum dipakai.';
      return;
    }
    if (other) layout[other] = layout[id];
    layout[id] = code;
    this.draft.keyboard = layout;
    this.bindings('keyboard', other ? 'Ditukar dengan ' + keyActions[other] + '.' : 'Tombol dipilih.');
  }

  private assignButton(id: number, button: number): void {
    const layout = [...this.draft.buttons];
    const other = layout.indexOf(button);
    layout[other] = layout[id];
    layout[id] = button;
    this.draft.buttons = layout;
    this.bindings('pad', other !== id ? 'Ditukar dengan ' + padActions[other] + '.' : 'Tombol tetap.');
  }

  private draw(confirm?: SettingsMenu['confirm'], focusApply = false): void {
    this.actions = [];
    this.fullscreenButton = undefined;
    this.confirm = confirm;
    const heading = document.createElement('h2');
    heading.textContent = 'Pengaturan';
    this.root.replaceChildren(heading);
    if (confirm) {
      this.info(this.root, confirm === 'discard' ? 'Keluar dan buang perubahan yang belum diterapkan?' :
        confirm === 'controls' ? 'Kembalikan pengaturan kontrol ke nilai awal?' : 'Kembalikan semua pengaturan ke nilai awal? Progres permainan tetap tersimpan.');
      this.button(this.root, 'Batal', () => this.draw());
      this.button(this.root, confirm === 'discard' ? 'Buang perubahan' : 'Reset', () => {
        if (confirm === 'discard') {
          this.host.preview(this.host.values);
          this.leave();
        } else {
          Object.assign(this.draft, confirm === 'controls' ? controlsDefault : defaults);
          if (this.playing) this.draft.difficulty = this.host.values.difficulty;
          this.change();
          this.draw();
        }
      });
      this.focus(0);
      return;
    }
    const tabs = document.createElement('nav');
    tabs.setAttribute('aria-label', 'Kategori pengaturan');
    categories.forEach((name, i) => {
      const tab = this.button(tabs, name, () => this.switchTab(i), step => this.switchTab(i + step));
      tab.setAttribute('aria-current', String(i === this.category));
    });
    const body = document.createElement('div');
    body.className = 'settings-content';
    this.content(body);
    const actions = document.createElement('div');
    actions.className = 'settings-actions';
    const applyIndex = this.actions.length;
    this.button(actions, 'Terapkan', () => {
      const saved = this.host.apply(this.draft);
      this.status.textContent = saved ? 'Pengaturan diterapkan.' : 'Pengaturan berlaku selama sesi ini. Penyimpanan browser tidak tersedia.';
    });
    this.button(actions, 'Reset Default', () => this.draw('reset'));
    this.button(actions, 'Kembali', () => this.back());
    this.root.append(tabs, body, this.status, actions);
    this.focus(focusApply ? applyIndex : categories.length);
  }

  private switchTab(i: number): void {
    this.category = (i + categories.length) % categories.length;
    this.draw();
  }

  back(): void {
    if (this.layoutEditor) {
      this.layoutEditor.dispose();
      this.layoutEditor = undefined;
      return;
    }
    if (this.binding !== undefined && this.device) this.bindings(this.device);
    else if (this.device) {
      this.device = undefined;
      this.returnIndex = 0;
      this.draw(undefined, true);
      this.change();
    } else if (this.confirm) this.draw();
    else if (this.dirty) this.draw('discard');
    else this.leave();
  }

  key(event: KeyboardEvent): void {
    if (this.layoutEditor) return;
    const key = event.key || event.code;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.binding !== undefined) {
      event.preventDefault();
      if (event.repeat) return;
      if (key === 'Escape') this.back();
      else if (typeof this.binding === 'string') this.assignKey(this.binding, event.code);
      else if (key === 'Enter' || key === ' ' || key === 'Space') this.actions[this.index].element.click();
      else if (key === 'Tab') this.focus(this.index + (event.shiftKey ? -1 : 1));
      else if (key === 'ArrowLeft' || key === 'ArrowRight') this.focus(this.index + (key === 'ArrowLeft' ? -1 : 1));
      else if (key === 'ArrowUp' || key === 'ArrowDown') this.focus(this.index + (key === 'ArrowUp' ? -4 : 4));
      return;
    }
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' ','Space','Escape','Tab'].includes(key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === 'Escape') this.back();
    else if (key === 'Tab') this.focus(this.index + (event.shiftKey ? -1 : 1));
    else if (key === 'ArrowUp' || key === 'ArrowDown') this.move(0, key === 'ArrowUp' ? -1 : 1);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') this.move(key === 'ArrowLeft' ? -1 : 1, 0);
    else this.actions[this.index].element.click();
  }

  navigate(pad: GamepadInput): void {
    if (!pad.active) return;
    if (this.layoutEditor) {
      if (pad.pressed(1) || pad.pressed(9)) this.back();
      return;
    }
    if (typeof this.binding === 'number') {
      const physical = defaultButtons.find(i => pad.physicalPressed(i));
      if (physical !== undefined) this.assignButton(this.binding, physical);
      return;
    }
    if (this.binding !== undefined) {
      if (pad.pressed(1) || pad.pressed(9)) this.back();
      return;
    }
    if (pad.pressed(1) || pad.pressed(9)) this.back();
    else if (pad.pressed(0)) this.actions[this.index].element.click();
    else if (!this.device && !this.confirm && (pad.pressed(4) || pad.pressed(5))) this.switchTab(this.category + (pad.pressed(4) ? -1 : 1));
    else if (pad.dy || pad.dx) this.move(pad.dx, pad.dy);
  }
}
