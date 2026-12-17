# Mekanik · 17 Desember 2026

## A2 · Checkpoint, respawn, Game Over dan kesulitan

- Branch mekanik/game pada ac717d3 identik dengan hasil PR #42 di a718594. Pengerjaan lokal tanpa commit, push, pull, merge atau reset. Tidak ada perubahan API partner.
- Game.ts memeriksa lantai dan kapsul collision untuk Sel B1 dan Bordes L2. Aktivasi L2 mengikuti tinggi kaki, termasuk saat merunduk, sesudah sel terbuka dan Kunci Basement didapat. Jika titik terhalang, sistem mencari alternatif dalam jarak 0,7 m. Pemulihan otomatis dapat memakai B1 sebagai cadangan. Jika semua titik terhalang, permainan dijeda.
- Restart manual meminta konfirmasi, menolak pengejaran melalui currentState CHASE dan menunggu 30 detik permainan aktif. Restart dan pemulihan jatuh tidak mereset patroli. Hanya tertangkap mengurangi satu nyawa dan memulai ulang patroli setelah respawn. Semua jalur mempertahankan barang, pintu, puzzle, sekring, daya dan waktu tunggu alat kejut. Perlindungan memakai GHOST_DIFFICULTY.attack.
- Game Over menghentikan simulasi sebelum pintu dan timer diperbarui. Coba Lagi memerlukan konfirmasi penghapusan. Batal dan Menu Utama mempertahankan slot. Pilihan kesulitan ada di Pengaturan Menu Utama, sedangkan Jeda hanya mengubah sensitivitas dan volume.
- GameSave.ts mempertahankan v1. Kolom restartCooldown opsional memakai detik. Muat mengambil waktu terbesar antara sesi dan save. Save lama tanpa kolom ini dapat memiliki nyawa berlebih karena perubahan kesulitan A1. Muat membatasi nyawa sesuai mode tanpa menulis ulang slot. Penulisan kombinasi tidak valid ditolak.
- Kode lain di src/ui/MainMenu.ts dan src/ui/Settings.ts. Tes di tests/MechanicsCheckpoint.test.mjs, MechanicsHarness.mjs, GameplayPause.test.mjs dan SaveLoadRegression.test.mjs. Harness bersama memakai DOM simulasi. npm.cmd run build lulus dengan peringatan JS 765,02 kB. npm.cmd test lulus 93/93 termasuk 10 tes A2, kedua titik pada GLB asli, input keyboard, klik dan kontroler simulasi.
- Siap untuk A3. Berikutnya periksa perjalanan langsung di browser, kontroler fisik dan jalur keluar dari titik alternatif di dekat pintu bergerak. Saat menyatukan B1, uji ulang currentState, restartPatrol dan GHOST_DIFFICULTY.attack jika partner mengubah perilaku AI.

Tahap A1 dikerjakan di mekanik/game pada e69d77d. Status pengembangan ada di docs/ai/DEVELOPMENT_STATUS.md.

- Save v1 mendapat droppedItems opsional, berisi posisi dunia barang yang sedang jatuh. Posisi diperiksa setelah collision pintu dipulihkan. Koordinat di luar batas format ditolak. Jika lantai, ruang berdiri, layout atau akses kunci arsip tidak sesuai, barang kembali ke posisi awal. Save lama tetap dibaca.
- HUD dan panel sekring memberi petunjuk lantai serta koordinat sekring jatuh. Zona Kunci Utama tetap memakai perkiraan posisi.
- Easy tidak dapat dipilih saat keypad terkunci. Normal dan Hard mempertahankan sisa waktu. Durasi aman Muat dan respawn mengikuti profil AI.
- Aktivasi titik L2 menyimpan ke slot v1 yang sama setelah pemeriksaan progres dan validasi data. B1 merupakan titik awal. Muat membandingkan data tersimpan dengan keadaan sekarang kecuali waktu simpan. Batal mempertahankan jeda.
- build lulus dengan peringatan 760,58 kB. 82 tes lulus, termasuk 40 tes di GameplayPause dan SaveLoadRegression. Belum ada playthrough langsung untuk A1.
- Sinkronisasi lokal PR #40 dan #41 selesai di 2f2f1bb. Build dan 83 tes lulus termasuk tes crosshair. Uji posisi barang di tangga, dekat pintu bergerak, arsip dan setelah reload browser. Pemeriksaan lantai dan kapsul lokal belum membuktikan rute dari setiap titik mansion.
