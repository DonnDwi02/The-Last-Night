const ITEM_NAMES: Readonly<Record<string, string>> = {
  Flashlight: 'Senter',
  'Stun Device': 'Alat Kejut',
  'Master Key': 'Kunci Utama',
  Fuse: 'Sekring',
};

const KEY_NAMES: Readonly<Record<string, string>> = {
  'Basement Key': 'Kunci Basement',
  'Ivory Key': 'Kunci Gading',
  'Copper Key': 'Kunci Tembaga',
  'Cobalt Key': 'Kunci Kobalt',
  'Master Key': 'Kunci Utama',
};

const ROOM_NAMES: Readonly<Record<string, string>> = {
  Kitchen: 'Dapur',
  Dining: 'Ruang Makan',
  Library: 'Perpustakaan',
  'Living room': 'Ruang Keluarga',
  'Music room': 'Ruang Musik',
  'Guest room': 'Kamar Tamu',
  Study: 'Ruang Kerja',
  Lounge: 'Ruang Santai',
  Bathroom: 'Kamar Mandi',
  Family: 'Ruang Keluarga',
  'Primary bedroom': 'Kamar Utama',
  'Child bedroom': 'Kamar Anak',
  'West passage': 'Lorong Barat',
  'East passage': 'Lorong Timur',
  'Kitchen passage': 'Lorong Dapur',
  'Bathroom passage': 'Lorong Kamar Mandi',
  'Bedroom 3': 'Kamar 3',
  'Bedroom 4': 'Kamar 4',
  'Upper study': 'Ruang Kerja Atas',
  Archive: 'Arsip',
  'Archive passage': 'Lorong Arsip',
  'Guest passage': 'Lorong Kamar Tamu',
  WC: 'Toilet',
};

export function itemName(id: string): string {
  return ITEM_NAMES[id] ?? id;
}

export function keyName(id: string): string {
  return KEY_NAMES[id] ?? id;
}

export function roomName(id: string): string {
  if (id === 'Bedroom Door') return 'Pintu Kamar';
  if (id === 'Main Exit Door') return 'Gerbang Keluar Utama';
  if (id === 'B1 Stair gate') return 'Gerbang Tangga Basement';
  const room = /^L([12]) (.+)$/.exec(id);
  return room ? `Lantai ${room[1]} • ${ROOM_NAMES[room[2]] ?? 'Ruangan'}` : ROOM_NAMES[id] ?? id;
}

export function checkpointName(id: string, prisonStart = false): string {
  if (prisonStart) return id === 'Storage Room' ? 'Bordes Lantai 2' : 'Sel B1';
  return id === 'Storage Room' ? 'Ruang Penyimpanan' : 'Kamar';
}
