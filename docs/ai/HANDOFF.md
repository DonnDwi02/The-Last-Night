## Tata letak tombol mobile · 26 Desember 2026

- Branch mekanik/game pada 2fb98fc. DEVELOPMENT_STATUS.md tidak ditemukan, status umum tidak diketahui. Acuan docs/gdd.md serta kode aktif. Tidak ada commit, push atau upload dari agen.
- Pengaturan → Kontrol → Atur posisi tombol tersedia di menu utama dan Jeda untuk pointer utama coarse. Seret tombol atau joystick, pilih Selesai lalu Terapkan. Reset di editor hanya untuk arah layar aktif, Batal membuang suntingan editor. Reset kontrol berlaku untuk kedua orientasi. Preferensi browser mempertahankan posisi relatif potret dan lanskap secara terpisah. Slot, peta mini, tujuan dan bidikan tetap di tempatnya.
- src/game/TouchLayout.ts, TouchPanel.ts, TouchControls.ts, src/ui/TouchLayoutEditor.ts dan Touch.css berbagi geometri, ikon dan area sentuh. Editor menolak posisi bertumpuk, menyesuaikan posisi saat layar berubah dan tidak menjalankan aksi game. Aksi diperbesar, Taruh dipisahkan dari tangan kanan, status Runduk dan Lari tetap terlihat. Integrasi di src/core/Game.ts, src/ui/Settings.ts, SettingsMenu.ts dan ControlGuide.ts.
- tests/GameplayBlockerRegression.test.mjs dan tests/MechanicsSettings.test.mjs diperbarui. npm.cmd test lulus 174/174, npm.cmd run build lulus dengan peringatan chunk Game 839,24 kB. The-Last-Night-HTML5.zip ditimpa dengan paket 26.399.378 byte. index.html di root, 48 file ekstraksi identik dengan dist lewat SHA-256. ZIP screenshot lama tidak diubah.
- Chrome headless dalam iframe lokal dari ZIP memeriksa 800×360, 640×320, 568×320, 480×320, 360×800 dan 320×640. Uji seret, tolak tumpang tindih, Batal, Reset, Terapkan, rotasi, reload dan buka keypad dengan Aksi yang dipindah berhasil. Pengaturan desktop 1366×768 tidak menampilkan editor. Pratinjau lokal di docs/ai/screenshots/touch-layout-20261226/ diabaikan Git. Berikutnya uji jangkauan ibu jari dan area tepi pada HP Android/iOS serta preview itch.io. Perangkat fisik dan hosting belum diverifikasi.

## Mode jongkok dan paket itch.io · 26 Desember 2026

- Branch mekanik/game pada 08acc62 sudah memuat kontrol mobile. DEVELOPMENT_STATUS.md tidak ditemukan, status umum tidak diketahui. Acuan docs/gdd.md dan implementasi aktif.
- Pengaturan → Kontrol → Mode jongkok berlaku untuk keyboard, mouse yang dipetakan, gamepad dan layar sentuh. Tahan menjadi bawaan termasuk untuk preferensi lama dan Reset kontrol. Tekan sekali berganti posisi setiap penekanan. Lari membatalkan jongkok yang diaktifkan sekali. Terapkan menyimpan preferensi di browser tanpa mengubah format save. Lihat src/ui/Settings.ts, SettingsMenu.ts dan ControlGuide.ts.
- src/game/Controls.ts, TouchControls.ts, src/ui/Touch.css dan src/core/Game.ts mengatur penekanan, pelepasan, jeda, pergantian input dan tombol Kembali di keypad. Runduk di kanan bisa ditahan sambil mengusap kamera dan memakai joystick kiri. Suara langkah dan deteksi penjaga mengikuti postur pemain saat ruang berdiri terbatas.
- tests/GameplayBlockerRegression.test.mjs dan tests/MechanicsSettings.test.mjs mencakup sentuhan, pemetaan, pengulangan tombol, keypad, penerapan dan reset. npm.cmd test lulus 171/171. Setelah koreksi CSS potret, npm.cmd run build lulus dengan peringatan chunk Game 839,18 kB. The-Last-Night-HTML5.zip ditimpa, 26.395.873 byte, index.html di root, 48 file cocok dengan dist berdasarkan SHA-256. ZIP screenshot tetap.
- Chrome headless dengan simulasi sentuh dalam iframe lokal dari ekstraksi memverifikasi Tahan, gerak dan usap sambil jongkok, Tekan sekali lewat Jeda, Lari, serta persistensi setelah reload. Pemeriksaan batas tombol, joystick dan slot lulus pada 800×360, 640×320, 360×800 dan 320×640. Berikutnya uji kenyamanan di HP dan gamepad fisik serta preview itch.io. Ketiganya belum diverifikasi. Tidak ada commit, push atau unggah oleh agen.

## Kontrol sentuh dan ZIP itch.io · 26 Desember 2026

- Branch awal mekanik/game c80309f bersih, tertinggal 28 commit dari origin/main lokal. Beralih ke Visual/UI 98eefbe yang memuat kedua ZIP dan isinya sama dengan origin/main 19851f1. DEVELOPMENT_STATUS.md tidak tersedia di branch ini, status umum tidak diketahui. Acuan docs/gdd.md dan kode aktif.
- index.html, src/main.ts, src/game/Controls.ts, src/game/TouchControls.ts, src/ui/Touch.css, src/ui/ControlGuide.ts, src/ui/Settings.ts, src/ui/SettingsMenu.ts, src/core/Game.ts dan src/core/Renderer.ts menangani perangkat dengan pointer utama coarse. Joystick dan usap bersamaan, Lari/Runduk bergantian, tombol aksi serta menu, reset ketika input terkunci dan saat rotasi. Profil awal rendah 30 FPS tanpa antialias pada layar sentuh, preferensi tersimpan tetap dipakai. Zoom dipulihkan setelah penangkapan.
- tests/GameplayBlockerRegression.test.mjs menguji multisentuh dan pelepasan input. GameplayPause, MechanicsCheckpoint, MechanicsExploration, MechanicsTraversal, MechanicsUISave dan Prison di tests/*.test.mjs kini membaca URL relatif dari public/. MechanicsExploration juga menjalankan frame selama transisi respawn sebelum memeriksa checkpoint dan jeda.
- npm.cmd run build lulus dengan peringatan chunk Game 838,20 kB. npm.cmd test lulus 169/169. The-Last-Night-HTML5.zip ditimpa, index.html di root, 48 file hasil ekstraksi cocok dengan dist berdasarkan SHA-256. The-Last-Night-itch.zip lama dihapus, ZIP screenshot tetap.
- Chrome headless WebGL dalam iframe lokal dari ekstraksi menguji 800×360 dan 360×800, masuk intro, Lewati, Mulai, Aksi pada keypad, input angka, tutup, Tas, Jurnal, Lari, gerak dan usap bersamaan, Peta, Jeda serta Lanjutkan. Performa dan audio HP fisik, permainan sampai tamat dan hosting itch.io belum diuji. Berikutnya uji preview itch.io di Android dan iOS. Belum commit, push atau unggah.

## Pengejar, selot dan tampilan ponsel · 21 Desember 2026

- Checkout `Visual/UI` pada `63da43a` melanjutkan perubahan lokal di bawah. `DEVELOPMENT_STATUS.md` tidak ditemukan, status umum tidak diketahui. Acuan revisi aktif `docs/gdd.md`. Tanpa commit, push, merge atau deploy.
- `src/game/StoryProps.ts` dan `src/game/StoryScene.ts` mengarahkan tubuh salinan hantu sepanjang lintasan. Fase Walk dan suara mengikuti 20 langkah dalam 13 meter. Kedua daun bertemu pada detik 8,50 saat pengejar masih 4,14 m di halaman. Gerbang tetap terlihat, tertutup dan terkunci sampai adegan selesai. Hantu berhenti pada detik 10,15, sekitar 62 cm di dalam pagar. Saat selesai atau Lewati, properti sementara dilepas dan kondisi asli gerbang dipulihkan. Save kemenangan tidak berubah.
- `src/core/Game.ts`, `src/ui/ClueFeedback.ts` dan `src/ui/InteractionPrompt.ts` menempatkan HUD, minimap, inventaris, peringatan dan petunjuk dalam satu wadah yang disembunyikan selama adegan. Interaksi ulang dengan gerbang dan Muat selama adegan diabaikan. Pemeriksaan kemenangan dan jalur Muat hasil tetap terpisah.
- `src/game/StoryPhone.ts` dan `src/style.css` memperbesar ponsel. Foto Mira di B1 bertanggal 14 OKT 1987 kini muncul saat Nara memeriksa bukti sebelum panggilan. Ponsel sudah terangkat ketika berdering pada detik 18. Setelah dialog, layar meredup dan wajah hantu terpantul tanpa foto atau teks pemanggil yang menutupinya.
- `tests/GameplayPause.test.mjs` dan `tests/MechanicsTraversal.test.mjs` memeriksa input, visibilitas, penguncian gerbang, arah tubuh, pergantian kaki pada model GLB asli, ponsel dan pemulihan. Build lulus dengan peringatan chunk Game 837,39 kB. Pengujian SaveLoadRegression lulus 17/17 setelah akses HUD saat pemuatan biasa dihilangkan. Tes penuh lulus 165/168 termasuk rute sel–gerbang. Tiga kegagalan penangkapan lama tetap di MechanicsCheckpoint:254 dan MechanicsExploration:253,482. Ada peringatan pemindaian Vite saat penutupan server tes.
- Chrome headless WebGL 2 dengan SwiftShader memeriksa intro, interaksi foto, jurnal, sekring, penutup normal, Lewati, Muat saat adegan, Muat hasil setelah reload, HUD saat peta besar, input keyboard dan posisi kamera. Posisi dan prasyarat disiapkan langsung, autoplay diizinkan. Frame lanskap serta potret dengan pengurangan gerak diperiksa tanpa bayangan. Berikutnya uji permainan kontinu, kontrol fisik dan campuran suara di perangkat pemain.

## Gerbang besi dan foto Mira · 21 Desember 2026

- Masih di `Visual/UI` pada `63da43a`, melanjutkan perubahan lokal Panggilan di luar gerbang. `DEVELOPMENT_STATUS.md` tidak tersedia, status umum tidak diketahui. Revisi gameplay aktif di `docs/gdd.md` tetap berlaku. Tanpa commit, push, merge atau deploy.
- `src/game/StoryProps.ts` memisahkan sementara dua daun besi dari mesh gerbang asli. `src/game/StoryScene.ts` mempertahankan kedua tiang dalam bingkai hingga daun bertemu pada detik 8,50. Mesh tertutup kembali tampil dan selot berbunyi saat pengejar masih 4,52 m di dalam halaman. Ia baru berhenti pada detik 10,15. Kamera mendekat lalu mengikuti Nara menjauh. Lewati dan akhir normal memulihkan zoom, kamera, gerbang dan penjaga. Kondisi menang, collider, progres dan save tetap.
- Ponsel berdering pada detik 18. `src/game/StoryPhone.ts` dan `src/style.css` memperlihatkan ulang halaman pembuka bertuliskan Mira dan B1 dengan tanggal 14 OKT 1987 sesaat sebelum pantulan. `src/systems/Ambience.ts` mengikuti gerak engsel, langkah, gesekan kertas dan pantulan. Durasi dasar 30,9 detik dengan toleransi tunggu audio maksimal dua detik untuk menjaga keselarasan subtitle dan gambar.
- `tests/GameplayPause.test.mjs` dan `tests/MechanicsTraversal.test.mjs` mencakup sudut kedua daun, urutan selot dan pengejar, zoom, audio terlambat, Lewati, serta save. Build lulus dengan peringatan chunk Game 836,48 kB. `npm.cmd test` lulus 165/168 termasuk perjalanan sel–gerbang. Tiga kegagalan lama terkait zoom dan posisi setelah penangkapan sama seperti di bawah. Vite memberi peringatan pemindaian dependensi saat server tes ditutup.
- Chrome headless WebGL 2 dengan SwiftShader memverifikasi gerbang, posisi pengejar, panggilan, foto, pantulan, Lewati saat panggilan, kamera, save dan Muat hasil. Posisi serta prasyarat disiapkan langsung dan autoplay diizinkan. Frame terpilih tanpa bayangan diperiksa dari pembukaan gerbang sampai layar hitam. Selanjutnya uji tempo dan keseimbangan suara di perangkat pemain dengan kontrol fisik. Playthrough manual penuh belum dilakukan.

## Panggilan di luar gerbang · 21 Desember 2026

- Checkout aktif `Visual/UI` pada `63da43a` bersih saat mulai. `DEVELOPMENT_STATUS.md` tidak tersedia, status umum tidak diketahui. Acuan revisi gameplay 18 Desember di `docs/gdd.md`. Perubahan lokal tanpa commit, push, merge atau deploy.
- `src/core/Game.ts` memeriksa pengaman gerbang juga saat mengesahkan kemenangan baru. Sekring, Kunci Utama, urutan kontak, satu ending Escape dan save v1 tetap. Kemenangan disimpan sebelum adegan. Muat hasil langsung membuka layar hasil. Epilog polisi diganti dengan pantulan di ponsel, sesuai arahan cerita terbaru. Paragraf Mira, judul dan tombol hasil tetap.
- `src/game/StoryScene.ts`, `src/game/StoryProps.ts`, `src/game/StoryPhone.ts` dan `src/style.css` menampilkan penutup 19,7 detik dari sudut pandang Nara. Salinan penjaga berlari lalu diam di balik gerbang tanpa serangan. Kamera menjauh dan menunduk. Pantulan diambil sekali dari pose yang sama dengan pencahayaan tersendiri. Adegan memudar ke hitam. Lewati dan akhir normal membersihkan efek sementara serta mengembalikan kamera.
- `src/systems/Ambience.ts` memakai langkah tanah yang sudah ada, mengecilkan musik saat penutup, menjeda panggilan saat tab tersembunyi dan menghentikannya saat Lewati. `public/assets/audio/PanggilanTerakhir.wav` berisi dering dan dialog sintetis Indonesia. Lihat `public/assets/audio/AUDIO_CREDITS.md`. Tanpa dependensi baru.
- `tests/GameplayPause.test.mjs` dan `tests/MechanicsTraversal.test.mjs` menguji gerbang terkunci, posisi pengejar, pemulihan kamera dari posisi merunduk, panggilan, Lewati dan save tamat. `npm.cmd run build` lulus dengan peringatan chunk Game 834,46 kB. `npm.cmd test` lulus 165/168 termasuk rute GLB sel–gerbang. Tiga kegagalan sama dengan catatan sebelumnya, yaitu zoom 1,46 setelah penangkapan di MechanicsCheckpoint:254 dan MechanicsExploration:253 serta posisi checkpoint di MechanicsExploration:482. Ada peringatan pemindaian dependensi Vite saat server tes ditutup.
- Chrome headless WebGL 2 dengan SwiftShader menguji intro normal dan Lewati, foto, jurnal, pengambilan sekring, interaksi gerbang, audio panggilan, pantulan, penutup penuh dan Lewati saat panggilan, pemulihan kamera, save tetap dan Muat hasil setelah reload. Posisi interaksi dan prasyarat disiapkan langsung, autoplay diizinkan untuk pengujian. Inspeksi frame tanpa bayangan juga mencakup kamera rendah dan akhir hitam. Berkas suara didengarkan terpisah. Berikutnya uji permainan kontinu di perangkat pemain dengan penguncian pointer, gamepad dan volume speaker sebenarnya. Keputusan nama penjaga dan tiga kegagalan penangkapan masih terbuka.

## Cutscene Lampu Terakhir · 21 Desember 2026

- Branch `Visual/UI` pada `231d0e3`, melanjutkan perubahan lokal Lampu Terakhir di bawah. `DEVELOPMENT_STATUS.md` tidak tersedia, status umum tidak diketahui. Acuan revisi gameplay aktif di `docs/gdd.md`. Tidak ada commit, push, merge atau deploy.
- `src/game/StoryScene.ts`, `src/game/StoryProps.ts`, `src/world/SearchFurniture.ts`, `src/systems/GhostAI.ts`, `src/systems/Ambience.ts` dan `src/style.css` memakai buku tugas, pintu, klip model penjaga dan suara yang tersedia. Pembuka 13 detik memperlihatkan halaman daftar tahanan, pemilik rumah dan sel terkunci, lalu menunggu Mulai di spawn. Penutup 10,5 detik memperlihatkan pengejar di balik gerbang. Subtitle dan layar hasil menjelaskan bahwa Nara menyerahkan foto ke polisi. Aktor memakai salinan tulang dan mixer terpisah. Bila model belum termuat, adegan tetap berjalan dengan subtitle dan suara.
- `src/core/Game.ts` memakai pencahayaan spawn sebelum kilas balik dan membaca tombol kontroler dari layar siap agar konfirmasi yang ditahan tidak melewati intro. Hasil Escape tersimpan sebelum penutup. Lanjutkan dan Muat hasil tidak memutar ulang adegan. Format save tetap v1.
- `tests/GameplayPause.test.mjs` dan `tests/MechanicsTraversal.test.mjs` mencakup Lewati saat panel bergerak, kamera, kontrol, pemulihan penjaga dan gerbang, rute GLB sel–gerbang, penutup dan save tamat. Build lulus dengan peringatan chunk Game 832,04 kB. `npm.cmd test` lulus 165/168. Tiga kegagalan zoom dan checkpoint setelah tertangkap sama dengan baseline di bawah. Vite juga melaporkan dua peringatan pemindaian dependensi ketika server tes ditutup. Pemeriksaan diff bersih.
- Chrome headless WebGL 2 dengan SwiftShader dan Vite lokal memeriksa intro dan penutup penuh serta Lewati, posisi dan arah kamera spawn (-17,6 / -2,85 / -3,55), interaksi gerbang, save yang tidak berubah selama ending dan Muat hasil setelah reload. Posisi dan prasyarat gerbang disiapkan untuk uji browser. Frame terpilih tanpa bayangan memperlihatkan halaman Mira, pintu menutup dan serangan di balik gerbang. Berikutnya periksa tempo, suara dan kontrol fisik dengan Pointer Lock pada perangkat pemain. Belum ada playthrough manual kontinu.

## Lampu Terakhir · 21 Desember 2026

- Checkout aktif `Visual/UI` pada `231d0e3` bersih saat mulai, tanpa merge aktif. `DEVELOPMENT_STATUS.md` tidak ditemukan, status umum tidak diketahui. Acuan gameplay adalah revisi 18 Desember di `docs/gdd.md` dan kode aktif.
- `src/ui/MainMenu.ts` memberi konteks Nara dan Mira saat konfirmasi. `src/core/Game.ts` menyatukan peluncuran dari kedua jalur menu karena pemuatan tertunda sebelumnya melewati intro. `src/game/StoryScene.ts` memakai caption nomor sel karena meja penjaga ada di ujung timur B1. Narasi akhir berada di layar hasil bersama untuk penutup penuh, Lewati dan Muat hasil.
- `src/systems/Puzzle.ts` dan `src/ui/Journal.ts` menyediakan teks foto dan Catatan Penjaga Rumah untuk inspeksi maupun jurnal. Peti arsip berupa geometri statis dengan sekring di atasnya, tanpa aksi buka. Game menampilkan catatan saat sekring pertama kali berhasil diambil dari peti. Penanda di memori bertahan saat Muat dalam sesi yang sama. Pengambilan barang jatuh tidak memicu catatan. Catatan Arsip, kontak, format save dan syarat akhir tetap. `src/ui/ClueFeedback.ts` dan `src/style.css` mengatur durasi baca, pemisahan suara dan tampilan hasil.
- Regresi terkait di `tests/GameplayPause.test.mjs` dan `tests/MechanicsInventory.test.mjs` lulus. `npm.cmd run build` lulus dengan peringatan chunk Game 827,23 kB. `git diff --check` bersih. `npm.cmd test` lulus 164/167. Tiga kegagalan juga direproduksi pada salinan terpisah dari 231d0e3 tanpa patch. Zoom masih 1,46 di MechanicsCheckpoint.test.mjs baris 254 dan MechanicsExploration.test.mjs baris 253. Kamera belum di checkpoint pada MechanicsExploration.test.mjs baris 482.
- Chrome headless WebGL 2 (SwiftShader) dengan Vite dan instrumentasi sementara berhasil memeriksa intro penuh dan Lewati → Mulai, raycast foto, catatan L1, kecocokan jurnal, pengambilan sekring dan notifikasi, hasil penutup penuh dan dilewati serta Muat hasil setelah reload. Posisi interaksi dan prasyarat ending disiapkan langsung. Rute GLB sel–gerbang lulus terpisah di suite. Belum ada playthrough manual kontinu.
- Berikutnya periksa keterbacaan saat dikejar, tempo, suara selot dan kontrol fisik. Tim perlu meninjau kecocokan nama Child Slendrina dan Slendrinas Husband dengan cerita Mira serta tiga kegagalan tangkapan. Perubahan lokal tanpa commit, push, merge atau deploy.

## Resolusi konflik PR #74 · 21 Desember 2026

- `Develop` digabung dengan `origin/main` (basis `6141180`, head awal `9517522`). Konflik teks di handoff diselesaikan dengan mempertahankan catatan adegan pembuka/penutup dan animasi jatuh setelah tamparan Husband. Konflik aset diselesaikan dengan mempertahankan tiga BGM, GLB mansion dan preview WebP versi `main` yang lebih baru dari `f67a010`; penghapusan `public/assets/models/README.md` juga mengikuti `main`. Perubahan kode yang tidak konflik tergabung otomatis.
- Verifikasi lokal: tidak ada path unmerged atau marker konflik; `git diff --cached --check` bersih; `npm.cmd run build` lulus. Build memberi peringatan bahwa chunk Game 826,69 kB melewati 500 kB. Suite test dan playthrough browser tidak dijalankan; keduanya belum terverifikasi pada hasil gabungan ini.
- Status: merge lokal siap di-commit; push dan status mergeability GitHub belum diverifikasi.
- Berikutnya: push resolusi ke branch `Develop`, cek status PR #74, lalu jalankan suite regresi dan smoke test browser.

## Pemulihan optimasi ke Develop · 19 Desember 2026

- Branch lokal `Develop` fast-forward dari `6fbb311` ke `origin/Develop` `84ec9d6`, lalu stash optimasi diterapkan tanpa konflik. Stash sumber masih tersedia; kondisi campuran sebelum sinkronisasi juga disimpan dalam stash `safety-backup-before-Develop-sync`. Tidak ada commit atau push.
- Verifikasi sesudah penerapan: `npm.cmd run build` lulus; `git diff --check` lulus; tidak ada path unmerged atau marker konflik di `src/` dan handoff. `npm.cmd test`: 158/161 lulus. Tiga gagal pada tes animasi tangkapan/kamera (`MechanicsCheckpoint.test.mjs:254`, `MechanicsExploration.test.mjs:235`) dan pemulihan checkpoint setelah tertangkap (`MechanicsExploration.test.mjs:464`). Penyebab belum ditentukan.
- Berikutnya: telusuri tiga kegagalan tes sebelum menyatakan hasil integrasi Develop bersih. Peringatan ukuran chunk Game di build tetap ada.
## Optimasi build dan aset · 19 Desember 2026

- Branch aktif `asset`, basis lokal `0a1b84a`. `DEVELOPMENT_STATUS.md` di root tidak ada (status unknown). Banyak dokumen lokal di `docs/` sedang dihapus dari working tree sesuai pekerjaan pengguna; `docs/ai/HANDOFF.md` dibuat ulang dari Git HEAD lalu diperbarui karena diwajibkan oleh `AGENTS.md`.
- Aset mansion aktif diperkecil dari 51.101.808 menjadi 22.387.704 byte dibanding Git HEAD (56,2% lebih kecil). Tekstur dibatasi maksimal 1024 piksel di sisi terpanjang; geometri memakai kompresi Meshopt lossless. Versi kuantisasi lossy sempat merusak hasil collision test dan diganti sebelum final. `MansionModelLoader` mengaktifkan decoder Meshopt; ekstensi lampu glTF dipertahankan. Validasi aset melaporkan nol error dan nol warning; validator hanya memberi info bahwa ia tidak mendukung pemeriksaan `EXT_meshopt_compression`.
- Tiga BGM berbitrate tinggi dikode ulang ke 192 kbps. Volume/durasi tetap sesuai dalam pemeriksaan decode; preload audio utama menjadi `none`. BGM eksplorasi dan efek lain tidak diubah. KTX2 tidak diterapkan karena `toktx` tidak tersedia; resize tekstur menjadi alternatif yang terverifikasi.
- `main.ts` kini membuka Main Menu sebelum mengimpor modul gameplay. Model dan bundle Game baru diminta setelah pemain memilih Mulai/Lanjutkan. Bundel awal 42,78 kB (15,05 kB gzip); bundel Game 819,20 kB (224,83 kB gzip), tertunda sampai pilihan pemain. Advisory Vite untuk chunk Game >500 kB tetap ada.
- Default grafis: render scale 90%, batas DPR 1,25, batas 60 FPS. `?perf` mengaktifkan log draw calls, triangles, textures, geometries, jumlah dan jenis lampu, pixel ratio, serta waktu submit CPU. Pengukuran GPU/FPS perangkat nyata belum dilakukan.
- Berubah: `src/main.ts`, `src/core/Game.ts`, `src/core/Renderer.ts`, `src/config/GameConfig.ts`, `src/ui/Settings.ts`, `src/ui/MainMenu.ts`, `src/ui/MainMenu.css`, `src/style.css`, `src/systems/Ambience.ts`, `src/world/MansionModelLoader.ts`, model GLB aktif, tiga berkas BGM, README aset mansion, dan `tests/MechanicsGraphics.test.mjs`.
- Verifikasi final: `npm.cmd run build` lulus; `npm.cmd test` lulus 156/156; `git diff --check` lulus; `gltf-transform validate` tidak menemukan error/warning. Test GLB mencakup perjalanan sel ke gerbang, dinding, lantai, tangga, pintu dan collision dengan model final. Belum ada smoke test browser manual atau benchmark pada GPU perangkat target.
- Berikutnya: uji startup menu → Mulai/Lanjutkan dan amati metrik `?perf` pada perangkat target. Tidak membuat commit atau push.
# AI Project Handoff

## Animasi jatuh setelah tamparan Husband · 19 Desember 2026

- src/core/Game.ts: akhir animasi tangkapan mempertahankan pose jatuh dan layar gelap sekitar 0,72 detik sebelum memindahkan pemain ke checkpoint; layar lalu perlahan terang selama 0,55 detik. Input terkunci sampai pemain sadar. Jeda saat tangkapan tetap ditampilkan setelah proses sadar. Habis nyawa terakhir tetap Game Over, bukan respawn.
- Verifikasi: `npm run build` lulus pada branch feat/enemy-ghost; Vite memberi peringatan ukuran bundel JavaScript 837,94 kB. Playtest/browser belum dilakukan. Berikutnya: tinjau durasi jatuh/pingsan serta transisi terang di browser permainan.

## Adegan pembuka dan penutup · 19 Desember 2026

- src/game/StoryScene.ts, src/core/Game.ts, src/ui/MainMenu.ts, src/systems/Ambience.ts dan src/style.css: konfirmasi Mulai Baru memulai adegan 13 detik di spawn B1. Lewati membuka Mulai, bukan gameplay. Simulasi berhenti hingga aktivasi eksplisit. Konfirmasi memakai klik, Enter/Spasi atau tombol pilih kontroler. Pengurangan gerak memakai sudut tetap.
- Syarat gerbang tetap. Escape pertama menyimpan hasil sebelum kamera bergerak melewati gerbang dan menoleh (10,5 detik). Hanya kaca bundar di atas teras pada Exterior_Details yang dipadamkan. Suara pintu dan kunci yang sama diposisikan di belakang lewat HRTF saat penutup. Muat hasil membuka hasil tanpa mengulang atau menulis ulang save. Tidak ada perubahan puzzle, item, AI atau aset.
- Tes di GameplayPause, MechanicsHarness, MechanicsCheckpoint, MechanicsSettings dan MechanicsTraversal: pembuka penuh/lewati, kontrol, Lanjutkan, Muat, respawn, syarat gerbang, perjalanan GLB hingga kabur, penutup penuh/lewati dan save tamat. npm test 24/24 berkas lulus; npm run build lulus (peringatan JS 842,78 kB). Chromium headless: frame pilihan tanpa bayangan untuk memeriksa jeruji dan tampak luar, klik Mulai mengaktifkan Pointer Lock di (-17.6, -2.85, -3.55), simulasi penutup dan Lewati menuju hasil. Render kontinu di Chromium perangkat lunak terlalu lambat untuk verifikasi tempo nyata.
- Berikutnya: dengarkan arah gerendel dengan headphone dan uji tempo serta kontroler fisik di perangkat pemain. Jika GLB berubah, cek lagi posisi kaca bundar dan gerbang.

## Sinkronisasi enemy · 19 Desember 2026

- Main lokal tertinggal 14 commit (04ba5a5). Main dan feat/enemy-ghost lokal diperbarui secara fast-forward ke origin/main (fb9091a). Develop (408190d) sudah memiliki isi yang sama sebelum catatan ini. Pembaruan AI dan animasi sudah ada di main, jadi hanya handoff ini yang diedit.
- Verifikasi: Game, GhostAI, GhostMotion, GuardPath dan aset model identik di main dan Develop. Build lulus (peringatan ukuran JS 837,19 kB); tes terfilter GuardNavigation dan MechanicsExploration lulus di kedua berkas, termasuk patroli, tangga dan tangkapan. Kemunculan di browser belum diverifikasi. Berikutnya cek setelah keypad sel berhasil: Child di B1, Husband di atas.

## Prompt 10 — Audit akhir parsial · 18 Desember 2026

- [Laporan replayability dan regresi](AUDIT_PROMPT_10.md). Tanpa perubahan kode game. Branch aktif feat/audio 5d21f1c belum memuat minimap dan puzzle asset 7bd1705. Entri Prompt 7–8 di bawah merujuk ke asset. Penanda konflik dokumentasi dibersihkan dengan mempertahankan catatan keduanya.
- Build aktif lulus, 24/24 berkas tes lulus pada branch aktif dan 24/24 pada salinan gabungan sementara. Uji tambahan GLB Normal tanpa alat kejut sampai Escape dan skenario Game Over lulus secara simulasi. Playtest manusia tanpa pengetahuan awal belum dilakukan; browser terintegrasi gagal Pointer Lock. Berikutnya uji browser desktop dengan kontrol native, khususnya setelah keypad, serta pemicu ending sebelum melewati gerbang. Jangan anggap hasil simulasi sebagai playtest penuh.

## Prompt 9 — Atmosfer dan prioritas ancaman · 18 Desember 2026

- Branch asset. MansionAtmosphere.ts dan Scene.ts: redup lembut pada kunjungan pertama, jeda antarzona 9 detik. Peringatan selalu mengalahkan efek ruangan dan interaksi; kunjungan yang berbenturan tidak diputar ulang. Ambang 0,12 dan jeda 5,5 − 3,4 × ancaman tetap.
- Game.ts, Ambience.ts dan style.css: tanda tepi layar khusus bahaya, termasuk saat bisu/gerak dikurangi. Tiga ketukan (0,18/0,47/1,16 detik) mengikuti arah dan kedekatan musuh terdekat. Tetesan B1, jam L1 dan kertas L2 memakai aset lokal dengan interval 28–52 detik setelah pemicu pertama; suara latar ini berhenti saat ada bahaya.
- Build lulus (peringatan ukuran bundel), Atmosphere.test.mjs 5/5, GameplayPause.test.mjs 27/27 dan Prison.test.mjs 1/1 lulus. Tes GLB memajukan waktu suasana saat helper berjalan tanpa game loop. Browser terisolasi pada volume 0: indikator tersembunyi saat aman dan tampil saat bahaya, termasuk dengan gerak dikurangi. Belum diuji dengar fisik; berikutnya cek keseimbangan stereo lewat headphone.

## Prompt 8 — Rekaman malam dan rangkaian gerbang · 18 Desember 2026

- Branch asset. Status root DEVELOPMENT_STATUS.md tidak diketahui; acuan docs/ai/DEVELOPMENT_STATUS.md. Game.ts, NightWatch.ts, Journal.ts, ObjectiveTracker.ts dan style.css: tiga dokumen wajib (pintu depan L1, kamar mandi dan Kamar 3 L2), kronologi lintas tengah malam, sakelar lampu reversibel di panel depan. Kontak ruang santai baru aktif setelah listrik pulih. Sekring dikonsumsi hanya saat pola benar.
- GameSave.ts menyimpan tahap dan lampu. Save lama yang sudah berlistrik tetap berlaku; jika belum berlistrik, kontak dimulai dari nol. Tests: GameSave, MechanicsInventory, MechanicsExploration dan MechanicsTraversal mencakup validasi, dokumen kurang, salah urutan, Esc, Muat, tujuh pola nonterminal dan perjalanan GLB sel–gerbang tanpa teleport.
- Build lulus (peringatan ukuran bundel), npm test 23/23 berkas lulus. Browser 360×800 dan 1366×768: isi kedua panel terisolasi muat tanpa overflow. Belum ada playthrough browser penuh dengan musuh aktif; berikutnya periksa tempo membaca dan navigasi kontroler fisik.

## Prompt 7 — Minimap · 18 Desember 2026

- Workspace aktif asset (0a1b84a, sudah masuk origin/main melalui #65). src/ui/RoomMap.ts memisahkan nama dari denah statis, memakai R. dan K., menghindari posisi pemain, ambang dan ikon, serta menggambar garis penunjuk bila ruang sempit. Petunjuk item berwarna di legenda. src/style.css mengatur ukuran peta dan posisi HUD potret.
- tests/MechanicsHUD.test.mjs mencakup 420 posisi dan dua barang jatuh di tepi. Uji HUD 9/9 dan RoomMap 2/2 lulus; build berhasil dengan peringatan ukuran bundel. Browser dengan model GLB: jumlah label lengkap pada 736 posisi; peta biasa/besar muat di 360×800, 390×844, 844×390, 768×1024, 1366×768 dan 1920×1080.
- Batas: halaman uji mengisolasi minimap, belum menilai keseluruhan HUD di perangkat fisik. Berikutnya cek kombinasi skala HUD besar dan objektif panjang saat bermain.

## Patroli dan persembunyian · 18 Desember 2026

- Di branch Develop, src/core/Game.ts mengirim kejadian saat MC berpindah ke dalam tempat sembunyi. src/systems/GhostAI.ts memeriksa arah pandang, jarak dan halangan. Bila terlihat, penjaga mendekat ke depan lemari, menghadap lemari dan menoleh dengan tulang kepala selama sekitar tiga detik. Bila tidak terlihat, penjaga hanya punya ingatan lokasi terakhir. MC yang terlihat kembali langsung dikejar.
- Husband bergantian menempuh rute halaman dan menyisir sayap L1/L2. Pintu terbuka yang terlihat diperiksa sekali sampai tertutup kembali atau sesi penjaga diatur ulang. Suara pintu tetap ditangani lewat hearDoor. Child tetap menjaga B1. src/systems/GuardPath.ts mempertahankan pencarian saat target bergerak, memeriksa langkah awal di sudut furnitur dan memakai sisa jarak gerak antar titik.
- tests/GuardNavigation.test.mjs dan tests/MechanicsExploration.test.mjs mencakup target bergerak, dua skenario lemari dan keluar lagi, respons pintu, sudut kamar tamu L1, serta 600 detik simulasi GLB dengan pintu ruangan terbuka. Kedua sayap di kedua lantai dan halaman terjangkau. Uji tambahan Child di sel B1 dengan pintu sel terbuka menunjukkan kembali patroli pada 15,2 detik.
- npm.cmd run build lulus dengan peringatan ukuran bundel. npm.cmd test lulus 147/147. Belum ada penilaian visual di browser atau jaminan untuk setiap kombinasi pintu yang berubah saat pengejaran. Berikutnya periksa transisi jalan ke diam dari POV lemari dan uji tutup pintu saat dikejar. Perubahan lokal .gitignore yang sudah ada dibiarkan.

- Branch kerja Prompt 2–3: Develop yang sudah ada, basis origin/Develop 11eccea (tree identik dengan 0d92de7; patch lokal c6333ac sudah ada di upstream menurut git cherry). Pemeriksaan 24 berkas termasuk screenshot lulus `git diff --cached --check`. Berikutnya cek pencahayaan laci pada build Develop.

## Collision dan wadah pencarian · 18 Desember 2026

- Status root DEVELOPMENT_STATUS.md tidak diketahui (tidak ada); acuan docs/ai/DEVELOPMENT_STATUS.md. MansionModelLoader.ts menambah penghalang kontinu di sekat timur L1/L2 di luar ambang dan sisi tangga teras. MansionAccess.ts membersihkan ranjang/toilet bawaan sel gudang; Exploration.ts tidak lagi memindahkan peti. Alat kejut ada di laci gudang B1 (2, −4.5, 4.78).
- Game.ts, Collision.ts, SearchFurniture.ts dan GameSave.ts: collider mengikuti panel, barang terlihat setelah terbuka penuh, save v1 menyimpan tujuan buka/tutup berdasarkan ID item; save lama tanpa daftar dimuat tertutup. Muat menyelesaikan gerakan ke posisi tujuan, bukan menyambung frame animasi.
- Verifikasi: build lulus (peringatan ukuran bundle), npm test 23/23 berkas lulus. Prison.test.mjs juga dijalankan ulang untuk gerak lurus/serong, jalan/lari/merunduk dua sisi dan lantai. MechanicsTraversal.test.mjs menelusuri sel hingga gerbang, sembunyi dan Save/Load. MechanicsExploration.test.mjs memeriksa enam wadah; uji pintu tambahan lulus, celah sapuan 1,51 m. [Screenshot POV dan inventaris](pov/README.md).
- Batas: pengujian gerak memakai simulasi Player pada GLB, screenshot memakai lampu inspeksi. Belum diuji manual di produksi. Berikutnya cek keterbacaan pegangan laci dalam pencahayaan normal di perangkat pemain.

## Merge startup ke main · 18 Desember 2026

- GitHub mengonfirmasi PR #61 MERGED di main (5ae5e46). Setelah fetch, git merge-base --is-ancestor memastikan 8ca4ea1 masuk origin/main. Hanya src/core/Game.ts, src/core/Renderer.ts, src/main.ts, src/style.css dan handoff berubah dari b427cd3; aset dan tes tetap utuh.
- Build dan 145/145 tes lokal lulus, kedua cek Vercel PR sukses. Berikutnya: verifikasi tombol Coba Lagi di browser produksi; belum diuji setelah merge.

## Stabilitas startup dan status loading · 18 Desember 2026

- Startup renderer sekarang menangkap kegagalan `THREE.WebGLRenderer` sebagai `WebGLInitializationError`; halaman menampilkan pesan khusus WebGL dan tombol **Coba Lagi**. Error persiapan lainnya memiliki pesan umum. Tombol hanya me-reload halaman dan tidak menghapus/menulis save.
- Loading mulai dengan **Memuat mansion…**. Setelah `Scene.modelReady` sukses, status menjadi **Menyiapkan permainan…**; dua animation frame memberi browser kesempatan merender tahap ini sebelum setup gameplay. Overlay baru dilepas setelah `openMainMenu()` membuat dialog menu. Jika mansion gagal dibaca/dimuat, overlay menampilkan penyebab file mansion dan **Coba Lagi**.
- Berubah: `src/core/Renderer.ts`, `src/core/Game.ts`, `src/main.ts`, `src/style.css`, dan handoff ini. Keputusan: tidak memakai progres/persentase sintetis; load model hanya dianggap selesai dari Promise loader, setup selesai setelah menu dibuka.
- Verifikasi: `npm test` lulus 23/23; `npm run build` lulus (Vite advisory JS 808,42 kB >500 kB). Browser lokal normal mencapai dialog Menu Utama tanpa overlay. Simulasi WebGL unavailable menampilkan pesan khusus, Coba Lagi memuat ulang, sentinel save localStorage tetap ada. Request GLB mansion yang diblokir menampilkan pesan file mansion dan retry, sentinel save tetap ada. Delay 3 detik pada GLB menunjukkan tahap Memuat mansion, kemudian observer menangkap Menyiapkan permainan; menu sudah siap dan overlay terhapus. Marker merge di handoff dibersihkan; belum ada marker konflik aktif yang tersisa.
- Berikutnya: uji silang pada perangkat/browser nyata tanpa WebGL dan koneksi jaringan lambat yang sesungguhnya; simulasi browser lokal di atas memvalidasi jalur UI, bukan variasi driver/performa perangkat.

## Audit collision GLB · 18 Desember 2026

- Audit pada model GLB menemukan pemain bisa menembus anak tangga di bawah tangga ketika berlari dari L1 (sekitar X 1,8, Z −2,85, Y 1,269 menuju barat). `src/world/MansionModelLoader.ts` menambahkan panel kayu miring solid di bawah jalur itu; jalur naik-turun dan ruang merunduk tetap dipertahankan.
- Catatan audit melaporkan `tests/MechanicsExploration.test.mjs` memakai Player produksi dan geometri GLB untuk memeriksa jalan, lari, merunduk, gerak serong, sekat timur/teras, pintu sasaran dalam keadaan tertutup/terbuka, lantai dan batas halaman. Hasil yang dicatat: sekat/teras menahan pemain pada sampel, tidak ditambah penghalang di pintu atau tangga, dan pemindaian batas halaman mencakup 1.352 posisi awal bebas pada dua tinggi kapsul tanpa tembus saat gerbang tertutup.
- Catatan verifikasi yang dibawa dari sisi merge: build lulus dengan advisory bundel 806,28 kB dan 145 tes lulus, termasuk perjalanan B1 sampai gerbang. Uji browser langsung belum dilakukan. Angka ini dipertahankan sebagai hasil audit terdokumentasi, bukan hasil pengulangan dalam penyelesaian konflik ini.
- Berikutnya: cek sambungan panel di bawah tangga secara visual dan ulangi sudut yang dilaporkan pada perangkat pemain. Perubahan collision lokal di `MansionModelLoader.ts` dipertahankan.

Last reviewed: 2026-12-18 · [Tahap A1](#tahap-a1)

## Gerak tangga dan animasi penangkapan · 18 Desember 2026

- Basis pengujian lokal `mekanik/game` pada `bf97e35`. `origin/mekanik/game` setempat menunjuk `c80309f`, 16 commit lebih maju. Belum ada sinkronisasi. Berikutnya integrasikan dengan hati-hati di GhostAI.ts dan Game.ts agar patroli, arah kepala saat mengawasi lemari dan pemanggilan audio tangkapan di versi remote tetap ada. Uji ulang setelah integrasi.
- `src/systems/GhostMotion.ts` menyesuaikan tubuh, lutut, pergelangan dan arah telapak Husband dengan permukaan tangga yang dilalui. `src/systems/GhostAI.ts` membaurkan animasi diam, jalan dan kejar. Posisi logis hantu tetap dikelola navigasi. Child tetap merangkak di B1.
- `src/core/Game.ts` mengarahkan kamera ke kepala saat tertangkap selama 0,95 detik. Child menengadah mengikuti MC melalui tulang badan, leher dan kepala. Husband mengayunkan tangan kanan, disusul guncangan dan gerak jatuh kamera. Pengurangan gerak meniadakan guncangan dan jatuh. Setelahnya, kamera dan kontrol dipulihkan sebelum handler nyawa, checkpoint atau Game Over berjalan sekali.
- `tests/MechanicsExploration.test.mjs` menguji GLB dua arah di tangga utama pada kecepatan jalan dan kejar, tinggi ujung kaki, tatapan, tangan, kamera dan pemulihan. Build lulus dengan peringatan bundel Vite. Seluruh 151 tes lulus. Pemeriksaan frame Chrome headless memakai model asli, cahaya inspeksi dan visualisasi samping tangga sederhana. Kesan gerak dalam pencahayaan permainan dan perangkat fisik belum dinilai secara manual.

## Peta dan kontrol · 18 Desember 2026

- Penanda kunci bawaan nonaktif, dapat diubah lewat Pengaturan → Permainan. Titik B1 mengikuti posisi kunci pada laci meja penjaga. Penanda sekring jatuh tetap tersedia. Preferensi terpisah dari save permainan.
- Pengaturan → Kontrol mendukung keyboard, tombol mouse, 16 tombol gamepad standar dan pertukaran stik. Tombol yang bentrok ditukar. Esc tetap tersedia. Pemetaan berlaku setelah Terapkan dan ditampilkan pada panduan serta petunjuk terkait. Perubahan ada di Bindings, Controls, GamepadInput, Game, RoomMap, Settings, SettingsMenu, ControlGuide, MainMenu, KeypadUI, InteractionPrompt, Hotbar dan CSS terkait.
- Pengujian Chrome lokal mencakup pengaturan menu utama dan jeda, pemetaan tombol, pemuatan ulang, panduan dan inventaris. Tes GLB memeriksa laci B1 sampai kunci diambil. Kontroler diuji melalui simulasi. Berikutnya cek gamepad fisik.

## Audit hambatan permainan · 18 Desember 2026

Perbaikan kontrol keypad, jeda setelah penangkapan, posisi patroli saat Muat dan sekat barat L1/L2 lulus build dan 144 tes. [Handoff mekanik](HANDOFF_MECHANICS.md) memuat daftar perubahan dan [laporan audit](GAMEPLAY_BLOCKER_AUDIT.md) memuat reproduksi serta batas pengujian. Berikutnya uji pemulihan kursor di browser dan rute lengkap dengan kedua hantu aktif.
## Reaksi vokal ketika melihat MC

- Ganti kedua MP3 Spotted instrumental dengan olahan rekaman vokal Female Scream Horror (NeoPhyTe, domain publik, SoundBible #1627). Child pendek dengan aksen patah, Husband diturunkan nadanya dan disaring. File Catch dan kode tidak diubah. Format MP3 dan tes GameplayPause lulus; uji dengar di game masih pending.

## Motif saat MC terlihat

- Kedua MP3 Spotted kini memakai motif instrumental orisinal tanpa napas/desis: denting logam fals Child (1,24 dtk) dan dawai rendah disonan Husband (1,38 dtk). Path, pemicu dan jumpscare tetap. Format MP3 dan tes GameplayPause lulus; keseimbangan dengan musik kejar belum diuji dengar.

## Reaksi deteksi kedua penjaga

- Kedua MP3 Spotted diganti sintesis orisinal: tarikan napas tajam Child (1,12 dtk) dan desis dengan getaran tenggorokan Husband (1,35 dtk). Path, stereo, kode deteksi dan MP3 Catch tidak berubah. Format MP3 terverifikasi, GameplayPause lulus. Berikutnya dengarkan bersama musik pengejaran di dalam game.

## Child melihat MC: cekikikan berbisik

- Ganti hanya ChildSlendrina_Spotted_SoundEffect.mp3 dengan dua ketukan vokal sintetis berembus dan gema pendek (1 detik). Path dan pemicu tetap. Format MP3 terverifikasi dan GameplayPause lulus; uji dengar bersama musik pengejaran masih pending.

## MP3 reaksi terpisah

- Ambience memakai dua MP3 sintetis orisinal Spotted khusus deteksi visual, dengan arah stereo. Kedua MP3 Catch tetap khusus tangkapan. Format kedua aset, build dan GameplayPause lulus; berikutnya cek keseimbangan suara di browser.

## Reaksi melihat MC

- Game.ts menghitung arah stereo musuh relatif terhadap kamera; Ambience.ts membentuk seruan vokal sintetis pendek bernada tinggi untuk Child dan rendah untuk Husband ketika melihat MC. Pemicu deteksi dan MP3 tangkapan tetap. Build dan tes GameplayPause lulus; karakter suara dan arah stereo belum diuji dengar langsung.

## Peringatan visual musuh

- Game.ts memicu efek Web Audio di Ambience.ts sekali saat masuk CHASE karena melihat pemain. Child melengking naik, Husband menggeram rendah. Tangkapan langsung memprioritaskan MP3 jumpscare. Build diuji; keseimbangan dengan musik kejar masih perlu didengarkan di browser.

## Child — penggantian dengan vokal

- MP3 tangkapan Child sekarang memakai [Female Scream Horror, NeoPhyTe (domain publik)](https://soundbible.com/1627-Female-Scream-Horror.html), dipotong menjadi 0,93 detik dengan lapisan vokal rendah tertunda. Husband dan kode tetap. Format MP3 dan tes GameplayPause lulus; berikutnya nilai kesan suara saat dimainkan.

## Revisi kedua suara Child

- Ganti MP3 tangkapan Child saja: sintesis 0,94 detik dengan benturan bass, jeritan bergeser turun dan lapisan parau. Path, volume game dan Husband tetap. Format MP3 terverifikasi dan tes GameplayPause lulus; kesan saat dimainkan belum diuji langsung.

## Revisi jumpscare Child

- Rekaman Child dari Pixabay pada catatan sebelumnya diganti dengan sintesis orisinal 0,88 detik (hentakan dan lengking). Path MP3 tetap; Husband dan kode tidak berubah. Format MP3 44,1 kHz diperiksa dengan `file`; tes GameplayPause lulus. Berikutnya dengarkan sinkronisasi saat tertangkap di browser, belum diuji langsung.

## Sound tangkapan enemy · 18 Desember 2026

- Menambahkan dua MP3 tanpa mengubah kode di folder audio yang sudah ada: `public/assets/audio/ChildSlendrina_Catch_SoundEffect.mp3` memakai **062740_Creepy Ghost Scream** dari freesound_community/Pixabay (7 detik, Pixabay Content License), dan `public/assets/audio/SlendrinasHusband_Catch_SoundEffect.mp3` memakai **Monster Growl** dari DRAGON-STUDIO/Pixabay (2 detik, Pixabay Content License; penggunaan komersial/pribadi dinyatakan bebas oleh kreator).
- [Ambience.ts](../../src/systems/Ambience.ts) kini memiliki `enemyCaught(modelKind)` untuk memilih file sesuai enemy. [Game.ts](../../src/core/Game.ts) memanggilnya saat animasi tangkapan dimulai; [GhostAI.ts](../../src/systems/GhostAI.ts) tidak diubah. Tes [GameplayPause.test.mjs](../../tests/GameplayPause.test.mjs) memeriksa kedua path dan lifecycle efek.
- Verifikasi: unduhan dikenali sebagai MPEG Layer III/MP3; diagnostics tiga file tidak menemukan error; `node --test tests/GameplayPause.test.mjs` lulus; `npm test` lulus 23/23; `npm run build` lulus dengan advisory ukuran bundle yang sudah ada; dan `git diff --check` lulus. Browser/audio speaker fisik belum diuji. Lisensi sumber dicatat dari halaman Pixabay; atribusi distribusi tetap disarankan.

## Penangkapan dan pencarian kunci · 17 Desember 2026

- DEVELOPMENT_STATUS.md root UNKNOWN; acuan docs/ai/DEVELOPMENT_STATUS.md. src/core/Game.ts: fokus wajah penangkap, zoom, getaran dan gelap selama 0,95 detik sebelum handler nyawa/checkpoint/Game Over lama. Simulasi berhenti selama animasi.
- src/world/{SearchFurniture,MansionModelLoader,MansionAccess}.ts, src/ui/RoomMap.ts dan docs/gdd.md: lemari ruang makan, kulkas dapur dan laci meja kerja menggantikan peti kunci L1. Badan solid, panel bergerak visual saja. Muat menutup furnitur; kepemilikan tetap dari gantungan kunci.
- tests/{MechanicsCheckpoint,MechanicsTraversal,Prison,SaveLoadRegression}.test.mjs diperbarui. npm test 20/20 berkas lulus termasuk perjalanan GLB hingga gerbang, pemeriksaan buka/tutup berulang lulus, build lulus (advisory 800,20 kB). Visual browser UNKNOWN; berikutnya cek framing kedua hantu dan ayunan panel dari jarak dekat di desktop. Tanpa commit.

## Resolusi Develop dan main · 17 Desember 2026

- Merge lokal origin/main (1d6a791) ke Develop (83cf9c9). Tiga konflik src/core/Game.ts: pertahankan musik area, pembukaan audio dan peringatan musuh dari Develop bersama preferences, requireNeutral dan kondisi jeda main. Perubahan lain dari main tergabung otomatis.
- Build lulus (advisory 796,92 kB). npm test awal 18/20; lengkapi root.visible pada musuh tiruan tests/MechanicsCheckpoint.test.mjs dan tests/MechanicsInventory.test.mjs karena membuka dan menutup jeda sekarang memeriksa audio. Keduanya dan GameplayPause lulus saat diuji ulang. Browser setelah merge UNKNOWN. Target publikasi: Develop saja, sesuai permintaan pengguna. Berikutnya uji perpindahan audio menu, jeda, dan pengejaran di browser.
- Verifikasi pengaturan 784dff1: commit merupakan leluhur MERGE_HEAD. UI, CSS, Renderer, Controls dan GamepadInput identik dengan versi itu; perbedaan Game.ts mempertahankan integrasi audio Develop. GameplayPause 26/26 lulus, tidak ada berkas unmerged. Tidak perlu pull ulang.

## Pemulihan stash audio · 17 Desember 2026

- feat/audio pada 7881b9d: git stash apply --index stash@{0} memulihkan 9 berkas pada dua entri berikut tanpa konflik. Sebelum catatan ini, working tree dan indeks identik dengan stash (git diff); diff --cached --check dan 3 berkas tes terkait lulus. Stash dipertahankan. Perubahan audio kemudian masuk ke commit 5a50af4 di feat/audio; origin/feat/audio menunjuk ke commit tersebut saat pemeriksaan.
- Hasil pull mekanik/game masih terpisah. Kompatibilitas gabungan UNKNOWN; berikutnya uji integrasi ketika kedua branch digabungkan.

## Musik khusus menu · 17 Desember 2026

- Status root DEVELOPMENT_STATUS.md UNKNOWN; acuan docs/ai/DEVELOPMENT_STATUS.md. src/core/Game.ts memproses pilihan menu sebelum mencoba audio pada input. src/systems/Ambience.ts membatalkan pemutaran menu tertunda dan melepas sumber tanpa menyimpan posisinya sebelum memulai musik area. Fallback B1 hanya untuk gameplay.
- tests/GameplayPause.test.mjs 26/26 lulus, termasuk Mulai Baru, percobaan ulang klik dan Lanjutkan L2. Build lulus (advisory 785,66 kB), git diff --check bersih. Transisi di speaker fisik UNKNOWN; berikutnya dengarkan perpindahan menu ke B1 dan simpanan L2. Tanpa commit.

## Efek interaksi, langkah dan musik adaptif · 17 Desember 2026

- Status root DEVELOPMENT_STATUS.md UNKNOWN; acuan docs/ai/DEVELOPMENT_STATUS.md. src/core/Game.ts, src/game/Player.ts dan src/systems/Ambience.ts: bunyi kunci biasa dan Master Key, sakelar senter dua nada, tembakan saat daya stun terpakai. Tambah public/assets/audio/interactions/electricity/TembakanStun_SoundEffect.mp3 orisinal dan perbarui AUDIO_CREDITS.md.
- Empat variasi per permukaan, tangga mengikuti pijakan raycast; beton B1, tanah halaman dan kayu mansion berdasarkan zona. B1 memakai musik penjara, halaman angin, L1 eksplorasi, L2 dan pencarian dekat memakai Ketegangan. Pengejaran diprioritaskan, lalu trek sebelumnya dilanjutkan. AI dan aturan stun tidak berubah.
- Tes GameplayPause, MechanicsInventory dan SaveLoadRegression diperbarui. npm test 20/20 berkas lulus, build lulus (advisory 785,56 kB). Browser melalui Ambience: 19 sampel terdekode dengan sinyal, kunci, dua klik senter, stun dan langkah beton selesai diputar dengan simulasi tab terlihat. Transisi halaman → tegang → kejar → halaman melanjutkan posisi. Keseimbangan speaker UNKNOWN; berikutnya dengarkan saat menyusuri tangga dan dikejar di desktop. Tanpa commit.

## Pemulihan audio · 17 Desember 2026

- DEVELOPMENT_STATUS.md root UNKNOWN; acuan docs/ai/DEVELOPMENT_STATUS.md. Browser menolak AAC/MP4 DASH berlabel MP3 bahkan setelah ekstensi M4A. Konversi rekaman eksplorasi ke MP3 asli di public/assets/audio/Backsound Game The Last Night.mp3, catat di AUDIO_CREDITS.md. Sumber lama tetap di riwayat Git.
- src/systems/Ambience.ts dan src/core/Game.ts: klik/tombol membuka audio menu dan mencoba ulang jika autoplay diblokir, musik B1 di bawah tanah dan eksplorasi di atas, fallback B1 bila eksplorasi gagal. tests/GameplayPause.test.mjs mencakup transisi, retry dan header file.
- npm test 20/20 berkas lulus; tes GameplayPause diulang setelah pemeriksaan header. Build lulus (advisory JS 784 kB), cmp musik dist cocok. Browser: Mulai Baru di B1 mencapai 1,26 detik, eksplorasi lewat Ambience 5,24 detik, menu diuji terpisah dengan simulasi tab terlihat. Pointer Lock tidak tersedia. Output speaker dan keseimbangan volume UNKNOWN; berikutnya dengarkan di desktop saat berpindah lantai. Tanpa commit.


## Resolusi merge feat/enemy-ghost dan mekanik/game · 16 Desember 2026

- Gabungkan riwayat kedua cabang di handoff ini. DEVELOPMENT_STATUS.md root tidak tersedia (UNKNOWN); baca docs/ai/DEVELOPMENT_STATUS.md. UI Indonesia, menu, minimap dan audio identik di kedua cabang. Pertahankan src/core/Game.ts dan tests/Prison.test.mjs dari 7e47f00 untuk respons Husband saat pintu ditutup, tes patroli Child sampai timur dan kembali, serta posisi alat kejut.
- npm run build lulus (advisory JS 757,53 kB), npm test 13/13 lulus. Browser belum diuji. Berikutnya tinjau staging sebelum commit merge.

## Pemulihan progres mekanik/game · 16 Desember 2026

- DEVELOPMENT_STATUS.md di root tidak tersedia (UNKNOWN); acuan docs/ai/DEVELOPMENT_STATUS.md pada e69d77d. Setelah fetch, pulihkan index.html, src/{core,game,systems,ui,world}, src/main.ts, src/style.css, public/assets/audio dan tes terkait dari e69d77d: UI Indonesia, menu/pengaturan, peta dengan zona kunci dan koordinat, alat kejut di peti B1 (-21; -3,6).
- Game.ts memakai pendengaran sesuai kesulitan saat buka dan tutup pintu. GhostAI.ts mempertahankan patroli barat–vault–timur dan kembali lewat lorong tengah karena rute balik lewat vault gagal tes kembali ke sel. Prison.test.mjs memeriksa patroli 240 detik dan posisi alat. Stash dipertahankan.
- npm test 13/13 dan npm run build lulus (advisory JS 757,53 kB). Browser belum diuji; berikutnya cek menu, peta dan pengambilan alat di B1 secara langsung. Tanpa commit.

## Pemulihan build Vite · 16 Desember 2026

- DEVELOPMENT_STATUS.md tidak ditemukan (status tidak diketahui). Catatan lama dari cabang lain di bawah bersifat historis. Konflik Git dibersihkan di handoff ini, src/core/Game.ts, src/systems/GhostAI.ts dan tests/Prison.test.mjs. Game memakai satu hotbar, aktivasi enemies dan playLatch yang tersedia untuk buka/tutup pintu, tetap memberi tahu Husband.
- src/systems/GuardPath.ts dipulihkan dari e69d77d untuk navigasi patroli. Probe model tidak menemukan lintasan ke (6,-5); target digeser ke tepi vault (5,-5). Simulasi 240 detik mencapai semua titik dan kembali dari ujung timur. Tes memakai model musuh asli dan tangga tanpa gerbang sesuai model cabang ini. tests/GameplayBlockerRegression.test.mjs melengkapi mock DOM keypad.
- npm run build lulus (peringatan ukuran JS 725,86 kB), transform Vite empat modul lulus, npm test 9/9 lulus. Belum diuji langsung di browser; berikutnya cek suara pintu dan patroli secara visual. Tidak ada commit.

## Patroli Child sampai ujung timur B1 · 16 Desember 2026

- src/systems/GhostAI.ts: dari simpang lama X -6, jalur tengah Z 0 diteruskan melalui X 4 dan 12 sampai X 20 (jeda 0,7 detik). Probe kapsul Child pada GLB masih lolos di X 20,4, terhalang di 20,5. Posisi awal, arah pertama ke sel, tangga dan pojok barat dipertahankan.
- node tests/Prison.test.mjs lulus: simulasi patroli 120 detik mengunjungi seluruh waypoint, mencapai X > 19,75 dan kembali ke sel tanpa lompatan posisi atau benturan kapsul. npm run build lulus (advisory JS 757,24 kB). Tidak ada commit atau perubahan audio.
- Berikutnya: amati frekuensi pertemuan pemain dengan Child setelah pengejaran di lorong timur; playtest browser untuk rute baru belum dilakukan.

## Perluasan patroli Child melewati ruang emas · 16 Desember 2026

- Ruang yang dimaksud terpetakan sebagai `B1_Vault`. Rute Child kini diteruskan dari pojok lorong barat ke `vault-entry` (4,-5), `gold-room` (6,-5), lalu keluar melewati ruang emas ke koridor timur (9,-3 dan 10,-3), seluruhnya di elevasi B1. GuardPath pada model aktif menemukan rute dari pojok tangga ke vault (127 node), vault ke koridor setelahnya (70 node), dan titik akhir koridor (4 node); posisi akhir berada di area yang clear.
- Ekspektasi waypoint dan waktu simulasi cakupan di `tests/Prison.test.mjs` diperbarui, namun suite tes tidak dijalankan. Build produksi dan gameplay browser untuk rute lengkap masih perlu diverifikasi.
- Berikutnya: jalankan tes Prison saat diminta/tersedia, lalu amati patroli penuh hingga Child melewati vault dan mencapai koridor timur.

## Patroli Child sampai lorong paling ujung barat · 16 Desember 2026

- Klarifikasi pemain: targetnya adalah lorong paling ujung barat. Waypoint lama `far-corner` di x=-22,2 tidak dapat dilalui kapsul dan karena itu rute tak pernah mencapainya. Diagnostik geometri model menunjukkan rangkaian yang walkable dari simpang melalui `far-corner` (-21,8; 0), `west-corridor` (-21,8; -3), dan `west-corner` (-21; -5), lalu kembali ke crossing.
- Waypoint dan ekspektasi di `tests/Prison.test.mjs` diperbarui. Diagnostik `GuardPath.route` pada model mansion menemukan lintasan di tiap segmen (12, 14, 11, dan 35 node). Ini pemeriksaan rute terhitung, bukan gameplay browser; lintasan penuh saat patroli berlangsung masih belum diuji.
- Berikutnya: lihat Child berpatroli di browser dan pastikan ia mencapai pojok lorong barat tanpa tersangkut.

## Respons suara pintu dan patroli Child · 16 Desember 2026

- Husband kini bereaksi terhadap suara interaksi membuka/menutup pintu kamar ketika berada dalam radius 12 m, belum sedang mengejar, tidak terkena stun, dan berada pada elevasi lantai yang sama (toleransi 1,5 m). Ia beralih ke INVESTIGATE menuju posisi pintu, lalu menggunakan state pencarian/kembali yang sudah ada. SFX pintu tetap dimainkan.
- Rute patroli Child diperpanjang ke waypoint `far-corner` di ujung barat koridor B1, sebelum kembali melewati sel dan persimpangan tangga. Detail perluasan terbaru tercatat di bagian atas handoff ini.
- Berubah: `src/core/Game.ts`, `src/systems/GhostAI.ts`, `tests/Prison.test.mjs`, dan handoff ini. Tidak ada commit.
- Verifikasi: `npm run build` lulus (bundle JS 746,08 kB; advisory ukuran >500 kB) dan `git diff --check` lulus. Tes otomatis tidak dijalankan. Reaksi Husband dan lintasan Child di browser tetap perlu dimainkan langsung.
- Berikutnya: uji pintu dalam jarak/jauh dari Husband dan pastikan Child benar-benar mencapai ujung koridor tanpa menabrak geometri.
## AI, teras, minimap dan lemari · 16 Desember 2026

- Status root DEVELOPMENT_STATUS.md tidak tersedia (UNKNOWN); acuan docs/ai/DEVELOPMENT_STATUS.md. Tanpa commit, perubahan audio, cutscene atau GLB.
- src/core/Game.ts dan src/systems/{GhostAI,GuardPath,Collision}.ts: profil Easy/Normal/Hard untuk laju, deteksi, ingatan setelah kehilangan pandangan, pencarian, pendengaran dan jeda serangan. Husband menyelidiki pintu dibuka pada radius 4,5/7/9 m dengan selisih tinggi maksimal 1,1 m. Child mencapai pojok barat (-21,-5). Rute lokal diperbarui saat terhalang. Stun maksimal 2,2 m dengan garis pandang. Ray memeriksa daun pintu bergerak. Batas subdivisi Octree juga diterapkan pada model lama setelah OOM.
- src/world/{MansionModelLoader,MansionInteriorBuilder}.ts dan src/ui/RoomMap.ts: pagar mengikuti ukuran Exterior_Details_1, bukan pot di Porch; lemari runtime solid bercelah dengan perpindahan kamera saat gelap, koordinat X/Z dan arah kamera di bawah peta.
- npm run build lulus (JS 757,06 kB, advisory Vite). npm test lulus 13 berkas. tests/Prison.test.mjs mencakup patroli B1, perjalanan L2–L1–halaman pulang pergi, pintu Upper study, batas pendengaran, stun, sudut kusen, akses grid 25 cm, teras dari dalam/luar dan tangga. tests/RoomMap.test.mjs memeriksa yaw; tests/GameplayPause.test.mjs memeriksa masuk/keluar dan pembatalan transisi (20/20).
- Chromium dibantu: kamera diposisikan dan AI diaktifkan lewat instance Game sementara, render WebGL 640×360 tanpa shadow map, canvas peta ditumpangkan untuk dokumentasi. [Sel](screenshots/guards/cell.jpg), [lemari](screenshots/guards/wardrobe.jpg), [Child](screenshots/guards/child.jpg), [Husband](screenshots/guards/husband.jpg). Renderer sempat berhenti pada pengambilan beruntun; gambar diambil terpisah. Bukan bukti playthrough tanpa bantuan atau tata letak CSS aktual.
- Berikutnya: uji manual dengan pointer lock di semua lemari, pengejaran dan teras saat sprint. Semua kombinasi sudut, pintu bergerak, animasi, kemungkinan stuck dan performa perangkat tetap UNKNOWN. Tidak ditemukan bypass sekat pada sampel terkunci; tidak menambahkan dinding spekulatif.

## Penyesuaian dengan PR #34 · 16 Desember 2026

- Branch lokal `mekanik/game` maju lewat fast-forward ke `ddbac47`. Progres pengaturan, jeda dan inventaris dipulihkan. Konflik hanya pada handoff ini dan kedua catatan tetap tersimpan. Cadangan lokal `0c76773` sudah diterapkan, jangan diterapkan lagi.
- `src/core/Game.ts` mempertahankan pemicu musik saat masuk permainan dan efek buka/tutup pintu dari PR #34. Di `src/systems/Ambience.ts`, volume umum mengalikan level asli musik 0,28 dan pintu 0,55, termasuk efek aktif. Gain Web Audio juga mengikuti pengaturan yang sama. Ketiga MP3 asli tetap utuh.
- `tests/GameplayPause.test.mjs` menguji audio simulasi saat masuk dari menu, mengubah volume, membisukan suara, dan berhenti. Build produksi lulus dengan peringatan JS 751,62 kB. Hash ketiga MP3 di dist cocok dengan sumber. Seluruh 70 tes lulus. Berikutnya periksa autoplay, timing dan keseimbangan audio di browser desktop dengan perangkat asli. Belum ada commit baru atau push.

## Integrasi sound baru · 16 Desember 2026

- Menghubungkan `Backsound Game The Last Night.mp3` sebagai musik latar berulang, dimulai saat pemain memilih masuk dari Menu Utama agar memenuhi kebijakan autoplay browser. Pemilihan dengan mouse, keyboard, dan gamepad melewati callback masuk yang sama. Musik memakai volume awal 0,28.
- Menghubungkan `MembukaPintu_SoundEffect.mp3` dan `MenutupPintu-SoundEffect.mp3` pada interaksi membuka/menutup pintu kamar; pintu terkunci tetap memakai feedback ketukan lama. Efek pintu memakai volume 0,55. Langkah kaki, ambience sintetis, ketukan dan latch sintetis yang lain tetap dipertahankan.
- Berubah: `src/systems/Ambience.ts`, `src/core/Game.ts`, dan handoff ini. Tidak ada perubahan gameplay/progresi. Tidak ada commit.
- Verifikasi: `npm run build` lulus; Vite memberi advisory chunk JS 745,54 kB (>500 kB). Audio belum didengarkan langsung di browser, jadi keseimbangan volume, kecocokan timing, dan codec/playback pada perangkat sasaran masih UNKNOWN. Tes otomatis tidak dijalankan.
- Berikutnya: dengarkan backsound dan buka/tutup beberapa pintu pada browser desktop; sesuaikan level jika diperlukan.

## Pengaturan, jeda dan inventaris · 16 Desember 2026

- Pengaturan tersedia di Menu Utama dan Jeda. Klik, Enter atau A menggilir nilai, kiri/kanan mengubahnya dua arah. Preferensi disimpan di `the-last-night.settings`. Jika akses penyimpanan ditolak, preferensi hanya berlaku selama sesi. Sensitivitas kamera mouse dan stik kanan 25–200%, volume umum 0–100%. Perubahan di `src/systems/Ambience.ts` terbatas pada gain keluaran bersama. Materi suara, BGM, SFX dan cutscene tidak diubah.
- Easy, Normal dan Hard memberi 5/3/2 nyawa awal, percobaan keypad tanpa batas/5/3, pengali kecepatan dan jarak deteksi penjaga 0,85/1/1,15 serta pencarian 8/12/16 detik. Mengubah kesulitan di Jeda mempertahankan nyawa saat ini. Penguncian aktif tetap berjalan setelah beralih Normal ↔ Hard dan dihapus pada Easy. Muat dan Lanjutkan memakai nyawa dan kesulitan dari simpanan v1 melalui kolom lama `puzzle.difficulty`. Sensitivitas dan volume tetap mengikuti preferensi perangkat.
- Esc membuka/menutup Jeda dan kembali dari submenu. Mulai Ulang dari Checkpoint memindahkan pemain ke titik terakhir dan memakai mekanisme respawn yang ada, dengan progres, barang dan nyawa saat ini. Simpan, Muat, Permainan Baru serta konfirmasi kembali ke Menu Utama dipertahankan. I, Tab atau View membuka/menutup Inventaris berisi barang, daya alat kejut, kunci serta barang di tangan. Memilih barang mengganti slot aktif. Inventaris dan submenu memakai jeda simulasi yang sama.
- Berkas lain yang berubah adalah `src/core/Game.ts`, `src/ui/MainMenu.ts`, `src/ui/Settings.ts` (baru), `src/style.css`, `src/systems/GhostAI.ts`, `src/systems/Puzzle.ts`, `tests/GameplayPause.test.mjs`, `tests/SaveLoadRegression.test.mjs` dan dokumen ini. Tidak ada commit.
- Verifikasi pada branch `mekanik/game` dengan `npm.cmd run build` berhasil (peringatan bundel JS 750,62 kB) dan `npm.cmd test` lulus 69/69. Tes headless mencakup input keyboard, klik dan kontroler simulasi, jeda, keypad, inventaris, checkpoint, persistensi, Muat, serta nilai gain keluaran tiruan. Belum diuji langsung di browser dengan Pointer Lock asli, perangkat audio dan kontroler fisik. Berikutnya uji ketiganya di desktop dan cek keseimbangan pengejaran pada setiap kesulitan.

## Menu utama · 16 Desember 2026

- Setelah layar pemuatan asli selesai, dialog Menu Utama memakai gambar mansion yang sama, huruf serif, aksen kuningan dan ornamen kunci. Simulasi menunggu pilihan pemain. Berkas baru `src/ui/MainMenu.ts` dan `src/ui/MainMenu.css`. Integrasi dan tes di `src/main.ts`, `src/core/Game.ts`, `tests/GameplayPause.test.mjs` dan handoff ini. Perubahan terdahulu dipertahankan. Tidak ada perubahan pada cutscene, BGM, SFX atau sistem suara. Tidak ada commit.
- Lanjutkan membaca ulang data dari GameSaveStore versi 1 dan hanya tersedia untuk simpanan valid dengan nyawa tersisa dan ending none. Mulai Baru meminta konfirmasi jika ada data lama, termasuk data rusak. Bila penyimpanan tidak dapat dibaca, pemain tetap bisa mulai dengan peringatan. Cara Bermain memuat tujuan dan kontrol. Papan ketik, mouse, D-pad, stik kiri, A dan B didukung. Jeda menyediakan konfirmasi kembali ke Menu Utama melalui pemuatan ulang tanpa menghapus simpanan. Layar akhir juga menyediakan Menu Utama. Pengaturan belum tersedia dan tab web biasa tidak menyediakan cara andal untuk menutup aplikasi, jadi Pengaturan dan Keluar tidak ditampilkan.
- Build produksi lulus dengan peringatan ukuran JS 744,97 kB. `npm test` lulus 62/62, termasuk 6 tes baru tentang navigasi, pemulihan simpanan, perubahan data di tab lain, pembatalan Mulai Baru, penyimpanan yang diblokir, konfirmasi kembali dan input kontroler simulasi. Lanjutkan diuji dengan checkpoint L2, kunci, nyawa dan waktu tunggu. Isi JSON tidak berubah setelah Muat.
- Chrome lokal pada 127.0.0.1 port 5186 menampilkan layar pemuatan asli, menu tanpa Lanjutkan ketika slot kosong, Cara Bermain, navigasi Enter/Esc/panah, Mulai Baru ke B1 dengan kursor terkunci, Jeda dan Simpan. Setelah muat ulang, Lanjutkan menampilkan Sel B1 dan 3 nyawa. HUD B1 terlihat kembali, tetapi ada input lain selama klik Lanjutkan sehingga pemicu transisi tersebut belum bisa dipastikan. Simpanan uji pada origin ini dibiarkan di tempatnya. Uji berikutnya disarankan memakai kontroler fisik dan simpanan dengan progres berbeda di L2 agar pemulihan bisa dibedakan secara visual dari permainan baru. Perjalanan penuh dan tombol menu di layar akhir belum diuji langsung di browser.

## Objektif, titik simpan, jeda dan bahasa · 16 Desember 2026

- Perubahan melanjutkan perbaikan Simpan/Muat di bawah. Berkas yang diubah pada tahap ini adalah `src/core/Game.ts`, `src/game/Controls.ts`, `src/systems/Puzzle.ts`, `src/ui/{ClueFeedback,PlayerText,RoomMap}.ts`, `src/world/{MansionInteriorBuilder,MansionModelLoader}.ts`, `tests/GameplayPause.test.mjs` dan handoff ini. Tidak ada perubahan cutscene, audio, BGM atau SFX. Tidak ada commit.
- Objektif, petunjuk pintu dan peta memakai lokasi Kunci Utama yang dijatuhkan. Saat Muat, barang tetap kembali ke tempat awal sesuai aturan sebelumnya. Pada 3/3 petunjuk, HUD mengarahkan pemain ke panel tanpa mewajibkan seluruh petunjuk sebelum kode bisa dimasukkan. Nama titik simpan mansion aktif menjadi Sel B1 dan Bordes Lantai 2. ID simpanan dan label prototipe tetap. Teks catatan, kartu petunjuk lama dan pesan persyaratan gerbang sudah diterjemahkan.
- Esc saat bermain dan pelepasan kursor oleh browser membuka menu Jeda yang juga digunakan kontroler. Esc pada panel kode menutup panel terlebih dahulu. Jeda menahan simulasi, input aksi, waktu tunggu, sisa penguncian panel dan durasi pesan. Lanjutkan meminta kembali kontrol kamera untuk mouse. Audio tidak diubah.
- Verifikasi — `npm run build` lulus, peringatan ukuran JS 738,00 kB. Dua kali `npm test` lulus 56/56 termasuk 9 regresi Simpan/Muat dan 5 tes baru. Peringatan pemindaian dependensi Vite pada pengujian pertama tidak muncul lagi saat diulang. Tes baru memakai loop Game dengan tampilan dan scene pengganti, input simulasi, serta raycast untuk membuka panel dengan E setelah Lanjutkan. Waktu panel, gerakan pintu, pembaruan pemain dan musuh, waktu alat kejut, kontroler, peta dan HUD diperiksa.
- Chrome lokal memperlihatkan Sel B1, Esc membuka Jeda, Lanjutkan mengunci kursor kembali dan Esc membuka ulang Jeda. Input E dari alat otomatisasi belum membuka panel di Chrome. Penyebabnya belum diketahui. Langkah berikutnya adalah menguji E dengan keyboard fisik setelah Lanjutkan, lalu memeriksa 3/3, bordes L2, penjatuhan Kunci Utama di L1 serta jeda selama pengejaran secara langsung. Kontroler fisik dan perjalanan lengkap sampai Escape belum diuji pada tahap ini.

## Perbaikan Simpan/Muat · 16 Desember 2026

- Empat masalah Simpan/Muat dari audit di bawah sudah diperbaiki dan diuji otomatis. Berkas yang berubah meliputi `src/core/Game.ts`, `src/systems/GameSave.ts`, `src/systems/Puzzle.ts`, `tests/SaveLoadRegression.test.mjs` dan handoff ini. Tidak ada commit.
- Format tetap versi 1 dengan kunci `the-last-night.save`. Tiga kolom opsional menyimpan sisa waktu penguncian panel kode dalam milidetik (`puzzle.lockoutMilliseconds`), sisa waktu tunggu alat kejut dalam detik (`stunCooldown`) dan penanda alat dijatuhkan (`stunDropped`). Muat melanjutkan durasi yang tersisa saat Simpan. Percobaan kembali penuh ketika penguncian selesai, termasuk bila panel sedang tertutup. Alat yang dijatuhkan tetap kembali ke tempat awal saat Muat dan mempertahankan daya, termasuk nol.
- Batas data lama v1 tanpa kolom baru — bila panel belum terpecahkan dan jumlah kesalahan sudah mencapai batas, Muat menerapkan penguncian 10 detik. Waktu tunggu alat yang tidak tercatat dianggap nol. Di luar inventaris, daya positif dipertahankan. Nilai nol lama di luar inventaris tidak membedakan alat habis yang dijatuhkan dari alat yang belum pernah diambil, sehingga pengambilan pertama memberi 3 daya. Nilai nol di inventaris tetap nol.
- Verifikasi — tujuh tes regresi awal gagal pada kode lama. Setelah perbaikan dan dua tes tambahan, `npm test` lulus 51/51. Tes baru memakai metode Game, penyimpanan JSON di memori dan model sederhana tanpa WebGL. Uji sementara dengan pembaca dan penulis GameSaveStore dari a341268 dan versi baru lulus 288 kombinasi dua arah untuk kolom lama. Versi lama mengabaikan kolom tambahan dan akan menghilangkannya bila menyimpan ulang. `npm run build` lulus dengan peringatan ukuran JS 736,33 kB.
- Belum diverifikasi melalui antarmuka browser. Langkah berikutnya adalah mengulang Simpan, muat ulang halaman dan Muat saat panel terkunci serta saat alat kejut sudah dijatuhkan dengan daya 0 atau 1. Temuan audit lainnya di luar lingkup perubahan ini.

## Audit demo Escape · 16 Desember 2026

- Baseline lokal main a341268. Acuan status tersedia di docs/ai/DEVELOPMENT_STATUS.md. Lihat [daftar temuan dan langkah reproduksi](AUDIT_2026-12-16.md). Perubahan hanya laporan tersebut dan HANDOFF.md. Tidak ada perubahan gameplay atau commit.
- Build lulus dengan peringatan ukuran, npm test lulus 42/42 dalam 11 berkas. Chrome menampilkan sel B1, peta, HUD dan prompt. Uji tambahan di memori pada GLB memeriksa 9 akses dan mencapai Escape setelah Muat lewat pemanggilan fungsi langsung. Kontrol browser sampai akhir, performa, audio dan gamepad fisik masih UNKNOWN.
- Prioritaskan pemulihan waktu kunci keypad dan daya alat kejut saat Muat. Tambahkan tes regresi sebelum memperbaiki keduanya, lalu selaraskan petunjuk Kunci Utama dan checkpoint. Ulangi perjalanan manual sesuai roadmap.

## Gameplay update — Indonesian UI, key map hints, Child patrol · 2026-12-15

- Localized player-facing source text, HUD, hotbar labels, interaction/keypad/menu/save/load/ending messages, static clue-card writing, and page accessibility/description text. Retained internal IDs and the brand/character names.
- Added floor-specific approximate search zones to the existing minimap for Basement Key, all three L2 room keys, and Master Key. Zones use broad ellipses and category shapes rather than pickup coordinates; the marker filter reads the existing saved key ring and Master Key inventory state, so collected-key markers disappear after pickup and restore from Save/Load. If Master Key is dropped, its remaining search zone follows the dropped prop to its current floor; Load returns it to its authored home as before.
- Extended Child Slendrina's B1 route through the cell corridor and to a stair-corner waypoint offset from the gate centerline. Added 0.45–0.70 s pauses at three waypoints away from the key search spot and gate opening. Detection/vision, chase, hiding, stun, and GuardPath collision routing remain intact; pause time does not suppress player detection.
- Changed: `src/core/Game.ts`, `src/game/Controls.ts`, `src/systems/{GhostAI,Puzzle}.ts`, `src/ui/{Hotbar,InteractionPrompt,KeypadUI,PlayerText,RoomMap}.ts`, `src/world/MansionInteriorBuilder.ts`, `index.html`, `tests/{Prison,RoomMap}.test.mjs`, and this handoff plus `DEVELOPMENT_STATUS.md`. No commit.
- Verified: `npm run build` passes (Vite bundle-size advisory remains); `npm test` passes 11/11, including real-model Child patrol waypoint/capsule/corner checks and map floor/removal/drop-zone checks; `git diff --check` passes. Browser loaded the 51 MB mansion, rendered the Indonesian B1 map with a broad Basement Key search zone (411 exact marker-color pixels), and accepted keypad code 8714/unlocked the cell using a synthetic pointer-lock shim. The embedded browser denies native Pointer Lock, so continuous player-controlled room transitions, pickup/save/load marker changes in the live UI, and a full browser ending run remain UNKNOWN. Existing runtime collision route tests cover the patrol and all previous Prison test routes.
- Next: play a full unassisted run in a desktop browser with native Pointer Lock, verify L1/L2 marker changes and marker disappearance after collecting keys across Save/Load, and complete Escape to ending. Browser-host pointer lock may need to be enabled for that check.

## Gameplay refinement · 15 December 2026

- Fast-forwarded the clean branch to existing `origin/mekanik/game` at 7797bd4. Removed stale single-ghost activation, duplicate hotbar and duplicate keypad feedback from that merge. No new commit.
- Added local guard routing and ground checks, B1 gate, independent key ring, three room locks including secondary entrances, note clues and revised placement. Save v1 retains four hotbar slots and accepts older saves. Solved legacy saves without ring data get the access keys. Dropped props reset to their authored locations on Load.
- Changed src/core/{Game,Renderer}, game/{Player,FlashlightRig}, systems/{Ambience,Collision,GameSave,GhostAI,GuardPath}, ui/KeypadUI, world/{MansionAccess,MansionAtmosphere,MansionModelLoader,Scene}, tests/{Prison,GameSave}, docs/gdd.md, ROADMAP, DEVELOPMENT_STATUS, HANDOFF, REFINEMENT_QA and screenshots/refine.
- Verified build, 40 tests, diff whitespace and assisted Chrome Escape including reload and respawn. See [QA](REFINEMENT_QA.md). Next play unassisted through the alternative archive entrance and profile guard detours. Full decorative clearance, audio mix, controller hardware and target FPS remain unknown.

## Fix — gamepad focus recovery, 2026-12-15

- Fixed gamepad state not resetting when the browser loses focus or Gamepad API access throws. Held buttons and menu direction now reset, so input edges register again when focus returns; access exceptions are reported with a warning.
- Made keypad focus cleanup tolerate absent `querySelector` in the lightweight DOM test mock.
- Verification on `mekanik/game`: `npm.cmd run build` passes (703.98 kB bundle advisory); focused controller/keypad tests pass 6/6. Full `npm.cmd test` is 38/39; the existing `tests/Prison.test.mjs` assertion `ghost.root.position.y < 0` fails. `git diff --check` passes. No physical gamepad browser test was performed.
- Changed: `src/game/GamepadInput.ts`, `src/ui/KeypadUI.ts`, `tests/GamepadInput.test.mjs`, this handoff and `docs/ai/DEVELOPMENT_STATUS.md`.
- Commit identity uses the configured Git author `donyristanto14-rgb <donyristanto14@gmail.com>`. No push.
- Next: investigate the existing Prison ghost-position test separately and verify focus recovery with a physical controller.

## In progress — drop selected inventory item, 2026-12-15

- Added a drop action for the selected hotbar item: `G` on keyboard and right-stick click (`R3`) on a standard gamepad. The item moves to a validated walkable spot in front of the player, leaves inventory, and remains available through the existing `E` pickup interaction. Installed Fuse cannot be dropped; flashlight ownership is disabled while dropped; Stun Device charges are retained across a drop and pickup.
- Resolved leftover conflict markers found after fast-forwarding the branch to `972c68c`: kept the existing single-Ghost keypad behavior and reset gamepad keypad hints on close. Removed unused local assignments in `GhostAI` while retaining all three yard navigation nodes and their connections so TypeScript build can complete.
- Changed: `src/core/Game.ts`, `src/game/Controls.ts`, `src/ui/KeypadUI.ts`, `src/systems/GhostAI.ts`, and this handoff. Commit `e322ed8` (`menambahkan mekanik drop item`) is pushed to `origin/mekanik/game`; PR [#29](https://github.com/DonnDwi02/The-Last-Night/pull/29) targets `main`.
- Verified: VS Code diagnostics report no errors in the four changed source files; `npm run build` passes with Vite's existing >500 kB bundle advisory; `git diff --check` passes. Automated tests and live browser/gamepad gameplay were not run, so visual placement and drop/load persistence behavior remain unverified.
- Next: manually collect and drop each item, verify pickup, flashlight toggle and Stun Device charges, and confirm the installed Fuse stays fixed. Decide whether dropped-item locations should be serialized in saves.

## GitHub sync — 2026-12-15

- Pulled `origin/mekanik/game` with `git pull --ff-only`; checkout is at `ec2ec5a` (`Merge branch 'main' into mekanik/game`) and is aligned with the remote. Working tree was clean after the pull, before this handoff update.
- GitHub added `public/assets/models/files/child_slendrina.glb` and `public/assets/models/files/slendrinas_husband_nosferatu.glb`, and updated `src/systems/GhostAI.ts`.
- The requested `public/assets/audio/README.md` did not change; it still says to place game audio files in that directory. No audio files were included in this update.
- No build/tests were run for this sync-only task. No unresolved merge or pull issue.
- Next: continue normal development from the synchronized branch; add audio files separately when available and check whether runtime audio references need updating.
## Stash recovery on Develop — 2026-12-15

- Resolved the partial stash application using the stashed GhostAI and restored the two missing GLBs from the same snapshot. Git confirmed that src, model files and this handoff matched the stash before adding this note. No conflicts remain. Stash retained, no commit. Browser checks below remain pending.

## Current — guard visibility, inventory and room map, 2026-12-15

- In `src/systems/GhostAI.ts`, center posed GLBs before scaling and rotate to face patrol direction. Child patrols the B1 cell corridor at y=-4.48 and Husband patrols L2 between landing and study. Both require keypad success and loaded visuals. Walking and idle clips replace the old silhouette. Stun requires a clear view and a maximum distance of 3.2 m.
- `src/core/Game.ts`, `src/ui/Hotbar.ts`, `src/ui/RoomMap.ts` and `src/style.css` implement clickable inventory with camera props, a transparent wall slice and heading marker at top left, schematic courtyard and upper right objectives. Esc releases the cursor and pauses guards. Click a filled slot to select and resume. Earlier uncommitted keypad and input edits remain in `src/ui/KeypadUI.ts` and `src/game/Controls.ts`. No commit.
- Verified with npm.cmd run build (714.72 kB bundle warning), git diff --check and a Node GLTFLoader measurement with stub image decoding. Initial skinned bounds align to AI center and ground within 0.000001 m. Heights are 0.78 and 1.93 m. Browser appearance, clipping and end-to-end play remain unknown. No test suite run. The existing Prison fixture assumes a single guard and mocks every GLB as the mansion.
- Next check both patrols after 8714, inventory selection, stun, map transitions and checkpoint reload in browser. Update the old single-guard fixture when revisiting automated coverage.

## In progress — keypad door unlock reliability, 2026-12-15

- Hardened `Game.unlockActiveDoor()` to fall back to the registered locked `Bedroom Door` when the active target reference is absent, update world matrices after hiding the leaf, and clear the matching door collider. Existing keypad success callback, puzzle code, and save format are unchanged.
- The user reports a correct code not opening the cell door. The supplied screenshot shows the prison keypad, but does not show the success state or console. Root cause is not confirmed against a live run; this is a defensive fix for a possible missing active-door reference.
- Verification: VS Code diagnostics and `git diff --check` only. Build/tests/runtime reproduction were not run.
- Changed: `src/core/Game.ts`, this handoff. No commit.
- Next: run the prison start in browser, enter `8714`, verify leaf disappears and capsule can cross, and inspect console before declaring resolved.

## Current — archive puzzle and Escape QA, 2026-12-15

[Audit and eight Chromium captures](ARCHIVE_GAMEPLAY_QA.md) · [Roadmap](ROADMAP.md)

- B1 prison → 8714 → courtyard → L1 → red chair on L2 landing → Master Key → upper east study → locked archive → Fuse on crate → L1 panel → courtyard gate. Kitchen optional. Both archive entrances require the existing key from outside. Earlier saves keep collected items. D4 and its B2 branch are disabled at runtime. Artist GLB unchanged.
- 25 hinged room doors with moving collision, relocated L1 hiding cabinet, four slots with persisted selection, adjusted flashlight, proximity-based lamp dips and audio, loading preview from WebGL. The cell gate and ending still use one-shot interactions.
- Chromium reached Escape with all four items and three lives, including denial before collecting the key, opening and closing the study, same-page Save/Load and two Ghost warnings. Assisted aiming, simulated pointer lock, fixed steps and skipped intermediate renders. Separate position tests confirmed B2 fallback and L1 locker entry, exit and movement. See report for interrupted attempts and coverage.
- Verified with `npm run build`, `npm test` (9 files passed), and `git diff --check`. Vite still warns about the main bundle exceeding 500 kB.
- Next run `npm run dev` and record manual Escape via the other archive entrance with a chase and a reload. Full prop clearance, audio balance and target hardware performance remain UNKNOWN. Release awaits Director review.

Files in this iteration include src/config/GameConfig.ts, src/core/Game.ts, src/game/{Controls,FlashlightRig}.ts, src/ui/Hotbar.ts, src/style.css, src/systems/{Ambience,Collision,GameSave,GhostAI}.ts, src/world/{MansionAccess,MansionAtmosphere,MansionInteriorBuilder,MansionModelLoader,Scene}.ts, tests/{GameSave,GameplayBlockerRegression,Prison}.test.mjs, public/assets/models/files/preview_The_Last_Night_Mansion_HD.png, docs/ai/{ARCHIVE_GAMEPLAY_QA,ROADMAP,HANDOFF,DEVELOPMENT_STATUS}.md and screenshots/archive. Earlier uncommitted work retained. No commit.

## Previous — mansion access and Escape, 2026-12-15

- [Audit, evidence and verification](MANSION_ACCESS_QA.md) · [Roadmap](ROADMAP.md). Active GLB unchanged. Corrected clue frames, handheld pickups, bathroom cabinet and collision filters. Removed runtime yard door. Main Exit Door now binds the artist's iron gate at z 34. Added 25 sliding doors and saved open state. Archive requires Master Key from outside and is optional. Kitchen remains optional. Master Key is on the L2 red chair. Fuse is beside the L1 console plant.
- Build, 9 test files and diff check passed. Chromium completed two automated Escape runs, including one page reload at CP2. Assisted camera, simulated pointer lock and skipped intermediate rendering limit these results. Separate WebGL captures show the new objects and door states. No release certification.
- Changed src/core/Game.ts, src/systems/{Ambience,Collision,GameSave,GhostAI,Interaction}.ts, src/world/{MansionAccess,MansionAtmosphere,MansionInteriorBuilder,MansionModelLoader,Scene}.ts, tests/{CollisionSystem,GameSave,GameplayBlockerRegression,Interaction,Prison,StairTraversal}.test.mjs, MANSION_ACCESS_QA, screenshots/access, ROADMAP, HANDOFF and DEVELOPMENT_STATUS. No commit.
- Next run `npm run dev` and record a manual key-first Escape including side rooms, archive, Ghost chase and reload. B2, thin decorative meshes, rail edges, audio quality and device FPS remain open. Verify with `npm run build`, `npm test` and `git diff --check`.

## Previous — Play Mode camera and gameplay audit

See [audit and before/after evidence](PLAY_MODE_AUDIT.md) and [roadmap](ROADMAP.md). Pre-load mouse input could leave roll in the XYZ camera after spawn and invalidate pitch on Save. Player now uses YXZ, resets the full view and moves by yaw. Also updated pointer capture, recovery below the map, Ghost pursuit and hiding, lamp transitions, latch audio and UI.

Build, 9 test files and diff check passed. Chromium with normal frames and automated input reached the corridor from the cell via 8714. Assisted tests covered Save/Load in-page, three hiding places and respawn. Full Escape, rapid mouse recapture, B2, side collisions, real chase, audio and device performance remain open. Next run `npm run dev` and record the complete route from spawn via B1 crossing to the courtyard, L1, L2 and Escape, then repeat with reload. Verify using `npm run build`, `npm test` and `git diff --check`.

Changed in this audit — src/core/Game.ts, src/game/{Player,Controls}.ts, src/systems/{GhostAI,Ambience}.ts, src/world/MansionAtmosphere.ts, src/ui/InteractionPrompt.ts, src/style.css, tests/{GameplayBlockerRegression,StairTraversal,Prison}.test.mjs, PLAY_MODE_AUDIT, ROADMAP, HANDOFF, DEVELOPMENT_STATUS and screenshots/upright. Existing uncommitted prison integration retained. No GLB or GDD changes. No commit.

## Previous handoff — prison start and horror atmosphere

- **Phase and latest work** — partner GLB integration and assisted QA. Start in B1 facing the locked cell gate. The old four-floor layout below is historical. See [evidence and manual route](TASK16_1_GAMEPLAY_REFINEMENT_REPORT.md) and [roadmap](ROADMAP.md).
- **State** — active asset is `The_Last_Night_Mansion (1).glb`. Reuse 8714, original IDs, inventory and Escape conditions. CP1 is the prison. Temporary bindings put Fuse and panel in L1 foyer, Master Key and CP2 on L2 landing and Main Exit on the garden path. Kitchen and B2 optional. Save layout mismatch falls back to checkpoints.
- **Changed files** — src/core/Game.ts, src/world/{MansionInteriorBuilder,MansionModelLoader,MansionAtmosphere,Scene}.ts, src/systems/{Ambience,Collision,GameSave,GhostAI,Interaction}.ts, tests/{GameSave,Prison,StairTraversal}.test.mjs, this handoff, DEVELOPMENT_STATUS, ROADMAP, TASK16_1_GAMEPLAY_REFINEMENT_REPORT and screenshots/prison. No GLB or GDD edits. No commit.
- **Verification** — production build and GLB capsule route tested. Chromium captured assisted views and keypad interaction. See report for results. This does not certify a full campaign.
- **Open** — review temporary placements with artist and Director. Full Ghost pursuit, B2, side paths, railings, monitor readability and audio mix remain UNKNOWN.
- **Next action** — run `npm run dev`, click the canvas and record a normal New Game from the cell through the crossing to the outdoor stairs without flashlight, then proceed to the foyer, L2 and Escape. Repeat with Save/Load. Verify with `npm run build`, `npm test` and `git diff --check`.

---

# Historical handoffs through TASK 16

The following sections describe earlier revisions. Current asset, priorities and next steps are above.

## TASK 16 — Critical Gameplay Blocker Investigation & Fix

Source fixes and automated verification completed; browser verification unavailable. Confirmed the camera-mounted SpotLight was outside the rendered scene graph and no held flashlight mesh existed; added a scene-reachable flashlight rig and connected pickup/F state. Confirmed the old Bedroom Wardrobe exit landed in the bed and there was no capsule clearance check; moved hiding exits and added Octree capsule validation. Confirmed the Floor 2/3 north stair openings were centered over the stairwell shaft, and the previous test bypassed Bedroom A and those landings; moved both openings onto the north landing and added a spawn-to-Floor-1 route regression. Confirmed the keypad already opened synchronously, while a 150 ms keypad/input lock remained; success now closes synchronously. `npm run build`, `npm test` (8 files), and `git diff --check` pass. No browser executable/automation was available, so actual beam rendering, visual stair discovery, and manual gameplay remain UNKNOWN. See `docs/ai/TASK16_GAMEPLAY_BLOCKER_FIX_REPORT.md`.

## TASK 15 — Final Mansion GLB Integration Readiness

Documentation-only readiness work completed. Added `docs/ai/FINAL_MANSION_INTEGRATION_GUIDE.md` and `docs/ai/BLENDER_EXPORT_CHECKLIST.md`, and updated this handoff plus `docs/ai/DEVELOPMENT_STATUS.md`. Source code, runtime collision/movement, gameplay, GLB/assets, and configuration were not changed; no commit was created. The only mansion GLB present remains the legacy `public/assets/models/files/The_Last_Night_Mansion_HD.glb` (14,730,708 bytes), actively loaded at `MANSION_MODEL_URL`. The teammate's final GLB is absent and has not been integrated. Build/tests were not run because there were no source changes. `git diff --check` passed for the documentation edits.

Verified contract notes: the legacy loader has an exterior-only branch and source-specific geometry/name adaptations, builds the playable interior through `MansionInteriorBuilder`, and does not resolve a general `ANCHOR_*` contract. Existing runtime integration depends on named objects, `root.userData` properties, collision eligibility filtering, door callback wiring, and stable gameplay/save IDs. Recommended anchors are future contract only, not current functionality. Final asset bounds, hierarchy, transforms, floor heights, anchors, and whether it contains a full interior remain UNKNOWN.

## 1. Current development phase

TASK 16 source fixes are the latest gameplay work; full browser/gameplay and visual acceptance remain unverified. The final teammate model is still absent. TASK 13's MVP release status is not re-certified. See `docs/ai/TASK16_GAMEPLAY_BLOCKER_FIX_REPORT.md` and TASK 15 integration docs.

## 2. Last completed task

Completed TASK 16 — fixed scene attachment/held model for flashlight, runtime hide exits and capsule clearance, Floor 2/3 north stair landing access, and synchronous keypad success close. Added flashlight, hiding, keypad, stair visual-node, and Bedroom A-to-Floor-1 route regressions. `npm run build`, full `npm test` (8 files), and `git diff --check` pass. Browser behavior remains unverified. See `docs/ai/TASK16_GAMEPLAY_BLOCKER_FIX_REPORT.md`.

## 3. Current project state

- Browser-based 3D horror game foundation using Three.js, TypeScript, and Vite.
- Runtime game, player controls, collision, interaction, puzzle, ghost AI, UI, mansion layout/interior, and model-loading modules exist under `src/`.
- Project design and mansion layout are documented in `docs/gdd.md`, `docs/mansion-floor-plan.md`, and `docs/day-5-mansion-audit.md`.
- Mansion audit found the current 14.7 MB GLB is an exterior showcase; the four-floor playable interior, stairs, doors, furniture, and gameplay props are built at runtime. The existing `MansionModelLoader` has an explicit exterior-only path.
- TASK 04 moved Bedroom A's desk to generated bounds `x=[-2.975,-1.925]`, `z=[-2.70,-2.20]`; it remains collision eligible and stays inside the declared room bounds. TASK 05's Octree regression confirms the tested opened-door capsule route passes. Visual quality and normal-control browser confirmation remain pending.
- Runtime stair traversal passes the TASK 14 headless capsule tests for all three flights up/down and tested Floor 2/3 approaches. Browser traversal and lateral fall behavior remain unverified. The ghost uses a waypoint graph without collision-constrained movement; clipping is structurally possible.
- Requested `docs/ai/PROJECT_CONTEXT.md` and `docs/ai/ARCHITECTURE.md` do not exist. `docs/ai/DEVELOPMENT_STATUS.md` was created during TASK 04 and records verified results.
- Current implementation completeness against the full GDD and whether the game is playable end to end: UNKNOWN.
- The Bedroom A issue is addressed at source level; visual appearance and normal browser traversal remain UNKNOWN.
- Latest recorded `npm test` passes: 7 test files, 0 failures. `CollisionSystem.test.mjs` maps Three.js imports from its generated data modules and covers Bedroom A and saved-door collision behavior.
- Stair traversal is now covered by a headless capsule simulation for all three runtime flights up/down. Browser traversal, side-fall behavior, ghost collision/path validity, window visuals, full playthrough, and target-device performance remain unverified.
- TASK 14 prototype uses invisible tread-top walkable probes and a 0.38 m forward stair probe; tread box sides are excluded from capsule collision and existing rails participate in the Octree. Final-team mansion compatibility remains unknown.
- TASK 14 opens the formerly sealed Floor 1 landing and clears Bedroom C/E lower stair approaches in the runtime prototype; these changes must be rechecked against the final mansion asset.
- The active builder has one stair core and no alternate vertical route. Initial spawn is floor 2, Storage checkpoint is floor 3; there are no floor-specific spawn markers for floors 1 and 4.
- TASK 07 records actual source room names and naming gaps: Study (possible Work Room), Master Bedroom (possible Primary Bedroom), Bedroom C (possible Guest Room); no explicit Guest Room exists. Family Room on floor 1 and Living Room on floor 3 are distinct.
- Runtime code has solid perimeter walls with glow panels in front on upper floors, rather than true runtime window apertures. The effect against the exterior shell remains visually unverified.
- Interior layout redesign is only a plan. The configured GLB identity and metadata are measured, but whether it is the final target, visual alignment, and room aliases remain UNKNOWN.
- TASK 08 confirms the configured GLB path and measured metadata. The repository contains no alternate mansion GLB; whether the configured GLB is the final/latest intended shell remains UNKNOWN. Browser alignment is still unverified.
- GLB root transform is identity; mesh geometry is baked. Shell scaling is 10/8.24 with Z translation about +2.626 and rear wing extended to world Z=-6. Exterior/runtime horizontal footprints are close by bounds; candidate embedded floor planes [0.62, 3.54, 5.56, 7.76] differ from active runtime floors [0.65, 3.1, 5.55, 8.0]. Source floors are hidden in active branch, so this is an alignment risk rather than proven gameplay collision mismatch.
- GDD says Storage is accessed through Kitchen; the Game Director decision in TASK 09 supersedes that requirement: Storage is freely accessed via stairs/hall, Kitchen is story/exploration, not a prerequisite. Runtime currently already allows Master Key pickup without a Kitchen visit; preserve existing Fuse/Key/panel/exit progression.
- TASK 09 visual verification remains incomplete: local HTTP serving was confirmed, but no browser rendered the game and no in-game screenshot was saved. See `docs/ai/MANSION_VISUAL_VERIFICATION.md` for the manual capture checklist.
- TASK 10 source implementation is present, but rendered lighting/readability and furniture/frame results remain UNKNOWN pending browser review. Six new Floor 1 PointLights have `castShadow=false`; target-device performance is unmeasured.
- TASK 11 interaction wiring, keypad position/visibility from source transforms, and actual geometry raycast/collision simulations pass. Keyboard DOM event delivery, actual keypad rendering, pointer behavior, and a normal browser playthrough are UNKNOWN pending manual verification. Manual steps are in `docs/ai/TASK11_INTERACTION_DEBUG_REPORT.md`.
- TASK 12 save validation and plain-data round-trip tests pass. Real browser localStorage persistence, save button wiring, restore into a live `Game`, safe-position fallback, ending UI, and New Game reload are not browser-tested. Manual sequence is in `docs/ai/TASK12_ENDING_SAVE_REPORT.md`.
- Room alias decisions remain pending: Study/Work Room, Bedroom C/Guest Room, and Master Bedroom/Primary Bedroom.

## 4. Files changed

- `src/ui/KeypadUI.ts`, `src/game/Player.ts`, `src/world/MansionInteriorBuilder.ts` — TASK 14 keypad wait, local stair snap, sealed landing, Bedroom C/E approach, and stair collision corrections; these source files also contain earlier task changes.
- `tests/StairTraversal.test.mjs` — production Player/CollisionSystem headless tests for three stair flights in both directions and floor approaches.
- `docs/ai/TASK14_GAMEPLAY_BLOCKER_REPORT.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md` — TASK 14 evidence and integration limitations.
- `docs/ai/FINAL_MANSION_INTEGRATION_GUIDE.md`, `docs/ai/BLENDER_EXPORT_CHECKLIST.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md` — TASK 15 integration contract, export checklist, verified state, and unknowns.
- `src/game/FlashlightRig.ts`, `src/core/Game.ts`, `src/systems/Collision.ts`, `src/world/MansionInteriorBuilder.ts`, `src/ui/KeypadUI.ts`, `tests/GameplayBlockerRegression.test.mjs`, `tests/StairTraversal.test.mjs`, `docs/ai/TASK16_GAMEPLAY_BLOCKER_FIX_REPORT.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md` — TASK 16 fixes, regressions, and evidence. These files contain earlier task changes as documented above.
- `docs/ai/TASK13_FINAL_QA_REPORT.md` — final QA matrix, evidence limits, unresolved issues, verification results, and manual acceptance sequence.
- `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md` — updated with TASK 13's release-readiness status and verified results.

- `docs/ai/MANSION_AUDIT.md` — static GLB and Three.js integration audit.
- `docs/ai/RUNTIME_MANSION_AUDIT.md` — static audit with TASK 04 resolution and verification follow-up.
- `src/world/MansionInteriorBuilder.ts` — moved only the Bedroom A writing desk away from the hall opening; retained collision.
- `tests/CollisionSystem.test.mjs` — fixed Three.js module resolution and added an Octree-backed doorway regression test.
- `docs/ai/DEVELOPMENT_STATUS.md` — added verified TASK 04 state and open validation items.
- `docs/ai/HANDOFF.md` — updated with TASK 04 results and next recommended action.
- `docs/ai/BEDROOM_A_QA.md` — TASK 05 results, test evidence, and browser limitation.
- `docs/ai/STAIRCASE_AUDIT.md` — TASK 06 stair geometry, navigation/collision audit, findings, and verification limits.
- `docs/ai/INTERIOR_REDESIGN_PLAN.md` — TASK 07 interior audit findings, four-floor concept, gameplay mapping, lighting standards, implementation scope, risks, and staged recommendation.
- `docs/ai/EXTERIOR_ASSET_AND_CONTRACT_AUDIT.md` — TASK 08 GLB metadata/bounds, runtime alignment, gameplay contract, naming map, GDD differences, limits and recommendations.
- `docs/ai/INTERIOR_REDESIGN_PLAN.md` — Stage 0 asset measurements and remaining decisions added after TASK 08.
- `docs/ai/MANSION_VISUAL_VERIFICATION.md` — TASK 09 verification limits, source-confirmed per-floor findings, P0/P1/P2 priorities, and manual screenshot capture checklist.
- `docs/ai/INTERIOR_REDESIGN_PLAN.md` — updated with TASK 09 Kitchen/Storage decision.
- `docs/ai/HANDOFF.md` — updated with TASK 09 result and next action.
- `src/world/Scene.ts`, `src/core/Renderer.ts`, `src/core/Game.ts`, `src/world/MansionInteriorBuilder.ts` — TASK 10 lighting and Floor 1 prototype changes. `MansionInteriorBuilder.ts` also contains the earlier Bedroom A fix; do not attribute that older change to TASK 10.
- `docs/ai/TASK10_VISUAL_OVERHAUL_REPORT.md`, `docs/ai/DEVELOPMENT_STATUS.md`, `docs/ai/HANDOFF.md` — TASK 10 evidence, limitations and follow-up.
- `src/core/Game.ts`, `src/ui/KeypadUI.ts`, `src/systems/Puzzle.ts`, `src/world/MansionInteriorBuilder.ts` — TASK 11 keypad target wiring/keyboard entry and keypad repositioning. `Game.ts` and `MansionInteriorBuilder.ts` also include earlier TASK 10 visual changes.
- `tests/Interaction.test.mjs`, `tests/Puzzle.test.mjs`, `tests/CollisionSystem.test.mjs` — TASK 11 target/range, digit correction, and closed/open runtime door collision coverage. `CollisionSystem.test.mjs` already contained earlier task changes.
- `docs/ai/TASK11_INTERACTION_DEBUG_REPORT.md`, `docs/ai/DEVELOPMENT_STATUS.md`, `docs/ai/HANDOFF.md` — TASK 11 findings, test evidence, limits, and manual test steps.
- `src/systems/Ending.ts`, `src/systems/GameSave.ts` — TASK 12 ending state and validated versioned storage.
- `src/core/Game.ts`, `src/systems/Collision.ts`, `src/systems/Puzzle.ts`, `src/game/Player.ts`, `src/systems/GhostAI.ts`, `src/style.css` — TASK 12 ending/save integration, door restore collision, movement reset, and HUD controls. These files also retain earlier task changes.
- `tests/GameSave.test.mjs`, `tests/Ending.test.mjs`, `tests/Puzzle.test.mjs`, `tests/CollisionSystem.test.mjs` — TASK 12 storage, ending, progress, and door restore coverage. Some test files contain earlier task coverage.
- `docs/ai/TASK12_ENDING_SAVE_REPORT.md`, `docs/ai/DEVELOPMENT_STATUS.md`, `docs/ai/HANDOFF.md` — TASK 12 design choices, validation evidence, limitations, and manual browser steps.

## 5. Important technical decisions

- Technology: Three.js, TypeScript, and Vite; `npm run build` runs TypeScript checking followed by a Vite production build.
- GDD v5.0 defines the gameplay design; the four-floor layout in `docs/mansion-floor-plan.md` adapts the GDD's original single-floor topology.
- Mansion interior additions are generated with runtime TypeScript/Three.js geometry. The mansion audit notes that the source GLB remains unchanged and roof/entry cuts rely on authored mesh names and coordinates.
- Do not infer further implementation or design decisions beyond what is recorded in the repository.
- TASK 10 keeps Kitchen as exploration/story content and does not add a Kitchen prerequisite for Storage. Existing progression/object names remain in place. Floors 2–4 room layouts were not redesigned.
- TASK 11 routes both the Bedroom Door leaf and separate Keypad group through the same existing puzzle callback. `8714`, clue state, inventory, checkpoint behavior, ghost activation, and the collision Octree API remain unchanged.
- TASK 12 save slot key is `the-last-night.save`, schema version 1. Loading is explicit; no automatic load at startup. Regular saves are manual; Escape completion saves once. Checkpoints are serialized as stable IDs and reconstructed from the loaded mansion. Position is restored only after bounds and walkable-surface ray validation; otherwise use checkpoint.
- GDD v5.0 section 3.3 defines one main MVP ending and excludes multiple endings. TASK 12 implements Escape only; an alternate ending needs Game Director story approval.

## 6. Known bugs and unresolved issues

- Specific open bugs: UNKNOWN; no maintained issue/status list was found.
- Full end-to-end playability, visual alignment, general collision quality, and target-device performance: UNKNOWN pending runtime verification. All three current runtime stair flights now pass headless up/down traversal.
- Bedroom A desk blockage was corrected; the Octree-backed capsule traversal passes. In-browser visual/controls confirmation is still pending.
- `npm test` passes after repairing the data-module resolver and adding the route regression test.
- Browser stair traversal and side-fall behavior remain unverified; ghost collision/path validity also remain unknown.
- GLB asset is 14,730,708 bytes and embeds 40 images; browser load, decode, and GPU costs have not been measured.
- Replacing/re-exporting the exterior asset requires reviewing geometry cuts because the loader uses source mesh names and coordinate ranges.
- TASK 10 rendered results and target-device performance are unverified. Runtime window apertures remain unresolved; the existing perimeter construction was retained.
- TASK 11 has no real-browser verification yet. In particular, keyboard event delivery while the modal is open, keypad visuals, movement after closing pointer lock, and full checkpoint/ghost playthrough need manual browser testing.
- TASK 12 has no browser verification. Save version migrations are not implemented; unknown/corrupt versions fail safely. Keypad input buffer, active time-based lockout, AI transient state, and flashlight toggle are not serialized. Alternate ending remains undecided/unimplemented.
- TASK 13 did not demonstrate the full start-to-Escape campaign. Stair traversal, live controls/keypad, item reachability, checkpoint/respawn, live Game save restoration, ending UI/freeze, all visual checks, browser console, and target-device performance remain UNKNOWN. GDD v5.0 main menu/difficulty and dedicated inventory UI are not present in the active app. See `docs/ai/TASK13_FINAL_QA_REPORT.md`.
- TASK 14 reduced the keypad success close delay from 900 ms to 150 ms; the door callback itself was already synchronous, and no animation existed. UI timing and keyboard/button response still need live browser confirmation. Runtime stair and room-access fixes need integration against the final mansion being built by the other teammate.

## 7. Pending tasks

- Verify the Bedroom A keypad-to-hallway route and the fixed runtime stair flights in a browser when a browser runtime is available.
- Continue the broader mansion visual and performance pass from `docs/ai/MANSION_AUDIT.md` and `docs/ai/RUNTIME_MANSION_AUDIT.md`.
- Obtain manual browser screenshots for every floor/exterior and complete gameplay traversal before approving visual readiness.
- Manually inspect TASK 10 Floor 1 prototype, capture identical flashlight-off/on views, verify room/stair readability and traversal, then await Game Director approval before touching Floors 2–4.
- Manually verify the TASK 11 keypad prompt/UI/input/success path and walk through Bedroom A's doorway using the steps in `docs/ai/TASK11_INTERACTION_DEBUG_REPORT.md`.
- Manually verify TASK 12 save/reload progression, corrupt/old save handling, ending restore/freeze, and New Game clearing using `docs/ai/TASK12_ENDING_SAVE_REPORT.md`.
- Complete the browser campaign and regression/visual checklist in `docs/ai/TASK13_FINAL_QA_REPORT.md`; do not sign off MVP before the full route and regression checks pass.
- Revalidate the TASK 14 stair openings, Bedroom C/E approach clearance, and collision proxies against the final mansion before carrying these prototype adjustments forward.
- Resolve the final-shell decision and room aliases before interior redesign implementation.
- Establish the overall project milestone; it remains UNKNOWN despite the new task status document.

## 8. Exact next recommended action

Run the app in a real desktop browser and capture: (1) pickup flashlight, press F off/on and confirm the held model/beam, (2) exit Bedroom A and reach floors 1–4 using normal controls, (3) enter/leave all hiding spots and confirm no collision lock, (4) enter a wrong code then `8714` and verify instant door/collision/input response. Record screenshots/console and update TASK 16 report before claiming browser acceptance. Browser verification is currently unavailable in this workspace. When the final GLB arrives, follow the separate measured integration sequence in `docs/ai/FINAL_MANSION_INTEGRATION_GUIDE.md`.

## 9. Commands to verify the project

From the repository root:

```sh
npm run build
npm test
npm run dev
```

Latest TASK 16 run: `npm run build` PASS (670.40 kB minified chunk advisory); `npm test` PASS (8 files, 0 failures, including flashlight/hide/keypad regressions and headless Bedroom A-to-Floor-1 plus stair traversal); `git diff --check` PASS. Tests do not establish rendered beam quality, visual stair discoverability, browser controls, full campaign, final mansion integration, visual alignment, or target-device performance. Browser verification remains pending because no browser executable or automation package is available.

### 2026-12-17 — Interaction crosshair

Changed src/core/Game.ts, src/ui/InteractionPrompt.ts, src/style.css and this handoff. The centered dot switches to a ring using the existing interaction raycast target; reach and input are unchanged. Build passed and all 13 test files passed. Root DEVELOPMENT_STATUS.md is absent (status unknown). Next: visually verify dot/ring alignment on a door and a pickup in gameplay; browser appearance remains unverified.

## Tahap A1

17 Desember 2026 · mekanik/game pada e69d77d. Status root DEVELOPMENT_STATUS.md tidak tersedia. Acuan ada di docs/ai/DEVELOPMENT_STATUS.md.

- Game.ts, GameSave.ts, Puzzle.ts, RoomMap.ts dan Settings.ts menangani posisi barang jatuh, petunjuk sekring, penguncian keypad, perlindungan Muat, konfirmasi progres dan autosave L2. Save tetap v1. Detail dan keputusan di [HANDOFF_MECHANICS.md](HANDOFF_MECHANICS.md).
- GameplayEvents.ts menyediakan pemberitahuan untuk integrasi. Lihat [INTEGRATION_CONTRACT.md](INTEGRATION_CONTRACT.md) dan [HANDOFF_PARTNER.md](HANDOFF_PARTNER.md).
- npm.cmd run build lulus dengan advisory JS 760,58 kB. npm.cmd test lulus 82/82 termasuk regresi di GameplayPause.test.mjs dan SaveLoadRegression.test.mjs. Pemeriksaan diff dan marker konflik bersih sebelum dokumentasi.
- Setelah A1, branch lokal disinkronkan ke 2f2f1bb (PR #41), termasuk crosshair dari PR #40 dan respons AI saat pintu ditutup. Progres lokal dari cadangan 25bb2c4 sudah diterapkan kembali.
- Integrasi 17 Desember 2026 mempertahankan kedua catatan yang berkonflik di handoff ini. Tes baru di tests/GameplayPause.test.mjs memeriksa titik bidik, perubahan ketika membidik pintu, inventaris, konfirmasi Muat dan keypad. Build lulus dengan peringatan JS 761,59 kB, 83/83 tes lulus. Berikutnya periksa posisi titik dan cincin pada pintu serta barang di browser. Belum ada commit baru atau push.

## Screenshot itch.io 24 Desember 2026

- Visual/UI db7d043. DEVELOPMENT_STATUS.md tidak ditemukan, status umum tidak diketahui. Acuan gameplay docs/gdd.md.
- itch-screenshots/ berisi enam PNG dan preview.jpg. The-Last-Night-screenshots.zip berisi enam PNG saja. Kode game dan ZIP build tetap. Tanpa commit atau push.
- Kamera dan posisi musuh diatur di sesi Chrome headless lokal melalui Vite. Render WebGL tanpa HUD, tanpa spoiler akhir. Komposisi ditinjau lewat pratinjau, dimensi keenam PNG terverifikasi 1600 x 900 dan daftar isi ZIP diperiksa. Playthrough dan tampilan di itch.io belum diuji. Berikutnya unggah sesuai nomor mulai dari The Hunt.

## Build HTML itch.io 24 Desember 2026

- Visual/UI db7d043. DEVELOPMENT_STATUS.md masih tidak ditemukan. README.md dan package.json diperiksa. vite.config.ts memakai base relatif ./ dan mempertahankan server.host. Hanya jalur aset runtime di src/systems/Ambience.ts, src/systems/GhostAI.ts dan src/world/MansionModelLoader.ts yang disesuaikan. Gameplay dan tampilan dipertahankan.
- npm.cmd run build lulus termasuk tsc --noEmit. Peringatan chunk Game 837,39 kB. CSS dan JS relatif, semua 44 file public identik dengan dist. The-Last-Night-HTML5.zip berisi index.html di root dan assets/ dengan separator slash. Semua 48 file ekstraksi identik dengan dist. ZIP lama tetap terpisah.
- Chrome headless pada iframe /nested/game/index.html dari ekstraksi berhasil masuk intro lewat Mulai Baru. CSS, JS, gambar, ketiga GLB dan audio startup HTTP 200, tanpa galat halaman. Belum diuji di itch.io atau sepanjang permainan. Berikutnya unggah ZIP HTML5 sebagai HTML Game dan cek kontrol mouse di preview. Tanpa commit atau push.
