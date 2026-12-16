# QA gameplay dan atmosfer · 15 Desember 2026

Baseline lokal `7797bd4` di `mekanik/game`. Model GLB asli tidak diedit. Perubahan posisi perabot diterapkan sebelum Octree dibangun.

## Hasil

- `npm.cmd run build` lulus. Bundle utama 730,54 kB memicu peringatan Vite. `npm.cmd test` lulus 40/40. `git diff --check` lulus.
- Chrome headless melalui Playwright, WebGL 960×540. Dari spawn, ambil senter, nyalakan, buka keypad dengan 8714, ambil stun, coba pintu tangga tanpa kunci, ambil Basement Key, buka pintu, naik ke halaman lalu L1. Ambil Ivory, Copper dan Cobalt. Save di foyer, reload halaman, Load, naik tangga terbuka ke L2. Baca dua note, ambil Master Key dari kamar utama, lalu Fuse dari arsip. Pada run terakhir Husband menangkap pemain saat kembali. Respawn di landing L2 dengan inventaris utuh, turun, pasang Fuse, gunakan gerbang. [Escape](screenshots/refine/escape.jpg) dengan dua nyawa dan tiga charge terpakai. Tidak ada page error atau console error dalam run terakhir.
- Kamera diarahkan otomatis, pointer lock disimulasikan, input melalui flag kontrol dan event keypad. Loop game dijalankan dengan waktu terkontrol dan render antara dilewati. Pergerakan memakai Player, raycast interaksi dan collision asli. AI aktif. Tidak ada teleport untuk menyelesaikan rute. Uji terpisah menempatkan kamera di luar sembilan akses terkunci tanpa kunci. Semua menolak pembukaan, termasuk jalur alternatif dan kedua pintu arsip.
- Simulasi 90 detik memeriksa capsule Husband per langkah 50 ms dari L2 ke halaman melewati z=24 dan kembali. GuardPath memutar melewati peti Dining serta berhenti di pintu Kitchen dan tangga B1 tertutup. Uji pemain mencakup dua sisi 26 pintu berengsel, pintu sel, pagar, gerbang, tiga lokasi keluar persembunyian, tangga dan konektivitas koridor L1/L2. Sebanyak 848 sampel raycast teras pada interval 25 cm menemukan bidang y=0,70.
- Inspeksi geometri menemukan benturan di tiga dari delapan peti baru. Setelah koreksi, tidak ada irisan di bagian dalam kotak peti dengan segitiga struktur dan furnitur yang dipindai. Sampel ayunan 25 pintu lama tiap 5° terhadap mesh Hall/East/West menemukan masalah di L1 East passage dan L2 Bathroom. Setelah pembalikan ayunan, tidak ada irisan pada bidang uji yang mengecualikan 8 cm ujung daun dan 6 cm bagian bawah. Kulkas dipindahkan bersama gagang. Engsel Bedroom 3 dipindah agar jalur samping furnitur terbuka.

## Perbandingan

Kamera ditempatkan di koordinat yang sama untuk setiap pasangan. Dua gambar dalam Kitchen memakai senter yang diaktifkan langsung untuk inspeksi. Gambar awal menggunakan revisi baseline. Pengambilan ulang baseline sempat gagal karena cache Vite 504 dan berhasil setelah cache dipisah. Peringatan hotbar ganda berasal dari baseline.

| Lokasi | Sebelum | Sesudah |
|---|---|---|
| Sel | [B1](screenshots/refine/before-cell.jpg) | [B1](screenshots/refine/after-cell.jpg) |
| Teras | [Halaman](screenshots/refine/before-porch.jpg) | [Halaman](screenshots/refine/after-porch.jpg) |
| Foyer | [L1](screenshots/refine/before-hall.jpg) | [L1](screenshots/refine/after-hall.jpg) |
| Kitchen dari koridor | [Pintu](screenshots/refine/before-kitchen.jpg) | [Pintu](screenshots/refine/after-kitchen.jpg) |
| Kitchen dari dalam | [Akses](screenshots/refine/before-inside.jpg) | [Akses](screenshots/refine/after-inside.jpg) |
| Sudut Kitchen | [Kulkas](screenshots/refine/before-fridge.jpg) | [Kulkas](screenshots/refine/after-fridge.jpg) |

## Batas dan tindak lanjut

Percobaan awal terhenti karena tangga terlewati saat sprint, ayunan pintu mengenai pemain, pilihan titik uji di balik dinding, dan penangkapan yang menghentikan otomatisasi. Langkah gerak kini dibagi maksimal 8,5 cm dan simulasi melanjutkan dari checkpoint.

Uji ini tidak menjamin semua pose animasi, seluruh dekorasi tipis, setiap arah lompatan frame atau semua kombinasi pintu dan save bebas clipping atau softlock. Pencarian lokal dibatasi 420 node. Periksa performa saat jalur tertutup, keseimbangan volume, controller fisik, keterbacaan monitor dan permainan tanpa bantuan. Save lama yang sudah menyelesaikan keypad tanpa data gantungan mendapatkan akses keempat kunci untuk mencegah terkunci. Barang hotbar yang dijatuhkan kembali ke lokasi asal ketika Load.
