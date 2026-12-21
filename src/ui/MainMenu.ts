import type { GamepadInput } from '../game/GamepadInput';
import { GAME_SAVE_KEY, type GameSaveData, type GameSaveStore } from '../systems/GameSave';
import { checkpointName } from './PlayerText';
import { difficulties } from './Settings';
import { SettingsMenu, type SettingsHost } from './SettingsMenu';
import { guide } from './ControlGuide';
import { padLabel } from '../game/Bindings';

export function saveSummary(data: GameSaveData): string {
  const place = checkpointName(data.checkpoint === 'storage' ? 'Storage Room' : 'Bedroom', data.layout === 'prison');
  const date = new Date(data.savedAt);
  const when = Number.isFinite(date.getTime()) ? date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Waktu tidak tersedia';
  const progress = data.fuseInstalled ? 'Listrik aktif' : data.inventory.includes('Fuse') ? 'Sekring dibawa' :
    data.inventory.includes('Master Key') ? 'Kunci Utama dibawa' : data.puzzle.solved ? 'Kode terpecahkan' :
    'Petunjuk ' + data.puzzle.examinedClues.length + '/3';
  return [place, difficulties[data.puzzle.difficulty], data.lives + ' nyawa', when, progress].join(' · ');
}

type Page = 'home' | 'help' | 'confirm' | 'settings' | 'loading' | 'ready';

/** Modal while the loaded mansion waits for the player's choice. */
export class MainMenu {
  private readonly dialog = document.createElement('dialog');
  private readonly panel = document.createElement('section');
  private readonly hint = document.createElement('footer');
  private readonly status = document.createElement('p');
  private buttons: HTMLButtonElement[] = [];
  private index = 0;
  private page: Page = 'home';
  private editor?: SettingsMenu;
  private usingPad = false;

  constructor(
    private readonly store: GameSaveStore,
    private readonly play: (save: GameSaveData | undefined, usingPad: boolean) => boolean,
    private readonly host: SettingsHost,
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
    this.editor?.dispose();
    window.removeEventListener('keydown', this.onKey, { capture: true });
    window.removeEventListener('storage', this.onStorage);
    this.dialog.close();
    this.dialog.remove();
  }

  showLoading(message = 'Permainan sedang disiapkan.'): void {
    this.begin('loading', '<h2>Memuat mansion</h2>');
    this.status.textContent = message;
    this.panel.append(this.status);
    this.hint.textContent = 'Mohon tunggu';
    this.panel.tabIndex = -1;
    this.panel.focus();
  }

  showReady(start: () => void, back: () => void): void {
    this.begin('ready', '<h2>Mansion siap</h2>');
    this.status.textContent = 'Lanjutkan saat kamu siap.';
    this.panel.append(this.status);
    this.button('Mulai', start);
    this.button('Kembali ke Menu', back);
    this.select(0);
  }

  showHome(message = ''): void {
    this.home(message);
  }

  private readonly onStorage = (event: StorageEvent): void => {
    if (this.page === 'home' && (event.key === GAME_SAVE_KEY || event.key === null)) this.home();
  };

  private begin(page: Page, heading: string): void {
    this.editor?.dispose();
    this.editor = undefined;
    this.panel.className = page === 'settings' ? 'menu-panel menu-settings' : 'menu-panel';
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
      this.button('Lanjutkan', () => this.resume(), saveSummary(result.data));
    }
    const newIndex = this.buttons.length;
    this.button('Mulai Baru', () => this.startNew());
    this.button('Pengaturan', () => this.settings());
    this.button('Cara Bermain', () => this.help());
    if (result.status === 'ok' && result.data.ending === 'escape') {
      this.button('Muat hasil', () => this.resume(true));
    }
    this.status.textContent = message || (
      result.status === 'unavailable' ? 'Penyimpanan browser tidak tersedia. Progres tidak dapat disimpan.' :
      result.status === 'invalid' ? 'Simpanan tidak dapat dibaca.' :
      result.status === 'ok' && !this.playable(result.data) ? 'Permainan sebelumnya telah berakhir.' : ''
    );
    this.panel.append(this.status);
    this.select(focus === 'settings' ? newIndex + 1 : focus === 'help' ? newIndex + 2 : focus === 'new' ? newIndex : 0);
  }

  private playable(save: GameSaveData): boolean {
    return save.ending === 'none' && save.lives > 0;
  }

  private resume(results = false): void {
    const result = this.store.load();
    if (result.status !== 'ok' || (results ? result.data.ending !== 'escape' : !this.playable(result.data))) {
      this.home('Simpanan tidak lagi tersedia untuk dilanjutkan.');
    } else if (!this.play(result.data, this.usingPad)) {
      this.home('Simpanan tidak cocok dengan rumah yang dimuat.');
    }
  }

  private startNew(): void {
    const result = this.store.load();
    const intro = `<h2>Mulai baru?</h2>
      <p>Nara datang untuk mendigitalkan arsip keluarga. Menurut catatan keluarga, Mira pergi atas kemauannya sendiri. Lalu Nara menemukan nama Mira di daftar tahanan.</p>`;
    if (result.status === 'missing' || result.status === 'unavailable') {
      this.begin('confirm', intro);
      this.button('Batal', () => this.back());
      this.button('Ya, mulai', () => this.play(undefined, this.usingPad));
      this.select(1);
      return;
    }
    this.begin('confirm', `${intro}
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
    this.begin('help', '<h2>Cara Bermain</h2>' + guide(this.host.values));
    this.button('Kembali', () => this.back());
    this.select(0);
    this.panel.scrollTop = 0;
  }

  private settings(): void {
    this.begin('settings', '');
    this.editor = new SettingsMenu(this.panel, this.host, false, () => this.home('', 'settings'));
  }

  private back(): void {
    if (this.editor) return this.editor.back();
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
    const label = (i: number) => padLabel(this.host.values.buttons, i);
    if (this.page === 'settings') {
      this.hint.textContent = pad ? label(4) + ' / ' + label(5) + ' Kategori · ↑ ↓ Pilih · ← → Ubah · ' + label(1) + ' Kembali' : '↑ ↓ Pilih · ← → Ubah · Enter Buka · Esc Kembali';
      return;
    }
    if (this.page === 'help') {
      this.hint.innerHTML = `<kbd>↑ ↓</kbd> Gulir <kbd>${pad ? label(1) : 'Esc'}</kbd> Kembali`;
      return;
    }
    const back = this.page !== 'home';
    this.hint.innerHTML = pad
      ? '<kbd>↑ ↓</kbd> Pilih <kbd>' + label(0) + '</kbd> Buka' + (back ? ' <kbd>' + label(1) + '</kbd> Kembali' : '')
      : '<kbd>↑ ↓</kbd> Pilih <kbd>Enter</kbd> Buka' + (back ? ' <kbd>Esc</kbd> Kembali' : '');
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    event.stopPropagation();
    if (this.page === 'loading') {
      event.preventDefault();
      return;
    }
    const { key } = event;
    if (this.usingPad) this.inputHint(false);
    if (this.editor) return this.editor.key(event);
    if (key === 'Tab') {
      event.preventDefault();
      this.select(this.index + (event.shiftKey ? -1 : 1));
      return;
    }
    if (key === 'Escape') { if (!event.repeat) this.back(); }
    else if (key === 'Enter' || key === ' ') { if (!event.repeat) this.buttons[this.index].click(); }
    else if (key === 'ArrowUp' || key === 'ArrowLeft') this.move(-1);
    else if (key === 'ArrowDown' || key === 'ArrowRight') this.move(1);
    else if (event.code === this.host.values.keyboard.KeyW) this.move(-1);
    else if (event.code === this.host.values.keyboard.KeyS) this.move(1);
    else return;
    event.preventDefault();
  };

  navigate(pad: GamepadInput): void {
    if (this.page === 'loading') return;
    if (this.editor) {
      this.editor.navigate(pad);
      if (pad.active && (!this.usingPad || pad.pressed(0))) this.inputHint(true);
      return;
    }
    const step = pad.dy || pad.dx;
    if (!pad.active || (!step && !pad.pressed(0) && !pad.pressed(1))) return;
    if (!this.usingPad) this.inputHint(true);
    if (pad.pressed(1)) this.back();
    else if (pad.pressed(0)) this.buttons[this.index].click();
    else this.move(step);
  }
}
