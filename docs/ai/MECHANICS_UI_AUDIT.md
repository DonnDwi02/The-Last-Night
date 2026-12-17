# A4 · Audit antarmuka dan progres pemain

## Baseline

Branch mekanik/game, HEAD aae54b0. Working tree bersih saat mulai. Riwayat memuat A1 ac717d3, A2 d8a3e07, perbaikan mekanik 4b82ed8 dan AI aae54b0. DEVELOPMENT_STATUS.md di root tidak tersedia. Acuan status dari docs/ai/DEVELOPMENT_STATUS.md dilengkapi pemeriksaan kode dan tes. Build awal berhasil dengan JS 770,99 kB. Semua 103 tes awal lulus. Peringatan Vite untuk chunk di atas 500 kB sudah ada.

Audit antarmuka dilakukan dari kode dan CSS. Layar pemuatan dan Main Menu sudah memakai identitas mansion dengan aksen kuningan dan tipografi serif. Jeda dan Pengaturan memakai dialog bersama. Inventaris sebelumnya berupa daftar. HUD permanen menampilkan judul, kontrol panjang, nama kunci dan tombol desktop. Petunjuk dan notifikasi berbagi satu elemen yang saling menimpa. Peta berada di kiri atas, denah halaman bisa memotong tanda pemain dan hanya mendukung marker jatuh Kunci Utama. Keypad, crosshair, prompt, Game Over serta Victory sudah mempunyai pengelola input masing-masing.

## Keputusan dan perubahan

- Empat slot dipertahankan menurut revisi gameplay aktif 15 Desember pada docs/gdd.md dan roadmap butir 20–22. Bagian enam slot adalah spesifikasi terdahulu. Empat barang nyata mengisi slot. Empat kunci akses berada di gantungan. Kunci Utama tetap barang objective. Slot kosong diabaikan.
- Inventaris memakai grid ikon SVG proyek, jumlah slot, barang dipegang, detail saat fokus, fungsi, status, gantungan dan aksi. Menyorot tidak menjalankan aksi. Pilihan barang memegangnya dan menutup panel. Nyalakan, Matikan, Setrum dan Jatuhkan menggunakan jalur gameplay yang sama. Drop tidak tersedia saat bersembunyi. Drop gagal tidak mengeluarkan barang atau event.
- Pemasangan sekring membebaskan slot dan mematikan interaksi panel berikutnya. Model di tangan dan di dunia tidak ditampilkan setelah terpasang. Barang lain tetap ada dan pilihan mengikuti item setelah indeks bergeser.
- Status senter berasal dari cahaya FlashlightRig. Alat kejut memakai charge dan cooldown gameplay tunggal. Badge dan nama barang aktif diperbarui saat status detik berubah. Durasi, jarak dan perilaku AI tidak diubah.
- Jurnal menyajikan tiga petunjuk puzzle dan tiga dokumen yang sudah ada. Pencocokan nama Note dibatasi tepat agar Panel note tidak dihitung sebagai petunjuk awal. Membaca kembali tidak menambah counter. Lihat [adapter jurnal](JOURNAL_INTEGRATION.md).
- HUD kiri atas berisi nyawa, tujuan dan checkpoint. Hitungan petunjuk tampil selama sel belum dibuka. Hotbar di bawah, peta di kanan. Tampilan gameplay disembunyikan selama pemuatan, menu, keypad dan overlay akhir. Simpan, Muat serta Permainan Baru tetap di Jeda. Identitas Main Menu dipertahankan dengan tambahan panduan.
- ObjectiveTracker mengikuti petunjuk, pintu sel, kunci dan gerbang B1, halaman, kunci ruangan, arsip, panel dan gerbang akhir. Tujuan pengambilan kembali mendahulukan barang objective yang jatuh. Kobalt membuka kamar tambahan dan tidak menjadi syarat kemenangan.
- Peta memakai denah lama dengan skala halaman yang mencakup perimeter. Marker sekring dan Kunci Utama mengikuti lantai barang. Peta menyimpan denah dan zona pencarian hingga perubahan status atau lantai. Tidak ada marker musuh. M memperbesar peta di sudut tanpa modal.
- Notifikasi memakai waktu simulasi, maksimal empat pesan menunggu, prioritas serta penyaringan pengulangan. Tujuan lama yang masih mengantre diganti. Muat membersihkan antrean. Pesan hasil Simpan dan autosave mengikuti nilai sebenarnya dari store. Penyimpanan sinkron tidak memakai animasi progres palsu.

## Kontrol

| Aksi | Keyboard dan mouse | Controller standar |
| --- | --- | --- |
| Inventaris | I atau Tab, klik Tutup | View atau Select |
| Baca jurnal | J atau tombol Jurnal | Y di luar keypad atau tombol Jurnal |
| Fokus barang | 1–4, panah atau arahkan mouse | LB/RB, D-pad atau stik kiri |
| Pilih atau jalankan aksi | Klik, Enter atau Spasi | A |
| Kembali satu tingkat | Esc | B |
| Ubah ukuran peta | M | Tidak ada pintasan khusus |

Jurnal dari Inventaris kembali ke Inventaris tanpa melanjutkan simulasi. Jurnal langsung kembali ke permainan. Stik dan tombol yang masih ditahan saat menutup panel perlu dilepas sebelum memengaruhi gameplay. Keyboard mengabaikan pengulangan aksi. Y pada keypad tetap mengirim kode.

## Kompatibilitas save

Versi tetap 1. Field opsional documents berisi ID dokumen, flashlightOn menyimpan cahaya menyala. Bila tidak ada, daftar dokumen tambahan kosong dan cahaya mati. Petunjuk lama memakai puzzle.examinedClues. Normalisasi sekring lama terjadi di Game saat Muat, tanpa menulis ulang penyimpanan saat membaca. Save berikutnya tidak lagi menyertakan sekring terpasang di inventaris. Validator menolak daftar dokumen rusak dan cahaya menyala tanpa senter. ID internal tidak diganti.

### Pemeriksaan terpisah untuk temuan A3

- A3-09 dan A3-10 diperiksa pada jalur pemulihan data saja. Posisi di luar pagar ditolak saat Muat. Untuk L2, batas kamar mengikuti partisi mansion aktif. Pemeriksaan mencakup Kamar Utama, Kamar Mandi, Kamar 3 dan arsip. Riwayat Kunci Utama yang dijatuhkan serta pintu arsip yang telah dibuka diperhitungkan. Posisi pemain yang gagal kembali ke checkpoint dan barang kembali ke asal. Tes GLB mencakup kedua reproduksi High terdahulu. Tidak ada perubahan geometri atau API collision.
- Validasi Muat menggunakan koordinat dan progres. Periksa lagi bila koordinat denah atau aturan akses berubah. Lihat [audit awal A3](MECHANICS_COLLISION_AUDIT.md) untuk reproduksi yang mendahului perbaikan berikut.

### Tindak lanjut A4.1

- A3-11 FIXED. Save v1 menyertakan doorMotions hanya saat ada pintu yang bergerak. Tiap entri memuat name, open (arah tujuan) dan time (progres 0–1). openedRooms tetap berisi status stabil terakhir. Saat Muat, Game mengembalikan rotasi dan collision melalui API lama sebelum validasi posisi pemain. Pintu terkunci tanpa hak akses tetap tertutup. Pengujian GLB memeriksa sudut, jeda, arah buka dan tutup, penyelesaian sesudah Muat serta kebutuhan Kunci Basement. Data gerakan yang tidak valid ditolak tanpa menimpa simpanan lama.
- A3-12 FIXED. Titik awal drop tetap 0,85 m di depan pemain. Jika sudah ditempati, maksimal delapan alternatif sekitar titik itu melewati pemeriksaan lantai, jalur, ray, arsip dan ayunan pintu. Tanpa alternatif aman, barang tetap dibawa. Saat membaca save lama dengan tumpukan, posisi dipisahkan bila aman. Jika tidak ada alternatif yang valid, lokasi lama dipertahankan agar barang tidak hilang. Empat barang di hall L1 dapat dibidik terpisah sesudah Muat dan setelah pemulihan tumpukan lama.
- Label pencarian pada peta memilih baris yang tidak bertumpuk untuk dua barang berdekatan. Tes mengukur batas koordinat gambar dengan konteks kanvas simulasi. Screenshot, ukuran font aktual dan perbandingan resolusi masih perlu browser.
- Listener GuardSounds B1 terpasang sekali. Belum ada API Shadow Trap yang dapat digunakan pada checkout lokal. Pengecekan baca saja di GitHub feat/enemy-ghost juga tidak menemukan berkas pada jalur src/systems/ShadowTrap.ts dan src/systems/ThreatEvents.ts.

## Hasil verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| npm.cmd run build | Lulus. JS 783,25 kB, gzip 214,03 kB. Peringatan ukuran chunk masih ada. |
| npm.cmd test | 120 lulus sebelum tindak lanjut, 125 lulus sesudahnya, 0 gagal, 0 dilewati. Seluruh 103 tes lama tetap ada. |
| MechanicsInventory.test.mjs | 9 tes inventaris, senter, daya, event, panel, jurnal, v1 dan navigasi |
| MechanicsHUD.test.mjs | 9 tes progres, marker empat lantai, kompas, ukuran peta, efek, antrean dan input tertahan |
| MechanicsUISave.test.mjs | 4 tes meliputi posisi, sekring, gerakan pintu, tumpukan dan validasi data |
| Regresi | Rute GLB sel hingga escape, checkpoint, pause, kontrol, Save/Load dan tes AI yang tersedia lulus |
| Git | diff --check bersih dan tidak ditemukan marker konflik |
| Browser | BLOCKED. Browser access host tidak tersedia dan native pipe Windows gagal dengan OS error 2 saat dua pemeriksaan. Console dan screenshot tidak tersedia. |

## QA yang masih diperlukan

- UNVERIFIED untuk 1280×720, 1366×768, 1600×900, 1920×1080, 16:10 dan scaling Windows 125%. Periksa peta di keempat tepi, label saat barang berdekatan, fokus dan scroll jurnal, inventaris kosong/penuh, notifikasi bersamaan dengan prompt, keypad dan overlay. Simulasi DOM tidak memverifikasi posisi piksel.
- Uji pointer lock browser, mouse dan gamepad fisik, peralihan perangkat dan sesi panjang. Ulangi dengan integrasi B2 aktual. Lihat [koordinasi B2–B5](MECHANICS_INTEGRATION.md). Risiko konflik tertinggi di src/core/Game.ts terutama loop frame, input dan Muat.
- Tidak ditemukan kegagalan Critical atau High A4 dalam tes yang dijalankan. Persetujuan visual dan integrasi masih tertunda. Tinjau lokal sebelum A5.
