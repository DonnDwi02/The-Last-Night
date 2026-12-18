# Integrasi mekanik sesudah A5 dan revisi eksplorasi

Acuan lokal mekanik/game di ce2009e beserta perubahan eksplorasi 17 Desember 2026. Kontrak GameplayEvents A1 tetap. Gunakan listener sekali per Game dan lepaskan saat modul dilepas. Jangan mengandalkan HUD sudah diperbarui ketika event sinkron diterima.

## Titik integrasi yang perlu diuji bersama

- **B1/B2** — Panggil prepareExploration(root) sekali sesudah loader dan sebelum membangun collision di simulasi tata letak aktif. Game sudah memanggilnya. Loader dasar memuat meja penjaga beserta Kunci Basement. Alat kejut berpindah ke gudang saat prepareExploration. Ulangi patroli dengan loker gudang, rute timur sampai gerbang barat, akses Kamar 3 serta sekat baru. Periksa pengejaran saat pemain memakai kontak dari sisi ruang santai.
- **B3** — Pengaturan memakai Ambience.setVolume dalam persen untuk pratinjau, pembatalan dan penerapan. AudioSettings menyediakan bentuk kanal opsional. Sebelum menambah slider per kategori, sediakan getter nilai dan setter untuk musik, efek, ambience, UI dan dialog yang didukung. Sepakati penyimpanan tiap nilai dan uji agar pengali umum diterapkan sekali.
- **B4** — Pertahankan ID archive dan node Archive note di Kamar 3. Isi jurnal harus selalu memuat urutan kontak yang sama dengan relayOrder. Jangan menggandakan dokumen atau menghitungnya sebagai petunjuk sel. Simpan relayStep di save permainan.
- **B5** — Hubungkan dialog dan suara cutscene ke volume umum serta kanal dialog ketika tersedia. Pulihkan fokus, pointer lock dan jeda ketika film selesai atau dilewati. Jangan memutar efek kedua untuk event yang sama.
- **B6** — Kurangi gerakan berlaku pada animasi UI dan goyangan kamera saat tertangkap. Koordinasikan kilatan, efek pengejaran dan gerakan lain dengan pemilik efek. Hindari menimpa eksposur pemain saat efek berakhir.
- **A6** — Ukur waktu frame median dan persentil 95, penggunaan memori dan alokasi bayangan saat berulang kali mengganti preset di B1, teras dan L2. Uji 30/60/tanpa batas bersama AI aktif dan bandingkan waktu gameplay. Lihat [audit pengaturan](SETTINGS_UI_AUDIT.md).

## B2 · Ancaman dan Shadow Trap

- A4.1 memasang bindGuardSounds sekali di konstruktor Game. Daftar enemies yang sama diisi ketika model siap. Game.stop membersihkan event bus. Jangan pasang listener kedua pada B2. Drop yang berhasil meneruskan posisi dunia sekali per penjaga. Tes dua penerima simulasi memastikan membuka menu, Muat dan drop yang gagal tidak memicu panggilan tambahan. Tidak ada pemutaran audio baru.
- Belum ditemukan API Shadow Trap atau ThreatEvents. `Game.setStatusEffect(effect?: StatusEffect)` menerima label dan remainingSeconds opsional. StatusEffect diekspor dari src/ui/ObjectiveTracker.ts. Kosongkan dengan setStatusEffect() saat berakhir. HUD kosong sebelum ada data dan direset saat Muat.
- Pemilik efek memberi status aktual ketika berubah, termasuk sisa detik, dan menghentikan timer saat dialog terbuka. Tidak ada deteksi, damage, timer atau event baru di UI. Hindari mengirim label yang mengungkap lokasi musuh.
- Inventaris dan jurnal memakai padMenu. Simulasi berhenti saat dialog terbuka. Aksi eksplisit dari inventaris menutup panel sebelum fungsi penggunaan atau drop yang sama dipanggil. Periksa pengejaran, suara dan jebakan setelah integrasi.

## B3 · Audio

Gunakan event aktual pickup, drop dan checkpoint. Periksa saved sebelum memberi umpan balik autosave. Navigasi panel tidak menimbulkan pickup atau drop. Koordinasikan audio UI tersendiri agar tidak menggandakan panggilan Ambience yang sudah ada.

## B4 · Dokumen

Lihat [format jurnal](JOURNAL_INTEGRATION.md). Sumber teks dokumen berada di satu katalog. Jangan mengubah ID save atau hitungan tiga petunjuk.

## B5 · Cutscene dan ending

Event ending tetap memakai escape atau gameOver. Selama overlay akhir terlihat HUD disembunyikan. Sepakati pemilik pointer lock, prioritas modal, jeda timer dan pemulihan fokus sebelum menghubungkan cutscene. A4 tidak menambahkan cutscene atau ending.
