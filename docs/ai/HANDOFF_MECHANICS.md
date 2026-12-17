# Mekanik · 17 Desember 2026

Tahap A1 dikerjakan di mekanik/game pada e69d77d. Status pengembangan ada di docs/ai/DEVELOPMENT_STATUS.md.

- Save v1 mendapat droppedItems opsional, berisi posisi dunia barang yang sedang jatuh. Posisi diperiksa setelah collision pintu dipulihkan. Koordinat di luar batas format ditolak. Jika lantai, ruang berdiri, layout atau akses kunci arsip tidak sesuai, barang kembali ke posisi awal. Save lama tetap dibaca.
- HUD dan panel sekring memberi petunjuk lantai serta koordinat sekring jatuh. Zona Kunci Utama tetap memakai perkiraan posisi.
- Easy tidak dapat dipilih saat keypad terkunci. Normal dan Hard mempertahankan sisa waktu. Durasi aman Muat dan respawn mengikuti profil AI.
- Aktivasi titik L2 menyimpan ke slot v1 yang sama setelah pemeriksaan progres dan validasi data. B1 merupakan titik awal. Muat membandingkan data tersimpan dengan keadaan sekarang kecuali waktu simpan. Batal mempertahankan jeda.
- build lulus dengan peringatan 760,58 kB. 82 tes lulus, termasuk 40 tes di GameplayPause dan SaveLoadRegression. Belum ada playthrough langsung untuk A1.
- Sinkronisasi lokal PR #40 dan #41 selesai di 2f2f1bb. Build dan 83 tes lulus termasuk tes crosshair. Uji posisi barang di tangga, dekat pintu bergerak, arsip dan setelah reload browser. Pemeriksaan lantai dan kapsul lokal belum membuktikan rute dari setiap titik mansion.
