# The Last Night — audit replayability dan regresi

18 Desember 2026 · **Playtest penuh belum terverifikasi.** Tidak ada perubahan gameplay, pengacakan, commit, atau penggabungan branch. Status DEVELOPMENT_STATUS.md root tidak diketahui; acuan docs/ai/DEVELOPMENT_STATUS.md dan isi Git.

## Versi dan metode

- Browser lokal, port 5190, feat/audio 5d21f1c, penyimpanan awal kosong, Mulai Baru, Normal (3 nyawa, 5 kesempatan). Build lulus dengan peringatan ukuran bundle. npm test: 24/24 berkas lulus.
- feat/audio memuat atmosfer, tetapi bukan minimap dan puzzle baru. Untuk menguji keduanya bersama, salinan sementara dari kode aktif mendapat selisih src dan tests antara d54289c dan asset 7bd1705. npm test: 24/24 berkas lulus. Ini bukan build yang sudah digabung atau diterbitkan.
- Pengetahuan dari pengembangan sebelumnya tidak bisa dihapus. Di browser, bukti keypad dibaca dari objek dan jurnal. Skrip regresi terpisah menggunakan rute yang diketahui, kontrol simulasi, dan penangkapan terkontrol, bukan permainan buta dengan AI aktif sepanjang perjalanan.

## Tiga titik paling membingungkan

| Lokasi | Dugaan pemain | Yang terjadi |
| --- | --- | --- |
| Sel B1 dan ruang santai L1 | Setelah menutup panel, pemain bisa bergerak lagi atau diberi petunjuk untuk klik. | Pointer Lock gagal bahkan sejak Mulai Baru. Arah kamera dan posisi tidak berubah, sementara E masih bisa berinteraksi. Tidak ada petunjuk pemulihan yang menetap. |
| Kamar mandi L2 | Kunci Tembaga boleh dilewatkan. | Pada feat/audio memang opsional, tetapi pada salinan gabungan Catatan Panel di balik akses ini wajib. Panduan dan hasil uji harus mengacu pada build yang sama. |
| Gerbang besi | Buka gerbang, lalu berjalan keluar. | Penghalang dilepas, tetapi Escape langsung menghentikan simulasi sebelum pemain melangkah keluar. |

## Hasil per tahap

- **B1:** Catatan menjelaskan cara menggabungkan tahun foto dan tanggal kalender, serta mengarahkan ke buku tugas di meja penjaga timur. Ketiganya terbaca setelah simulasi Pointer Lock sementara untuk menoleh. Simulasi dilepas sebelum Enter; kode hasil petunjuk diterima. Sasaran berikutnya menyebut laci penjaga timur dan gudang selatan. Rute GLB tambahan mencapai tangga dan menyelesaikan permainan tanpa mengambil alat kejut. Belum mengukur tingkat kesulitan menghindari penjaga tanpa alat itu.
- **Akses:** Basement membuka tangga; Gading membuka kamar utama; Tembaga membuka kamar mandi; Kobalt membuka Kamar 3; Kunci Utama membuka arsip dan diperlukan lagi di gerbang. Interaksi pintu, laci dan barang diuji pada model. Catatan Arsip menyebut urutan kontak dan ruang santai L1. Setelah sekring terpasang, HUD menyebut tujuan di L1 dan progres relay. Kejelasan untuk pemain baru belum diukur.
- **Checkpoint L2:** simulasi tangkapan setelah mengambil sekring mengembalikan posisi ke bordes (0, 6,39, 4,1), nyawa 3 → 2. Kontrol simulasi aktif dan perjalanan berlanjut. Empat kunci gantungan, senter, Kunci Utama dan sekring tetap dimiliki; model item tidak muncul lagi. Dalam proses baru dari save relay, dua tangkapan terpisah membawa nyawa 2 → 1 → 0; pemanggilan ulang hanya menghasilkan satu event Game Over.
- **Save/Load:** save Normal dari simulasi gabungan pada relay 1/3 dimuat di proses baru; empat kunci, senter, Kunci Utama, sekring terpasang dan dua nyawa terjaga tanpa model ganda. Dua kontak sisanya bisa diselesaikan. Di browser feat/audio, save uji yang sama dimasukkan ke penyimpanan port terpisah, reload → Lanjutkan, sengaja salah ke 0/3 → Jeda → Muat → konfirmasi: kembali 1/3, 2/3 nyawa, senter dan Kunci Utama. Ini tidak membuktikan penyimpanan puzzle baru oleh versi lama.
- **Gerbang:** interaksi awal menyebut sekring, Kunci Utama dan pengaman ruang santai. Setelah lengkap, satu event Escape meski pemicu dipanggil kembali. Uji collision langsung dapat bergerak dari Z 32,6 ke 35,6, tetapi permainan sudah berakhir di Z 32,6. Melintas dengan kontrol pemain belum lulus.
- **Regresi lain:** suite mencakup gerak dan collision teras, sekat, tangga dan batas map; patroli, pengejaran, lemari, animasi tangkapan; laci, kulkas, stun, penanda, minimap, prioritas peringatan, simpanan dan ending. Tidak ada kegagalan otomatis tersisa pada dua snapshot tersebut.

## Reproduksi kontrol

1. Mulai Baru di browser terintegrasi. Klik kanvas. Konsol: THREE.PointerLockControls: Unable to use Pointer Lock API. Pointer Lock tetap tidak aktif. Klik ulang tidak memulihkan kontrol di lingkungan ini.
2. Di B1, tekan E pada keypad. Pada pembukaan terpisah tutup dengan ×, lalu Esc. Coba W, mouse, E. Posisi dan arah tetap; E membuka kembali panel. Setelah membaca petunjuk dengan bantuan simulasi input, lepaskan simulasi dan masukkan kode benar dengan Enter. Panel tertutup dan pintu terbuka, gerak dan kamera tetap tidak pulih. E setelah Enter tidak dapat dinilai pada keypad yang sudah nonaktif.
3. Di L1 dari save uji, buka J, baca Catatan Arsip, tutup dengan J. Coba S, mouse dan E. Ulangi setelah Jeda → Lanjutkan dan Jeda → Muat. Arah dan posisi tetap, E mengubah progres kontak. Esc pada otomasi browser tidak selalu diteruskan; event Escape DOM dipakai untuk membuka Jeda. Belum terbukti bahwa masalah berasal dari game. Ulangi pada browser desktop dengan Pointer Lock native dan catatan fisik L1.

## Replayability

Variasi saat ini terutama berasal dari patroli, kesulitan, pilihan membawa alat kejut, dan waktu suara lingkungan. Lokasi kunci, solusi keypad, urutan relay, kronologi dan target lampu tetap. Escape adalah satu jalur kemenangan; Game Over merupakan kegagalan, bukan akhir cerita alternatif. Alasan bermain ulang lebih kuat untuk menguasai rute daripada menemukan misteri baru.

Prioritas setelah verifikasi kontrol: tantangan tanpa alat kejut, lalu variasi catatan dan rangkaian per permainan baru. Simpan pilihan bersama save, hasilkan petunjuk dan solusi dari data yang sama, dan uji setiap variasi sampai gerbang. Jangan acak kunci ke balik pintu yang memerlukan kunci itu sendiri. Belum ada variasi baru yang diterapkan.
