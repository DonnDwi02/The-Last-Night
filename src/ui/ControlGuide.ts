const controls = [
  ['Bergerak / melihat', 'WASD / mouse', 'Stik kiri / kanan'],
  ['Lari / merunduk', 'Shift / C', 'LT atau L3 / B'],
  ['Interaksi / sembunyi', 'E', 'A'],
  ['Pilih barang', '1–4', 'LB / RB'],
  ['Jatuhkan barang', 'G', 'R3'],
  ['Senter / alat kejut', 'F / Q', 'X / RT'],
  ['Inventaris', 'I atau Tab', 'View / Select'],
  ['Jurnal', 'J', 'Y di luar keypad'],
  ['Ukuran peta', 'M', '—'],
  ['Jeda', 'Esc', 'Menu'],
  ['Pilih / kembali', 'Enter atau Spasi / Esc', 'A / B'],
];

export const controlTable = `<table class="control-guide">
  <thead><tr><th>Aksi</th><th>Keyboard dan mouse</th><th>Kontroler</th></tr></thead>
  <tbody>${controls.map(([action, key, pad]) =>
    `<tr><th>${action}</th><td>${key}</td><td>${pad}</td></tr>`).join('')}</tbody>
</table>`;

export const guide = `<p>Periksa catatan, foto, dan kalender untuk membuka sel. Merunduk agar lebih sulit terlihat. Periksa lemari dan laci dari depan, lalu bidik barang di dalamnya. Baca kembali catatan lewat jurnal untuk memecahkan pengaman gerbang.</p>
  ${controlTable}
  <p>Klik area permainan untuk mengendalikan kamera. Di Inventaris, pilih barang untuk memegangnya atau gunakan tombol aksi. Pilih Simpan di menu Jeda sebelum keluar.</p>`;
