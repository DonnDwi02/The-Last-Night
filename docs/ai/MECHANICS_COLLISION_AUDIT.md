# Audit mekanik A3 · 17 Desember 2026

## Audit ulang setelah implementasi A3

**Tunda persetujuan A3.** Dua kasus High berikut ditemukan setelah pengujian awal. Build dan 102/102 tes lama masih lulus. Pemeriksaan tambahan dilakukan di memori dengan GLB asli, MechanicsHarness, GameSaveStore dan Load. Kasus ini belum masuk suite permanen. Kode gameplay tidak diubah dalam audit ulang.

| ID | Tingkat | Reproduksi dan hasil | Penyebab dan tindakan yang disarankan | Status |
|---|---|---|---|---|
| A3-09 | High | Save v1 uji dengan progres B1 selesai dan Kunci Basement. Load menerima pemain di (53, 1.65, 15) dan (0, 1.65, 34.9). Kunci Utama di (53, 0.018, 15) dan Sekring di (-53, 0.059, 10) tetap di luar pagar sesudah restart. Ray dari sisi dalam terhalang. | Game.ts menerima batas 55/35 sementara pagar di 52/34. Validasi sisi dalam perimeter untuk pemain dan barang. Pulihkan pemain ke checkpoint dan barang ke posisi asal jika tidak terjangkau. | VERIFIED, terbuka |
| A3-10 | High | Save uji dengan Kunci Basement saja menerima posisi (-14, 6.39, -4.02) di Kamar Utama. Interaksi dari dalam tidak membuka pintu tanpa Kunci Gading. Posisi (14.26, 6.39, 2.03) di arsip juga diterima. | accessible berhenti memeriksa progres setelah Kunci Basement. Periksa akses ruangan sesuai kunci dan status pintu, termasuk jalur alternatif. Pertahankan kasus sah ketika Kunci Utama dijatuhkan setelah arsip terbuka. | VERIFIED, terbuka |
| A3-11 | Medium | Simpan saat gerbang B1 sedang membuka pada sudut 1,29 radian. openedRooms kosong dan Muat mengembalikan sudut ke 0. | Game.ts hanya menyimpan status stabil terakhir. Sepakati apakah Simpan ditunda sampai animasi selesai. | VERIFIED, keputusan desain tertunda |
| A3-12 | Low | Dari (0, 2.919, 4) hadap +Z lalu jatuhkan empat barang tanpa bergerak. Setelah Muat, membidik batang Kunci Utama memilih alat kejut, senter, sekring lalu kunci. | Drop mengizinkan koordinat horizontal identik. Pertimbangkan titik alternatif aman. Semua barang masih bisa diambil. | VERIFIED, terbuka |

A3-09 dan A3-10 memakai data posisi yang sengaja diubah. Belum terbukti muncul dari save permainan normal. Drop normal ke pagar timur, gerbang akhir dan gerbang B1 yang tertutup ditolak. Langkah berikutnya adalah menambah regresi permanen untuk dua kasus High sebelum A4. Risiko konflik terutama pada validasi Muat di Game.ts. Tidak perlu perubahan AI.

## Acuan dan batas bukti audit awal

Branch `mekanik/game` bersih sebelum A3. HEAD d8a3e07 mencakup A2 di atas ac717d3 (A1). Referensi lokal origin/main mencatat PR #42 di a718594 dan PR #43 di 389880d. Perbandingan isi origin/main dengan HEAD kosong. Tidak ada sinkronisasi remote.

Baseline berhasil dibangun dan 93 dari 93 tes lulus. Peringatan ukuran chunk Vite sudah muncul saat baseline. Audit menemukan 8 masalah, terdiri dari 0 Critical, 2 High, 6 Medium dan 0 Low. Sebagian kasus memerlukan kondisi buatan seperti collider tambahan atau save yang dimodifikasi. Tidak ada bukti semua kondisi itu terjadi pada permainan biasa.

Hasil akhir VERIFIED melalui `npm.cmd run build` dan `npm.cmd test`. Build berhasil, JavaScript 768,79 kB dari 765,02 kB pada baseline. Semua 102 tes lulus, 0 gagal dan 0 dilewati. Sembilan tes baru mencakup delapan kasus terisolasi dan satu rute GLB. Pemeriksaan diff dan marker konflik bersih.

## Temuan dan reproduksi

| ID | Tingkat | Lokasi dan reproduksi | Penyebab | Perbaikan dan bukti | Status |
|---|---|---|---|---|---|
| A3-01 | Medium | Meja simulasi di (0, -3,2, -1,5). Merunduk, maju, lepas tombol di bawah meja. | Tinggi mata mengikuti input tanpa memeriksa kapsul berdiri. | Player.ts memeriksa ruang kepala dan mencoba lagi setelah mundur. Game.ts memakai tinggi aktual untuk lantai, checkpoint dan drop. Tes controller simulasi lulus. | FIXED |
| A3-02 | Medium | Target simulasi 1 dan 2 m dari kamera. Sembunyikan anak mesh atau mundur sesudah membidik lalu gunakan target lama dua kali. | Raycast hanya menyaring root dan aksi menyimpan target lama. | Interaction.ts memeriksa seluruh hierarki, membidik ulang dan mengonsumsi satu target. Tes jarak, prioritas dan input tunggal lulus. | FIXED |
| A3-03 | Medium | Bidik menembus bidang lantai satu sisi yang hanya terdaftar sebagai permukaan jalan. Uji dari atas dan bawah. | Pemeriksaan objek solid melewatkan permukaan di luar octree. | Game.ts menambah ray dari sisi atas sepanjang segmen interaksi, batas jangkauan tetap 2,5 m. Tes lantai dan tembok lulus. | FIXED |
| A3-04 | Medium | Letakkan penghalang rendah 0,42 m di depan atau arahkan drop ke lintasan daun pintu. | Titik akhir dan ray setinggi mata bisa lolos meski jalur ke barang tertutup. | Game.ts memeriksa empat sampel kapsul dan lantai, garis ke barang serta sektor ayun. Drop ditolak sebelum inventaris berubah. Tes penolakan dan empat pickup ulang lulus. | FIXED |
| A3-05 | High | Halangi pintu keluar lemari saat animasi 0,32 detik berlangsung atau tutup semua alternatif. | Satu titik keluar dan tidak ada validasi akhir. | Game.ts dan Interaction.ts membatasi akses depan, memeriksa ulang titik keluar dan sisi hingga 0,65 m. Bila buntu, gunakan checkpoint A2 tanpa kehilangan nyawa. Tes blokir dinamis dan tiga lemari GLB lulus. | FIXED |
| A3-06 | Medium | Tutup titik keluar simulasi (x 2, z 0) dengan balok 2 × 3 × 1 m. | Kapsul di dalam volume bisa tidak menyentuh satu pun segitiga permukaan. | Collision.ts dan Game.ts memeriksa bagian dalam balok statis tebal saat menempatkan pemain. Kasus lemari sempat gagal dan lulus setelah perbaikan. | FIXED |
| A3-07 | High | Pada save Sel B1 yang belum selesai, isi posisi dengan bordes (0, 6.39, 4.1) dan tandai gerbang tangga serta kamar mandi terbuka tanpa kunci. | Lantai dan kapsul valid secara fisik walau progres tidak cocok. | Game.ts memeriksa batas sel dan gerbang untuk posisi pemain serta barang dan memeriksa kunci permanen saat memulihkan pintu. Tes GLB kembali ke B1 dengan kedua pintu tertutup. Kunci Utama tetap boleh dijatuhkan. | FIXED |
| A3-08 | Medium | Lewati ujung bidang simulasi pada x 10 atau berikan x 80 atau z NaN. | Pemulihan lama hanya mendeteksi jatuh di bawah B1. | Game.ts dan Player.ts memeriksa batas dan menyimpan posisi berdiri yang ditopang lantai serta bebas collider. Jatuh lebih dari 1 m dapat kembali ke posisi valid dalam radius horizontal 2,5 m, selebihnya memakai A2. Tes nyawa, charge dan cooldown lulus. | FIXED |

## Cakupan model aktif

Koordinat berikut memakai urutan x dan z dalam meter. Status VERIFIED berlaku untuk pemeriksaan yang disebutkan di tiap baris.

| Area | Pemeriksaan | Status |
|---|---|---|
| B1 | Spawn (-17.6, -3.55), tiga petunjuk, senter, keypad 8714, pintu sel, lorong, sel alat kejut (-21, -3.6) dan kunci (-10, -3.6). Grid 0,5 m memakai gerak kapsul dan pemeriksaan lantai ke 8 sampel utara dan 6 selatan. Gerbang (-18, 5.55) menolak sebelum kunci. | VERIFIED |
| Halaman | Naik dan turun tangga B1, jalur x -18 ke 0 di z 14, teras, tangga depan, masuk hall, kembali ke gerbang z 34. Tes Prison memeriksa pagar teras, sudut dan bukaan gerbang. | VERIFIED |
| L1 | Grid dan lintasan pintu untuk Dapur, Ruang Makan, Perpustakaan, Ruang Keluarga, Lorong Barat, Lorong Dapur, Ruang Musik, Ruang Kerja, Kamar Tamu, Ruang Santai, Lorong Timur, Lorong Kamar Tamu dan Toilet. Rute pemain mengambil Kunci Gading, Tembaga, Kobalt dan memasang sekring di panel (1.65, 6.39). | VERIFIED |
| L2 | Bordes (0, 4.1), hall, Kamar Mandi, Ruang Keluarga, Kamar Utama, Kamar Anak, Lorong Barat, Lorong Kamar Mandi, Kamar 3, Ruang Kerja Atas, Kamar 4, Arsip, Lorong Timur dan Lorong Arsip. Grid pintu terkunci dan terbuka, rute Kunci Utama dan Sekring. | VERIFIED |
| Pintu | 28 objek termasuk pintu sel dan gerbang akhir. Tes lama menguji 26 daun berengsel dari dua sisi, rotasi terhalang dan pendekatan diagonal. Rute A3 mengulangi input saat membuka dan memuat status pintu. Animasi aktif 0,58 detik mengikuti Game.ts. | VERIFIED |
| Lemari | Masuk dan keluar Bedroom Wardrobe (-16.5, -5.32), Hallway Cabinet (-4.62, 4.36), Storage Cover (-2.45, 3.6). Pause transisi diuji suite lama. Muat, restart dan tertangkap saat transisi diuji terpisah. | VERIFIED |
| Perpindahan lantai | B1, teras dan tangga utama dua arah saat sprint dan merunduk. Label lantai, checkpoint L2 dan autosave diperiksa. B2 tetap nonaktif. | VERIFIED |

## Metode dan batas verifikasi

- `tests/MechanicsTraversal.test.mjs` memuat GLB lewat MansionModelLoader. Jalur utama memakai Player.update dan collision aktif, termasuk rute kembali. Grid mencari titik tujuan satu lantai. Kamera diarahkan secara programatis dan interaksi memakai ray pusat. Setelah autosave L2 dilakukan Muat. Di L1 senter, alat kejut, Kunci Utama dan Sekring masing-masing dijatuhkan, disimpan, dimuat lalu diambil kembali sebelum panel dan ending escape.
- `tests/MechanicsCollision.test.mjs` mengisolasi kegagalan dengan geometri Three.js dan input simulasi. Tes sebelumnya tetap dijalankan termasuk A1, A2, navigasi dan AI. Tidak ada perubahan format v1 atau file milik partner.
- BLOCKED untuk gameplay browser dan console. Vite lokal merespons HTTP 200 di port 5193, tetapi host browser dan koneksi aplikasi Windows tidak tersedia. Server uji dihentikan.
- UNVERIFIED untuk render minimap, clipping kamera dan dekorasi dari semua sudut, controller fisik, seluruh permukaan di setiap ruangan serta perjalanan lengkap sambil dikejar AI B1. Renderer dan audio pada rute otomatis memakai pengganti. Grid tidak membuktikan semua titik map bebas masalah.
- Pemeriksaan tambahan insidePlayerObstacle hanya untuk BoxGeometry solid statis. Mesh GLB gabungan tetap memakai segitiga agar kotak pembatas tidak menutup ruang kosong. Validasi progres saat Muat mencakup sel, tangga dan kunci permanen, tanpa simulasi ulang seluruh jalur setiap save.
- Risiko konflik ada di Game.ts dan Collision.ts bila partner menyunting bagian yang sama. API lama, filter collision AI, GameplayEvents, model, audio dan file koordinasi tetap. Tidak diperlukan perubahan partner. Ulangi tes saat B1 tersedia dan cek visual serta pengejaran sebelum persetujuan akhir QA.

