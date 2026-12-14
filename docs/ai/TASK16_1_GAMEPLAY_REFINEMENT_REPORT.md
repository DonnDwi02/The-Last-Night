# The Last Night — TASK 16.1 dan transisi ke penjara

14 Desember 2026 · Basis bfafbd1 · [Roadmap](ROADMAP.md)

## Aset dan penyebab

GLB aktif `public/assets/models/files/The_Last_Night_Mansion (1).glb` memiliki SHA-256 `73874fc51cb55dccf164d450e75c5226cc9206df9bccffdef4dc543870fda40d`. GLB dan GDD tidak diubah. Pada cabang model ini, loader sebelumnya menaruh kamera di luar pada (0, 2.9, 15.5), melewatkan builder lama dan mencari nama bagian pada mesh anak. GLTFLoader memecah bagian menjadi beberapa primitive material di bawah induk. Akibatnya banyak permukaan tidak terdaftar. Lampu bernama LUX tidak menyediakan pintu yang bisa dibuka. Tes empat lantai dari TASK 16 memakai builder lama dan tidak menjamin navigasi GLB ini.

## Implementasi

- `src/world/MansionModelLoader.ts` dan `MansionInteriorBuilder.ts` memakai struktur GLB, memilih permukaan dari bagian dan material, lalu memakai helper yang sama untuk interaksi dan proxy. Tidak menumpuk interior lama. Posisi mata awal dan CP1 di sel B1 (−17.6, −2.85, −3.55) menghadap +Z. Tinggi tanah B2, B1, halaman, L1 dan L2 berturut-turut sekitar −9, −4.5, 0, 1.27 dan 4.74.
- `src/core/Game.ts`, `src/systems/GameSave.ts`, `Interaction.ts` dan `GhostAI.ts` menyesuaikan HUD, waypoint, pemeriksaan keluar persembunyian, restorasi item dan pintu. Target tersembunyi diabaikan. Save membawa penanda layout prison. Save lama memakai checkpoint jika layout berbeda. Posisi dari layout sama perlu lantai dan ruang capsule. Ada jeda aman 2,5 detik setelah Load puzzle selesai.
- `src/systems/Collision.ts` membatasi subdivisi Octree statis khusus model ini. Chromium sempat berhenti saat uji awal dan tes berat berjalan bersamaan. Pengulangan berhasil setelah pembatasan. Penyebab crash secara pasti UNKNOWN. Cache pintu terpisah sudah tersedia.
- `src/world/Scene.ts` dan `MansionAtmosphere.ts` menggunakan cahaya bulan dingin dengan shadow map 1024, hemisphere redup dan fog linear 5–40. Delapan lampu titik terdekat dari 41 aktif tanpa shadow map per lampu. Bagian atas dan bawah yang jauh disembunyikan sesuai posisi. Lampu lokal berkedip, turun ke 4% lalu pulih dalam 1,7 detik. Enam zona meliputi sel, simpang, tengah koridor B1, foyer, puncak tangga L2 dan B2. Setiap zona aktif sekali per instance scene, dapat terulang setelah reload. Senter dan cahaya dasar tetap tersedia.
- `src/systems/Ambience.ts` membuat dengung pelan dengan modulasi Web Audio karena direktori audio belum berisi rekaman. Klik canvas memulai audio. Gain naik perlahan di bawah tanah, turun di permukaan dan diredam saat ending. Kualitas dengar perlu dicek dengan headphone.

## Pemetaan sementara

| Kontrak lama | Penempatan pada GLB |
|---|---|
| bedroom, Bedroom Door, Keypad | CP1 dan pintu sel B1 dengan kode 8714. Daun dan keypad disembunyikan bersamaan saat terbuka. Tanpa animasi engsel atau suara pintu baru. |
| Note, Photograph, Calendar | Dinding kanan sel saat menghadap pintu. Tahun 1987 dan tanggal 14. |
| Flashlight, Stun Device | Rak kiri sel. Rig senter dan F dipertahankan. |
| Bedroom Wardrobe, Hallway Cabinet, Storage Cover | Sel, foyer L1 dan landing L2. |
| Fuse, Fuse Panel | Konsol kiri foyer L1 dan dekat pintu depan L1. |
| Master Key, storage | Landing L2 dan CP2. |
| Main Exit Door | Gerbang runtime di jalan depan, z=24. Escape membutuhkan Fuse terpasang dan Master Key. |

Penempatan ini mengikuti geometri yang tersedia dan perlu persetujuan artist dan Director. Tidak ada kewajiban masuk Kitchen, Bedroom A atau B2. Tidak ada ending baru.

## Bukti render Chromium

Canvas WebGL 640 × 400 dari build Vite sementara dengan akses instance Game untuk QA. Frame dijalankan manual, kamera dibantu dan pengejaran ditunda. Gambar tidak mencakup HUD. Tidak ada perubahan alat QA dalam build game.

[Sel](screenshots/prison/cell.jpg) · [Senter dan keypad](screenshots/prison/keypad.jpg) · [Koridor](screenshots/prison/corridor.jpg) · [Tangga luar](screenshots/prison/steps.jpg) · [Foyer](screenshots/prison/hall.jpg) · [Balkon L2](screenshots/prison/landing.jpg) · [Gerbang](screenshots/prison/gate.jpg)

Sel memperlihatkan tombol menyala tanpa senter. Sorotan langsung menghasilkan bagian terang pada keypad. Koridor menunjukkan garis lantai sampai kabut. Tangga keluar dan gerbang paling gelap, dengan lampu di kedua sisi. Kenyamanan pada monitor pemain UNKNOWN.

## Pengujian dan batas bukti

- `tests/Prison.test.mjs` memuat binary GLB dengan GLTFLoader dan stub decoding gambar. Player, collision, capsule radius 0,24 dan raycast memakai kode game. Simulasi memeriksa sel terkunci, menonaktifkan collision pintu secara langsung, berjalan ke simpang, halaman, L1, L2, turun ke L1 dan kembali ke gerbang. Target clue dan item diuji dengan raycast. Tes juga memeriksa clearance tiga posisi keluar, CP2, posisi awal dan reset Ghost, stun, jumlah lampu, peredupan lokal serta pemulihan. Tes tidak mensimulasikan pengejaran penuh.
- `tests/StairTraversal.test.mjs` tetap menguji builder lama. Gunakan spawn dari metadata dan arahkan jalur mengitari sekat serta kursi, bukan ke dalam furniture. Rute ini tidak dipakai untuk menyatakan B2 lolos.
- `tests/GameSave.test.mjs` menambah kasus koordinat bawah tanah dan penanda layout.
- Chromium melalui Playwright, klik canvas, AudioContext running, E mengambil Flashlight, F mengaktifkan SpotLight, E membuka keypad, input 8714 dan Enter. Dua sampel handler Enter sekitar 2,3 ms dan 0,8 ms hingga daun tersembunyi, isOpen aktif, collisionIgnore aktif dan overlay tertutup. Waktu ini tidak mencakup latensi render atau kembalinya pointer lock. Klik canvas lagi untuk menggerakkan pemain.

- Setelah keypad dibuka, Chromium mengonfirmasi mesh keypad tersembunyi dan keempat zona yang dikunjungi tercatat (sel, simpang, foyer dan tangga L2). Ketiga titik keluar persembunyian lulus validasi lantai dan capsule. Interaksi melalui raycast dengan kamera ditempatkan di tiap titik menolak gerbang saat hanya memiliki senter. Fuse dan Master Key dapat diambil. Save dan Load dalam halaman yang sama mengembalikan CP2 dan posisi (2.45, 6.39, 3.5). Pemasangan Fuse dan interaksi gerbang menghasilkan ending escape dan ended aktif. Tidak diuji sebagai perjalanan kontinu.
- `npm run build` lulus dengan peringatan chunk JavaScript 680,59 kB. `npm test` lulus 9 berkas tanpa kegagalan. `git diff --check` lulus.

## Uji manual berikutnya

1. Jalankan `npm run dev`, mulai game baru pada profil uji dan klik canvas. Dengarkan dengung. Cari petunjuk di kanan dan perlengkapan di kiri. Coba F sebelum dan sesudah pickup. Periksa apakah bekal dan teks terbaca tanpa senter.
2. Coba kode salah, lalu 8714 dan Enter. Klik kembali. Maju ke koridor, geser sedikit ke kanan, seberangi bukaan di seberang dan naik tangga ke halaman. Balik ke simpang untuk memastikan efek lokal tidak terus berulang.
3. Ikuti jalan ke pintu depan. Ambil Fuse di konsol kiri, naik tangga di belakang foyer, ambil Master Key di landing, kembali dan pasang Fuse di dekat pintu depan. Coba gerbang tanpa salah satu syarat dan setelah keduanya lengkap.
4. Ulangi dengan Save, reload dan Load di kedua checkpoint, termasuk saat tersisa satu nyawa. Uji Ghost, Q, keluar masuk ketiga tempat persembunyian, gerakan setelah keluar dan respawn. Periksa clipping pada tangga, tepi halaman dan B2. Rekam masalah beserta koordinat.

Collision memakai struktur terpilih. Sebagian furniture dekoratif, railing dan batas halaman belum memiliki proxy lengkap. Gerbang berdiri sendiri dan syarat kemenangan diperiksa melalui interaksi. Uji rute samping, B2, stabilitas FPS, peralihan delapan lampu terdekat, pengejaran, kontrol normal sampai Escape dan audio subjektif masih diperlukan. Status demo belum disahkan.
