# Kontrak integrasi A1

Setiap instance Game memiliki satu `game.events` dari `src/core/GameplayEvents.ts`.
Integrator memasang listener setelah membuat Game dan sebelum memanggil start.
Modul partner menerima GameplayEvents sebagai argumen, tanpa mengimpor Game.

```ts
import type { GameplayEvents } from './core/GameplayEvents';

function observe(events: GameplayEvents) {
  return events.subscribe(event => {
    if (event.type === 'enemy' && event.state === 'CHASE') {
      console.log('Pengejaran', event.enemy);
    }
  });
}

// Di titik integrasi setelah new Game(...)
const unsubscribe = observe(game.events);
// Saat modul dilepas
unsubscribe();
```

| type | Data | Pemicu |
| --- | --- | --- |
| pickup, drop | item, position {x,y,z} | Barang diambil atau dijatuhkan. Pickup juga mencakup gantungan kunci. Koordinat dunia dalam meter. |
| keypad | result | Hasil submit dari UI berupa correct, incorrect, invalid, locked atau solved. |
| caught | lives | Setelah pengurangan nyawa, sebelum respawn atau Game Over. |
| checkpoint | checkpoint, saved | Aktivasi storage di L2. saved menandakan keberhasilan autosave. |
| difficulty | difficulty | Perubahan efektif easy, normal atau hard melalui pengaturan atau Muat. |
| enemy | enemy, state | Callback perubahan status child atau husband. CHASE berarti mengejar. Lacak kedua musuh secara terpisah. |
| ending | ending | Tampilan escape atau gameOver, termasuk jika memulihkan kondisi terminal. |

Pengiriman sinkron dan tanpa riwayat. Listener menerima pemberitahuan, tidak membatalkan aksi.
Gunakan data event karena HUD dan status lain dapat diperbarui sesudah callback.
Game.stop membersihkan listener. Lepas langganan saat mengganti modul dan hentikan audio atau animasi milik modul sendiri.
Gunakan listener singkat. Tangani kegagalan tugas asinkron di modul pemiliknya.

Game masih memanggil AI, audio dan ending yang ada. Hindari menggandakan suara pintu, aktivasi musuh atau pemicu kemenangan.
Untuk menambah event atau mengubah titik pemasangan, koordinasikan dengan pemilik Game.ts.
