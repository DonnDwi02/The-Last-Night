# Audit Play Mode — orientasi MC dan gameplay

14 Desember 2026 · GLB aktif `The_Last_Night_Mansion (1).glb` · [Roadmap](ROADMAP.md)

## Penyebab kemiringan

MC memakai kamera perspektif first-person dan capsule vertikal. Tidak ditemukan mesh tubuh, rig atau animator pemain aktif. Senter adalah anak kamera. Player dan collision memakai +Y sebagai atas. Lantai sel berada di sekitar y = −4,5 dan tinggi mata awal 1,65. Tidak ada rotasi permukaan yang diwariskan kamera.

**Reproduksi Chromium** — tunda respons GLB, aktifkan kontrol, kirim gerakan mouse (−550, −180), lanjutkan load, lalu gerakkan mouse dan tekan W. Sebelum perbaikan, kontrol menulis quaternion dengan urutan YXZ tetapi kamera mengekspor XYZ. Spawn hanya mengganti rotation.y. Komponen vertikal sumbu kanan kamera mencapai −0,438 saat spawn dan −0,437 sambil berjalan. Pitch tersimpan sekitar −2,447 radian melewati batas validasi sehingga Save tidak terbentuk. Spawn tanpa gerakan awal tidak selalu memperlihatkan masalah ini.

| Kondisi | Sebelum | Sesudah |
|---|---|---|
| Spawn | ![Miring](screenshots/upright/beforeSpawn.jpg) | ![Tegak](screenshots/upright/afterSpawn.jpg) |
| Bergerak | ![Miring saat W](screenshots/upright/beforeWalk.jpg) | ![Tegak saat W](screenshots/upright/afterWalk.jpg) |

Setelah perbaikan, komponen vertikal sumbu kanan 0, komponen vertikal sumbu atas 1 saat spawn. Setelah W, z berubah dari −3,55 ke −3,25. [Load pada halaman sama](screenshots/upright/afterLoad.jpg) memulihkan posisi dan arah. Gambar canvas 480 × 300 diambil lewat build QA instrumentasi sementara, frame manual dan pointer lock simulasi agar input selama load dapat diulang.

## Audit dan perubahan

| Area | Temuan dan tindakan |
|---|---|
| Kamera dan kontrol | `src/game/Player.ts`, `Controls.ts`, `src/core/Game.ts` memakai YXZ untuk yaw, pitch dan roll nol. Spawn, Load dan checkpoint memakai setView. Batas pandangan 0,01 radian dari kutub. WASD mengikuti yaw. Lepas pointer lock membersihkan tombol gerak. Filter lompatan awal cursor ke origin setelah klik. |
| Fisika dan environment | Capsule, gravitasi dan kecepatan tetap. Probe tambahan tangga lama hanya menguji mesh anak tangga terkait. Sebelumnya seluruh permukaan GLB diraycast lagi dan hasilnya dibuang. Jika mata jatuh lebih dari dua unit di bawah lantai terendah, Game mengembalikan MC ke checkpoint tanpa mengurangi nyawa. Ini perlindungan terakhir, celah geometri tetap perlu ditelusuri. |
| Ghost dan persembunyian | `src/systems/GhostAI.ts` sebelumnya mengejar koordinat mata setelah waypoint terakhir dan masih bisa menangkap selama sisa CHASE saat pemain tersembunyi. Target gerak kini memakai kaki sesuai kondisi berdiri atau jongkok. Penglihatan tetap mengarah ke mata. Saat tersembunyi, deteksi sprint dan penangkapan dinonaktifkan. |
| Interaksi dan UI | `src/ui/InteractionPrompt.ts` menampilkan perintah keluar selama bersembunyi, menghindari penulisan DOM jika prompt sama. Game melewati raycast interaksi saat bersembunyi. `src/style.css` memungkinkan scroll keypad pada viewport pendek. |
| Pencahayaan dan trigger | `src/world/MansionAtmosphere.ts` mengurangi intensitas bertahap di batas delapan lampu terdekat berdasarkan jarak lampu kesembilan. Tetap ada enam zona, kabut dan shadow directional. Senter tidak memakai dynamic shadow. Tidak mengubah GLB, posisi item atau syarat Escape. |
| Audio | `src/systems/Ambience.ts` menambahkan suara gerendel singkat saat sel terbuka. Game merespons visibilitychange agar dengung diredam meski browser menghentikan frame tab latar. Kualitas dengar dan perpindahan tab belum diuji manual. |

## Uji loop game normal

Chromium headless menjalankan requestAnimationFrame dan WebGL pada build QA. Klik canvas Playwright memakai pointer lock browser. Tombol dan delta mouse dikirim melalui event DOM. Tidak ada teleport atau penghentian Ghost dalam uji sel → koridor. Pada percobaan awal klik terlalu cepat setelah keypad sempat tidak mengunci mouse. Pengulangan menunggu event unlock sebelum klik dan lock sebelum bergerak.

- Spawn menghadap Bedroom Door (ID lama untuk pintu sel). E membuka keypad. 1234 menampilkan Incorrect Code. 8714 membuka sel. AudioContext running.
- W + Shift dari z = −3,55 mencapai z = 0,2005 di koridor. Sesudah menoleh dan menekan C tinggi mata berubah dari −2,83 ke −3,43 lalu kembali. Roll dan komponen vertikal sumbu kanan tetap 0.
- Sampel renderer menunjukkan 92 draw calls saat spawn dan 71 di koridor. Ini dua frame pada perangkat uji, belum menjadi tolok ukur FPS produksi.
- Regresi di `tests/StairTraversal.test.mjs`, `tests/GameplayBlockerRegression.test.mjs` dan `tests/Prison.test.mjs` mencakup sudut ekstrem, gerak, pointer capture, Ghost, hiding dan peredupan lampu. Tes rute GLB menggunakan capsule dengan waypoint otomatis sampai gerbang. Perjalanan browser penuh sampai Escape tetap UNKNOWN.

## Uji tambahan dengan bantuan

Kamera diposisikan di titik keluar masing-masing persembunyian. Raycast ke Bedroom Wardrobe, Hallway Cabinet dan Storage Cover berhasil memicu masuk. E mengembalikan MC ke tiga posisi keluar dengan sumbu kanan horizontal dalam toleransi 10⁻¹⁵. Pemanggilan handler tangkapan dan simulasi jatuh ke y = −15 menghasilkan sumbu kanan horizontal dan sumbu atas sejajar +Y. Pengujian ini tidak mengukur kemampuan menghindari Ghost secara manual.

## Yang perlu diverifikasi berikutnya

1. Dari profil baru gerakkan mouse sebelum model muncul, ulangi tanpa gerakan, periksa pandangan lurus. Tes klik cepat dan klik setelah keypad hilang. Coba Save, reload halaman dan Load sambil melihat ke atas serta ke samping.
2. Lanjutkan dari simpang B1 ke halaman, L1, L2 dan kembali. Uji B2, railing, batas halaman, collision furniture dan akses gerbang dari samping. Periksa keterbacaan saat flicker tanpa senter.
3. Uji chase, stun, tangkapan dan semua tempat persembunyian dengan kontrol biasa. Ghost masih berbasis waypoint tanpa collision penuh. Periksa efek suara dan performa di perangkat demo.
4. Ulangi dua perjalanan Escape sesuai TASK 24, salah satunya memakai reload. Mapping item masih menunggu persetujuan artist dan Director. Demo belum disahkan.

## Validasi akhir

`npm run build` lulus dengan peringatan chunk JavaScript 682,53 kB. `npm test` lulus 9 berkas tanpa kegagalan. `git diff --check` lulus. Mock kontrol lama tidak mendukung event unlock. Tes kini memakai PointerLockControls Three.js dan EventTarget. Uji loop normal dilakukan sebelum penyesuaian urutan registrasi listener untuk EventTarget. Uji ulang terkontrol memakai build terakhir.
