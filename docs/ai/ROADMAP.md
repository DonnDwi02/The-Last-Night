# The Last Night — Roadmap demo Escape

14 Desember 2026 · Revisi setelah model partner tersedia

**Target demo** — pemain baru menyelesaikan New Game sampai Escape dengan kontrol normal di browser. Butuh rekaman perjalanan tanpa teleport, identitas build dan GLB, serta hasil uji ulang setelah Load. Status rilis masih UNKNOWN.

## Perubahan arah

Aset aktif `The_Last_Night_Mansion (1).glb` memiliki penjara B1, area B2, halaman dan mansion L1–L2. Rencana empat lantai di atas tanah dan spawn Bedroom A berlaku untuk prototipe lama. Gunakan [laporan integrasi penjara](TASK16_1_GAMEPLAY_REFINEMENT_REPORT.md) untuk bukti dan batas pengujian. [Kontrak integrasi](FINAL_MANSION_INTEGRATION_GUIDE.md) dan [checklist Blender](BLENDER_EXPORT_CHECKLIST.md) tetap berguna saat partner merevisi aset.

Alur sekarang dimulai di sel B1. Tiga clue mengarah ke 8714. Sesudah sel terbuka, naik ke halaman lalu masuk foyer. Fuse berada di L1, Master Key dan CP2 di L2, panel dekat pintu depan L1, gerbang di ujung jalan. Urutan mengambil Fuse dan kunci bebas. Kitchen dan B2 tidak menjadi syarat. Lokasi item ini usulan implementasi sementara sampai Director dan artist menyetujui penempatan. ID save dan callback lama dipertahankan.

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
| 19 · Navigasi | QA + programmer | P0, rute utama lulus simulasi. Uji silang B1 ↔ halaman ↔ L1 ↔ L2 serta akses B2, tepi tangga, railing dan celah dinding. | Rekam perjalanan dua arah dari spawn. Catat koordinat tiap hambatan dan tambah regresi untuk temuan nyata. |
| 20 · Progres | QA + programmer | P0, uji clue, kode salah dan benar, item dalam dua urutan, panel dan gerbang. | Escape terblokir jika satu syarat kurang, muncul sekali jika lengkap, kontrol berhenti. Satu run tanpa Kitchen. |
| 21 · Ghost dan hiding | Gameplay + QA | P0, cek jalur patrol baru, chase, stun, tiga tempat sembunyi, tangkapan dan respawn. | Keluar aman dan bisa bergerak, Ghost tidak menembus jalur wajib atau langsung menangkap saat respawn. |
| 22 · Save dan Load | Gameplay + QA | P0, uji save lama, save rusak, CP1, CP2, setelah panel dan Escape, lalu New Game. | Posisi aman, tidak ada duplikasi item, status pintu dan inventory konsisten setelah reload. |
| 23 · Visual dan performa | Artist + programmer | P1, periksa pencahayaan semua ruang, peralihan antar lampu, suara, clipping dan biaya render. | Screenshot senter mati dan menyala, waktu startup, frame time, draw calls dan memori pada perangkat demo. Target perangkat dan FPS masih UNKNOWN. |
| 24 · Kandidat demo | QA + Director | P0, setelah blocker di atas ditutup. Jalankan build, tes, cek diff dan dua sesi browser, termasuk Save/Load. | Rekaman Escape, console, spesifikasi perangkat, versi aset dan daftar isu tersisa pada revisi sama. Director memutuskan rilis. |

**Berikutnya** — QA mengulangi TASK 18–19 dari sel dan melanjutkan rekaman dari simpang B1 ke halaman, L1 dan L2 sambil artist mengonfirmasi mapping TASK 17. Jika jalur berubah, sesuaikan binding, proxy, trigger, waypoint dan tes terkait sebelum mengulang Escape. Tunda dekorasi tambahan, animasi bangun dan ending alternatif sampai ada persetujuan.
