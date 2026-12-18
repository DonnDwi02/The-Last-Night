# Mekanik · 18 Desember 2026

## Audit hambatan permainan

- [Prioritas, lokasi, reproduksi dan verifikasi](GAMEPLAY_BLOCKER_AUDIT.md) pada cabang `mekanik/game` dari `e68248e`. Status `DEVELOPMENT_STATUS.md` di root tidak diketahui karena file tidak tersedia. Acuan yang tersedia ada di `docs/ai/DEVELOPMENT_STATUS.md`.
- `src/core/Game.ts` memulihkan kontrol setelah keypad sesuai perangkat, menunda jeda saat tertangkap sampai respawn dan memberikan posisi hasil pemulihan ke API patroli. `src/world/MansionModelLoader.ts` menutup celah barat kedua lantai tanpa mengubah GLB. Format save v1, perilaku laci saat Muat dan modul partner tetap.
- Regresi berada di `tests/GameplayPause.test.mjs`, `tests/MechanicsCheckpoint.test.mjs`, `tests/MechanicsExploration.test.mjs` dan `tests/MechanicsTraversal.test.mjs`. Build berhasil dengan peringatan bundel JS 806,08 kB. Tes awal 140/140 dan akhir 144/144. Rute simulasi mencapai gerbang setelah Muat sebelum dan sesudah mengambil kelima kunci.
- Berikutnya verifikasi izin kursor, penyimpanan setelah membuka ulang tab dan pengejaran penuh di browser. Belum ada verifikasi perangkat fisik.

## Laci dan Kunci Basement

- Revisi di mekanik/game ce2009e menggantikan penempatan peti B1 sebelumnya. Kunci Basement berada di laci meja penjaga di sisi utara sayap timur, ditandai buku tugas. Kelima kunci sudah ditata oleh loader. Laci membawa isi sesuai orientasinya. Hanya kunci pada perabot terbuka penuh yang dapat diambil dari depan. Kunci Utama yang dijatuhkan tetap bisa diambil secara terpisah.
- Perubahan sesi ini mencakup src/core/Game.ts, src/systems/Puzzle.ts, src/ui/{ObjectiveTracker,RoomMap}.ts dan src/world/{MansionModelLoader,MansionInteriorBuilder,SearchFurniture,Exploration}.ts. Catatan sel dan jurnal berbagi petunjuk baru lewat data puzzle. Save v1 tetap memakai ID lama. Uji MechanicsExploration, MechanicsTraversal dan MechanicsUISave diperbarui. Lihat [GDD](../gdd.md), [integrasi](MECHANICS_INTEGRATION.md), [audit eksplorasi](EXPLORATION_AUDIT.md) dan [render perbandingan](laci-kunci-2026-12-18.png).
- npm.cmd run build berhasil dengan peringatan ukuran JS 805,66 kB. npm.cmd test lulus 140/140. Termasuk posisi kunci terhadap alas laci, interaksi dari berbagai sisi, buka ulang, Muat, respawn, Child aktif di tiga kesulitan dan perjalanan hingga gerbang. Simulasi patroli saat mengambil kunci terpisah dari uji rute penuh.
- Verifikasi visual memakai render geometri CPU. Akses browser dan aplikasi Windows tidak tersedia. Berikutnya periksa keterbacaan laci dalam pencahayaan asli saat berdiri dan merunduk, serta pengejaran sepanjang rute B1. Tidak ada perubahan modul partner, GLB, commit atau push.

## A5 dan revisi eksplorasi

- Basis uji mekanik/game ce2009e mencakup A5 dari 784dff1. Lihat [audit pengaturan](SETTINGS_UI_AUDIT.md), [audit eksplorasi](EXPLORATION_AUDIT.md), [integrasi](MECHANICS_INTEGRATION.md) dan revisi aktif [GDD](../gdd.md). Catatan ini menggantikan status QA lama di bawah untuk bagian yang diuji ulang.
- Game menyiapkan posisi barang sebelum collision. Tambahan sekat dan sisi tangga solid, empat perabot pencarian, empat persembunyian, alat kejut di gudang B1 dan kunci di ujung timur. Kobalt dan Catatan Arsip kini diperlukan untuk kontak ruang santai. Save v1 menyimpan relayStep opsional, save lama yang sudah mendapat listrik tetap bisa keluar. Pengurangan gerakan juga berlaku pada goyangan kamera ketika tertangkap.
- Berkas kerja di src/core/Game.ts, src/systems/GameSave.ts, src/ui/{ControlGuide,Journal,ObjectiveTracker,RoomMap,SettingsMenu}.ts, src/world/{Exploration,MansionInteriorBuilder,MansionModelLoader,SearchFurniture}.ts, tests/Mechanics{Exploration,Graphics,Settings,Traversal}.test.mjs serta dokumentasi yang ditautkan. Exploration dan tiga berkas tes pertama baru. Tidak mengubah modul partner, GLB atau tes Prison.
- Build lulus dengan peringatan chunk JS 804,69 kB. Suite lulus 138/138 dari basis 129. Chrome mengonfirmasi menu, Sel B1, Jeda, Simpan dengan mouse dan Lanjutkan via Enter setelah reload. Pemeriksaan ulang visual terakhir dihentikan pengguna. Cakupan dan kekurangan QA dicatat di kedua audit.
- Berikutnya uji lintasan B1 dengan pengejaran nyata, identifikasi lemari luar dari sudut pemain, verifikasi navigasi Jeda dengan keyboard dan ukur performa A6. Sinkronkan Game, loader, jurnal dan API volume dengan partner sebelum integrasi. Tidak ada commit oleh agen.

## A4.1 · Tindak lanjut A3-11, A3-12 dan integrasi drop

- Status terbaru menggantikan daftar terbuka pada bagian A4 dan A3 di bawah. Dua kasus A3-11 dan A3-12 lulus regresi GLB. Detail dan batas pengujian tercatat di [audit antarmuka](MECHANICS_UI_AUDIT.md).
- src/core/Game.ts dan src/systems/GameSave.ts meneruskan ayunan pintu melalui field opsional doorMotions pada v1. Drop memakai alternatif aman ketika lokasi ditempati. Tumpukan lama dipisahkan saat Muat bila tersedia ruang. src/ui/RoomMap.ts mengatur jarak label. Listener drop GuardSounds aktif sekali per Game, lihat [catatan integrasi](MECHANICS_INTEGRATION.md).
- Lima tes baru di tests/MechanicsUISave.test.mjs, tests/MechanicsInventory.test.mjs dan tests/MechanicsHUD.test.mjs. Build berhasil, peringatan JS 783,25 kB. Suite 125/125 lulus dari 120 sebelumnya. Tidak ada perubahan AI, audio, model, GameplayEvents atau collision bersama.
- Masih perlu QA browser, console, screenshot, controller fisik dan integrasi Shadow Trap bila API tersedia. Host browser dan native pipe Windows tidak dapat diakses saat pemeriksaan ulang. Belum ada validasi visual A5. Semua perubahan tetap lokal di mekanik/game.

## A4 · Inventaris, jurnal, HUD, tujuan dan minimap

- Basis lokal mekanik/game aae54b0, bersih sebelum perubahan. Tidak ada staging atau commit. [Audit A4](MECHANICS_UI_AUDIT.md) mencatat hasil terbaru. Dua reproduksi High A3-09 dan A3-10 di bagian lama kini diuji pada GLB dan ditangani melalui validasi posisi saat Muat. A3-11 dan A3-12 masih terbuka.
- Empat slot mengikuti revisi aktif GDD, dengan gantungan terpisah. Sekring terpasang keluar dari inventaris, termasuk setelah memulihkan save lama. Save tetap v1 dengan documents dan flashlightOn opsional. Jurnal memakai J atau Y di luar keypad. M mengubah ukuran peta tanpa membuka modal.
- Perubahan di src/core/Game.ts, src/game/Controls.ts, src/game/GamepadInput.ts, src/systems/GameSave.ts, src/style.css serta src/ui/{Hotbar,RoomMap,ClueFeedback,MainMenu}.ts. Modul baru di src/ui/{Inventory,Journal,ObjectiveTracker}.ts dan tes baru di tests/Mechanics{Inventory,HUD,UISave}.test.mjs.
- Build awal dan akhir lulus dengan peringatan ukuran chunk. Baseline 103/103, akhir 120/120. Rute GLB dan tes AI lama tetap lulus. Diff dan marker bersih. Host browser dan aplikasi Windows tidak dapat diakses, sehingga belum ada screenshot, verifikasi console, tampilan resolusi desktop atau gamepad fisik.
- [Koordinasi B2–B5](MECHANICS_INTEGRATION.md) dan [adapter jurnal B4](JOURNAL_INTEGRATION.md) tersedia. Shadow Trap belum terhubung. API presentasi Game.setStatusEffect bersifat opsional. GameplayEvents dan file partner tidak berubah.
- Sebelum persetujuan A5, lakukan playtest browser dengan target resolusi di audit, cek perpindahan perangkat dan uji ulang ketika B2 tersedia.

## Audit ulang A3 · Persetujuan A4 ditunda

- Hasil ini menggantikan kesimpulan kesiapan A3 di bawah. [Audit ulang A3](MECHANICS_COLLISION_AUDIT.md) mencatat A3-09 dan A3-10 sebagai High terbuka. Save dengan posisi yang dimodifikasi dapat memulihkan barang di luar pagar atau pemain di ruangan terkunci. Drop normal ke arah pagar pada sampel uji ditolak.
- A3-11 mencatat status terakhir pintu saat menyimpan di tengah animasi. A3-12 mencatat tumpukan empat item yang masih bisa diambil. Build dan tes 102/102 lulus. Reproduksi tambahan memakai GLB di memori dan belum menjadi tes permanen.
- Audit ulang hanya mengubah kedua dokumen mekanik. Prioritaskan validasi akses pemain dan barang saat Muat beserta tes regresi. QA browser dan integrasi B1 masih tertunda.

## A3 · Collision, eksplorasi, interaksi dan pemulihan

- Branch `mekanik/game` di d8a3e07 mencakup A1 dan A2. Isi HEAD identik dengan origin/main lokal di 389880d (PR #43). Perubahan A3 lokal tanpa staging atau commit.
- [Audit A3](MECHANICS_COLLISION_AUDIT.md) mencatat delapan temuan yang diperbaiki, termasuk dua High terkait jalan keluar lemari dan pemulihan save yang melanggar progres. Tidak ada Critical atau High terbuka yang diketahui.
- `src/core/Game.ts` memvalidasi jalur drop, sektor ayun, posisi Muat, akses lemari dan pemulihan. Posisi aman bersifat sementara dan dibatalkan saat transisi, gerakan pintu, respawn atau Muat. Save tetap v1. `src/game/Player.ts` mengecek ruang berdiri dan menyediakan status crouching serta falling.
- `src/systems/Interaction.ts` menambah syarat opsional canInteract dan validasi ulang target. `src/systems/Collision.ts` menambah insidePlayerObstacle untuk penempatan pemain di sekitar balok solid. API collision lama dan implementasi AI tetap. Koordinasikan bila B1 juga menyentuh Game.ts atau Collision.ts.
- Tes baru `tests/MechanicsCollision.test.mjs` dan `tests/MechanicsTraversal.test.mjs` berjalan melalui npm test. Baseline 93/93, akhir 102/102 lulus. Build TypeScript dan Vite berhasil dengan peringatan lama chunk di atas 500 kB. Diff dan marker konflik bersih.
- Rute GLB dari Sel B1 sampai escape terverifikasi melalui gerakan pemain, termasuk tiga lemari, tangga dua arah, autosave L2 serta drop, Muat dan pickup ulang empat barang. Uji browser terhalang koneksi host meski Vite merespons HTTP 200. Render, console, controller fisik dan pengejaran terintegrasi B1 belum terverifikasi.
- A4 dapat direncanakan setelah review lokal. Prioritaskan uji browser dengan AI aktif, visual minimap, jarak kamera terhadap furnitur dan pintu terhalang saat integrasi B1.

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
