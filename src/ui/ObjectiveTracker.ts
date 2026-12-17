export interface StatusEffect {
  label: string;
  remainingSeconds?: number;
}

export interface Progress {
  solved: boolean;
  clues: number;
  basementKey: boolean;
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
  escaped: boolean;
}

export function objectiveText(p: Progress): string {
  if (p.escaped) return 'Kamu berhasil keluar.';
  if (!p.solved) return p.clues === 3 ? 'Masukkan kode pada panel untuk membuka pintu sel.'
    : 'Temukan 3 petunjuk untuk membuka pintu sel.';
  if (!p.basementKey) return 'Cari Kunci Basement di sel sebelah timur perempatan.';
  if (!p.master && p.droppedKey) return p.droppedKey;
  if (!p.fuse && !p.installed && p.droppedFuse) return p.droppedFuse;
  if (p.floor === 'B1') return p.gateOpen ? 'Naiki tangga penjara menuju halaman.' : 'Buka gerbang tangga dengan Kunci Basement.';
  if (p.installed && p.master) return 'Capai gerbang di ujung jalan depan.';
  if (p.floor === 'courtyard') return 'Masuki rumah melalui teras depan.';
  if (!p.master) {
    if (!p.ivory) return 'Cari Kunci Gading di ruang makan lantai 1.';
    if (!p.copper && p.floor === 'L1') return 'Cari Kunci Tembaga di dapur lantai 1.';
    return 'Cari Kunci Utama di kamar pribadi, sayap barat lantai 2.';
  }
  if (!p.installed && !p.fuse) return p.archiveOpen
    ? 'Periksa peti di ruang arsip lantai 2 untuk menemukan sekring.'
    : 'Buka ruang arsip di sayap timur lantai 2.';
  return 'Pasang sekring di panel dekat pintu depan lantai 1.';
}
