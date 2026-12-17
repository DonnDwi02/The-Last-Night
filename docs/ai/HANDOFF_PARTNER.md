# Partner · 17 Desember 2026

Fondasi A1 lokal tersedia di src/core/GameplayEvents.ts dan docs/ai/INTEGRATION_CONTRACT.md.
Pastikan keduanya tersedia di branch kerja sebelum mengandalkannya. Belum ada publikasi A1 dari sesi ini.

Untuk B1, periksa navigasi dan transisi status di GhostAI.ts serta GuardPath.ts.
Gunakan callback AI yang sudah ada. Game meneruskan status kedua musuh melalui event enemy.
Catat kebutuhan integrasi Game.ts dan usulan API di docs/ai/PARTNER_INTEGRATION.md bila diperlukan.
Untuk audio, pertahankan jalur volume umum dan hindari pemutaran ganda.

Build dan 83 tes lulus pada basis lokal A1 setelah integrasi PR #40 dan #41. Tampilan crosshair di browser, audio perangkat asli dan perjalanan penuh belum diverifikasi.
Catat perubahan partner, pengujian serta masalah tersisa di sini.
