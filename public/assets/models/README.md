# Aset mansion

Model yang digunakan runtime ialah `files/The_Last_Night_Mansion (1).glb`, ditetapkan di `src/world/MansionModelLoader.ts`. Aset aktif berisi area B1/B2, halaman, dan mansion L1/L2. Game menambahkan adaptasi runtime untuk collision, tangga, pencahayaan, serta interaksi.

Untuk memperkecil unduhan, tekstur warna dasar dikonversi ke JPEG, semua tekstur dibatasi maksimal 1024 piksel pada sisi terpanjang dengan Lanczos3, dan buffer geometri dikompresi secara lossless dengan `EXT_meshopt_compression`. KTX2 belum dipakai karena `toktx` tidak tersedia; pengecilan tekstur mengurangi ukuran unduhan dan memori tekstur. Kompresi lossless menjaga batas collision dan jalur navigasi; decoder Meshopt diaktifkan oleh loader game. Ekstensi pencahayaan glTF tetap dipertahankan. Model berubah dari 51.101.808 byte di Git HEAD menjadi 22.387.704 byte. Build lulus dan 156/156 test lulus pada 19 Desember 2026; validasi GLB tidak melaporkan error atau warning.

Gambar preview menu menggunakan `files/preview_The_Last_Night_Mansion_HD.webp` (18.240 byte; sebelumnya PNG 424.907 byte). Arsip Blender pengembangan tidak disertakan di `public` karena tidak digunakan runtime.
