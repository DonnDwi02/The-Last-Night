import { touchDevice } from '../game/TouchControls';
import { keyLabel, padLabel, type KeyAction } from '../game/Bindings';
import type { Settings } from './Settings';

export function slotLabels({ keyboard }: Settings): string[] {
  return [keyboard.Digit1, keyboard.Digit2, keyboard.Digit3, keyboard.Digit4].map(keyLabel);
}

export function guide(settings: Settings): string {
  const crouch = settings.toggleCrouch
    ? 'Tekan sekali untuk jongkok dan tekan lagi untuk berdiri.'
    : 'Tahan untuk jongkok dan lepaskan untuk berdiri.';
  if (touchDevice()) return `<p>Putar ponsel mendatar untuk ruang pandang lebih luas. Geser stik kiri untuk berjalan dan usap area kosong untuk melihat.</p>
    <p>Ketuk Lari untuk mulai atau berhenti berlari. ${settings.toggleCrouch
      ? 'Ketuk Runduk untuk jongkok dan ketuk lagi untuk berdiri.'
      : 'Tahan Runduk untuk jongkok dan lepaskan untuk berdiri. Sambil menahan, geser jari untuk mengarahkan kamera.'}</p>
    <p>Arahkan titik tengah ke objek dan ketuk Aksi untuk memeriksa, mengambil, membuka atau bersembunyi.</p>
    <p>Periksa catatan, foto dan kalender untuk membuka sel. Baca ulang petunjuk lewat Jurnal. Ketuk Peta untuk mengubah ukurannya.</p>
    <p>Ketuk slot untuk memilih barang atau buka Tas. Taruh meletakkan barang terpilih. Gunakan Senter dan Kejut setelah mendapatkannya.</p>
    <p>Buka Pengaturan → Kontrol → Atur posisi tombol. Geser tombol atau joystick, pilih Selesai lalu Terapkan. Putar layar untuk mengatur posisi lainnya.</p>`;
  const k = (action: KeyAction) => keyLabel(settings.keyboard[action]);
  const p = (button: number) => padLabel(settings.buttons, button);
  const controls = [
    ['Maju / kiri / mundur / kanan', [k('KeyW'), k('KeyA'), k('KeyS'), k('KeyD')].join(' / '), settings.swapSticks ? 'Stik kanan' : 'Stik kiri'],
    ['Melihat', 'Mouse', settings.swapSticks ? 'Stik kiri' : 'Stik kanan'],
    ['Lari', k('ShiftLeft') + ' atau ' + k('ShiftRight'), p(6) + ' atau ' + p(10)],
    ['Merunduk (jongkok)', k('KeyC'), p(1)],
    ['Interaksi / sembunyi', k('KeyE'), p(0)],
    ['Pilih barang', slotLabels(settings).join(' / '), p(4) + ' / ' + p(5)],
    ['Jatuhkan barang', k('KeyG'), p(11)],
    ['Senter / alat kejut', k('KeyF') + ' / ' + k('KeyQ'), p(2) + ' / ' + p(7)],
    ['Inventaris', k('KeyI') + ' atau ' + k('Tab'), p(8)],
    ['Jurnal', k('KeyJ'), p(3) + ' di luar keypad'],
    ['Ukuran peta', k('KeyM'), p(12)],
    ['Jeda', k('Escape') === 'Esc' ? 'Esc' : k('Escape') + ' atau Esc', p(9)],
    ['Pilih / kembali', 'Enter atau Spasi / Esc', p(0) + ' / ' + p(1)],
  ];
  return `<p>Periksa catatan, foto, dan kalender untuk membuka sel. Merunduk agar lebih sulit terlihat. Periksa lemari dan laci dari depan, lalu bidik barang di dalamnya. Baca kembali catatan lewat jurnal untuk memecahkan pengaman gerbang.</p>
  <p>${crouch} Ubah mode jongkok di Pengaturan → Kontrol.</p>
  <table class="control-guide">
  <thead><tr><th>Aksi</th><th>Keyboard dan mouse</th><th>Kontroler</th></tr></thead>
  <tbody>${controls.map(([action, key, pad]) =>
    `<tr><th>${action}</th><td>${key}</td><td>${pad}</td></tr>`).join('')}</tbody>
  </table>
  <p>Klik area permainan untuk mengendalikan kamera. Di Inventaris, pilih barang untuk memegangnya atau gunakan tombol aksi. Pilih Simpan di menu Jeda sebelum keluar.</p>`;
}
