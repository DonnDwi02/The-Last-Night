# Audit hambatan permainan · 18 Desember 2026

Cabang `mekanik/game` dari `e68248e`. P1 berarti progres atau kontrol terganggu secara langsung. P2 berarti ada jalur yang tidak semestinya. Dalam rute uji, tidak ditemukan kebuntuan permanen yang memaksa pemain menghapus save.

## Temuan yang dapat diulang

| Prioritas | Lokasi dan cara mengulang sebelum perbaikan | Dampak | Perbaikan dan hasil uji |
| --- | --- | --- | --- |
| P1 | Sel B1. Aktifkan mouse, buka keypad dengan E, lalu tekan Esc atau masukkan 8714 dan Enter. Coba berjalan tanpa mengeklik layar lagi. | Panel hilang tetapi gerakan masih terkunci. Tes lama mengaktifkan mouse lagi secara manual. | `Game.ts` meminta kembali kontrol mouse bila sebelumnya aktif. Esc, Enter dan tombol × diuji. Saat berpindah ke kontroler dan menutup dengan B, mouse tidak direbut kembali. |
| P1 | B1 di X −6, Z 0 atau bordes dekat ruang kerja L2 di X 4,1, Z 1,47. Setelah pintu sel terbuka, simpan di titik patroli awal dan muat dari sesi baru. | Patroli dapat dimulai di posisi pemain. Perlindungan sementara tetap ada, tetapi setelahnya jarak serang bisa langsung terpenuhi. | Saat Muat dan respawn setelah tertangkap, `Game.ts` memberikan posisi kamera yang dipulihkan kepada `restartPatrol`. Pada kedua titik uji jarak awal ke kamera melebihi 6 m. Implementasi AI tetap. |
| P1 | Saat tertangkap dengan sisa lebih dari satu nyawa, lepaskan kursor dengan Esc sekitar setengah detik setelah animasi dimulai. | Sesudah respawn, pemain tidak dapat berjalan tanpa klik tambahan dan menu jeda tidak terlihat. | `Game.ts` menunda permintaan jeda sampai respawn selesai. Lanjutkan memulihkan kontrol. Jika nyawa habis, hanya Game Over yang muncul. |
| P2 | Ceruk barat antara Ruang Keluarga dan Ruang Makan L1, serta Kamar Anak dan Ruang Keluarga L2. Tutup pintu dan berjalan dari X −13,52 ke −12,42 pada Z 6,4–7,0 atau sebaliknya. | Pemain bisa mengitari ujung sekat lewat ceruk jendela. Kedua pintu ini tidak membutuhkan kunci. | `MansionModelLoader.ts` menyambung sekat sampai fasad dengan panel kayu solid di X −13. Uji dua arah, lurus dan serong, berdiri dan merunduk. Save v1 tepat di panel kembali ke checkpoint. Posisi aman di sebelahnya tetap dipakai. |

## Pemeriksaan jalur dan progres

- `MechanicsTraversal.test.mjs` menjalankan pergerakan pemain dari Sel B1 sampai hasil akhir `escape`. Rute mencakup pintu sel, pintu tangga terkunci, halaman, teras, tangga dua arah, empat persembunyian, ruang arsip, sekring, kontak pengaman dan gerbang. Tes memakai simulasi pertemuan singkat dengan Child, tanpa pengejaran terus-menerus.
- Pada laci penjaga B1, lemari ruang makan, kulkas, laci meja kerja dan laci nakas, simpan ketika perabot terbuka, muat, buka lagi, ambil kunci, simpan dan muat lagi. Perabot menutup saat Muat sesuai desain. Sebelum diambil, kunci masih tersedia setelah dibuka ulang. Sesudah diambil, kunci tetap dimiliki dan tidak muncul ganda. Rute tetap selesai.
- Senter, Alat Kejut, Kunci Utama dan Sekring diuji dengan jatuhkan, simpan, muat dan ambil kembali. Urutan pengaman yang salah dapat diulang. Muat mengembalikan progres 1/3 dan pemain berhasil menyelesaikan 3/3.
- `MechanicsExploration.test.mjs` menguji 26 pintu berengsel dari dua sisi pada tinggi mata 1,05 dan 1,65 m. Untuk setiap sisi dan tinggi tersedia setidaknya satu titik bidik dan lintasan saat terbuka. Sampel tertutup menahan pemain. Uji ini mengatur sudut pintu secara langsung. Uji perjalanan menjalankan interaksi dan animasi pada jalur misi.
- Pemeriksaan tambahan dari bordes L2 memakai kisi 0,25 m, dukungan lantai dan gerakan kapsul. Hanya pintu tanpa kunci yang dibuka. Tidak ditemukan akses ke Kamar Utama, Kamar Mandi, Kamar 3 atau Arsip pada sampel berdiri dan merunduk.
- Simulasi tertangkap setelah Muat mengurangi tepat satu nyawa. Simpan dan Muat sesudahnya mempertahankan jumlah nyawa, kunci, panel, catatan, kode sel, pengaman 2/3 serta satu daya Alat Kejut dengan sisa waktu tunggu empat detik. `MechanicsCheckpoint.test.mjs` memeriksa Game Over saat kursor dilepas. `GameplayPause.test.mjs` memeriksa pemulihan input.

## Batas verifikasi

`npm.cmd run build` berhasil dengan peringatan ukuran bundel utama 806,08 kB. `npm.cmd test` lulus 144/144 setelah perbaikan. Sebelum penambahan kasus audit, 140/140 tes awal lulus.

Node menggunakan geometri GLB proyek, DOM dan input simulasi serta penyimpanan dalam memori. Pemeriksaan ini tidak menjamin semua kombinasi sudut, laju bingkai atau kebijakan izin kursor browser. Uji berikutnya di browser perlu mencakup Esc saat keypad dan penangkapan, Lanjutkan setelah menutup tab, serta permainan penuh dengan kedua hantu aktif.
