# The Last Night — Arsip, atmosfer dan rute Escape

15 Desember 2026 · [Roadmap](ROADMAP.md)

GLB aktif `public/assets/models/files/The_Last_Night_Mansion (1).glb` tetap asli. SHA-256 `73874fc51cb55dccf164d450e75c5226cc9206df9bccffdef4dc543870fda40d`. Posisi di bawah memakai koordinat dunia Three.js.

## Perubahan dan hasil audit

| Area | Keputusan dan bukti |
|---|---|
| B2 dan B1 | Satu akses turun yang ditemukan ialah D4_Stair. Loader mengecualikan cabang B2 dan lampu bawah tanah terkait. Penutup solid x 3,6–7,6 dan z 1,5–5,2 memiliki permukaan di y −4,5. Tes mengecek permukaan di tengah. Posisi save di bawah batas lantai kembali ke checkpoint. Tangga menuju halaman dipertahankan. |
| Sel | Bagian belakang keypad kini menyentuh daun pintu. Tiga clue dan kode 8714 tetap aktif. Senter mengarah ke titik 4 m di depan kamera, jangkauan 16 m. Model dikecilkan bersama jaraknya ke kamera agar muat dalam radius 24 cm. Near plane 5,5 cm. Bayangan dinamis senter tetap mati untuk menghemat biaya GPU. |
| L1 | Loker bergeser ke sisi barat foyer di x −4,62 dan z 4,36, dengan titik keluar x −3,52. Catatan penjaga dekat pintu depan mengarahkan pemain ke kursi merah dan arsip. Fuse Panel tetap dekat pintu depan. |
| L2 | Master Key di dudukan kursi merah landing membuka dua pintu arsip dari luar. Pemain bisa keluar dari dalam meski memakai save lama. Fuse terletak di peti x 14,226 dan z 3,55. Kunci tidak dikonsumsi. Gerbang tetap membutuhkan kunci dan Fuse terpasang. |
| Pintu | 25 pintu ruangan berputar 90° selama 0,58 detik. Setiap daun punya Octree sendiri, termasuk saat terbuka. Bila menyentuh pemain, animasi berbalik. Pintu sel dan gerbang mempertahankan mekanisme satu kali. Dalam uji Chromium pertama, daun arsip terbuka menangkap bidikan ke Fuse. Engsel dipindah ke sisi seberang. Arah engsel juga disesuaikan untuk ruang mandi dan jalur timur L1 berdasarkan batas objek GLB. |
| HUD dan Save | Empat slot sesuai urutan pickup. 1–4 memilih slot, F dan Q langsung memilih alat saat dipakai. Kunci dan Fuse otomatis digunakan lewat E pada target. Fuse terpasang tetap ditandai di hotbar. Save menyimpan indeks aktif dan kondisi stabil pintu. Save tanpa indeks memakai slot pertama. |
| Ghost | Jarak ke pemain memperhitungkan selisih lantai. Dalam jarak 10 m dengung makin kuat dan cepat. Saat ancaman melampaui ambang, lampu terdekat meredup dan tiga ketukan dipicu dengan jeda antarperingatan 2,5–6 detik. Stun, sembunyi, masa aman respawn dan ending meredam sinyal. Maksimal delapan lampu lokal aktif. |
| Halaman | Preview baru berasal dari kamera dokumentasi di (−6, 5, 31) menghadap mansion pada scene WebGL yang sama. Layar muat memakai gambar ini. Tes mencakup jalur halaman, sampel perimeter dan tiga titik lebar gerbang. |

## Bukti Play Mode

Chromium headless dengan Playwright, WebGL 960 × 576. Bundle Vite sementara membuka referensi Game untuk QA. Input keyboard sintetis, pointer lock simulasi, arah kamera dibantu dan langkah waktu 1/30 detik. Frame perantara tidak digambar. Screenshot berasal dari render aktual dan HUD browser. Tidak ada teleport, pemberian item atau penonaktifan Ghost dalam rute Escape. Pengujian posisi khusus terpisah dari rute.

| Tampilan | Bukti |
|---|---|
| Preview dan sel | [Loading](screenshots/archive/loading.png) · [Spawn](screenshots/archive/spawn.png) |
| Senter dan hotbar | [Keypad disinari](screenshots/archive/torch.png) · [Kursi merah](screenshots/archive/key.png) |
| Akses arsip | [Pintu sedang berayun](screenshots/archive/hinge.png) · [Bidikan Fuse](screenshots/archive/fuse.png) |
| Akhir permainan | [Empat slot dan gerbang](screenshots/archive/gate.png) · [Escape](screenshots/archive/escape.png) |

## Pengujian manual berikutnya

1. Jalankan `npm run dev`, mulai New Game dan klik canvas untuk mengaktifkan audio. Uji F sebelum dan sesudah pickup. Periksa slot kosong, ikon dan tombol angka saat keypad terbuka.
2. Periksa tiga clue, coba kode salah lalu 8714. Berjalan melewati simpang B1, naik ke halaman dan masuk foyer. Periksa catatan penjaga, sembunyi di loker barat, keluar dan bergerak.
3. Naik ke L2. Coba kedua pintu arsip sebelum mengambil Master Key. Ambil kunci, kembali melalui ruang kerja timur, uji gerak pintu saat berdiri di lintasannya dan ambil Fuse.
4. Save, muat ulang halaman dan Load. Pastikan slot, pintu dan checkpoint benar. Uji pengejaran, Q dan persembunyian. Pasang Fuse di L1 lalu gunakan E pada gerbang ujung jalan.

## Verifikasi dan batas hasil

- Chromium menyelesaikan rute dari sel hingga Escape dengan tiga nyawa. Run langsung dan run yang memutar ke arsip sebelum mengambil kunci sama-sama mencapai ending. Percobaan awal tanpa kunci ditolak di pintu dari ruang kerja. Pintu ruang kerja diuji buka, tutup dan buka kembali. Save dan Load dalam halaman yang sama memulihkan empat item, slot keempat dan pintu arsip terbuka. Gerbang menampilkan YOU ESCAPED.
- Dua peringatan tercatat selama perjalanan dengan puncak sinyal sekitar 0,62 dari 1. AudioContext berstatus running. Kualitas ketukan dan keseimbangan volume belum dinilai dengan telinga. Satu sesi Chromium tertutup saat capture bersamaan dengan suite tes. Penyebab UNKNOWN. Pengulangan dengan lebih sedikit capture berhasil.
- `tests/Prison.test.mjs` memuat GLB asli. Tes mencakup capsule dari spawn, bidikan clue dan item dengan pintu arsip aktif, sampel perimeter, gerbang, kedua sisi 25 ambang tertutup dan terbuka, penolakan kontak saat berayun, serta konektivitas hall pada grid 25 cm. Grid bukan rekaman perjalanan manual. Tes lainnya mencakup kontrol slot, validasi save, senter dan progres lama.
- Screenshot diambil dalam beberapa run selama perbaikan. Tampilan kunci, engsel, Fuse dan gerbang mendahului penyesuaian akhir jarak model senter dan asal sorot. Preview memakai kamera dokumentasi tanpa HUD. Pengambilan screenshot layar muat menahan permintaan GLB sementara.
- Masih UNKNOWN untuk clipping setiap dekorasi kecil, gerak menyusuri semua dinding dan tepi railing, kedua arah ayunan dengan semua sudut pendekatan, akses alternatif arsip lewat pintu utara dalam Play Mode, serta pengejaran Ghost di ruang samping. Ghost memakai waypoint, tanpa jaminan collision setara capsule pemain. Uji ulang reload lintas sesi pada build ini dan ukur FPS perangkat sasaran. Belum ada persetujuan rilis.
- Run terakhir sesudah penyesuaian sorot kembali mencapai Escape dengan tiga nyawa. Setelah ending, tes terpisah menggunakan snapshot sebelum Escape dengan posisi B2 sintetis. Pemain dipulihkan ke CP2. Kamera kemudian ditempatkan di depan loker L1, berhasil masuk dan keluar dengan E lalu berjalan 0,6 m. Posisi loker pada tes ini disiapkan secara langsung. Screenshot keypad dengan senter berasal dari run terakhir.
- Build produksi lulus dengan peringatan ukuran bundle utama 696,46 kB sebelum gzip. Satu proses tes berakhir dengan kode 143 sebelum hasil StairTraversal. Pengulangan terpisah `npm test` lulus 9 dari 9 file dalam 45,43 detik, tanpa kegagalan atau skip. `git diff --check` bersih.
