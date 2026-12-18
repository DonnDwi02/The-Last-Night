GAME DESIGN DOCUMENT
THE LAST NIGHT

## Revisi gameplay aktif · 18 Desember 2026

Untuk mansion GLB saat ini, revisi ini menggantikan lokasi dan rute prototipe v5 di bawah. Pemain mulai di Sel B1 bersama senter dan tiga petunjuk kode 8714. Child menjaga koridor setelah sel terbuka. Alat kejut dan loker persembunyian ada di gudang selatan di tengah lorong. Kunci Basement ada di laci meja penjaga dengan buku tugas, di ruangan utara ujung timur. Kunci membuka gerbang sebelum tangga halaman.

Hadap bagian depan perabot, buka dengan E atau A, lalu bidik kunci setelah laci atau pintu terbuka penuh. Menutup perabot langsung menyembunyikan kunci yang belum diambil. Muat menutup perabot dan mempertahankan kepemilikan serta posisi Kunci Utama yang sengaja dijatuhkan.

Gantungan kunci menyimpan keempat kunci akses di luar empat slot barang. Kunci tetap dimiliki setelah digunakan, tertangkap dan Load. Tangga L1–L2 terbuka. Husband berpatroli melewati kedua lantai dan halaman.

| Kunci | Lokasi L1 | Tujuan L2 | Isi |
|---|---|---|---|
| Ivory | Lemari ruang makan | Primary bedroom | Kunci Utama di laci nakas |
| Copper | Kulkas dapur | Bathroom | Petunjuk panel |
| Cobalt | Laci meja ruang kerja | Bedroom 3 | Catatan Arsip dan urutan kontak |

Kamar mandi dan Kunci Tembaga bersifat opsional. Kunci Utama membuka kedua akses arsip dan diperlukan di gerbang. Ambil sekring di peti arsip dan pasang di panel L1. Baca Catatan Arsip di Kamar 3, lalu tekan kontak II → III → I di ruang santai L1. Pengaman mekanis bisa dibuka sebelum atau sesudah memasang sekring. Kesalahan hanya mengulang urutan kontak. Gerbang halaman memerlukan listrik, Kunci Utama dan pengaman terbuka. Checkpoint ada di Sel B1 dan Bordes Lantai 2.

Lihat [audit eksplorasi](ai/EXPLORATION_AUDIT.md) untuk lokasi perabot, kompatibilitas save lama dan cakupan pengujian.

## Dokumen awal

Versi 5.0 — Dokumen Desain Final
3D Horror • Escape Room • Survival
Platform: PC / Browser
Engine: Three.js
Bahasa pemrograman: TypeScript
Target durasi: 10–20 menit
Target pengembangan: 14 hari (MVP)
Tanggal revisi: 12 Desember 2026

 Informasi Dokumen
Elemen	Keterangan
Judul	THE LAST NIGHT
Versi	5.0 — Final
Genre	3D Horror, Escape Room, Survival
Perspektif	First-person
Platform target	PC melalui browser
Teknologi utama	Three.js, TypeScript, Vite
Teknologi pendukung	Blender atau editor 3D berbasis web, GLB/GLTF, HTML/CSS
Mode	Single-player
Durasi target	10–20 menit
Gaya visual	Semi-realistis, low-to-mid poly yang dioptimalkan untuk browser
Status	Spesifikasi desain untuk implementasi MVP

Ringkasan Perubahan Versi 5.0
•	Layout rumah ditetapkan menjadi enam area dengan hubungan antar-ruangan, titik objektif, checkpoint, dan jalur jelajah hantu.
•	Puzzle keypad diperbarui menjadi puzzle multi-petunjuk yang memiliki solusi final, alur deduksi, dan aturan percobaan.
•	AI hantu menggunakan state Patrol, Investigate, Chase, Search, dan Return dengan pergerakan bebas di area rumah yang dapat diakses.
•	Objective A dan B ditetapkan sebagai Fuse dan Master Key.
•	Checkpoint ditetapkan dua titik: Bedroom dan Storage Room.
•	Inventory, interaksi, aturan deteksi, ending, aset, UI, dan roadmap diperjelas.
1. High Concept
THE LAST NIGHT adalah game horror 3D first-person single-player. Pemain terbangun di sebuah kamar terkunci dalam rumah tua terpencil setelah diculik oleh sosok misterius. Untuk melarikan diri, pemain harus memecahkan puzzle, menjelajahi enam area rumah, mengumpulkan dua item objektif, menghindari hantu yang berpatroli secara dinamis, lalu membuka pintu utama.
Pengalaman utama berfokus pada eksplorasi, observasi petunjuk, ketegangan saat dikejar, pengelolaan sumber daya sederhana, dan pengungkapan identitas serta motif penculik pada ending.
2. Pilar Pengalaman
•	Eksplorasi terarah: setiap ruangan memberi petunjuk, item, atau akses menuju area berikutnya.
•	Ketegangan yang adil: pemain mendapat tanda visual dan audio saat ancaman mendekat; hantu tidak melakukan teleportasi di depan pemain.
•	Puzzle berbasis bukti: solusi dapat disimpulkan dari petunjuk yang ditemukan, bukan tebakan acak.
•	Progres yang terjaga: item objektif dan puzzle penting tetap tersimpan setelah pemain tertangkap.
•	Ending yang menjawab misteri: identitas dan alasan penculikan dijelaskan melalui dokumen serta bukti terakhir.
3. Cerita dan Latar
3.1 Premis
Pemain terbangun di sebuah kamar terkunci di rumah tua yang jauh dari permukiman. Ingatan tentang kejadian sebelum terbangun terasa terputus. Di dalam kamar terdapat keypad, catatan, dan sejumlah benda yang tampak sengaja ditinggalkan. Pemain harus menemukan cara keluar sebelum sosok yang berkeliaran di rumah menemukannya.
3.2 Perkembangan Cerita
1.	Pembukaan: pemain sadar berada di Bedroom. Instruksi kontrol diperkenalkan secara singkat melalui lingkungan dan prompt.
2.	Penemuan awal: pemain menemukan petunjuk puzzle dan membuka akses Bedroom menuju Hallway.
3.	Investigasi: foto, dokumen, dan catatan di Living Room serta Kitchen menunjukkan hubungan rumah dengan sebuah keluarga dan kejadian lama.
4.	Ancaman meningkat: hantu mulai aktif menjelajahi rumah. Pemain harus menghindari deteksi sambil mencari Fuse dan Master Key.
5.	Pengungkapan: dokumen terakhir di dekat area keluar menjelaskan identitas penculik dan alasan penculikan.
6.	Pelarian: setelah Fuse dipasang dan Master Key digunakan, pemain membuka Main Exit dan mencapai ending.
3.3 Ending Utama — YOU ESCAPED
Ending utama mengungkap identitas penculik dan motifnya secara jelas melalui dokumen terakhir, foto, dan bukti yang ditemukan sepanjang permainan. Pengungkapan harus konsisten dengan petunjuk sebelumnya. Setelah pemain keluar, layar menampilkan YOU ESCAPED dan kalimat “You survived the last night.” Disediakan pilihan PLAY AGAIN dan MAIN MENU.
Versi MVP hanya memiliki satu ending utama. Multiple ending tidak termasuk ruang lingkup versi 5.0.
4. Ruang Lingkup dan Spesifikasi Permainan
Aspek	Spesifikasi
Genre	3D Horror, Escape Room, Survival
Kamera	First-person
Pemain	Single-player
Durasi	10–20 menit
Platform	PC / browser desktop
Engine	Three.js
Bahasa	TypeScript
Build tool	Vite
Aset 3D	GLB/GLTF
Gaya visual	Semi-realistis yang dioptimalkan untuk performa browser

5. Layout Rumah dan Navigasi
Rumah terdiri dari enam area utama pada satu lantai. Denah berikut adalah hubungan topologi ruangan untuk blockout awal. Ukuran, koordinat, lebar pintu, dan skala final ditentukan saat greybox 3D.
Area	Koneksi	Fungsi dan konten
Bedroom	Hallway	Spawn, puzzle keypad, catatan awal, lemari, checkpoint CP1.
Hallway	Bedroom, Living Room, Kitchen, Main Exit	Koridor penghubung, jalur patroli, titik transisi dan tempat persembunyian.
Living Room	Hallway	Fuse (Objective A), foto keluarga, dokumen cerita.
Kitchen	Hallway, Storage Room	Petunjuk tambahan, props, jalur menuju Storage Room.
Storage Room	Kitchen	Master Key (Objective B), rak, tempat persembunyian, checkpoint CP2.
Main Exit	Hallway	Panel listrik, pintu utama, lokasi ending.

5.1 Denah Top-down Konseptual
[BEDROOM / CP1] — [HALLWAY] — [MAIN EXIT]
                                |
                    [LIVING ROOM] — [KITCHEN] — [STORAGE ROOM / CP2]
Living Room dan Kitchen terhubung ke Hallway. Storage Room diakses melalui Kitchen. Main Exit terhubung ke ujung Hallway. Jalur patroli hantu dapat melintasi seluruh area yang telah terbuka.
5.2 Aturan Layout
•	Bedroom adalah titik awal dan area tutorial. Pada fase pembukaan, hantu belum memasuki Bedroom.
•	Setelah pemain keluar dari Bedroom, hantu dapat menjelajahi area yang telah terbuka.
•	Jalur antar-ruangan harus memiliki pintu atau bukaan yang jelas dan dapat dilalui AI.
•	Setiap ruangan harus memiliki landmark visual agar pemain mudah mengenali lokasi.
•	Tempat persembunyian disediakan di Bedroom, Hallway, dan Storage Room.
•	Main Exit tidak dapat dibuka sebelum Fuse dipasang dan Master Key digunakan.
6. Puzzle Keypad
6.1 Tujuan
Pemain harus menyimpulkan kode empat digit dari beberapa petunjuk yang tersebar di Bedroom. Puzzle menggunakan kombinasi informasi tanggal dan tahun yang dijelaskan melalui catatan, kalender, serta foto.
6.2 Petunjuk dan Solusi Final
Petunjuk	Informasi yang ditemukan	Fungsi
Catatan di meja	Instruksi bahwa kode menggunakan dua digit terakhir tahun pada foto, diikuti tanggal pada kalender.	Memberi aturan penggabungan angka.
Foto keluarga	Tanggal/tahun yang terbaca menunjukkan tahun 1987.	Memberi dua digit tahun: 87.
Kalender	Tanggal yang ditandai adalah tanggal 14.	Memberi dua digit tanggal: 14.

Solusi final: 8714. Kode ini merupakan jawaban desain yang tetap dan tidak diacak.
6.3 Alur Penyelesaian
7.	Pemain memeriksa catatan dengan tombol E.
8.	Pemain menemukan foto dan membaca tahun 1987.
9.	Pemain menemukan kalender dan membaca tanggal 14.
10.	Pemain menggabungkan dua digit terakhir tahun (87) dengan tanggal (14).
11.	Pemain memasukkan 8714 pada keypad.
12.	Jika benar, keypad membuka kunci Bedroom dan memberi feedback audio serta visual.
6.4 Aturan Input dan Feedback
•	Keypad menerima tepat empat digit.
•	Kode salah menampilkan pesan “Incorrect Code” dan bunyi penolakan.
•	Easy: percobaan tidak dibatasi.
•	Normal: lima percobaan sebelum keypad terkunci sementara.
•	Hard: tiga percobaan sebelum keypad terkunci sementara.
•	Penguncian sementara berlangsung 10 detik; setelah itu pemain dapat mencoba kembali.
•	Status puzzle tersimpan setelah berhasil dan tidak perlu diulang setelah respawn.
7. AI Hantu
7.1 Prinsip Perilaku
Hantu bergerak secara bebas melalui area rumah yang telah terbuka menggunakan sistem navigasi berbasis waypoint atau graph navigasi. Hantu tidak dibatasi pada satu rute tetap, tetapi tetap harus mengikuti jalur yang dapat dilalui dan tidak menembus dinding atau pintu tertutup.
7.2 State Machine
State	Perilaku	Transisi
PATROL	Bergerak di antara waypoint secara dinamis dan memilih area patroli berikutnya.	Ke INVESTIGATE saat mendengar suara; ke CHASE saat melihat pemain.
INVESTIGATE	Bergerak menuju lokasi suara atau petunjuk terakhir.	Ke CHASE jika melihat pemain; ke PATROL/SEARCH jika tidak menemukan apa pun.
CHASE	Mengejar pemain melalui jalur navigasi yang tersedia.	Ke SEARCH saat kehilangan jejak; ke CATCH saat mencapai jarak tangkap.
SEARCH	Memeriksa area terakhir pemain terlihat atau terdengar.	Ke CHASE jika menemukan pemain; ke RETURN setelah durasi pencarian habis.
RETURN	Kembali menuju area/waypoint patroli yang valid.	Ke PATROL setelah mencapai jalur patroli.

7.3 Aturan Deteksi
•	Penglihatan: menggunakan jarak pandang dan pemeriksaan garis pandang (line of sight); dinding menghalangi deteksi visual.
•	Pendengaran: suara langkah, sprint, interaksi pintu, atau objek tertentu dapat memicu investigasi.
•	Sprint menghasilkan suara lebih besar dibanding berjalan biasa.
•	Berjongkok mengurangi suara langkah dan peluang terdeteksi.
•	Jika pemain masuk tempat persembunyian tanpa terlihat, hantu dapat kehilangan target dan memeriksa area terakhir.
•	Jika hantu melihat pemain masuk ke tempat persembunyian, tempat itu tidak menjamin keselamatan.
•	Hantu tidak boleh teleportasi ke dekat pemain. Perpindahan harus mengikuti navigasi dan pintu yang dapat dilalui.
•	Jika jalur terhalang, AI memilih waypoint alternatif atau kembali ke waypoint valid terdekat.
7.4 Parameter Awal
Parameter	Easy	Normal	Hard
Kecepatan patroli	Lambat	Normal	Lebih cepat
Kecepatan chase	Lebih lambat	Normal	Lebih cepat
Jarak deteksi visual	Pendek	Sedang	Lebih jauh
Sensitivitas suara	Rendah	Sedang	Tinggi
Durasi Search	8 detik	12 detik	16 detik
Waktu kehilangan target	Lebih lama	Normal	Lebih singkat

Angka kecepatan dan jarak numerik final ditetapkan setelah pengujian greybox. Tabel ini menentukan arah tuning, bukan nilai world-unit yang sudah final.
8. Item dan Objective
Item	Lokasi	Fungsi	Penggunaan
Fuse (Objective A)	Living Room	Memulihkan aliran listrik ke sistem pintu utama.	Dipasang pada panel listrik dekat Main Exit.
Master Key (Objective B)	Storage Room	Membuka kunci mekanis pintu utama.	Digunakan pada kunci pintu setelah panel aktif.
Flashlight	Bedroom	Membantu melihat area gelap.	Dinyalakan/dimatikan dengan F.
Clue Notes	Bedroom / area lain	Memberikan informasi cerita atau puzzle.	Diperiksa dengan E.
Stun Device (fiksi)	Lokasi yang ditentukan saat balancing	Menghentikan gerak hantu sementara sebagai mekanik fantasi.	Q; jumlah penggunaan terbatas dan tidak menggambarkan perangkat nyata.

8.1 Urutan Objective
13.	Buka Bedroom melalui puzzle keypad.
14.	Jelajahi rumah dan temukan Fuse di Living Room.
15.	Temukan akses Storage Room melalui Kitchen.
16.	Ambil Master Key di Storage Room.
17.	Pasang Fuse pada panel Main Exit.
18.	Gunakan Master Key pada pintu utama.
19.	Keluar dari rumah untuk menyelesaikan permainan.
Fuse dan Master Key dapat dikumpulkan dalam urutan mana pun setelah akses ruangan tersedia. Keduanya wajib dimiliki sebelum pintu utama dapat dibuka.
9. Checkpoint, Nyawa, dan Respawn
Checkpoint	Lokasi	Aktivasi
CP1	Bedroom	Aktif otomatis saat permainan dimulai.
CP2	Storage Room	Aktif saat pemain memasuki Storage Room untuk pertama kali.

•	Pemain memiliki jumlah nyawa sesuai tingkat kesulitan: Easy 5, Normal 3, Hard 2.
•	Saat tertangkap, nyawa berkurang satu dan pemain respawn di checkpoint terakhir.
•	Item objektif yang telah diambil tetap tersimpan.
•	Puzzle keypad yang telah diselesaikan tetap terbuka.
•	Progress objective dan status panel listrik tetap tersimpan.
•	Posisi hantu di-reset ke waypoint patroli yang valid di area sekitar, bukan tepat di depan pemain.
•	Setelah respawn, pemain mendapat jeda aman singkat agar tidak langsung tertangkap kembali.
•	Jika nyawa mencapai nol, tampilkan Game Over.
10. Inventory
•	Kapasitas maksimum enam slot.
•	Item objektif tidak dapat dibuang.
•	Item yang sudah digunakan ditandai sebagai selesai atau tidak lagi dapat digunakan.
•	Inventory menampilkan ikon, nama, dan deskripsi singkat item.
•	Inventory dibuka dengan I atau Tab dan ditutup dengan tombol yang sama atau Esc.
•	Item yang dapat digunakan menampilkan perintah Use.
•	Item penting yang telah dikumpulkan tetap tersimpan setelah respawn.
11. Sistem Interaksi
•	Jarak interaksi awal: maksimal 2,5 meter dari pemain.
•	Raycasting dilakukan dari tengah kamera first-person untuk memilih objek yang sedang ditatap.
•	Jika beberapa objek terdeteksi, pilih objek yang paling relevan dan paling dekat pada arah pandang.
•	Objek interaktif menampilkan prompt kontekstual.
•	Prompt: “Press E to Open”, “Press E to Inspect”, “Press E to Pick Up”, “Press E to Hide”, atau “Press E to Enter Code”.
•	Objek yang sedang ditargetkan dapat diberi outline atau indikator ringan.
•	Interaksi tidak boleh berjalan ketika pause menu atau inventory modal mengunci input gameplay.
12. Kontrol
Input	Aksi
W / A / S / D	Bergerak
Mouse	Mengatur arah pandang
Shift	Sprint
C	Crouch
E	Interaksi / mengambil item
F	Menyalakan atau mematikan flashlight
Q	Menggunakan perangkat stun fiksi
I / Tab	Membuka inventory
Esc	Pause / menutup panel

13. Tingkat Kesulitan
Elemen	Easy	Normal	Hard
Nyawa	5	3	2
Kecepatan hantu	Lambat	Normal	Cepat
Deteksi	Lebih pendek	Normal	Lebih jauh/sensitif
Durasi Search	8 detik	12 detik	16 detik
Petunjuk puzzle	Lebih jelas	Standar	Lebih samar
Percobaan keypad	Tanpa batas	5 percobaan	3 percobaan
Penguncian keypad	Tidak ada	10 detik	10 detik
Trap	Lebih sedikit/mudah terlihat	Standar	Lebih menantang

14. Tempat Persembunyian dan Perangkat Stun
14.1 Hiding
•	Tempat persembunyian utama: lemari Bedroom, titik persembunyian Hallway, dan area rak/penutup di Storage Room.
•	Pemain masuk dan keluar menggunakan E.
•	Selama bersembunyi, gerakan pemain dibatasi dan tampilan dapat berubah untuk memberi kesan berada di dalam tempat tersebut.
•	Jika hantu melihat pemain masuk, hantu dapat memeriksa tempat persembunyian.
•	Tempat persembunyian bukan perlindungan mutlak.
14.2 Stun Device Fiksi
Perangkat stun adalah mekanik fantasi dalam game, bukan representasi perangkat nyata. Efeknya hanya menghentikan gerak hantu sementara, memiliki jumlah penggunaan terbatas dan cooldown, serta tidak memuat detail teknis dunia nyata.
•	Tombol Q untuk aktivasi.
•	Efek berlangsung singkat dan ditampilkan dengan efek visual sederhana.
•	Hantu kembali aktif setelah durasi berakhir.
•	UI menampilkan jumlah charge atau status cooldown.
15. Shadow Trap
•	Trap supernatural berada di titik-titik tertentu pada jalur eksplorasi.
•	Memberi tanda visual atau audio sebelum aktif jika pemain cukup dekat.
•	Saat aktif, kecepatan gerak pemain berkurang sementara dan tampilan mengalami distorsi ringan.
•	Efek tidak boleh menghilangkan kontrol pemain sepenuhnya.
•	Trap membuat pemain lebih mudah terdeteksi untuk waktu terbatas.
•	Penempatan trap harus dapat dipelajari dan dihindari melalui observasi.
16. UI/UX
Layar/Elemen	Isi
Main Menu	THE LAST NIGHT, Play, Difficulty, How to Play, Settings, Quit.
Difficulty	Easy, Normal, Hard, ringkasan dampak tiap pilihan.
HUD	Crosshair, nyawa, objective aktif, status flashlight/stun, prompt interaksi.
Inventory	Enam slot, ikon item, nama, deskripsi, aksi Use jika tersedia.
Keypad	Display empat digit, tombol angka, Clear, Enter, feedback benar/salah.
Pause Menu	Resume, Settings, How to Play, Main Menu.
Game Over	GAME OVER, jumlah nyawa habis, Retry, Main Menu.
Victory	YOU ESCAPED, pesan ending, Play Again, Main Menu.
Notifikasi	Objective updated, item collected, trap warning, hantu mendekat.

Arah visual UI: minimalis, kontras tinggi, warna netral gelap, teks mudah dibaca, dan animasi singkat. UI harus tetap terbaca pada resolusi desktop umum.
17. Visual Direction dan Aset
Gaya visual semi-realistis: proporsi dan material mendekati dunia nyata, tetapi kompleksitas geometri dan tekstur dibatasi agar performa browser tetap stabil. Hindari photorealism berat untuk target MVP.
Kategori	Aset yang diperlukan	Format
Environment	Bedroom, Hallway, Living Room, Kitchen, Storage Room, Main Exit	GLB/GLTF atau geometri Three.js
Furniture	Kasur, meja, kursi, lemari, sofa, rak, kabinet	GLB/GLTF
Props	Keypad, kalender, foto, catatan, Fuse, Master Key, panel listrik	GLB/GLTF / sprite
Character	Model hantu dan animasi dasar	GLB/GLTF
Material	Kayu tua, cat dinding, lantai, logam, kain, debu	PNG/JPG/WebP
Lighting	Lampu plafon, lampu meja, lampu berkedip	Three.js lights
Effects	Fog, flicker, distorsi trap, efek stun fantasi	Three.js

17.1 Panduan Optimasi
•	Gunakan geometri sederhana hingga menengah dan gabungkan objek statis bila sesuai.
•	Batasi jumlah dynamic lights dan realtime shadows.
•	Gunakan tekstur dengan resolusi moderat dan kompresi yang sesuai.
•	Gunakan collision sederhana, bukan mesh collision kompleks untuk semua objek.
•	Batasi efek partikel dan post-processing.
•	Uji performa secara berkala pada perangkat dengan GPU terintegrasi.
•	Gunakan model GLB yang dioptimalkan dan hapus material/mesh yang tidak digunakan.
18. Audio Direction
Audio	Kegunaan
Ambience rumah	Suasana dasar setiap area.
Angin	Membangun atmosfer rumah tua.
Langkah pemain	Memberi feedback gerakan; volume berbeda saat berjalan/sprint.
Langkah hantu	Memberi petunjuk kedekatan ancaman.
Pintu	Feedback membuka dan menutup pintu.
Keypad	Feedback tombol, kode salah, dan kode benar.
Proximity alert	Memberi tanda saat ancaman mendekat.
Trap	Peringatan dan efek saat trap aktif.
Stun	Efek audio fantasi saat hantu berhenti sementara.
Game Over / Victory	Penanda akhir permainan.

Audio harus memiliki volume yang dapat diatur. Hindari lonjakan volume mendadak yang mengganggu kenyamanan pemain.
19. Teknologi dan Struktur Project
Teknologi	Penggunaan
Three.js	Rendering 3D, kamera, material, lighting, raycasting.
TypeScript	Logika game dan struktur kode.
Vite	Development server dan build.
HTML/CSS	UI menu, HUD, inventory, dan overlay.
GLB/GLTF	Format model 3D.
Blender atau editor 3D web	Pembuatan dan penyesuaian aset.
Git	Version control dan backup.

Struktur folder yang disarankan:
public/
  models/
    environment/
    furniture/
    characters/
    props/
  textures/
  audio/
src/
  main.ts
  game/
    Game.ts
    Camera.ts
    Player.ts
    Controls.ts
  world/
    House.ts
    Lighting.ts
    Environment.ts
  systems/
    Interaction.ts
    Puzzle.ts
    GhostAI.ts
    Inventory.ts
    Checkpoint.ts
    Objective.ts
  ui/
    MainMenu.ts
    HUD.ts
    InventoryUI.ts
    PauseMenu.ts
  styles/
    style.css
20. MVP dan Kriteria Selesai
20.1 Fitur Wajib MVP
•	Main menu dan pemilihan kesulitan.
•	Bedroom dengan keypad puzzle yang dapat diselesaikan.
•	Gerakan first-person, mouse look, collision, dan interaksi.
•	Enam area rumah dalam bentuk environment yang dapat dijelajahi.
•	Fuse dan Master Key sebagai dua objective.
•	Inventory dasar dan status objective.
•	AI hantu dengan Patrol, Investigate, Chase, Search, dan Return.
•	Nyawa, dua checkpoint, respawn, dan Game Over.
•	Panel listrik dan pintu utama yang dapat dibuka setelah objective selesai.
•	Ending YOU ESCAPED dengan pengungkapan cerita.
20.2 Fitur Tambahan setelah MVP Stabil
•	Tempat persembunyian dengan pemeriksaan oleh hantu.
•	Stun device fiksi dengan charge dan cooldown.
•	Shadow Trap.
•	Animasi pintu, lemari, dan objek interaktif.
•	Lampu berkedip, ambience dinamis, dan efek visual tambahan.
20.3 Kriteria Penerimaan
•	Pemain dapat menyelesaikan permainan dari awal hingga ending tanpa softlock.
•	Puzzle memiliki petunjuk yang cukup dan kode 8714 dapat disimpulkan.
•	Hantu dapat bernavigasi antar-area tanpa menembus dinding atau terjebak secara permanen.
•	Item objektif, puzzle, dan checkpoint tersimpan sesuai aturan setelah tertangkap.
•	Pintu utama hanya terbuka jika Fuse telah dipasang dan Master Key digunakan.
•	Semua menu dan prompt penting dapat dibaca dan digunakan.
•	Game dapat dijalankan melalui browser desktop dan memiliki performa yang layak pada perangkat target.
21. Roadmap Pengembangan 14 Hari
Hari	Target	Hasil yang diharapkan
1	Setup Three.js, TypeScript, Vite	Project berjalan dan menampilkan scene.
2	Denah rumah dan greybox	Enam area dan koneksi pintu terbentuk.
3	Player movement dan kamera	Gerakan first-person berfungsi.
4	Collision dan interaksi	Pemain tidak menembus dinding; objek dapat diperiksa.
5	Bedroom dan puzzle keypad	Puzzle multi-petunjuk dapat diselesaikan.
6	Living Room, Hallway, Kitchen	Area utama dapat dijelajahi.
7	Storage Room dan Main Exit	Semua area tersambung.
8	Item, inventory, objective	Fuse dan Master Key dapat dikumpulkan.
9	AI Patrol dan Investigate	Hantu bergerak dan merespons suara.
10	AI Chase, Search, Return	Pengejaran dan kehilangan target berfungsi.
11	Nyawa dan checkpoint	Respawn dan Game Over berfungsi.
12	Menu, HUD, pause	UI inti selesai.
13	Audio, lighting, optimasi	Atmosfer dan performa diperbaiki.
14	Testing dan build	MVP siap diuji dari awal hingga ending.

Jadwal 14 hari merupakan target MVP yang ketat. Jika navigasi hantu bebas atau pembuatan aset memerlukan waktu lebih lama, prioritaskan gameplay inti dan sederhanakan aset/fitur tambahan tanpa mengubah tujuan utama permainan.
22. Risiko dan Mitigasi
Risiko	Dampak	Mitigasi
AI hantu sulit bernavigasi	Hantu tersangkut atau tidak dapat mengejar.	Mulai dari waypoint/graph sederhana; uji pintu dan jalur per area.
Aset 3D terlalu berat	FPS rendah di browser.	Gunakan model low-to-mid poly, tekstur moderat, dan batasi shadow.
Puzzle kurang jelas	Pemain menebak atau tidak memahami petunjuk.	Uji puzzle tanpa bantuan developer dan perbaiki keterbacaan clue.
Scope terlalu besar	MVP tidak selesai dalam 14 hari.	Kunci fitur wajib; pindahkan fitur tambahan ke tahap polish.
Softlock setelah respawn	Pemain tidak dapat menyelesaikan objective.	Simpan state puzzle, item, pintu, dan objective secara konsisten.

23. Instruksi untuk AI Coding Agent
Gunakan dokumen GDD versi 5.0 ini sebagai sumber spesifikasi utama. Periksa struktur project yang sudah ada sebelum mengubah file. Kerjakan secara bertahap mengikuti roadmap 14 hari, dimulai dari setup dan greybox. Jangan menghapus fitur yang sudah berfungsi tanpa alasan dan persetujuan.
•	Implementasikan satu milestone pada satu waktu dan jelaskan file yang dibuat atau diubah.
•	Setelah setiap milestone, berikan cara menjalankan dan menguji hasilnya.
•	Jangan menambahkan fitur di luar GDD tanpa persetujuan.
•	Jika fitur terlalu kompleks untuk MVP, sederhanakan implementasinya tetapi pertahankan perilaku yang ditentukan.
•	Pastikan kode TypeScript terbaca, modular, dan memiliki pemisahan antara game loop, world, systems, dan UI.
•	Prioritaskan stabilitas, navigasi hantu, puzzle yang dapat diselesaikan, dan alur permainan lengkap.
24. Keputusan Desain yang Dikunci
Elemen	Keputusan final v5.0
Puzzle	Puzzle baru berbasis beberapa petunjuk; solusi final tetap 8714.
Ending	Identitas dan motif penculik terungkap sepenuhnya.
AI hantu	Freeroam melalui area rumah yang terbuka, mengikuti navigasi yang valid.
Checkpoint	Dua titik: Bedroom (CP1) dan Storage Room (CP2).
Objective	Fuse di Living Room dan Master Key di Storage Room.
Pintu keluar	Wajib memasang Fuse dan menggunakan Master Key.
Durasi	10–20 menit.
Gaya visual	Semi-realistis yang dioptimalkan untuk browser.

Akhir dokumen — THE LAST NIGHT GDD v5.0
