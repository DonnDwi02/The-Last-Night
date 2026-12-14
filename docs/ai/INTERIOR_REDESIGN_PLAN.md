# Master Plan Redesign Interior Mansion

Tanggal: 2026-12-13  
Status: audit source dan rencana konseptual; redesign belum diterapkan. Hanya dokumen ini dan HANDOFF yang diubah pada TASK 07.

## Ringkasan

Interior aktif dibangun oleh src/world/MansionInteriorBuilder.ts pada jalur exterior-only di src/world/MansionModelLoader.ts. Nilai geometri yang tertulis: empat level Y [0.65, 3.1, 5.55, 8.0], footprint runtime x [-4.85, 4.85], z [-5.85, 5.85], dan satu core tangga di sisi timur. Itu ukuran implementasi, bukan hasil pengukuran arsitektural atau verifikasi kesesuaian dengan fasad.

Kode membuktikan furniture berbentuk box sederhana dan banyak yang collision-enabled; bedroom memakai pola furnish generik; perimeter atas berupa dinding solid dengan panel kaca glow di depannya; mayoritas akses ruang adalah opening dengan frame; dan builder menambahkan satu point light per lantai. Kondisi visual yang disebut pengguna (furniture berantakan, terlalu gelap, eksterior lama) dicatat sebagai laporan pengguna, bukan temuan visual audit ini. Tidak ada inspeksi browser visual pada task ini.

Rencana mempertahankan empat lantai dan kontrak progression. Denah, posisi furniture, pintu/jendela, dan standar cahaya di bawah adalah usulan desain, bukan koordinat/fitur yang sudah ada. Bukaan jendela GLB telah diperiksa pada metadata grup, tetapi koordinat/ukuran bersih tiap bukaan dan alignment visual UNKNOWN karena geometri dikelompokkan dan browser scene belum diperiksa.

## Temuan aktual dan batas pengetahuan

- Jalur aktif GLB exterior-only memanggil buildMansionInterior. Asset aktif dikonfirmasi sebagai public/assets/models/files/The_Last_Night_Mansion_HD.glb (14,730,708 byte); metadata GLB menyebut rebuilt dari The_Last_Night_Mansion.glb. Apakah ini asset final/terbaru atau perlu diganti belum diputuskan. MansionModelLoader juga memiliki cabang addInterior alternatif dengan layout berbeda; implementasi perlu menargetkan branch aktif.
- Metadata shell menunjukkan root transform identity dan geometri utama baked. Loader menskalakan shell 10/8.24, menggeser Z sekitar +2.626, memotong entry/roof, dan menambah rear wing ke Z dunia −6. Hitungan bounds menunjukkan footprint horizontal shell/runtime hampir cocok, tetapi elevasi floor kandidat source [0.62,3.54,5.56,7.76] berbeda dari runtime [0.65,3.1,5.55,8]. Floor GLB disembunyikan pada active path; kesesuaian visual story/windows belum diketahui. Rincian metode dan batasan di docs/ai/EXTERIOR_ASSET_AND_CONTRACT_AUDIT.md.
- Floor 1: Kitchen, Dining Room, bathroom, Family Room, hall, exit. Floor 2: Bedroom A/B/C, bathroom, Study, hall/stair. Floor 3: Living Room, Master Bedroom, Storage, Bedroom D/E, hall. Floor 4: rooftop terrace/lounge. Nama ruang ini dibuktikan dari konstruksi runtime.
- Tiga flight tangga masing-masing 14 tread; traversal belum diverifikasi. Detail ada di docs/ai/STAIRCASE_AUDIT.md.
- Bedroom memakai satu helper generik untuk bed, mattress, headboard, nightstand, dresser, rug; gaya hanya mengubah beberapa ukuran dan menambah kursi/meja. Ini membuktikan pengulangan konstruksi, bukan bahwa tampilannya pasti buruk.
- Perimeter kiri/kanan/belakang dibuat sebagai wall solid. Di lantai atas, window glow panels berada di depan wall, bukan berupa aperture runtime. Ini adalah masalah struktur geometri terbukti; dampak tampilannya perlu inspeksi browser dan pembandingan dengan GLB.
- Opening interior nominal lebarnya 1.24 m dan banyak yang diberi jamb/lintel. Builder aktif membuat leaf gameplay untuk Bedroom Door dan Main Exit Door; sebagian besar room transitions tidak memiliki door leaf.
- addLevelLighting menambah satu PointLight per floor, intensity 4.4 dan distance 9.5 dekat hall. Ada pencahayaan global pada Scene.ts. Terang aktual, falloff, light leak, exposure, dan performa belum diukur.
- Gameplay objects aktif: keypad dan tiga clue di Bedroom A; Flashlight dan Stun Device di area Bedroom A; Fuse di Living Room floor 3; Master Key di Storage floor 3; Fuse Panel dan Main Exit di floor 1. Spawn Bedroom pada floor 2 dan checkpoint Storage pada floor 3.
- Istilah pada permintaan tidak semuanya ada sebagai room literal. Study adalah kandidat Work Room, Master Bedroom kandidat Primary Bedroom, Bedroom C kandidat Guest Room; Guest Room eksplisit tidak ditemukan. Family Room floor 1 dan Living Room floor 3 berbeda. Jangan menyamakan nama atau memindahkan fungsi sebelum mapping disahkan.
- Keputusan Game Director pada TASK 09: Storage floor 3 bebas diakses melalui tangga dan hall; Kitchen floor 1 adalah area eksplorasi/cerita dan bukan prerequisite Storage. Pertahankan progression gameplay yang ada. Ini menyelesaikan keputusan desain meski GDD lama masih menyebut adjacency Kitchen→Storage; source tidak perlu gate Kitchen.
- Belum diketahui: tampilan setiap furnitur, clipping visual, ukuran dunia nyata, kesesuaian shell, kecerahan aktual, light leaks, browser performance, traversal semua pintu/tangga, dan validitas jalur enemy setelah perubahan.

### Inventaris per ruang: konstruksi dan temuan koordinat

Koordinat berikut diambil dari argumen pemanggilan helper dan ukuran BoxGeometry pada source aktif. Footprint adalah kalkulasi axis-aligned sederhana; belum membuktikan mesh yang tampak, overlap setelah transform shell, atau capsule gagal melintas.

| Ruang aktif | Penempatan source yang diperiksa | Temuan aktual dari koordinat |
| --- | --- | --- |
| Bedroom A | Furnish center (-3.0,-4.7), style start; bed lebar 1.55 m, desk setelah TASK 04 berpusat (-2.45,-2.45); doorway di x=-1.25,z=-3.35. | Desk kini berada di dalam room bounds dan uji Octree doorway sebelumnya lulus. Dresser generik center (-1.5,-5.85), ukuran 0.82×0.42 m pada bidang lantai, melampaui batas room x=-1.25 dan z=-5.85 menurut audit runtime terdahulu. Appearance belum diuji. |
| Bedroom B | Center (2.55,-4.7), standard; bed lebar 1.55 m. | Dresser generik center (4.05,-5.85), depth 0.42 m, mencapai z=-6.06 di luar footprint z minimum -5.85. |
| Bedroom C | Center (3.15,4.75), compact; bed lebar 1.15 m. | Dresser center (4.65,3.6), width 0.82 m, mencapai x=5.06 melampaui footprint x=4.85. |
| Bedroom D | Center (-3.05,3.8), standard. | Bed berada di room area yang didefinisikan oleh partisi. Dresser center (-1.55,2.65) dengan width 0.82 m melampaui batas partisi x=-1.4 sampai x=-1.14. Ini overlap batas ruang berbasis box footprint. |
| Bedroom E | Center (3.15,4.75), compact. | Sama dengan C: dresser mencapai x=5.06 di luar footprint. D/E menggunakan posisi center X/Z yang sama pada lantai berbeda; itu bukan overlap antar-lantai, tetapi furnishing pattern identik. |
| Master Bedroom / kandidat Primary | Center (2.65,-3.8), suite; bed lebar 1.8 m, desk dan reading chair. | Satu helper yang sama memberi komposisi suite. Dresser/desk perlu diperiksa terhadap bedroom doorway dan shell; tidak ada visual check. |
| Guest Room | Tidak ditemukan pemanggilan atau room object bernama Guest Room. | Status implementasi: tidak ada room eksplisit. Bedroom C adalah kandidat pemetaan saja, belum keputusan. |
| Family Room floor 1 | Furnish center (-3.2,3.25). | Side cabinet center x=-4.75, lebar .62 m sehingga batas x=-5.06, melewati perimeter runtime x=-4.85 sebesar .21 m. |
| Living Room floor 3 | Furnish center (-3.15,-3.6); Fuse di (-3.7, y3+.92, -2.2). | Side cabinet center x=-4.7, lebar .62 m mencapai -5.01, melewati perimeter runtime .16 m. Fuse secara konsep masih dalam zona Living Room; jarak interaksi belum diuji. |
| Dining Room floor 1 | Table center (3.15,-3.85), 1.85×1.15 m; chairs around; cabinet center (4.15,-5.28), 1.4×.42 m. | Cabinet mencapai x=4.85 tepat pada batas footprint. Clearance kursi-ke-opening hall dan chair pullback belum diuji. |
| Kitchen floor 1 | Long cabinet center (-3.35,-4.8), island center (-4.42,-3.2), pantry center (-1.98,-5.15). | Island mencapai z=-1.8, batas zona yang tersirat oleh partisi kitchen. Batas/akses aisle dan kerja counter belum dites sebagai rute capsule. |
| Bathroom floor 1 dan 2 | Bath, vanity/basin, toilet dengan posisi relatif ke center yang diteruskan ke helper. | Konstruksi fixture tersedia dan collision-enabled pada mayoritas box; kualitas fixture, ruang pakai, pintu, dan clearance tidak diuji visual/gameplay. |
| Study / kandidat Work Room | Desk (-3.15,3.75), chair (-3.15,4.65), 3 bookcases di x=-4.45 dan z=2.4,3.6,4.8. | Shelf punya depth 1.35 m dengan jarak pusat z 1.2 m, sehingga footprint berdekatan overlap 0.15 m antar shelf. Bisa jadi susunan berderet yang disengaja tetapi geometri berpotensi bertumpuk; perlu inspeksi. |
| Storage Room | Shelves x=-4.35,-3.55,-2.75; work table (-2.65,-.82); Storage Cover (-1.85,-.55); Master Key (-2.45,-.75). | Cover box dan work table overlap pada footprint XY kira-kira x[-2.30,-2.025], z[-.91,-.48]. Master Key berposisi di atas area meja. Overlap cover/meja terbukti dari box bounds source dan layak ditangani dalam redesign; hide exit clearance perlu uji. |
| Rooftop Terrace | Sofa (-1.15,4.7), tea table (-1.15,3.55), bench (1.1,4.75), planters dekat tepi. | Tata posisi dan clearance landing tidak divalidasi dengan capsule. Parapet ada; handrail/plant collision flags dan risiko jatuh dibahas di audit tangga. |
| Hallway, landing, staircase | Hall bounds luas dicantumkan pada userData; tiga flight di x=3.35, tangga hall opening z=-.8 dan 3.25. | Hall tidak diberi model furnishing tersendiri selain hiding cabinet/frames. Stair traversal dan visual comfort belum diuji; detail pada STAIRCASE_AUDIT. |

Temuan footprint yang melewati batas dan overlap meja/storage cover adalah masalah geometri turunan yang terbukti pada ukuran box source, bukan bukti tampilan terlihat menembus dinding atau jalur player terblokir. Simpan daftar ini sebagai prioritas validasi blockout, bukan perintah memindahkan semua prop tanpa scene review.

## Prinsip layout

1. Pertahankan footprint dan urutan lantai sementara. Ukur GLB terbaru sebelum menetapkan dimensi final.
2. Tentukan satu jalur sirkulasi yang jelas dari hall ke setiap pintu dan stair landing. Ukur clearance memakai capsule aktual (radius 0.24 m, tinggi berdiri 1.65 m) dan gameplay test.
3. Pintu memiliki frame/leaf/handle dan bukaan sampai lantai. Jendela memiliki sill/frame/glass dan aperture di dinding. Hindari panel kaca yang ditempel pada wall solid.
4. Tata furniture berdasarkan fungsi dan akses pemakaian; samakan visual mesh dan collision proxy.
5. Terangkan pintu, tangga, jalur, serta clue/objective wajib. Pertahankan zona lebih redup untuk horror, tanpa ruangan gelap total yang menghalangi navigasi.
6. Pertimbangkan data room/furniture terstruktur agar posisi, footprint, dan collider mudah ditinjau. Ini opsi implementasi, bukan API yang sudah diputuskan.

## Denah konseptual

Orientasi memakai source saat ini: sisi entry ke z positif, stair core sisi timur/x positif. Ini zoning proposal, bukan denah konstruksi.

| Lantai | Zoning usulan | Fungsi dan jalur |
| --- | --- | --- |
| 1 — publik/service | Entry dan hall di tengah; Kitchen dan Dining di belakang; Family Room di depan; Bathroom dekat hall tetapi tidak membuka langsung ke area makan; Main Exit di ujung entry. | Dari entry dan tangga, pilihan ruang serta jalan ke exit terbaca. Jalur ke Fuse Panel dan exit harus bebas furniture. |
| 2 — private/tutorial | Bedroom A dan B di sisi belakang; Bedroom C atau Guest Room di sisi depan; Bathroom dan Work Room/Study di sisi barat; hall dan stair landing di tengah/timur. | Bedroom A tetap start, CP1, dan keypad tutorial. Sisakan ruang untuk clue viewing dan interaksi. |
| 3 — investigation | Living Room dan Primary/Master Bedroom di belakang; Storage dan Bedroom D/E di sisi lain; hall/landing di tengah. | Fuse tetap di Living Room; Master Key dan CP2 tetap di Storage. Storage bebas dicapai dari hall/tangga; Kitchen bukan prerequisite. |
| 4 — rooftop | Landing terlindungi; jalur perimeter; lounge terpisah dari jalur keluar tangga; planter sebagai landmark. | Ruang eksplorasi dan orientasi. Guard/parapet harus cocok dengan collision. |

Selesaikan mapping nama Study/Work Room, Master/Primary Bedroom, Bedroom C/Guest Room sebelum signage atau perubahan interaksi.

## Fungsi ruang dan posisi furniture utama yang diusulkan

Posisi di bawah bersifat relatif terhadap ruang. Jangan jadikan koordinat final sampai bukaan shell dan ukuran tiap room diverifikasi.

| Ruang | Furniture dan jalur usulan | Pintu/jendela/interaksi |
| --- | --- | --- |
| Bedroom A | Bed/headboard di dinding privat; nightstand di sisi yang tak menyempitkan akses; dresser menempel dinding; desk dengan ruang kursi tarik. Sisakan area berdiri untuk keypad dan melihat clue. | Pintu terlihat dari hall dan swing tidak menabrak desk. Pertahankan clue, keypad, spawn, wardrobe, flashlight. |
| Bedroom B | Bed pada dinding solid; dresser berhadapan tanpa memotong jalur dari pintu; nightstand jika cukup lebar. | Frame/handle terbaca; jendela hanya di dinding luar yang cocok dengan shell. |
| Bedroom C / Guest Room | Bed sesuai bounds; wardrobe/dresser di dinding terpanjang; kursi opsional setelah aisle dipastikan. Hindari furniture melewati perimeter. | Putuskan nama/fungsi. Jangan menutup opening. |
| Bedroom D/E | Bed, nightstand dan storage menempel dinding; jalur masuk ke sisi bed bersih. Variasikan orientasi/props untuk identitas penghuni. | Pintu dan jendela diselaraskan dengan hallway/fasad. |
| Primary/Master Bedroom | Bed utama sebagai fokus; nightstand di sisi jika ada clearance; dresser/wardrobe menempel dinding; reading chair di luar jalur. | Pertahankan interaksi/objective yang disahkan; nama final perlu konsisten. |
| Family Room floor 1 | Sofa menghadap focal point; coffee table di tengah dengan ruang lewat di sekeliling; side cabinet pada dinding. Fireplace/TV hanya jika diputuskan sebagai prop baru. | Jalur hall tidak terhalang; bukaan luar mengikuti shell. |
| Living Room floor 3 | Sofa menghadap area cerita; meja samping/rug jauh dari jalur masuk; props cerita mudah dijangkau. | Fuse tetap terlihat dan dapat diambil. |
| Dining Room | Meja menjadi pusat; kursi punya ruang tarik; sideboard jauh dari pintu; jalur Kitchen dan hall tidak melalui kursi. | Bukaan ke hall dan Kitchen jelas. |
| Kitchen | Counter satu/dua sisi dengan urutan kerja; pantry menempel dinding; island hanya jika clearance keliling memadai. | Pertahankan jalur hall dan props/clue. |
| Bathroom | Bath/shower, vanity, toilet sebagai zona terpisah dengan ruang akses; hindari pintu langsung melihat fixture utama. | Bukaan eksterior kecil hanya bila sesuai model. |
| Work Room / Study | Desk menghadap dinding atau jendela samping; ruang kursi tarik; bookcase satu sisi, tidak di belakang pintu. | Tentukan label final; pintu/frame dibedakan dari bukaan kosong. |
| Storage Room | Rak sepanjang perimeter, aisle kontinu; meja kerja di sisi, bukan memblokir tengah; evidence board pada dinding. Area Master Key/checkpoint terlihat. | Pertahankan hiding spot dan pastikan exit hide tidak muncul di dalam furniture. |
| Hallway/landing | Dekorasi minimum menempel dinding; landing kosong. Pakai lampu/portrait/karpet sebagai landmark hanya jika tidak menutup akses. | Penanda visual arah tangga dan pintu konsisten. |
| Staircase | Tanpa furniture/dekorasi pada tread atau landing. Pastikan railing, tread dan collision cocok. | Pertahankan tiga koneksi floor 1–2, 2–3, 3–4; QA traversal sebelum final art. |
| Rooftop | Lounge di luar jalur landing; bench/planters sebagai landmark tetapi tidak mempersempit jalur keluar. | Akses rooftop dan batas parapet terlihat serta memiliki collision yang sesuai. |

## Pintu, jendela, dan jalur eksplorasi

Pintu: tetapkan satu standar frame, leaf, handle, arah swing, interaction dan collider. Ukuran akhir harus lolos clearance capsule, bukan sekadar mengikuti opening saat ini. Pertahankan identifier dan callback Bedroom Door (keypad) serta Main Exit Door (progression). Pintu statis baru tidak boleh mengganti node interaksi. Validasi sweep leaf terhadap furniture.

Jendela: potong segmen wall pada posisi terukur; bangun sill, jamb, lintel, kaca dan opsi papan/kerusakan sebagai bagian terpisah. Lokasi/jumlah final UNKNOWN sampai exterior GLB terbaru diukur. Periksa dari dalam dan luar, termasuk dinding ganda, light leak, serta collision.

Jalur yang dipertahankan:

1. Bedroom A → clue/keypad → Bedroom Door → floor 2 hall.
2. Hall/tangga → floor 1 → Kitchen/Dining/Family Room → Fuse Panel/Main Exit sesuai puzzle state.
3. Kembali ke stair core → floor 3 Living Room (Fuse) dan Storage (Master Key/CP2).
4. Tangga → rooftop untuk eksplorasi, dengan landing dan jalur kembali tetap terbuka.

Storage diakses dari hall lantai 3 melalui tangga tanpa prerequisite Kitchen. Kitchen tetap area eksplorasi/cerita. Jangan menambah Kitchen gate; pertahankan syarat Fuse, Master Key, panel dan exit yang sudah ada.

## Standar lighting yang diusulkan

Nilai lux belum ditetapkan: exposure, tone mapping, lampu GLB, renderer, dan target device belum diukur. Gunakan target relatif berikut dan bandingkan screenshot pada exposure yang sama.

| Zona | Keterbacaan | Treatment |
| --- | --- | --- |
| Bedroom A/tutorial | Tinggi untuk clue, keypad, pintu dan furniture utama. | Practical lokal pada area clue/meja dengan fill lembut; hindari silau dan sudut gelap wajib. |
| Hall, pintu, tangga, landing | Jalur, tepi tread, pintu dan pilihan arah harus selalu terbaca. | Lampu kecil berulang atau sconces; aksen pada ambang dan landing. |
| Kitchen/Dining/Family | Medium-tinggi untuk prop dan petunjuk. | Practical counter/meja dan fill lemah; temperatur warna bervariasi antar ruang. |
| Bathroom/Work Room | Terbaca saat masuk, lebih redup dari hub. | Practical lokal dengan falloff, bukan hanya flashlight player. |
| Bedroom B–E/Primary | Medium dengan kantong gelap terarah. | Bedside practical atau moonlight dari aperture valid; flicker hanya untuk beat yang disengaja. |
| Storage | Master Key, rak, hiding spot dan aisle terbaca; tetap terasa sempit. | Practical terbatas dan aksen objective; jangan gelapkan jalur lari total. |
| Rooftop | Siluet landing, parapet dan furniture terbaca malam hari. | Moonlight/ambient dan practical lounge redup. |

Batasi dynamic light dan realtime shadow sesuai budget GDD. Uji light leak, objective readability dengan flashlight on/off, serta frame time browser. Horror dibangun dengan kontras/warna dan zona gelap terkontrol, bukan menurunkan exposure seluruh scene.

## Gameplay preservation dan mapping

| Fitur/objek | Lokasi aktif terbukti | Syarat redesign |
| --- | --- | --- |
| Bedroom spawn / CP1 | Bedroom A, floor 2 | Pertahankan room dan cek spawn tidak menembus collider. |
| Bedroom Door + keypad 8714 | Bedroom A ke hall floor 2 | Pertahankan ID, locked state awal, callback unlock dan pelepasan collision saat benar. |
| Note, Photograph, Calendar | Bedroom A | Tetap dapat ditarget/dibaca; jangan ubah ID atau teks puzzle. |
| Flashlight, Stun Device | Area Bedroom A | Tetap terjangkau dan terdaftar sebagai interaction. |
| Fuse | Living Room, floor 3 | Pertahankan object/ID dan progression. |
| Master Key + CP2 | Storage, floor 3 | Pertahankan pickup/checkpoint; furniture tidak menghalangi key atau hide exit. |
| Hiding spots | Bedroom Wardrobe, Hallway Cabinet, Storage Cover | Pertahankan nama/interaksi; validasi enter/exit dan collision setelah furniture pindah. |
| Fuse Panel | Dekat Main Exit, floor 1 | Pertahankan syarat interaksi dan ruang berdiri di depannya. |
| Main Exit Door | Entry floor 1 | Pertahankan urutan unlock dan akses tanpa furniture/shell blocker. |
| Inventory, puzzle, enemy AI | Game.ts, Puzzle.ts, GhostAI.ts | Jangan hapus/ganti sistem. Sinkronkan room bounds/waypoint jika denah berubah, lalu regression-test progression. |

Nama object, interaction, checkpoint dan callback adalah kontrak teknis. Redesign visual tidak boleh merusaknya.

## Source yang berpotensi berubah pada fase implementasi

Tidak satu pun source di bawah diubah pada TASK 07. Scope final perlu dikonfirmasi saat tiap tahap dimulai.

- src/world/MansionInteriorBuilder.ts — room walls/openings/windows, furniture, materials, lighting, room bounds dan posisi object gameplay.
- src/world/MansionModelLoader.ts — branch integrasi, transform shell, floor alignment dan asset selection.
- src/world/Scene.ts — global lighting, environment dan walkable surface wiring.
- src/systems/Collision.ts — Octree/collider filtering dan door collision jika geometri berubah.
- src/core/Game.ts — interactions, checkpoint/room bounds, floor indicator, puzzle wiring.
- src/systems/GhostAI.ts — waypoint graph bila navigasi berubah.
- src/game/Player.ts — hanya jika hasil traversal test membuktikan kebutuhan; jangan mengubah movement global untuk menutupi blocker level.
- Asset/model configuration path — file exterior terbaru belum diidentifikasi, jadi path-nya UNKNOWN.
- tests/CollisionSystem.test.mjs dan test gameplay relevan — regression test doorway, capsule route, object reach, puzzle, checkpoint, hide exits dan antar-lantai.

## Risiko dan tahap implementasi

### Tahap 0 — Acuan dan kontrak

1. Metadata GLB aktif sudah diperiksa; keputusan apakah The_Last_Night_Mansion_HD.glb dipertahankan atau diganti masih menunggu pemilik proyek. Setelah asset target ditentukan, lakukan browser visual alignment pass untuk facade, floor bands, entry, roof dan windows.
2. Sahkan mapping Study/Work Room, Master/Primary Bedroom, Bedroom C/Guest Room. Keputusan Kitchen→Storage sudah ditetapkan pada TASK 09: akses bebas melalui hall/tangga, Kitchen bukan gate.
3. Bekukan checklist object IDs, interactions, checkpoint, room bounds dan urutan progression.

### Tahap 1 — Denah dan blockout

Buat denah top-down berskala dari exterior tervalidasi; tentukan openings, door swing, window cuts, koridor dan landing. Uji clearance capsule dan traversal sebelum props. Selesaikan hubungan antar-lantai dan checkpoint.

### Tahap 2 — Furniture dan collision

Tata furniture per footprint dan akses pakai. Samakan collider dengan bentuk visual yang blocking. Uji jalur, pintu, chair pullback, object reach dan hide enter/exit; regression-test semua kontrak gameplay.

### Tahap 3 — Bukaan dan shell

Implementasikan aperture pintu/jendela dari pengukuran GLB. Periksa interior dan exterior, wall doubles, light leak, collision, dan apakah bukaan menjadi jalur jatuh.

### Tahap 4 — Lighting dan mood

Tambahkan practical per zona dengan budget shadow/light yang jelas. Bandingkan screenshot dan readability flashlight on/off; profile browser target.

### Tahap 5 — Gameplay dan sign-off

Uji urutan clue→keypad→hall→Fuse→Master Key→Fuse Panel→exit, checkpoint/restart, enemy navigation, hiding, pintu dan ketiga flight tangga naik/turun. Lakukan walkthrough visual di browser. Build/unit test tidak menggantikan gameplay/visual pass.

Risiko utama: shell baru dapat mengubah transform sehingga koordinat interior salah; pemindahan object dapat merusak ID/progression/AI; apertures menambah kompleksitas collider/Octree; terlalu banyak light/shadow menurunkan performa; dan mengubah denah, furniture, lighting sekaligus menyulitkan isolasi regresi. Terapkan per tahap.

## Rekomendasi implementasi bertahap

Langkah berikutnya adalah Tahap 0: periksa dan ukur exterior GLB terbaru serta selesaikan kontrak nama ruang/progression. Setelah acuan itu terdokumentasi, buat blockout denah berskala; implementasikan struktur, bukaan dan navigasi dahulu; lanjutkan furniture; lalu lighting; terakhir regression dan browser gameplay QA. Jangan mulai dengan memindahkan furniture terhadap shell lama yang belum tervalidasi.
