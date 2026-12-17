# B1 · Audit navigasi kedua musuh

Basis: feat/enemy-ghost, fast-forward e30b635 → 389880d (PR #42 dan #43). Acuan runtime adalah mansion dan model karakter GLB yang dimuat oleh MansionModelLoader, bukan denah empat lantai lama. Tidak ada pergantian model, perubahan difficulty, audio, struktur mansion, nyawa atau cooldown pemain.

## Transisi dan temuan

| Status | Temuan dan perilaku setelah audit |
| --- | --- |
| PATROL | Child mengikuti graf penjara; Husband menjaga L2, L1 dan halaman. Node yang gagal dicapai selama patroli dikesampingkan 10 detik, bukan langsung dipilih kembali seusai RETURN. Jika semua tetangga terhalang, tunggu sebentar dan coba lagi. |
| INVESTIGATE | Langkah lari, pintu dan barang jatuh mengarahkan AI ke sumber yang didengar, bukan posisi kamera terkini. Saringan mempertimbangkan jarak, beda tinggi, wilayah dan difficulty. Tiba → SEARCH; jalur buntu → RETURN. |
| CHASE | Penglihatan mempertimbangkan jarak, kerucut depan (dengan toleransi jarak dekat), penghalang collision dan mesh. Dulu slit lemari memungkinkan pemain hidden terdeteksi dari dekat. Sekarang hidden tidak memberikan sampel posisi; saat masuk dalam pengejaran, AI hanya menuju posisi terakhir yang terlihat. Suara tidak mengganti pengejaran. |
| SEARCH | Dulu hanya berputar di satu titik; kini memeriksa titik sekitar satu meter dari posisi terakhir jika ada lantai dan ruang capsule. Target terlihat kembali → CHASE. Durasi pencarian berakhir atau jalur buntu → RETURN. Keluar wilayah tidak lagi melewati fase kehilangan target. |
| RETURN | Kembali melalui graf; pilih tetangga patroli yang tidak diblokir. Jika jalur kembali pun buntu, coba cabang patroli lokal tanpa memindahkan root secara instan. |
| STUN | Sebelumnya hanya timer tersembunyi dan status bisa tetap CHASE. Kini ada notifikasi STUN, tanpa gerakan atau serangan. Setelah pulih, cari berdasarkan bukti sebelum stun atau kembali ke rute. Penglihatan normal diperlukan untuk mengejar kembali. Jangkauan 2,2 m dan LOS tetap berlaku. |

## Navigasi, biaya dan restart

- GuardPath tetap menguji permukaan jalan serta capsule pada setiap sublangkah (maksimum 0,075 m), termasuk sudut, tangga, bordes dan daun pintu dinamis. Rentang tinggi sampel membatasi gerak ke wilayah musuh.
- A* lokal per musuh dibatasi 850 ekspansi per permintaan; saat update, maksimal 48 ekspansi per batch. Posisi tujuan yang berubah tidak menghapus jeda percobaan. Langkah hasil pencarian tetap dicek terhadap collision terkini sebelum diambil.
- Selain gagal melangkah berturut-turut, AI memeriksa perpindahan bersih untuk mendeteksi gerakan bolak-balik kecil. Pemulihan tidak mematikan collision atau melakukan teleport.
- restartPatrol memilih waypoint dengan sampel permukaan yang valid, menjauhi checkpoint yang diketahui serta posisi mata opsional/terakhir. Ini reposisi pada restart, bukan cara memulihkan musuh yang tersangkut saat bermain.

## Bukti pengujian dan batasnya

[Prison.test.mjs](../../tests/Prison.test.mjs) memakai model dan collision runtime. Pada Normal masing-masing musuh berjalan 4.800 update × 0,05 detik (240 detik). Child mencapai seluruh 18 waypoint, ujung timur dan kembali ke sel tanpa menutup jalur gerbang. Husband mencapai seluruh 19 waypoint, menuruni dan menaiki tangga, mencapai halaman melewati z=24 dan kembali ke L2 pada detik ke-90. Setiap tick menguji clearance capsule dan batas perpindahan. Batas perpindahan memeriksa diskontinuitas posisi, bukan penilaian animasi dari kamera.

Regresi tambahan meliputi pintu tertutup/terbuka pada navigator yang sama, investigasi buntu yang kembali ke patroli, LOS pintu, stun dan pemulihan, pemain tersembunyi, pencarian dan deteksi ulang, drop di dunia melalui bus A1, serta prioritas pengejaran pada Easy/Normal/Hard. [GuardNavigation.test.mjs](../../tests/GuardNavigation.test.mjs) menguji batas kerja per frame di depan dinding buatan; ini bukan pengganti simulasi GLB.

**Sekat ruang kerja/arsip L2:** probe gerak MC dari kedua sisi, berdiri (1,65 m) dan jongkok (1,05 m), tidak mereproduksi tembus pada bidang x=5,2 dan x=13 di samping ambang (z −0,75 sampai 5,75), maupun sekat melintang z=−1 di kedua ruang. Jarak antarprobe 0,125 m; titik awal yang sudah terhalang tidak dihitung. Regresi diagonal kusen dan konektivitas arsip terkunci tetap digunakan. Tidak ditambahkan collider dugaan dalam konstruktor AI: collision MC harus tetap benar saat kedua AI belum aktif. Jika tembus masih terjadi, catat koordinat dunia awal/akhir, arah, postur dan status pintu untuk pemilik collision/mansion. Penyebab laporan asli belum terkonfirmasi.

**Integrasi dan verifikasi tersisa:** listener drop siap dan diuji dengan kedua instance AI, tetapi belum terpasang di Game. Lihat [PARTNER_INTEGRATION.md](PARTNER_INTEGRATION.md). Belum ada pengukuran FPS perangkat target atau penilaian visual browser atas kaki/animasi. Pengujian headless bukan sertifikasi semua sudut atau semua konfigurasi pintu. Balancing B2 dapat menggunakan hasil simulasi ini; validasi pengalaman bermain memerlukan integrasi listener dan playtest.

### Pemeriksaan lanjutan B1

- Aktivasi berulang dulu dapat melaporkan PATROL saat timer STUN masih berjalan. Aktivasi AI yang sudah aktif sekarang tidak mengubah statusnya; uji stun juga memanggil activate sebelum memeriksa posisi dan pemulihan.
- A* bertahap sebelumnya dianggap macet ketika belum selesai menghitung. Watchdog sekarang hanya menghitung waktu percobaan gerak, bukan frame saat planner masih bekerja. Pada interval 0,1 detik di depan pintu ruang kerja yang tertutup, planner mendapat lebih dari 1,2 detik waktu simulasi dan investigasi tetap berakhir saat tidak ada jalur.
- Uji tambahan memakai Player.update, bukan hanya probe capsule: mendekati sekat secara serong selama dua detik per percobaan, pintu ruang kerja/arsip terbuka, kedua sisi, berdiri berlari dan jongkok. Delapan percobaan menahan MC di sisi semula. Ini tidak menutup kemungkinan bug pada lintasan lain; tidak ada perubahan collider MC.

### Respawn terlihat dan pemeriksaan geometri independen

Dari koridor penjara (mata pemain di −14, −2,83, 0), waypoint pertama berjarak lebih dari enam meter tetapi terlihat lurus di depan pemain. restartPatrol kini mengutamakan waypoint aman yang tertutup dari posisi mata jika tersedia. Regresi memeriksa LOS sebelum dan sesudah pemilihan; jarak aman serta collision tetap disaring lebih dahulu. Jika semua kandidat aman terlihat, pemilihan kembali memakai kandidat aman pertama. Game tidak perlu mengubah pemanggilan lama.

Sweep tambahan memulai ray dari titik yang dapat ditempati MC dan menggunakan mesh visual L2_Architecture serta L2_East sebagai pembanding, bukan daftar collider. Pada grid 0,4 m, empat arah mendatar dan tinggi ray 5,8 m, ada 196 pendekatan yang mengenai muka geometri. Tidak ada capsule berdiri yang lolos lebih dari toleransi 0,15 m di belakang muka tersebut. Angka ini adalah jumlah pendekatan, bukan jumlah dinding unik. Regresi disimpan di Prison.test.mjs. Lintasan yang dilaporkan pemain masih perlu dicocokkan, terutama jika tidak berawal di lantai atau melibatkan interaksi.
