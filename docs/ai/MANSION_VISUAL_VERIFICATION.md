# Mansion Visual Verification

Tanggal: 2026-12-13  
Status: **visual verification browser tidak berhasil**. Laporan menggabungkan pemeriksaan source, GLB/preview yang sudah ada, dan pemeriksaan server HTTP. Tidak ada redesign atau perubahan gameplay.

## 1. Metode pemeriksaan

- Membaca AGENTS.md, HANDOFF.md, INTERIOR_REDESIGN_PLAN.md, EXTERIOR_ASSET_AND_CONTRACT_AUDIT.md, DEVELOPMENT_STATUS.md, serta GDD/floor plan dan audit Mansion sebelumnya.
- Memeriksa runtime loader, builder interior, Scene, Game, Collision, Player dan Puzzle untuk mengaitkan temuan visual yang diduga dengan geometri serta integrasi sebenarnya.
- Memeriksa ketersediaan Chromium/Chrome/Firefox, Playwright/Puppeteer dan browser/screenshot tools. Tidak ditemukan executable, package automation, atau tool browser lokal.
- Menjalankan Vite secara lokal. Port 5173 sudah terpakai, sehingga Vite memilih 5174. Request ke halaman dan GLB berhasil dengan HTTP 200; GLB tersaji dengan Content-Length 14,730,708 byte.
- Server lokal hanya membuktikan file halaman dan GLB dapat disajikan. Tidak ada browser yang membuka halaman, tidak ada renderer yang ditampilkan, dan tidak ada gameplay walkthrough.
- Preview statis exterior yang sudah ada di repository: public/assets/models/files/preview_The_Last_Night_Mansion_HD.png. Ini bukan screenshot dari game dan hanya memberi konteks fasad.
- Tidak menjalankan build atau test: tidak ada perubahan source/configuration/gameplay yang perlu diverifikasi.

## 2. Screenshot dan bukti yang diperoleh

### Bukti yang tersedia

1. Server Vite menyajikan halaman dengan HTTP 200.
2. Endpoint GLB aktif menyajikan HTTP 200, Content-Type model/gltf-binary, Content-Length 14,730,708.
3. Preview exterior statis tersedia pada public/assets/models/files/preview_The_Last_Night_Mansion_HD.png.
4. Bukti struktur, posisi dan flags geometri dari source dirangkum di bawah. Ini bukti konfigurasi, bukan bukti hasil render.

### Screenshot game

**Tidak ada screenshot game yang berhasil diambil atau disimpan.** Preview PNG di atas sudah ada sebelum TASK 09 dan bukan hasil capture browser. Tidak ada visual test yang dilakukan; karena itu tidak ada klaim tentang bagaimana scene benar-benar terlihat.

## 3. Temuan per lantai

Label status:

- **Terbukti dari source/geometri**: hal tersebut memang dibangun atau dikonfigurasi demikian.
- **Risiko visual, belum terkonfirmasi**: source memberi alasan untuk memeriksa, tetapi tampilannya belum dilihat.
- **UNKNOWN**: perlu screenshot atau gameplay browser.

### Lantai 1 — Kitchen, Dining, Bathroom, Family Room, entry/exit

- **Terbukti dari source:** interior floor 1 berada pada Y=0.65. Kitchen dan Dining berada di zona belakang, Family Room di sisi depan, Bathroom dekat hall, dan tangga/hall menuju exit. Fuse Panel dibuat dekat Main Exit; Main Exit Door adalah leaf gameplay tersendiri. Perimeter entry floor memiliki bukaan untuk entrance; partisi kamar memakai openings dan frame.
- **Terbukti dari source:** Kitchen island, counter/pantry, dining table/chairs/cabinet dan sofa/coffee table dibuat sebagai box; sebagian besar box furniture masuk collision. Side cabinet Family Room secara hitungan footprint mencapai x=−5.06, melewati perimeter runtime x=−4.85 sebesar sekitar 0.21 m. Ini membuktikan batas box keluar dari room bounds, bukan bahwa tampak menembus dinding dalam render.
- **Risiko visual:** meja/kursi Dining dan island Kitchen mungkin membuat aisle sempit; belum diuji dengan player di browser. Posisi Fuse Panel di area entry perlu terlihat dan dapat didekati.
- **UNKNOWN:** apakah entrance GLB dan Main Exit Door runtime sejajar; apakah perimeter runtime menutupi bukaan/glass fasad; apakah pencahayannya cukup untuk membedakan Kitchen, dining dan hall.

### Lantai 2 — Bedroom A/B/C, Bathroom, Study, hallway

- **Terbukti dari source:** lantai berada pada Y=3.10. Bedroom A adalah start/CP1 dengan keypad, Note, Photograph, Calendar, Flashlight dan Stun Device di area kamar. Doorway Bedroom A menuju hall nominalnya 1.24 m; desk hasil Task 04 tetap collision-enabled dan test Octree terdahulu berhasil melintasi doorway terbuka.
- **Terbukti dari source:** Bedroom B/C, bathroom dan Study dibangun dari furniture box dan room openings. Per-bedroom helper generik dipakai dengan variasi terbatas. Dresser Bedroom B mencapai z=−6.06 di luar declared rear bound −5.85; dresser Bedroom C mencapai x=5.06 di luar declared x=4.85.
- **Risiko visual:** dresser yang melewati bounds dapat menembus exterior shell. Bedroom C/Guest Room dan Study/Work Room belum memiliki nama alias yang disahkan.
- **UNKNOWN:** tampilan meja Bedroom A setelah dipindah, interaksi clue/keypad lewat UI, clearance kursi/meja, serta kualitas lighting dan pembacaan pintu/jendela.

### Lantai 3 — Living Room, Master Bedroom, Storage, Bedroom D/E, hallway

- **Terbukti dari source:** lantai berada pada Y=5.55. Fuse berada di Living Room. Master Key dan checkpoint bounds berada di Storage. Storage Cover adalah hiding spot dan Storage memiliki doorway ke floor 3 hall.
- **Terbukti dari source:** side cabinet Living Room mencapai x=−5.01 sementara perimeter runtime x=−4.85. Di Storage, footprint work table dan Storage Cover body overlap kira-kira pada x=[−2.30,−2.025], z=[−0.91,−0.48]. Ini overlap geometri box source; apakah objek terlihat saling menembus atau collider menghalangi interaksi belum dilihat.
- **Risiko visual:** rak, meja, hiding cover, Master Key dan checkpoint bisa berdesakan. Master Bedroom adalah nama source; alias Primary Bedroom belum diputuskan.
- **UNKNOWN:** apakah Fuse/Key cukup terlihat, apakah hiding exit bebas dari furniture, dan apakah Storage terasa dapat dinavigasi dengan capsule normal.

### Lantai 4 — rooftop terrace/landing

- **Terbukti dari source:** level terrace berada di Y=8.0; rooftop dibuat terbuka tanpa ceiling runtime. Ada sofa, tea table, bench, planter, parapet sekitar 0.82 m serta satu assembly rooftop stair guard.
- **Risiko visual:** loader memotong roof GLB di roofline Y=8.84 dan runtime menambah parapet/terrace. Apakah potongan, parapet, guard dan batas exterior bertemu rapi belum diperiksa dalam render. Tangga punya discrete tread boxes dan rail tidak masuk Octree; traversal visual/gameplay tetap UNKNOWN menurut STAIRCASE_AUDIT.md.
- **UNKNOWN:** floating/clipping furniture, tinggi parapet yang terbaca dari eye level, jalur landing, celah jatuh, sky/fog dan kualitas cahaya rooftop.

## 4. Masalah visual terkonfirmasi dari konstruksi source

Ini konfirmasi struktur geometri yang dibuat program, bukan konfirmasi tampilan hasil render:

1. **Window glow runtime bukan bukaan jendela.** Perimeter builder menambah dinding solid pada sisi dan belakang, dan upper-floor front wall juga solid; panel kaca/glow dibuat di depan wall. Artinya geometri runtime tidak membentuk aperture jendela pada dinding tersebut. GLB mempunyai mesh jendela exterior, sehingga risiko terlihat tertutup dari interior nyata, tetapi hasil akhir belum diamati.
2. **Beberapa footprint furniture melewati room/perimeter bounds.** Contoh terukur: side cabinet Family Room, Living Room, dresser Bedroom B/C, serta beberapa dresser bedroom lain yang tercatat pada INTERIOR_REDESIGN_PLAN.md. Hasil render menembus shell belum terkonfirmasi.
3. **Storage Cover body dan work table saling overlap pada footprint.** Coordinate boxes berpotongan; bentuk visual akhir dan efek collision belum dilihat.
4. **Mayoritas akses ruangan bukan pintu berdaun.** Helper membangun openings 1.24 m dan frame; hanya Bedroom Door dan Main Exit Door merupakan leaf gameplay di builder aktif. Pengguna dapat sulit membedakan doorway terbuka dari pintu yang dapat dipakai, tetapi masalah keterbacaan visual belum terkonfirmasi.
5. **Lighting per-room tidak dirancang pada builder aktif.** Satu PointLight per lantai ditambah lighting global; tidak ada standard fixture khusus tiap kamar pada builder ini. Ini mengkonfirmasi konfigurasi, bukan tingkat luminance. Klaim “terlalu gelap” masih harus dinilai melalui screenshot game.

## 5. Belum dapat diverifikasi secara visual atau gameplay

- Hubungan shell dan interior pada kondisi render, termasuk apakah dinding runtime menembus/menutup mesh GLB.
- Pintu dan jendela terlihat berbeda dan posisi bukaan cocok dengan fasad.
- Furniture terlihat tertata, skala manusia terasa wajar, dan tak ada prop floating.
- Cukup terang untuk mengenali room shapes, petunjuk, doorways dan tangga dengan/ tanpa flashlight.
- Tiap tangga/landing terbaca dan pemain dapat menyeberang antar lantai tanpa tersangkut, jatuh atau menembus floor.
- Fuse, Master Key, Fuse Panel, keypad dan hiding spots dapat ditemukan serta diinteraksikan saat bergerak normal.
- Story floor source GLB dan runtime floor Y cocok secara visual. Candidate embedded floors [0.62,3.54,5.56,7.76] berbeda dari runtime [0.65,3.1,5.55,8.0], tetapi source floor disembunyikan oleh active loader path.
- Roof cut, side/rear wing, shell material, lighting, browser performance dan load-to-play time.
- Browser screenshot capture tidak tersedia pada lingkungan ini; file screenshot game tidak dibuat.

## 6. Prioritas

### P0 — blocker sebelum pemain dapat memahami/memainkan route

**Tidak ada P0 visual/gameplay yang dapat dikonfirmasi tanpa render dan walkthrough.** Ini bukan pernyataan bahwa scene bebas blocker; status visual playability tetap UNKNOWN.

### P1 — prioritas tinggi untuk visual verification berikutnya

1. Verifikasi bukaan jendela: source runtime membangun wall solid di belakang glow panels; pastikan dari dalam game apakah jendela GLB masih terbaca atau tertutup.
2. Periksa shell/interior alignment pada front entry, kedua sisi, rear wing dan rooftop cut. Bounds menunjukkan footprint dekat, tetapi tidak menguji surface seams.
3. Periksa overlaps/furniture bounds di Storage, Family/Living Room, Bedroom B/C dan jalur doorway.
4. Jalankan walkthrough tiga flight tangga dan landing. Belum ada bukti browser bahwa rute visual/fisik berfungsi.
5. Ukur keterbacaan hallway, keypad/clues, item dan stairs pada lighting aktif; jangan menyimpulkan kegelapan dari satu light count.

### P2 — penyempurnaan setelah P1 divalidasi

1. Evaluasi variasi furniture bedroom agar room identities terbaca dan prop placement terasa disengaja.
2. Tingkatkan visual language yang membedakan leaf door, open doorway dan window aperture.
3. Fine-tune practical lighting/warna ruang dan rooftop atmosphere setelah readability baseline tercapai.

## 7. Screenshot manual yang perlu diambil

Jalankan game dari repository:

1. Di terminal: npm run dev.
2. Buka alamat Vite yang tercetak pada terminal di browser desktop; tunggu sampai Mansion muncul. Screenshot setelah menutup menu/prompt yang menutupi scene.
3. Simpan screenshot ke folder docs/ai/screenshots/task09/ (buat folder bila belum ada). Jangan crop sehingga titik sambungan shell/dinding hilang; sertakan nama lantai dan arah kamera.

Capture minimum:

| Nama file yang disarankan | Posisi/arah capture | Yang dicek |
| --- | --- | --- |
| 01-exterior-front.png | Di halaman, hadap facade utama. | GLB, entry, langkah, skala dan posisi shell. |
| 02-exterior-side-rear.png | Di halaman samping dan belakang. | Rear wing seams, jendela sisi, ukuran dan batas shell. |
| 03-floor1-hall.png | Dari entry melihat hall, tangga, pintu dan akses ruangan. | Navigasi, Fuse Panel/Main Exit, keterbacaan pintu. |
| 04-floor1-kitchen-dining.png | Satu view dari pintu Kitchen dan satu dari Dining. | Furniture aisle, chair/table overlaps, lampu dan room identity. |
| 05-floor2-bedroomA.png | Dari spawn dan dari doorway setelah pintu dibuka. | Desk placement, clues, keypad, bed/dresser, doorway clearance. |
| 06-floor2-hall-study-bedrooms.png | Berdiri di hall menghadap setiap akses; satu view Study. | Door/window distinction, furniture bounds, wayfinding. |
| 07-floor3-living-storage.png | Dari hall, lalu di dalam Living Room dan Storage. | Fuse/Key visibility, shelving/table/cover overlap, entry route. |
| 08-floor3-bedroom-master.png | Dari hall dan area bed. | Dresser/bed bounds, room proportions, window placement. |
| 09-stairs-landings.png | Untuk setiap flight: view dari bawah, tengah, atas, dan landing di kedua sisi. | Tread continuity, headroom, railing, alignment ke floor/hall. |
| 10-floor4-rooftop.png | Dari stair arrival ke terrace dan arah parapet. | Roof cut, guard/parapet, furniture clearance, exterior seam. |
| 11-lighting-flashlight-off-on.png | Frame sama di Bedroom A, hall/stair, Living Room, Storage; pasangan flashlight off/on. | Room shape readability, door/item visibility, hotspot/black crush. |

Jika ada clipping/float, sertakan screenshot dekat dan screenshot konteks. Jika akses satu lantai memerlukan gameplay, catat checkpoint/route dan apakah player benar-benar mencapainya; jangan substitusi screenshot GLB preview untuk view interior.

## 8. Rekomendasi urutan redesign interior

Keputusan Game Director yang berlaku untuk tahap berikutnya:

- Storage floor 3 bebas dijangkau melalui tangga dan hall.
- Kitchen floor 1 adalah area eksplorasi/cerita, bukan syarat membuka atau mengakses Storage.
- Pertahankan progression yang ada: keypad Bedroom Door; Fuse dipasang pada Fuse Panel; Main Exit tetap memerlukan Fuse terpasang dan Master Key. Jangan menambah Kitchen gate.

Urutan kerja setelah hasil audit visual disetujui:

1. Lengkapi screenshot browser per lantai dan catat seams/clearances tanpa mengubah scene.
2. Putuskan acuan shell exterior dan ukur door/window/story-line terhadap koordinat interior runtime.
3. Perbaiki blockout structure/apertures dan akses hallway/stairs terlebih dahulu; regression-test jalur dan kontrak object names.
4. Atur ulang furniture dengan footprints dan collider yang sama; verifikasi setiap pintu, item, hiding exit dan route player.
5. Implementasikan lighting pass per kategori ruang dan ukur readability/performance.
6. Jalankan ulang gameplay progression serta visual walkthrough sebelum redesign dinyatakan selesai.

Belum ada redesign yang dilakukan pada TASK 09. Jangan lanjut implementasi sebelum Game Director menyetujui hasil audit visual dan screenshot browser.

## 9. Keputusan Kitchen → Storage terbaru

TASK 09 memberi keputusan eksplisit: Storage tetap bebas diakses dari tangga dan hall; Kitchen adalah area eksplorasi/cerita; Kitchen bukan prerequisite Storage; progression gameplay yang sudah ada dipertahankan. Ini menyelesaikan ambiguitas desain yang dicatat pada audit kontrak. Tidak ada perubahan source atau gate dilakukan.

## Status akhir

- Visual verification browser: **TIDAK BERHASIL** — browser/automation tidak tersedia.
- Server/asset serving lokal: **TERVERIFIKASI** lewat HTTP 200 untuk halaman dan GLB.
- Screenshot game tersimpan: **TIDAK**. Hanya preview exterior statis yang sudah ada di repository.
- Source/gameplay/asset diubah: **TIDAK**.
- Build/test: tidak dijalankan karena tidak ada perubahan source.
- Pekerjaan berikutnya: ambil screenshot manual sesuai tabel, lalu review sebelum menyetujui tahap redesign.
