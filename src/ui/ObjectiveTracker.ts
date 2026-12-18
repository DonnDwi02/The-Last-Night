export interface StatusEffect {
  label: string;
  remainingSeconds?: number;
}

export interface Progress {
  solved: boolean;
  clues: number;
  basementKey: boolean;
  stunFound?: boolean;
  gateOpen: boolean;
  floor: string;
  ivory: boolean;
  copper: boolean;
  master: boolean;
  fuse: boolean;
  installed: boolean;
  droppedKey?: string;
  droppedFuse?: string;
  archiveOpen: boolean;
  relay?: number;
  cobalt?: boolean;
  sequenceKnown?: boolean;
  escaped: boolean;
}

export function objectiveText(p: Progress): string {
  if (p.escaped) return 'Kamu berhasil keluar.';
  if (!p.solved) return p.clues === 3 ? 'Masukkan kode pada panel untuk membuka pintu sel.'
    : 'Temukan 3 petunjuk untuk membuka pintu sel.';
  if (!p.basementKey) return 'Cari Kunci Basement di laci meja penjaga, sayap timur B1.' +
    (p.stunFound ? '' : ' Di tengah lorong, cek gudang selatan untuk alat kejut.');
  if (!p.master && p.droppedKey) return p.droppedKey;
  if (!p.fuse && !p.installed && p.droppedFuse) return p.droppedFuse;
  if (p.floor === 'B1') return p.gateOpen ? 'Naiki tangga penjara menuju halaman.' : 'Buka gerbang tangga dengan Kunci Basement.';
  if (p.installed && p.master && p.relay !== undefined && p.relay < 3) {
    if (!p.sequenceKnown) return p.cobalt
      ? 'Baca Catatan Arsip di Kamar 3 lantai 2 untuk mengetahui urutan kontak.'
      : 'Cari Kunci Kobalt di laci ruang kerja timur lantai 1 untuk membuka Kamar 3.';
    return 'Tekan kontak di ruang santai lantai 1 sesuai Catatan Arsip di jurnal · ' + p.relay + '/3';
  }
  if (p.installed && p.master) return 'Capai gerbang di ujung jalan depan.';
  if (p.floor === 'courtyard') return 'Masuki rumah melalui teras depan.';
  if (p.relay !== undefined && p.relay < 3 && !p.sequenceKnown) {
    if (p.floor === 'L1' && p.ivory && !p.cobalt)
      return 'Sebelum naik, cari Kunci Kobalt di laci meja ruang kerja timur lantai 1.';
    if (p.floor === 'L2' && p.cobalt && p.master)
      return 'Periksa Catatan Arsip di Kamar 3, sayap timur lantai 2.';
  }
  if (!p.master) {
    if (!p.ivory) return 'Cari Kunci Gading di lemari ruang makan lantai 1.';
    if (!p.copper && p.floor === 'L1') return 'Naik ke kamar utama lantai 2. Opsional · Cari Kunci Tembaga di kulkas dapur.';
    return 'Cari Kunci Utama di laci nakas kamar pribadi, sayap barat lantai 2.';
  }
  if (!p.installed && !p.fuse) return p.archiveOpen
    ? 'Periksa peti di ruang arsip lantai 2 untuk menemukan sekring.'
    : 'Buka ruang arsip di sayap timur lantai 2.';
  return 'Pasang sekring di panel dekat pintu depan lantai 1.';
}
