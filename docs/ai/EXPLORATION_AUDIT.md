# Eksplorasi mansion · 18 Desember 2026

## Lokasi dunia aktif

Koordinat berupa pasangan X dan Z dalam meter. MansionModelLoader menempatkan kelima kunci langsung di perabotnya. Game memanggil prepareExploration satu kali untuk memindahkan alat kejut dan menyiapkan pengaman sebelum membangun collision. Tidak ada perubahan GLB.

| Objek | Sebelumnya | Sekarang dan fungsi |
|---|---|---|
| Alat kejut | Sel barat B1 (−21, −3.6) | Gudang selatan B1 (2, 3.25). Pilihan untuk menyimpang sebelum melewati patroli |
| Kunci Basement | Peti B1 (18, −4.1) | Laci meja penjaga (16.62, −3.35) menghadap timur. Buku tugas menandai meja di sisi utara lorong. Pemain kembali ke gerbang tangga barat |
| Gading | (−6.7, 3.5) | Lemari ruang makan L1 (−7.42, 5.18). Memisahkan lemari dari jalur dan perabot lain, membuka kamar utama |
| Tembaga | Kulkas dapur L1 | Tetap (−11.85, −2.32). Membuka kamar mandi untuk petunjuk panel opsional |
| Kobalt | (7, 3.5) | Laci meja kerja L1 (7.2, 4.42). Membuka Kamar 3 untuk Catatan Arsip |
| Utama | Peti kamar utama L2 (−15, −3.4) | Laci nakas kamar utama (−16.7, −3.7). Barang pribadi pemilik, membuka arsip dan gerbang |
| Lemari Sel B1 | (−16.5, −5.32) | (−16.5, −5.275). Tempat bersembunyi awal, menghindari perpotongan dengan besi di belakangnya |
| Loker persediaan B1 | Baru | (3.6, 4.25). Berlindung saat mengambil alat kejut atau kembali membawa kunci |
| Lemari aula L1 | (−4.62, 4.36) | (4.58, 3.65). Perlindungan dekat jalur timur, menghadap ke tengah |
| Lemari bordes L2 | (−2.45, 3.6) | (−4.6, 3.45). Sisi barat, memberi ruang di dekat tangga dan checkpoint |

Empat tempat sembunyi dan lima perabot pencarian dapat dicapai dan digunakan di simulasi. Tidak ditemukan lemari interaktif di halaman dalam tata letak aktif. Identitas lemari luar yang dilaporkan belum terkonfirmasi. Dekorasi gabungan dalam model perlu inspeksi visual dari halaman.

## Pemeriksaan laci

![Meja penjaga B1, meja kerja L1 dan nakas L2 saat tertutup dan terbuka](laci-kunci-2026-12-18.png)

Render diagnostik memakai raycast CPU pada geometri perabot dan kunci game dengan pencahayaan sederhana. Baris atas tertutup, baris bawah terbuka. Pengujian mengukur titik terendah kunci terhadap alas serta jarak dari dinding laci dan permukaan meja saat tertutup, bergerak dan terbuka. Akses dari samping, belakang, bawah dan di luar jangkauan ditolak. Muat dan respawn diuji dengan Kunci Basement, termasuk pengambilan saat Child aktif pada tiga kesulitan. Browser dan pencahayaan WebGL aktual belum terverifikasi karena koneksi browser dan aplikasi Windows tidak tersedia.

## Jalur dan interaksi

- Sekat timur X 13 berakhir di Z 5 sementara fasad menjorok hingga Z 6.6. Celah tembus direproduksi di L1. Perabot membatasi pendekatan dari barat L2. Kedua lantai mendapat sambungan kayu solid di luar bukaan pintu. Pipi batu bertingkat menutup sisi tangga teras yang bisa dilintasi dari atas. Akses tengah tetap selebar 3,4 m.
- Peta menampilkan gudang dan menunda penanda Kunci Basement sampai kode sel berhasil. Kunci dan alat kejut masing-masing berjarak lebih dari 18 m dari spawn. Petunjuk mempertimbangkan barang jatuh. Membuka laci nakas tidak memicu penanda barang jatuh.
- Baca Catatan Arsip di Kamar 3 lalu tekan II → III → I pada pengaman ruang santai L1. Jurnal menyimpan urutan. Kontak yang benar masuk ke pelat, salah mengulang urutan saja. Pemain bebas memasang sekring sebelum atau sesudahnya. Kunci Utama tetap diperlukan.
- Save v1 menyimpan relayStep opsional 0–3. Save lama tanpa kolom itu yang sudah mengaktifkan listrik tetap dapat menuju gerbang. Save lama lain memakai urutan baru. Posisi item yang dijatuhkan tetap mengikuti save. Migrasi tidak mengubah tingkat kesulitan atau mengisi ulang alat kejut.

## Bukti dan penilaian

MechanicsExploration menguji gerak berdiri dan merunduk di kedua lantai, arah lurus dan serong pada sekat, kedua sisi tangga, akses, marker, gerbang terkunci dan save lama. MechanicsTraversal menggerakkan pemain dari sel sampai keluar memakai collision GLB, membuka perabot, masuk dan keluar persembunyian, melewati tangga, menjatuhkan dan memuat ulang barang, mencoba kontak salah dan memulihkan urutan di tengah. Child diatur ulang pada Easy, Normal dan Hard. Percobaan jauh mempertahankan daya, pertemuan dekat yang disiapkan pada Hard memicu STUN dan menyisakan 2 daya dengan jeda 8 detik. Rute penuh berjalan terpisah dari pengejaran terus-menerus.

| Aspek | Penilaian desain dan tindak lanjut |
|---|---|
| Suasana horor | Jeruji dan cahaya hangat di balik sel membangun rasa terkurung. Cek keterbacaan tanda kuningan dalam gelap dari posisi merunduk |
| Ketegangan | Alat kejut di tengah perjalanan memberi keputusan soal risiko. Lintasan pergi-pulang timur–barat sekitar 72 m berpotensi berulang, terutama jika tertangkap di Hard |
| Variasi | Pengamatan, persembunyian dan urutan mekanis memberi jeda dari pengumpulan kunci. Urutan tetap akan mudah dihafal pada permainan ulang |
| Kejelasan | Petunjuk Kobalt didahulukan, Tembaga opsional. Ukur apakah pemain baru menghubungkan catatan di Kamar 3 dengan tiga kontak di ruang santai tanpa bantuan tambahan |
| Pengalaman pemain | Kehilangan progres dibatasi saat salah tekan. Prioritas uji berikutnya adalah waktu kembali dari ujung timur, frekuensi tertangkap dan kesempatan memutus kontak pandang pada ketiga kesulitan |

Penilaian memakai tampilan awal di Chrome dan hasil simulasi. Belum ada pengukuran durasi permainan penuh oleh pemain baru atau uji visual semua ruangan. Jangan mengubah parameter AI sebelum membandingkan hasil per kesulitan.
