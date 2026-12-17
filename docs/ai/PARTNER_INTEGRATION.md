# Integrasi B1 untuk pemilik mekanik

Sesudah kedua AI dimasukkan ke daftar musuh, pasang listener satu kali per instance Game:

```ts
import { bindGuardSounds } from '../systems/GuardSounds';

// Sesudah this.enemies.push(child, husband):
const lepasSuara = bindGuardSounds(this.events, this.enemies);
```

Panggil `lepasSuara()` jika mengganti listener atau daftar AI. Penghentian Game sudah membersihkan bus. Listener hanya menangani drop dan tidak menghasilkan audio. Langkah kaki serta panggilan hearDoor lama tetap terpisah. Bila pintu penjara juga harus terdengar Child, teruskan posisi pintu kepada kedua AI, bukan hanya Husband; masing-masing menyaring wilayah dan radius.

Untuk respawn, pemanggilan lama `enemy.restartPatrol()` tetap berlaku. Jika posisi mata setelah respawn sudah diketahui, gunakan `enemy.restartPatrol(posisiMataRespawn)` agar pemilihan waypoint mempertimbangkan posisi itu, selain checkpoint mansion. Tidak mengubah nyawa atau cooldown.

Status enemy dapat bernilai STUN. Listener yang hanya membandingkan CHASE tidak perlu berubah.
