# The Last Night — Roadmap demo Escape

15 Desember 2026 · Revisi arsip, pintu berengsel dan peringatan Ghost

**Target demo** — pemain baru menyelesaikan New Game sampai Escape dengan kontrol normal di browser. Butuh rekaman perjalanan tanpa teleport, identitas build dan GLB, serta hasil uji ulang setelah Load. Status rilis masih UNKNOWN.

## Perubahan arah

Aset aktif `The_Last_Night_Mansion (1).glb` memiliki penjara B1, area B2, halaman dan mansion L1–L2. Rencana empat lantai di atas tanah dan spawn Bedroom A berlaku untuk prototipe lama. Gunakan [laporan integrasi penjara](TASK16_1_GAMEPLAY_REFINEMENT_REPORT.md) untuk bukti dan batas pengujian. [Kontrak integrasi](FINAL_MANSION_INTEGRATION_GUIDE.md) dan [checklist Blender](BLENDER_EXPORT_CHECKLIST.md) tetap berguna saat partner merevisi aset.

Rute aktif mengikuti sel B1 → 8714 → Basement Key → halaman → kunci kamar di L1 → kamar utama L2 → Master Key → arsip → Fuse → panel L1 → gerbang. Dua kamar petunjuk opsional. B2 tetap dinonaktifkan. Lihat [QA gameplay](REFINEMENT_QA.md) untuk bukti.

Prioritas berikutnya adalah uji manual tanpa bantuan kamera, dengarkan volume langkah dan periksa waktu frame saat AI mencari jalan di sekitar pintu bergerak. Bagian di bawah mencatat iterasi sebelumnya.

## Update arsip dan atmosfer · 15 Desember 2026

[Laporan, bukti browser dan batas pengujian](ARCHIVE_GAMEPLAY_QA.md)

- **17–19** · Lubang D4 ditutup, loker L1 dipindah ke sisi barat foyer. 25 pintu ruangan berengsel memakai collision dinamis. Tes mencakup kedua sisi ambang dan keterhubungan ke hall.
- **20–22** · Kedua pintu arsip memerlukan Master Key dari luar. Hotbar empat slot disimpan bersama status pintu. Jarak Ghost memengaruhi ketukan, dengung dan lampu terdekat.
- **23–24** · Chromium otomatis mencapai Escape dengan Save/Load dalam halaman yang sama, tiga nyawa dan dua peringatan Ghost. Preview diambil dari render GLB aktif. Uji manual jalur di bawah tekanan Ghost, kualitas audio, profiling GPU dan persetujuan Director masih diperlukan.

## Riwayat akses mansion · sebelum revisi arsip

[Laporan dan screenshot](MANSION_ACCESS_QA.md) mencakup kondisi sebelum revisi arsip.

- **17–19** · Gerbang aktif di z 34. Pintu palsu di z 24 dihapus. Uji capsule pada 25 ambang dan pemeriksaan koneksi dari hall L1 dan L2 lulus. Lanjutkan uji tepi tangga dan B2.
- **20** · Kunci di kursi merah landing L2 membuka arsip opsional. Fuse di konsol kiri foyer. Tetap perlu memasang Fuse dan memiliki Master Key untuk Escape. Dua uji Chromium otomatis mencapai Escape. Uji ulang dengan urutan terbalik dan kontrol manual.
- **21–22** · Rute Ghost disesuaikan. Save memuat daftar pintu yang telah terbuka. Save L2, reload halaman dan Load sampai Escape lulus otomatis. Uji lintas sesi browser dan chase di sayap samping masih diperlukan.
- **23–24** · Render Chromium tersedia untuk sel, kamar mandi, arsip, panel dan gerbang. Profil perangkat dan dua perjalanan manual masih perlu dilakukan sebelum demo disahkan.

## Update Play Mode · 14 Desember 2026

[Bukti kamera dan audit gameplay](PLAY_MODE_AUDIT.md) memperbarui status berikut. Kriteria penerimaan lengkap tetap berlaku.

- **18–19** · Kamera tegak, keypad dan sprint dari sel ke koridor teruji dalam loop Chromium. Rute setelah simpang sampai gerbang baru diuji dengan simulasi capsule.
- **20–22** · Kode salah dan benar diuji. Ketiga tempat sembunyi, pemulihan kamera dan Save/Load dalam halaman sama diuji dengan bantuan. Ulangi pengejaran, reload dan Escape dengan kontrol biasa.
- **23–24** · Transisi lampu, audio gerendel dan UI diperbaiki. Profil perangkat target dan dua perjalanan Escape masih diperlukan.

## Urutan kerja

Nomor berikut mengatur prioritas pekerjaan. Implementasi sebagian sudah berjalan seiring perubahan spawn. Tiap tahap perlu bukti penerimaan tersendiri.

| Task | Pemilik | Status dan pekerjaan | Bukti untuk lanjut |
|---|---|---|---|
| 17 · Audit GLB | Artist + programmer | P0, sebagian. Cocokkan nama ruang, node, material dan proxy dengan file Blender. Sepakati lokasi item, batas halaman serta pintu gerbang. | Daftar anchor disetujui beserta revisi GLB. Tandai bagian yang masih menyatu dengan struktur. |
| 18 · Spawn dan atmosfer | Programmer + Director | P0, terpasang. Periksa sel, keterbacaan clue, audio, efek lampu dan jalur keluar tanpa senter. | Uji awal baru dengan mouse dan keyboard. Pemain mengenali keypad dan jalan keluar saat lampu meredup. |
| 19 · Navigasi | QA + programmer | P0, rute utama lulus simulasi. Uji silang B1 ↔ halaman ↔ L1 ↔ L2 serta penutup D4, tepi tangga, railing dan celah dinding. | Rekam perjalanan dua arah dari spawn. Catat koordinat tiap hambatan dan tambah regresi untuk temuan nyata. |
| 20 · Progres | QA + programmer | P0, uji clue, kode salah dan benar, penolakan tanpa kunci, buka kedua sisi arsip, panel dan gerbang. | Escape terblokir jika satu syarat kurang, muncul sekali jika lengkap, kontrol berhenti. Satu run tanpa Kitchen. |
| 21 · Ghost dan hiding | Gameplay + QA | P0, cek jalur patrol baru, chase, stun, tiga tempat sembunyi, tangkapan dan respawn. | Keluar aman dan bisa bergerak, Ghost tidak menembus jalur wajib atau langsung menangkap saat respawn. |
| 22 · Save dan Load | Gameplay + QA | P0, uji save lama, save rusak, CP1, CP2, setelah panel dan Escape, lalu New Game. | Posisi aman, tidak ada duplikasi item, status pintu dan inventory konsisten setelah reload. |
| 23 · Visual dan performa | Artist + programmer | P1, periksa pencahayaan semua ruang, peralihan antar lampu, suara, clipping dan biaya render. | Screenshot senter mati dan menyala, waktu startup, frame time, draw calls dan memori pada perangkat demo. Target perangkat dan FPS masih UNKNOWN. |
| 24 · Kandidat demo | QA + Director | P0, setelah blocker di atas ditutup. Jalankan build, tes, cek diff dan dua sesi browser, termasuk Save/Load. | Rekaman Escape, console, spesifikasi perangkat, versi aset dan daftar isu tersisa pada revisi sama. Director memutuskan rilis. |

**Berikutnya** — QA merekam perjalanan manual dari sel hingga Escape, mencoba arsip sebelum dan sesudah mengambil kunci, lalu Save dan reload di L2 sambil artist mengonfirmasi mapping TASK 17. Jika jalur berubah, sesuaikan binding, proxy, trigger, waypoint dan tes terkait sebelum mengulang Escape. Tunda dekorasi tambahan, animasi bangun dan ending alternatif sampai ada persetujuan.
