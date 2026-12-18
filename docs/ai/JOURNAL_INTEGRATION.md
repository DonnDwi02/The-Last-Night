# Integrasi jurnal untuk B4

Jurnal memakai dialog jeda yang sama dengan Inventaris. Buka dengan J, Y di luar keypad, atau tombol Jurnal. Esc dan B kembali ke panel asal. Panel tidak menjalankan aksi gameplay. Navigasi hanya membaca data.

## Sumber data

- `PuzzleSystem.getClues()` memasok note, photograph dan calendar. Status berasal dari `puzzle.examinedClues`. Membaca kembali tidak memanggil examineClue atau submitCode.
- `src/ui/Journal.ts` menyediakan katalog documents untuk objek interaktif. Game.registerModelInteractions memasang satu aksi per node yang tersedia. Aksi mencatat ID ke Set, lalu menampilkan teks yang sama dengan jurnal.
- `journalEntries(clues, found)` menghasilkan daftar JournalDocument. showJournal mengurutkan salinan berdasarkan order. Judul, lokasi dan isi baru terlihat setelah found bernilai true. Teks ditulis dengan textContent.

| Kolom | Arti |
| --- | --- |
| id | ID stabil, unik, huruf kecil ASCII, angka, tanda hubung atau garis bawah, 1–64 karakter |
| title dan body | Judul dan teks asli yang disetujui tim story |
| category dan location | Jenis dan lokasi penemuan |
| order | Urutan numerik, tiga petunjuk menempati 0–2 |
| found dan read | Kondisi ditemukan dan dibaca. Saat ini pemeriksaan di dunia langsung menampilkan isi sehingga kedua nilai sama. |

## Contoh integrasi

Contoh berikut memakai catatan yang sudah tersedia. Jangan menambahkannya dua kali.

```ts
const source = documents.find(doc => doc.id === 'ledger')!;
const entry: JournalDocument = {
  id: source.id, title: source.title, body: source.body,
  category: 'Dokumen', location: source.location, order: 10,
  found: found.has(source.id), read: found.has(source.id),
};
```

Untuk dokumen dunia baru, tambahkan satu baris pada documents dengan id, node, title, location dan body. Node harus cocok dengan nama objek Three.js unik yang telah disediakan. Jangan memakai ID puzzle atau mendaftarkan node yang sama di modul lain. Urutan otomatis mengikuti katalog mulai dari 10. Untuk kondisi story yang berbeda, petakan ke JournalDocument di adapter journalEntries dan koordinasikan pemicu penemuan dengan pemilik Game.ts. Jangan membuat listener pickup atau drop untuk pembacaan.

Save v1 menyimpan hanya ID dokumen tambahan pada `documents?: string[]` dengan maksimum 128 ID unik. Daftar tanpa katalog yang cocok tidak akan menghasilkan halaman palsu. Save lama tanpa daftar tetap memulihkan petunjuk puzzle. Bila B4 memisahkan penemuan dan pembacaan, perluas adapter dan persistensi dengan field opsional beserta tes migrasi. Saat ini belum ada progres terpisah untuk dokumen yang belum dibaca.

Uji dokumen baru pada kondisi belum ditemukan, baca, baca ulang, restart, Muat dan transisi Inventaris → Jurnal → Inventaris. Periksa hitungan puzzle, event serta navigasi controller.
