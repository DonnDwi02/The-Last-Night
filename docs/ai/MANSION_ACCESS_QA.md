# The Last Night — akses mansion dan progres Escape

15 Desember 2026 · [Roadmap](ROADMAP.md) · Model aktif `The_Last_Night_Mansion (1).glb`

## Temuan dan perubahan

| Sistem | Bukti dan implementasi |
|---|---|
| Sel B1 | Bingkai berukuran lokal 0,08 × 0,68 × 0,85 menutupi bidang kartu di z lokal 0,05. Bingkai baru sedalam 0,075 dan ketiga kartu menghadap titik awal. Note memperingatkan pemain tentang ketukan. Kalender menunjukkan 14 dan foto siluet memberi tahun 1987. Keypad dipasang di sisi pemain pada pintu, setinggi 1,56. |
| Barang | Senter memakai silinder, gelang grip dan lensa. Stun Device memakai bentuk kapsul dengan cincin biru dan indikator. Keduanya memakai ID lama di rak sel. Fuse keramik berada di sisi pot pada konsol kiri, Master Key di kursi merah L2. Panel dekat pintu depan memiliki lampu merah yang berubah hijau setelah pemasangan. |
| Gerbang | Pintu runtime dan tiang pada z = 24 dihapus. Bagian besi dari primitive Exterior_Details di z = 34 dipisahkan saat load, tetap dengan material GLB. Handle interaksi Main Exit Door dan collision selebar sekitar tujuh unit mengikuti gerbang. Interaksi yang memenuhi syarat memicu Escape. Batas save diperluas sampai z ±35. |
| Sekat dan pagar | Loader lama hanya memblokir siding pada L1/L2. Sekat ruang memakai material wallpaper lain. Collision baru menggunakan struktur, kaca, dinding bawah tanah, sisi furniture dan permukaan atas terpilih. Proxy mengikuti perimeter x ±52, z ±34, sisi tangga penjara dan void lantai atas. Probe tangga tetap memakai permukaan jalan. Ambang teras dan riser yang sebelumnya mengunci MC dikecualikan dari collider vertikal. |
| Kamar mandi L2 | Lemari di sekitar x −12, z −3,62 memotong akses ke kamar utama. Vertex lemari dari beberapa material dipindah bersama di runtime ke samping sepanjang dinding, tanpa menulis ulang GLB. |
| Pintu | Irisan geometri dinding pada y = 2 dan 5,5 memberi titik tengah dan lebar bukaan. Ditambahkan 13 daun di L1 dan 12 di L2. E menggeser daun selama 0,32 detik waktu simulasi, lalu collision dinonaktifkan. Pintu tetap terbuka dan tersimpan dalam openedRooms. Archway hall dan jalur tangga dibiarkan bebas. |
| Interaksi | Raycast interaksi memeriksa penghalang Octree statis sampai jarak target. Posisi diagonal di depan panel tertutup sisi daun pintu GLB. Berdiri di depan panel sebelah kanan saat masuk, sekitar x 1,75 z 4,55, untuk mengaksesnya. |
| Horor | Ketukan tiga kali dan redup lokal saat CP2. Dua pintu arsip L2 bertanda merah membutuhkan Master Key jika didekati dari luar. Saat dibuka ada ketukan, pencahayaan terganggu dan teks tentang buku nama yang dicoret. Dari dalam tetap bisa keluar untuk menghindari pemain save lama terkurung. Arsip dan Kitchen opsional. |
| Navigasi | Jalur lama di L2 menembus sekat z 3,11. Dari atas tangga, susuri pagar kanan, belok ke kiri setelah ujung void dan lewati bukaan x sekitar −1. Waypoint Ghost dan CP2 mengikuti jalur baru. |

## Bukti Play Mode

[Clue](screenshots/access/notes.jpg) · [Rak pickup](screenshots/access/tools.jpg) · [Keypad](screenshots/access/keypad.jpg) · [Pintu kamar mandi tertutup](screenshots/access/closed.jpg) · [Jalur terbuka](screenshots/access/open.jpg) · [Arsip terkunci](screenshots/access/locked.jpg) · [Arsip terbuka](screenshots/access/archiveOpen.jpg) · [Fuse](screenshots/access/fuse.jpg) · [Kunci](screenshots/access/key.jpg) · [Panel](screenshots/access/panel.jpg) · [Halaman](screenshots/access/drive.jpg) · [Gerbang](screenshots/access/gate.jpg)

Chromium headless memuat build Vite sementara yang mengekspos instance Game untuk QA. Render WebGL pada sudut terpilih menggunakan kamera dibantu, frame manual dan pengejaran ditunda. Screenshot merupakan canvas tanpa HUD. Uji traversal terpisah memakai langkah 1/30 detik, input DOM, pointer lock simulasi dan arah pandang otomatis. Kamera tidak diteleport pada traversal. Renderer dilewati pada frame antara demi biaya software rendering. Ghost tetap aktif pada traversal.

## Hasil aktual

- `npm run build` lulus dengan peringatan chunk JS 692,45 kB. `npm test` lulus 9 berkas tanpa kegagalan. `git diff --check` lulus.
- `tests/Prison.test.mjs` memakai GLB, Player dan collision runtime. Seluruh 25 ambang menahan capsule saat tertutup dan bisa dilintasi dua arah setelah collision dibuka. Pemeriksaan grid 0,25 unit menemukan jalur hall ke tiap ambang saat semua pintu dibuka (5.716 sampel terhubung L1 dan 5.123 di L2). Grid menguji posisi berdiri dan permukaan, belum menjamin setiap lintasan diagonal. Tes perimeter meliputi setiap sisi dan tiga titik gerbang sebelum dan sesudah terbuka.
- Render terpisah menunjukkan lemari di samping jalur, kartu dan keypad terbaca, serta Fuse sudah di sisi pot. Interaksi arsip tanpa kunci mempertahankan pintu tertutup. Dengan kunci, status pintu terbuka dan AudioContext running. Save memuat nama pintu L2 Primary bedroom yang sudah dibuka.
- Chromium normal difficulty, dua kali Escape lewat gerbang di z 32,67 dari sisi dalam. Pertama dari spawn tanpa teleport, kedua melakukan Save di L2, reload halaman, lalu Load dengan CP2, senter, stun, Fuse dan Master Key dipulihkan. Kedua run menyisakan 3 nyawa, 3/3 clue dan puzzle solved. Keduanya menggunakan urutan Fuse lalu Master Key tanpa masuk Kitchen. Ini uji input otomatis dengan render terbatas sebagaimana dijelaskan di atas. Satu sesi render awal sempat berhenti saat uji berat lain berlangsung. Pengulangan terpisah berhasil, penyebab pasti UNKNOWN.

## Cara verifikasi manual

1. Jalankan `npm run dev`. Di sel lihat ke kanan untuk tiga kartu, ke kiri untuk senter dan stun. Tekan E untuk memeriksa dan mengambil. Gunakan keypad dengan 8714.
2. Seberangi koridor, geser sedikit ke kanan dan naik ke halaman. Coba gerbang tanpa syarat lengkap. Masuk foyer dan cari Fuse di sebelah pot.
3. Naik ke L2, periksa lemari kamar mandi lewat sayap barat. Coba buka arsip timur sebelum mengambil Master Key. Ambil kunci, uji kembali, lalu lakukan Save, reload, Load dan cek pintu.
4. Pasang Fuse di panel, kembali ke ujung jalan dan gunakan E di gerbang. Ulangi dalam urutan pengambilan item berbeda. Uji juga jalur samping, crouch, persembunyian, pengejaran dan perangkat audio.

## Batas dan risiko

Tidak ada sertifikasi untuk setiap sudut mansion. B2, bagian dekorasi tipis, lintasan diagonal di tepi tangga, pengejaran Ghost di ruang samping dan semua variasi save lama masih perlu pengujian langsung. Ghost berbasis waypoint. Pintu geser dapat dibuka sekali per permainan dan tidak memiliki aksi tutup manual. Lokasi binding bergantung geometri GLB saat ini. Jika partner mengubah koordinat, ukur ulang sebelum memakai proxy. Kualitas suara subjektif dan FPS perangkat target belum dinilai.
