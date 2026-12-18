# Integrasi mekanik sesudah A4

Acuan lokal mekanik/game di aae54b0. Kontrak GameplayEvents A1 tetap. Gunakan listener sekali per Game dan lepaskan saat modul dilepas. Jangan mengandalkan HUD sudah diperbarui ketika event sinkron diterima.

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
