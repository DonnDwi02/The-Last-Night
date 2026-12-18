# Partner · 17 Desember 2026

Fondasi A1 lokal tersedia di src/core/GameplayEvents.ts dan docs/ai/INTEGRATION_CONTRACT.md.
Pastikan keduanya tersedia di branch kerja sebelum mengandalkannya. Belum ada publikasi A1 dari sesi ini.

Untuk B1, periksa navigasi dan transisi status di GhostAI.ts serta GuardPath.ts.
Gunakan callback AI yang sudah ada. Game meneruskan status kedua musuh melalui event enemy.
Catat kebutuhan integrasi Game.ts dan usulan API di docs/ai/PARTNER_INTEGRATION.md bila diperlukan.
Untuk audio, pertahankan jalur volume umum dan hindari pemutaran ganda.

Build dan 83 tes lulus pada basis lokal A1 setelah integrasi PR #40 dan #41. Tampilan crosshair di browser, audio perangkat asli dan perjalanan penuh belum diverifikasi.
Catat perubahan partner, pengujian serta masalah tersisa di sini.

## B1 · AI dan navigasi · 17 Desember 2026

Branch feat/enemy-ghost dimajukan secara fast-forward ke origin/main (389880d, PR #43; memuat PR #42). Tidak ada commit/push B1. Working tree awal bersih. Implementasi dan pengujian A1/A2 tetap utuh.

Perubahan B1: [GhostAI.ts](../../src/systems/GhostAI.ts), [GuardPath.ts](../../src/systems/GuardPath.ts), modul [GuardSounds.ts](../../src/systems/GuardSounds.ts), [Prison.test.mjs](../../tests/Prison.test.mjs), [GuardNavigation.test.mjs](../../tests/GuardNavigation.test.mjs), handoff ini, [audit AI](AI_NAVIGATION_AUDIT.md) dan [panduan integrasi](PARTNER_INTEGRATION.md). Tidak ada perubahan partner pada Game, Player, Collision, mansion atau UI.

Baseline Linux: npm run build lulus, npm test 14/14 berkas lulus. Hasil akhir: build lulus (advisory ukuran JS 767,06 kB), 15/15 berkas tes lulus. Patroli GLB 240 detik per AI lulus; regresi pintu, pencarian, persembunyian, stun, drop dan batas biaya pencarian lulus. Parameter difficulty tidak diubah.

Berikutnya: pemilik Game memasang bindGuardSounds satu kali setelah kedua musuh dibuat. Lanjutkan B2 dengan playtest aktual sesudah pemasangan. Laporan MC menembus sekat L2 belum terulang pada sweep dua postur dan dua arah; minta titik/arah reproduksi jika masih terlihat. Tampilan animasi serta frame time perangkat target belum diverifikasi.

## B2 · Baseline pengejaran

Uji headless dengan loader GLB dan collision runtime dari Prison.test.mjs, pemain diam berdiri 4 m di depan AI, langkah simulasi 1/60 detik. Child mulai di (−6, −4,48, 0) menghadap barat; Husband di (0, 0, 25) menghadap selatan ke arah z yang mengecil. Kedua AI mendeteksi pada frame pertama dalam keenam skenario. Waktu simulasi ke tangkapan pertama (Easy / Normal / Hard): Child 1,68 / 1,38 / 1,17 detik; Husband 1,43 / 1,18 / 1,00 detik. Enam skenario lulus tanpa perubahan parameter. Ini mengukur pengejaran lurus, bukan peluang lolos pemain bergerak. Berikutnya bandingkan pemain bergerak dan rute terhalang sebelum tuning. Integrasi drop tetap milik mekanik.

## B1 · Verifikasi lanjutan

GhostAI dan GuardPath membedakan menunggu perhitungan jalur dari kegagalan bergerak. Pemanggilan activate berulang tidak lagi mengubah status stun. Regresi Prison mencakup pencarian pada interval 0,1 detik, aktivasi selama stun, serta delapan lintasan MC serong menuju sekat ruang kerja/arsip dalam keadaan pintu terbuka. Tidak ada lintasan yang menembus sekat; kasus asli tetap belum terkonfirmasi. Detail di [audit navigasi](AI_NAVIGATION_AUDIT.md).

Pada 389880d dengan perubahan partner lokal: npm run build lulus (peringatan bundle 767,16 kB), npm test lulus 15/15 berkas termasuk simulasi 240 detik per musuh, tanpa mengubah parameter B2 atau file mekanik. API integrasi drop tetap sama. Prioritas berikutnya: pemilik mekanik memasang listener untuk playtest; jika ada kebocoran sekat, kumpulkan koordinat awal/akhir dan status pintu.

## B1 · Respawn dan sekat L2

GhostAI kini mengutamakan waypoint aman yang tidak terlihat saat restart jika ada posisi mata acuan dan kandidat terhalang. Kasus Child muncul dalam garis pandang di koridor penjara berhasil direproduksi dan dilindungi regresi. Prison.test.mjs juga membandingkan mesh visual sayap timur L2 dengan gerakan capsule dari empat arah. Sweep mandiri mendapatkan 196 pendekatan tanpa kebocoran; laporan MC belum dapat diklaim selesai tanpa lintasan yang mereproduksinya. Lihat [audit](AI_NAVIGATION_AUDIT.md). Tidak ada file mekanik yang diedit atau API baru untuk perbaikan ini.

Verifikasi: npm run build lulus (advisory JS 767,22 kB), npm test 15/15 berkas lulus, termasuk 240 detik per musuh pada model aktual. Berikutnya: cocokkan titik laporan pemain dan pasang listener drop melalui pemilik Game sebelum playtest balancing.

## B3 · Paket MP3 untuk review

Di checkout mekanik/game tanpa pindah branch: 37 MP3 baru (16.374.208 byte) di public/assets/audio, lihat [kredit](../../public/assets/audio/AUDIO_CREDITS.md). Tiga lagu CC BY 4.0 dari Kevin MacLeod dan 34 sintesis orisinal. Tiga MP3 lama tetap utuh; eksplorasi memakai backsound lama. Tidak ada suara opening, cutscene akhir atau credits. FFmpeg mendekode 40 MP3 dan mendeteksi sinyal. Kualitas dengar, sambungan loop dan mixing belum diverifikasi. Belum ada wiring gameplay; berikutnya audisi dan integrasi audio B3 oleh partner dan pemilik Game.

Penamaan B3: 37 MP3 baru mengikuti pola Backsound + nama situasi dan NamaEfek_SoundEffect.mp3. Variasi langkah memakai nomor 01–04. Subfolder dan tiga nama lama tetap. SHA-256 semua file baru identik sebelum/sesudah rename; gunakan tautan di AUDIO_CREDITS.md untuk integrasi.
