# Pengaturan dan UI · 17 Desember 2026

## Kondisi awal dan hasil

Pada 8f898f5 pengaturan langsung menulis tiga pilihan. Sensitivitas dipakai bersama dan Muat dapat mengubah preferensi kesulitan untuk permainan berikutnya. Build awal berhasil, 125/125 tes lulus. Versi A5 di 784dff1 sudah ada pada basis pengujian ulang ce2009e bersama perubahan audio dan perabot. Build basis ini berhasil, 129/129 tes lulus. Pengujian terbaru mencakup tujuh tes khusus pengaturan dan grafis, dua tes eksplorasi dan perluasan rute GLB.

## Nilai yang tersedia

| Pengaturan | Pilihan atau rentang | Bawaan |
|---|---|---|
| Kesulitan Mulai Baru | Easy, Normal, Hard | Normal |
| Peta mini, tujuan, titik bidik, petunjuk kontrol, HUD nyawa dan slot | Masing-masing aktif atau mati | Semua aktif |
| Kualitas grafis | Rendah, Sedang, Tinggi | Sedang |
| Kecerahan | 80–120% | 100% |
| Skala resolusi | 70–100% | 100% |
| Batas FPS | 30, 60, tanpa batas | Tanpa batas |
| Layar penuh | Jika didukung, melalui tindakan pengguna | Mengikuti keadaan browser |
| Volume umum | 0–100% | 100% |
| Sensitivitas mouse dan kontroler | Masing-masing 25–200% | 100% |
| Balik sumbu Y mouse dan kontroler | Terpisah | Keduanya mati |
| Zona mati stik | 5–35% | 18% |
| Teks UI | 90–120% | 100% |
| HUD | 85–115% | 100% |
| Titik bidik | 75–200% | 100% |
| Kontras tinggi dan pengurangan gerak | Masing-masing aktif atau mati | Keduanya mati |

Easy memberi 5 nyawa dan keypad tanpa batas. Normal memberi 3 nyawa dan 5 percobaan. Hard memberi 2 nyawa dan 3 percobaan. Keypad terkunci 10 detik saat batas tercapai. Jeda hanya menampilkan kesulitan sesi.

## UI, penyimpanan dan grafis

- Menu utama dan Jeda memakai SettingsMenu dengan lima tab, judul serif, warna gading, kuningan dan panel gelap. Fokus, pilihan dan nilai diberi tanda. Navigasi mendukung panah, Tab, Shift+Tab, Enter, Esc, mouse dan kontroler. Ada konfirmasi reset dan buang perubahan, bantuan kontrol serta ringkasan save yang masih bisa dimainkan.
- Pratinjau volume, sensitivitas mouse dan tampilan UI dapat dibatalkan. Terapkan menyimpan preferensi di localStorage dengan kunci the-last-night.settings. Nilai lama yang valid dipertahankan, termasuk sensitivitas sebagai nilai awal kontroler. Nilai rusak kembali ke bawaan per kolom. Jika penyimpanan ditolak, perubahan berlaku selama sesi. Kesulitan Muat dan Lanjutkan mengikuti save v1 di the-last-night.save. Perubahan saat Jeda menjaga pilihan Mulai Baru.
- Skala resolusi mengalikan rasio piksel. Rendah memakai 0,8 × min(DPR, 1), Sedang min(DPR, 1,5), Tinggi min(1,25 × DPR, 1,5). Ukuran sisi peta bayangan 512, 1024 dan 2048 piksel mengikuti batas GPU. Pada DPR 1, skala 100% dan layar 1280 × 720, target berturut-turut 1024 × 576, 1280 × 720 dan 1600 × 900. Ini hitungan resolusi. Performa GPU belum diukur.
- Eksposur ACES memakai 1,01 × kecerahan / 100. Batas FPS mengatur frekuensi render. Perubahan grafis berlaku setelah Terapkan. Fullscreen mengikuti browser secara langsung. Pengurangan gerakan mengurangi animasi UI dan meniadakan goyangan kamera saat tertangkap. Zoom dan transisi tetap ada.
- B3 menyediakan Ambience.setVolume untuk volume umum. Kanal musik, efek, lingkungan, UI dan dialog menunggu API terpisah. Tipe AudioSettings disiapkan. Pemetaan ulang tombol dan opsi kedipan belum tersedia. Lihat [integrasi](MECHANICS_INTEGRATION.md).

## Verifikasi dan batas

Build TypeScript dan Vite berhasil. JS 804,69 kB, gzip 221,35 kB. Peringatan ukuran chunk di atas 500 kB. npm.cmd test lulus 138/138, tidak ada gagal atau dilewati. MechanicsSettings dan MechanicsGraphics memakai simulasi DOM, kontroler, fullscreen dan renderer. Resize diuji pada 1280 × 720, 1366 × 768, 1600 × 900, 1920 × 1080 dan 1920 × 1200 dengan DPR 1,25.

Chrome pada tahap awal memperlihatkan menu, pengaturan Permainan, Grafis, Audio, masuk layar penuh dan kembali dengan Esc. Tangkapan jendela 1268 × 794 dan layar penuh 1280 × 800. Pada revisi eksplorasi, Chrome memperlihatkan Mulai Baru, Sel B1, Jeda, Simpan melalui klik, reload, ringkasan Sel B1 Normal 3 nyawa dan Lanjutkan lewat Enter. Percobaan cepat panah bawah dan Enter tidak menunjukkan konfirmasi simpan sehingga perlu diuji lagi dengan fokus yang dipastikan. Hover dan fokus dapat menyorot dua tombol berbeda.

Sesi Computer Use dihentikan pengguna sebelum pemeriksaan akhir tab Kontrol, Aksesibilitas, konfirmasi dan minimap hasil revisi. Tangkapan ditinjau saat sesi, tanpa berkas screenshot di repo. Console, seluruh kombinasi ukuran dan skala Windows, kontroler fisik, keluaran suara dan performa GPU masih perlu QA. A6 dapat dimulai dengan pengukuran tersebut.
