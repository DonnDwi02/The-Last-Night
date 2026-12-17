import type { GamepadInput } from '../game/GamepadInput';
import { GAME_SAVE_KEY, type GameSaveData, type GameSaveStore } from '../systems/GameSave';
import { checkpointName } from './PlayerText';
import type { SettingRows } from './Settings';

const controls = [
  ['Bergerak / melihat', 'WASD / Mouse', 'LS / RS'],
  ['Lari / merunduk', 'Shift / C', 'LT atau L3 / B'],
  ['Interaksi / sembunyi', 'E', 'A'],
  ['Pilih barang', '1–4', 'LB / RB'],
  ['Jatuhkan barang', 'G', 'R3'],
  ['Senter / alat kejut', 'F / Q', 'X / RT'],
  ['Inventaris', 'I / Tab', 'View'],
  ['Jurnal', 'J', 'Y'],
  ['Ukuran peta', 'M', '—'],
  ['Jeda / simpan', 'Esc', 'Menu'],
];

type Page = 'home' | 'help' | 'confirm' | 'settings';

/** Modal while the loaded mansion waits for the player's choice. */
export class MainMenu {
  private readonly dialog = document.createElement('dialog');
  private readonly panel = document.createElement('section');
  private readonly hint = document.createElement('footer');
  private readonly status = document.createElement('p');
  private buttons: HTMLButtonElement[] = [];
  private index = 0;
  private page: Page = 'home';
  private usingPad = false;

  constructor(
    private readonly store: GameSaveStore,
    private readonly play: (save: GameSaveData | undefined, usingPad: boolean) => boolean,
    private readonly rows: SettingRows,
  ) {
    this.dialog.className = 'main-menu';
    this.dialog.setAttribute('aria-label', 'Menu utama The Last Night');
    this.dialog.innerHTML = '<div class="menu-mansion" aria-hidden="true"></div>';
    this.panel.className = 'menu-panel';
    this.status.className = 'menu-status';
    this.status.setAttribute('role', 'status');
    this.dialog.append(this.panel, this.hint);
    this.dialog.oncancel = event => { event.preventDefault(); this.back(); };
    document.body.append(this.dialog);
    this.dialog.showModal();
    this.home();
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('storage', this.onStorage);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('storage', this.onStorage);
    this.dialog.close();
    this.dialog.remove();
  }

  private readonly onStorage = (event: StorageEvent): void => {
    if (this.page !== 'help' && (event.key === GAME_SAVE_KEY || event.key === null)) this.home();
  };

  private begin(page: Page, heading: string): void {
    this.page = page;
    this.buttons = [];
    this.index = 0;
    this.status.textContent = '';
    this.panel.innerHTML = heading;
    this.inputHint(this.usingPad);
  }

  private button(label: string, action: () => void, detail?: string): void {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (detail) {
      const note = document.createElement('small');
      note.textContent = detail;
      button.append(note);
    }
    const index = this.buttons.length;
    button.addEventListener('focus', () => { this.index = index; });
    button.addEventListener('pointermove', () => {
      if (this.usingPad) this.inputHint(false);
      if (document.activeElement !== button) button.focus({ preventScroll: true });
    });
    button.addEventListener('click', event => {
      if (event.isTrusted) this.usingPad = false;
      action();
    });
    this.panel.append(button);
    this.buttons.push(button);
  }

  private home(message = '', focus?: 'help' | 'new' | 'settings'): void {
    const result = this.store.load();
    this.begin('home', `
      <h1><span>THE LAST</span> NIGHT</h1>
      <div class="menu-ornament" aria-hidden="true">
        <svg viewBox="0 0 80 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M24 10.5H75V14H72V20H68V16H64V20H60V14H24M30 7V17M34 8V16"/>
          <path d="M14 2Q22 1 21 7C28 7 28 17 21 17Q22 23 14 22Q6 23 7 17C0 17 0 7 7 7Q6 1 14 2Z"/>
          <path d="M14 7L19 12L14 17L9 12Z"/>
        </svg>
      </div>`);
    if (result.status === 'ok' && this.playable(result.data)) {
      const { checkpoint, lives } = result.data;
      const place = checkpointName(checkpoint === 'storage' ? 'Storage Room' : 'Bedroom', true);
      this.button('Lanjutkan', () => this.resume(), `${place} · ${lives} nyawa`);
    }
    const newIndex = this.buttons.length;
    this.button('Mulai Baru', () => this.startNew());
    this.button('Cara Bermain', () => this.help());
    this.button('Pengaturan', () => this.settings());
    this.status.textContent = message || (
      result.status === 'unavailable' ? 'Penyimpanan browser tidak tersedia. Progres tidak dapat disimpan.' :
      result.status === 'invalid' ? 'Simpanan tidak dapat dibaca.' :
      result.status === 'ok' && !this.playable(result.data) ? 'Permainan sebelumnya telah berakhir.' : ''
    );
    this.panel.append(this.status);
    this.select(focus === 'settings' ? newIndex + 2 : focus === 'help' ? newIndex + 1 : focus === 'new' ? newIndex : 0);
  }

  private playable(save: GameSaveData): boolean {
    return save.ending === 'none' && save.lives > 0;
  }

  private resume(): void {
    const result = this.store.load();
    if (result.status !== 'ok' || !this.playable(result.data)) {
      this.home('Simpanan tidak lagi tersedia untuk dilanjutkan.');
    } else if (!this.play(result.data, this.usingPad)) {
      this.home('Simpanan tidak cocok dengan rumah yang dimuat.');
    }
  }

  private startNew(): void {
    const result = this.store.load();
    if (result.status === 'missing' || result.status === 'unavailable') {
      this.play(undefined, this.usingPad);
      return;
    }
    this.begin('confirm', `<h2>Mulai baru?</h2>
      <p>Simpanan lama akan dihapus. Kamu akan kembali ke sel di B1.</p>`);
    this.button('Batal', () => this.back());
    this.button('Hapus dan mulai', () => {
      const latest = this.store.load();
      if (latest.status !== result.status ||
          (latest.status === 'ok' && result.status === 'ok' && latest.data.savedAt !== result.data.savedAt)) {
        this.home('Simpanan telah berubah. Periksa kembali pilihanmu.');
      } else if (!this.store.clear()) {
        this.home('Simpanan lama tidak dapat dihapus.');
      } else {
        this.play(undefined, this.usingPad);
      }
    });
    this.select(0);
  }

  private help(): void {
    this.begin('help', `<h2>Cara Bermain</h2>
      <p>Periksa catatan, foto, dan kalender untuk membuka sel. Ikuti petunjuk di peta, hindari penjaga, lalu cari jalan keluar melalui gerbang.</p>
      <table><thead><tr><th>Aksi</th><th>Keyboard</th><th>Kontroler</th></tr></thead>
        <tbody>${controls.map(([action, key, pad]) =>
          `<tr><th>${action}</th><td>${key}</td><td>${pad}</td></tr>`).join('')}</tbody>
      </table>
      <p>Klik area permainan untuk mengendalikan kamera. Pilih Simpan di menu Jeda sebelum keluar.</p>`);
    this.button('Kembali', () => this.back());
    this.select(0);
    this.panel.scrollTop = 0;
  }

  private settings(): void {
    this.begin('settings', `<h2>Pengaturan</h2>
      <p>← / → atau klik untuk memilih. Kesulitan berlaku untuk permainan baru. Lanjutkan mengikuti simpanan.</p>
      <table><thead><tr><th>Mode</th><th>Nyawa</th><th>Keypad</th><th>Musuh</th></tr></thead>
      <tbody><tr><th>Easy</th><td>5</td><td>Tanpa batas</td><td>Lambat</td></tr>
      <tr><th>Normal</th><td>3</td><td>5 percobaan</td><td>Sedang</td></tr>
      <tr><th>Hard</th><td>2</td><td>3 percobaan</td><td>Cepat</td></tr></tbody></table>
      <p>Normal dan Hard mengunci keypad selama 10 detik setelah batas kesalahan tercapai.</p>`);
    this.rows.forEach((row, i) => this.button(row.label(), () => row.adjust(this.buttons[i], 1)));
    this.button('Kembali', () => this.back());
    this.select(0);
  }

  private back(): void {
    if (this.page === 'settings') return this.home('', 'settings');
    if (this.page !== 'home') this.home('', this.page === 'help' ? 'help' : 'new');
  }

  private select(index: number): void {
    this.index = (index + this.buttons.length) % this.buttons.length;
    this.buttons[this.index].focus();
  }

  private move(step: number): void {
    if (this.page === 'help') this.panel.scrollTop += step * 100;
    else this.select(this.index + step);
  }

  private inputHint(pad: boolean): void {
    this.usingPad = pad;
    if (this.page === 'help') {
      this.hint.innerHTML = `<kbd>↑ ↓</kbd> Gulir <kbd>${pad ? 'B' : 'Esc'}</kbd> Kembali`;
      return;
    }
    const back = this.page !== 'home';
    this.hint.innerHTML = pad
      ? '<kbd>↑ ↓</kbd> Pilih <kbd>A</kbd> Buka' + (back ? ' <kbd>B</kbd> Kembali' : '')
      : '<kbd>↑ ↓</kbd> Pilih <kbd>Enter</kbd> Buka' + (back ? ' <kbd>Esc</kbd> Kembali' : '');
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    event.stopPropagation();
    const { key } = event;
    if (key === 'Tab') return;
    const step = key === 'ArrowUp' || key === 'ArrowLeft' || event.code === 'KeyW' ? -1 :
      key === 'ArrowDown' || key === 'ArrowRight' || event.code === 'KeyS' ? 1 : 0;
    if (this.usingPad) this.inputHint(false);
    if (this.page === 'settings' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      this.rows[this.index]?.adjust(this.buttons[this.index], step);
    } else if (step) this.move(step);
    else if (key === 'Escape') { if (!event.repeat) this.back(); }
    else if (key === 'Enter' || key === ' ') { if (!event.repeat) this.buttons[this.index].click(); }
    else return;
    event.preventDefault();
  };

  navigate(pad: GamepadInput): void {
    const step = pad.dy || pad.dx;
    if (!pad.active || (!step && !pad.pressed(0) && !pad.pressed(1))) return;
    if (!this.usingPad) this.inputHint(true);
    if (pad.pressed(1)) this.back();
    else if (pad.pressed(0)) this.buttons[this.index].click();
    else if (this.page === 'settings' && pad.dx) this.rows[this.index]?.adjust(this.buttons[this.index], pad.dx);
    else this.move(step);
  }
}
