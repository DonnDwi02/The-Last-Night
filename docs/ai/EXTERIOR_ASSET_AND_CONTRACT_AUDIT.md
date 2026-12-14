# Exterior Asset & Gameplay Contract Audit

Tanggal: 2026-12-13  
Status: audit source, dokumentasi, dan parsing metadata GLB selesai; tidak ada implementasi redesign. Source, GLB, dan fitur gameplay tidak diubah.

## Ringkasan

GLB yang benar-benar dimuat runtime terkonfirmasi oleh konstanta MANSION_MODEL_URL pada src/world/MansionModelLoader.ts: /assets/models/files/The_Last_Night_Mansion_HD.glb, dengan file repository public/assets/models/files/The_Last_Night_Mansion_HD.glb. Ukurannya 14,730,708 byte. Model aktif, tetapi loader mengidentifikasinya sebagai exterior-only karena named floor meshes yang dibutuhkan cabang interior authored tidak ditemukan. Interior playable dibangun runtime.

Parsing metadata glTF menunjukkan root scene dan geometri utama memakai koordinat baked dengan transform node mesh identity. Root glTF translation (0,0,0), rotation identity, scale (1,1,1). Transform non-identity yang ditemukan ada pada lighting/group seperti WindowGlow dan Moonlight. Runtime menerapkan shell scale 10/8.24 ≈ 1.2136, translation Z sekitar +2.626, memotong entry/roof, dan menambahkan rear wing sampai Z dunia −6.

Setelah adaptasi tersebut, perimeter runtime dan shell luar secara kasar memang dirancang saling cocok: perimeter dalam aktif sekitar 9.88×11.88 m termasuk tebal dinding; rear wing/shell luar sekitar 10×11.88 m. Ini bukti kecocokan footprint berdasarkan hitungan transform, bukan bukti visual bahwa dinding, bukaan, jendela dan lantai sejajar. Candidate elevasi lantai yang masih tertanam dalam mesh interior GLB adalah Y [0.62, 3.54, 5.56, 7.76]; lantai runtime aktif [0.65, 3.10, 5.55, 8.0]. Selisih terbesar sekitar 0.44 m pada lantai 2 dan 0.24 m pada lantai 4. Loader menyembunyikan mesh lantai source tersebut, jadi angka ini adalah pembanding metadata, bukan permukaan aktif.

Kontrak inti gameplay sebagian besar konsisten: Bedroom A keypad membuka Bedroom Door; Fuse dipasang di panel; Main Exit memerlukan Fuse terpasang dan Master Key. Kontradiksi Kitchen→Storage tetap ada. GDD menyebut Storage diakses melalui Kitchen, sedangkan runtime memberi Storage opening ke hall lantai 3 dan Kitchen berada di lantai 1; perpindahan antar lantai memakai tangga/hall. Floor plan mendokumentasikan perubahan routing vertikal ini, tetapi source tidak mengunci urutan atau adjacency Kitchen→Storage.

Tidak ada browser/gameplay walkthrough pada audit ini. Kecocokan shell-interior visual tetap UNKNOWN. Build/test tidak dijalankan karena hanya dokumentasi yang dibuat.

## 1. Identitas GLB aktif

| Item | Hasil |
| --- | --- |
| URL runtime | /assets/models/files/The_Last_Night_Mansion_HD.glb |
| File repository | public/assets/models/files/The_Last_Night_Mansion_HD.glb |
| Ukuran | 14,730,708 byte (14.73 MB desimal) |
| Aktif | CONFIRMED — Scene.loadPartnerModel meneruskan MANSION_MODEL_URL ke MansionModelLoader.load |
| Format | glTF binary 2.0; asset.version 2.0 |
| Generator metadata | Claude procedural HD rebuild (numpy) |
| Copyright metadata | Rebuilt from The_Last_Night_Mansion.glb |
| Struktur | 68 nodes, 58 meshes, 24 materials, 40 textures/images, 290 accessors; satu root scene The_Last_Night_Mansion |
| Asset pengganti | Tidak ditemukan GLB mansion lain di public/assets. Apakah ini versi terbaru yang dimaksud pengguna atau ada pengganti di luar repository: UNKNOWN |

Root transform glTF identity. Vertex mesh sudah berada dalam koordinat model; tidak ditemukan node mesh ber-transform non-identity. Beberapa lighting nodes memiliki transform, antara lain rotasi Moonlight dan translasi WindowGlow/PorchLantern. Tidak ada metadata pivot authoring; root origin dapat dipastikan (0,0,0), tetapi maksud pivot artist tidak diketahui.

Scene-wide bounding box seluruh GLB termasuk yard/tree/fence/props:

- Minimum (-8.027, -0.210, -5.000)
- Maximum (7.400, 14.550, 5.000)
- Ukuran sekitar 15.427 × 14.760 × 10.000 m

Ini bukan ukuran mansion saja. Geometri badan bangunan yang dapat dikenali dari mesh Walls/Windows/Roof/Entrance berada kira-kira X ±4.35, Y 0.39–14.55 (chimney/roof memperluas tinggi), Z −4.05 sampai 4.60 termasuk porch. Side siding utama sendiri kira-kira X ±4.06, Y 0.5–9.85, Z −3.1 sampai 2.678. Yard dan pohon memperluas scene-wide bounds.

## 2. Pengukuran shell dan perkiraan lantai

### Transform integrasi

Pada exterior-only branch di MansionModelLoader.load:

- Scale uniform s=10/8.24 ≈ 1.213592.
- Translation Z shell = 6 − 2.78*s ≈ +2.626.
- openFrontEntry mengedit triangles menurut nama mesh dan threshold centroid lokal.
- openRoofForTerrace(root, 8.84) menyembunyikan mesh Roof dan memotong geometri Walls di atas Y 8.84.
- addRearWing memperpanjang shell sampai Z dunia −6.
- buildMansionInterior memakai inverse X/Z scale supaya runtime interior tetap dalam unit koordinat dunia; root interior juga membatalkan translation Z shell.

### Perimeter

- Runtime internal bounds X [-4.85,4.85], Z [-5.85,5.85]; perimeter wall centers ±4.87 dan ±5.87, tebal 0.14 m.
- Rear wing side walls memiliki centers lokal X ±4.04, lebar 0.16 m; setelah scale menjadi centers sekitar ±4.90, outer edges sekitar ±5.00. Runtime side walls outer edge sekitar ±4.94.
- Sisi depan facade siding lokal sekitar Z 2.6775 menjadi Z dunia sekitar 5.875. Runtime front wall center Z=5.87.
- Rear wall rear wing diposisikan pada Z dunia −6.0; runtime rear wall center Z=−5.87.

Hitungan tersebut menunjukkan batas luar dengan footprint runtime berjarak hanya beberapa sentimeter pada sisi/front/back tertentu dan tampak sengaja dipasangkan ke ukuran 10×12 m. Kedekatan bounds tidak membuktikan mesh tidak berimpit atau menembus; perlu triangle/render inspection.

### Lantai

GLB berisi mesh Interior_MAT_Floor_DustyPlanks dengan permukaan horizontal candidate pada Y sekitar [0.62, 3.54, 5.56, 7.76], dihitung dari triangle positions/accessors. Mesh ini tidak memenuhi nama floor meshes yang dicari loader. Cabang exterior-only menyembunyikan authored floor tersebut dan membangun lantai baru.

| Tingkat | Candidate floor source GLB | Lantai runtime aktif | Selisih runtime − source |
| --- | ---: | ---: | ---: |
| 1 | 0.62 | 0.65 | +0.03 m |
| 2 | 3.54 | 3.10 | −0.44 m |
| 3 | 5.56 | 5.55 | −0.01 m |
| 4 / terrace level | 7.76 | 8.00 | +0.24 m |

Selisih ini bukan bukti collision mismatch karena source floor disembunyikan. Namun source interior embedded dan runtime plan bukan geometri identik. Metadata candidate floor juga bukan bukti intended finished-floor elevation; korelasi dengan facade story bands/windows perlu inspeksi visual.

### Pintu, jendela, tangga, jumlah lantai

- Preview statis menunjukkan mansion bertingkat, beberapa deret jendela, roof/chimney, entrance, dan fence. Itu bukan walkthrough interior.
- Mesh Windows berkelompok menurut material dengan rentang gabungan kira-kira Y 1.37–9.445. Bounds gabungan tidak memberi posisi/dimensi bukaan per jendela; ukuran bersih, sill/head height dan status aperture fisik satu per satu UNKNOWN dari bounds ini.
- Node WindowGlow_01 sampai _07 adalah lighting/group nodes, bukan ukuran langsung bukaan; loader menyembunyikan light bernama WindowGlow/Moonlight.
- Entrance geometry bounds gabungan kira-kira X ±1.125, Y 0.39–3.0, Z −4.05..4.6 termasuk porch/steps. Main Exit Door interaktif runtime dibuat terpisah di (0,0.65,5.7); kecocokan leaf terhadap model door eksterior perlu render check.
- Playable stairs aktif dibuat runtime, bukan hasil traversal dari GLB; lihat docs/ai/STAIRCASE_AUDIT.md.
- Exterior preview memberi indikasi empat level berjendela, tetapi jumlah lantai yang dapat dilalui tidak berasal dari metadata facade. Runtime menetapkan empat elevasi. Jumlah lantai interior shell yang benar-benar dapat dipakai: tidak ada pada asset; runtime mempunyai empat lantai.

## 3. Kecocokan shell dengan runtime interior

### Terbukti dari angka

- Loader scaling dan rear wing menargetkan footprint sekitar 10×12 m.
- Inverse scale pada runtime interior mencegah geometri interior ikut melebar.
- Runtime floor footprint 9.7×11.7 m dan outer wall thickness berada dekat perimeter shell setelah adaptasi.
- Cuts entry/roof dan rear wing merupakan adaptasi spesifik GLB, bukan sekadar penggunaan asset default.

### Belum terverifikasi / risiko

- Candidate source floor heights berbeda dari runtime; hubungan story bands/jendela dengan lantai runtime belum diperiksa.
- Runtime perimeter walls dapat berimpit/tumpang tindih tipis dengan siding karena bounds dekat. Belum ada triangle-intersection check.
- Runtime upper-floor walls adalah solid dengan glow panels; GLB mempunyai geometri jendela. Ada risiko jendela tertutup dari sisi dalam oleh runtime walls, tetapi appearance final memerlukan scene render.
- Geometry cuts bergantung pada mesh names dan centroid-coordinate thresholds; export ulang dapat membuat cuts gagal atau memotong bagian yang salah.
- AABB mesh floor source meliputi beberapa bidang sekaligus, tidak dapat dipakai untuk menyimpulkan tiap slab atau collision aktif.
- Metadata generator menyebut rebuilt from model lain; filename dan metadata saja tidak membuktikan bahwa asset ini latest/final.

Kesimpulan: footprint horizontal dan offset shell tampak sengaja dipasangkan secara numerik. Floor height correspondence, wall/window alignment, dan visual integration tetap UNKNOWN sebelum scene browser diperiksa. Jangan menyatakan fit penuh hanya dari nama file atau bounding box.

## 4. Verifikasi nama ruangan

| Pasangan istilah | Bukti | Status |
| --- | --- | --- |
| Study / Work Room | Study terdapat di source dan floor plan lantai 2. Work Room tidak ditemukan sebagai nama room pada source/GDD yang diperiksa. | Study CONFIRMED; ekuivalensi Work Room CANDIDATE dan perlu keputusan desain. |
| Bedroom C / Guest Room | Bedroom C dibuat runtime dan ada di floor plan. Guest Room literal tidak ditemukan pada source/floor plan/GDD. | Bedroom C CONFIRMED; ekuivalensi Guest Room CANDIDATE. |
| Master Bedroom / Primary Bedroom | Master Bedroom ada di source/floor plan lantai 3. Primary Bedroom literal tidak ditemukan. | Master Bedroom CONFIRMED; alias Primary Bedroom CANDIDATE. |
| Family Room / Living Room | Ground floor family room dibuat di lantai 1 dan Living Room terpisah di lantai 3; GDD/floor plan juga memisahkannya. | Dua ruang terpisah CONFIRMED; bukan alias. |

## 5. Gameplay contract

| Kontrak | Bukti source aktif | Status |
| --- | --- | --- |
| Bedroom spawn / CP1 | playerSpawnPosition (-3.55,4.75,-2.65) pada floor 2; checkpoint bedroom berupa clone. Game memakai spawn setelah model load dan checkpoint awal bernama Bedroom. | Lokasi source CONFIRMED; runtime visual/collider spawn belum dites pada TASK 08. |
| Keypad / Bedroom Door | Door pada (-1.25,3.10,-3.35), locked=true; Keypad pada (-1.13,4.45,-3.35). PuzzleSystem menerima 8714. Jawaban benar menyembunyikan leaf, melepas collision, dan mengaktifkan ghost. | Nama, code dan callback CONFIRMED. |
| Note / Photograph / Calendar | Tiga node dibuat di Bedroom A; IDs note, photograph, calendar; clue menyebut tahun 1987 dan tanggal 14. Game mendaftarkannya lewat nama. | IDs, isi, lokasi CONFIRMED. Persistensi lintas reload/session UNKNOWN. |
| Flashlight / Stun Device | Object berada di area Bedroom A; pickup ditemukan Game dari nama exact. Flashlight toggle F; Stun Device diberi 3 charge dan dipakai Q. | Lokasi/interaksi runtime CONFIRMED. GDD menyerahkan lokasi stun pada balancing, sehingga lokasi ini keputusan source saat ini, bukan ketentuan GDD. |
| Fuse | Object di Living Room floor 3, center (-3.7,y3+0.92,-2.2); pickup masuk inventory. | Lokasi runtime CONFIRMED dan cocok GDD. Reachability belum gameplay-tested. |
| Master Key / CP2 | Key di Storage floor 3, center (-2.45,y3+0.98,-0.75). Checkpoint (-2.85,7.20,0.55) aktif saat player masuk room bounds Storage. | Lokasi runtime CONFIRMED dan cocok GDD. Trigger bounds belum diuji browser. |
| Hiding spots | Bedroom Wardrobe, Hallway Cabinet, Storage Cover; builder menyimpan hidePosition dan hideExitPosition. Game memindahkan camera saat masuk/keluar dan membatasi movement saat bersembunyi. | Nama/perilaku source CONFIRMED; collision clearance exit vectors belum diuji. |
| Fuse Panel | Dekat Main Exit di (1.15,1.70,5.47). Interaksi hanya memasang Fuse jika inventory memilikinya. | Gate Fuse CONFIRMED; state fuseInstalled bersifat in-memory. |
| Main Exit Door | Leaf pada (0,0.65,5.7). Interaksi memerlukan fuseInstalled dan inventory berisi Master Key; keduanya benar menghapus leaf/collision dan menampilkan victory. | Kedua syarat wajib CONFIRMED dan sesuai GDD. |
| Inventory dan respawn | Pickup ditambahkan ke inventory. handlePlayerCaught mengembalikan player ke checkpoint tanpa menghapus inventory, fuseInstalled atau PuzzleSystem state pada alur tersebut. | Retensi in-memory pada respawn CONFIRMED dari source; persistensi reload UNKNOWN. |

Urutan aktual:

1. Masukkan code 8714, unlock Bedroom Door, aktifkan ghost.
2. Kumpulkan Fuse dan Master Key setelah lokasinya dapat dicapai; source tidak membatasi urutan pickup.
3. Fuse Panel membutuhkan Fuse dan mengaktifkan fuseInstalled.
4. Main Exit menang hanya jika fuseInstalled true dan Master Key ada.
5. Checkpoint mulai di Bedroom dan berpindah ke Storage saat bounds Storage dimasuki; saat caught, progres in-memory dipertahankan.

## 6. Kontradiksi GDD/runtime

### Kitchen → Storage

- GDD adjacency menyebut Kitchen terhubung ke Hallway dan Storage, Storage diakses melalui Kitchen. Urutan objective juga meminta akses Storage melalui Kitchen.
- docs/mansion-floor-plan.md secara eksplisit mendokumentasikan adaptasi: Kitchen floor 1, Storage floor 3, Storage dicapai dari hall floor 3 setelah eksplorasi Kitchen floor 1.
- Runtime builder menaruh Kitchen di floor 1, Storage di floor 3, dan Storage doorway langsung ke hall floor 3. Tidak ada connector/pintu langsung atau flag yang memaksa kunjungan Kitchen. Antar-lantai hanya melalui tangga dan halls.
- Game tidak mengecek Kitchen pernah dikunjungi sebelum Master Key boleh diambil.

Status: GDD adjacency/sequence berbeda dari topology runtime. Floor plan mendokumentasikan reinterpretasi vertikal, tetapi persetujuan perubahan requirement perlu konfirmasi pemilik desain. Source tidak memaksa urutan. Audit ini tidak menambah gate atau mengubah progression.

### Kontrak desain lain

- GDD menyebut enam area inti; runtime menambah bedroom, bathroom, Study dan rooftop.
- GDD menyerahkan lokasi Stun Device pada balancing; runtime menaruhnya di Bedroom A.
- GDD menyebut hiding area lemari Bedroom, titik Hallway dan rak/penutup Storage; runtime memiliki tiga interactables bernama Bedroom Wardrobe, Hallway Cabinet, Storage Cover.
- GDD mensyaratkan ghost mengikuti jalur valid dan tidak teleport. GhostAI memakai waypoint graph terpisah; kepatuhan aktual perlu audit/gameplay test.

## 7. Risiko jika redesign dimulai sekarang

1. Elevasi kandidat GLB vs runtime selisih sampai 0.44 m; jendela/story bands bisa tidak sinkron.
2. Shell alignment sekarang bergantung pada scaling, rear wing dan cuts khusus. Penggantian GLB dapat membatalkan semua asumsi tersebut.
3. Solid runtime wall di balik glow panels berisiko menutup jendela shell dan menghasilkan dinding ganda.
4. Kitchen→Storage sequence ambigu. Perubahan opening tanpa keputusan sequence dapat mengubah cara objective ditemukan.
5. Game mencari object berdasarkan exact name/regex; rename saat redesign dapat menghilangkan interaction, pickup, door, panel atau hiding prompt.
6. Loader cuts memakai mesh names dan centroid local coordinates; re-export dengan origin/bounds berbeda dapat memotong bagian yang salah.
7. Test saat ini tidak menutup semua interaction chain, shell alignment, atau stair traversal; build hijau tidak cukup untuk sign-off layout.

## 8. Rekomendasi langkah berikutnya

1. Konfirmasi apakah GLB aktif ini shell yang dipertahankan atau ada pengganti; metadata menyebut rebuilt dari The_Last_Night_Mansion.glb, tetapi filename bukan bukti versi terbaru.
2. Jalankan browser scene dan capture pandangan exterior/interior untuk mengesahkan front/rear alignment, upper windows, runtime walls, roof cut dan floor levels. Belum ada browser run untuk audit ini.
3. Putuskan apakah Kitchen→Storage berarti sequence cerita atau adjacency wajib; konfirmasi apakah routing vertikal yang dicatat floor plan merupakan versi desain yang disetujui.
4. Sahkan nama Work Room/Study, Guest Room/Bedroom C, Primary/Master Bedroom. Pertahankan object/room IDs teknis sampai pemanggilannya dipetakan.
5. Setelah keputusan terdokumentasi, buat blockout berskala dan clear player route sebelum perubahan furniture/lighting.

## Ringkasan akhir

### File/dokumen diperiksa

- AGENTS.md, docs/ai/HANDOFF.md, docs/ai/DEVELOPMENT_STATUS.md
- docs/ai/INTERIOR_REDESIGN_PLAN.md, docs/ai/MANSION_AUDIT.md, docs/ai/STAIRCASE_AUDIT.md
- docs/gdd.md, docs/mansion-floor-plan.md, public/assets/models/README.md
- src/world/MansionModelLoader.ts, src/world/MansionInteriorBuilder.ts, src/world/Scene.ts
- src/core/Game.ts, src/systems/Puzzle.ts, src/systems/Collision.ts, src/game/Player.ts
- public/assets/models/files/The_Last_Night_Mansion_HD.glb dan preview PNG (preview untuk exterior saja)

### Metode

- Telusuri URL loader, branch exteriorOnly, transforms dan geometry edits.
- Parse GLB header, JSON chunk, nodes, meshes, accessors, transforms, counts, POSITION accessors dan horizontal triangle elevations secara lokal read-only dengan Node.js/Three.js. Asset tidak ditulis ulang.
- Bandingkan transformed shell bounds dengan runtime constants; telusuri callback interaksi, room/object names, checkpoint, respawn, dan exit gates.
- Bandingkan source dengan GDD, floor plan, README model, mansion audit dan staircase audit.

### Temuan

GLB aktif terkonfirmasi dan terukur. Horizontal footprint shell/runtime tampak sengaja dipasangkan, tetapi lantai candidate embedded berbeda dari level runtime. GDD Kitchen→Storage adjacency tidak ditegakkan source; floor plan mendokumentasikan perubahan menjadi routing vertikal. Nama alias room memerlukan keputusan. Gameplay object IDs/gates inti dapat dipetakan.

### Keterbatasan

Tidak ada inspeksi browser atau gameplay walkthrough. Bounds tidak menentukan bukaan tiap jendela. Floor source disembunyikan pada active branch dan belum tentu menjadi authority elevasi. Bounds proximity bukan bukti triangle overlap. Status latest/final GLB di luar repository UNKNOWN.

### Status pekerjaan

TASK 08 audit dokumentasi SELESAI. Tidak ada source, GLB, asset, furniture, pintu/jendela, ID, callback, atau gameplay progression yang diubah. Build/test tidak dijalankan karena hanya dokumen audit yang berubah. Kecocokan visual dan persetujuan desain Kitchen→Storage tetap belum terverifikasi.
