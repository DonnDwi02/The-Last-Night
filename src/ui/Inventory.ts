import { KEY_IDS } from '../systems/GameSave';
import { icons, SLOT_COUNT, stunStatus } from './Hotbar';
import { itemName, keyName } from './PlayerText';

const descriptions: Record<string,string> = {
  Flashlight: 'Senter genggam untuk menerangi lorong gelap.',
  'Stun Device': 'Bidik tubuh hantu dari jarak maksimal 2,2 m. Satu daya menahan hantu selama 4 detik. Alat siap lagi setelah 8 detik.',
  'Master Key': 'Kunci untuk membuka ruang arsip dan gerbang keluar.',
  Fuse: 'Komponen listrik untuk memulihkan aliran daya. Pasang di panel dekat pintu depan.',
};
const locks = ['Gerbang tangga', 'Kamar utama', 'Kamar 3', 'Kamar mandi'];

interface Pack {
  items: string[];
  active: number;
  selected: number;
  keys: ReadonlySet<string>;
  charges: number;
  cooldown: number;
  lit: boolean;
  installed: boolean;
  hidden: boolean;
  select(index: number): void;
  equip(): void;
  use(): void;
  drop(): void;
  journal(): void;
  close(): void;
}

export function showInventory(menu: HTMLDialogElement, state: Pack): void {
  const { items, keys, active, lit } = state;
  const line = (text: string, cls: string) => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    menu.append(p);
    return p;
  };
  const action = (label: string, run: () => void, cls = 'pack-action') => {
    const button = document.createElement('button');
    button.className = cls;
    button.textContent = label;
    button.addEventListener('click', run);
    menu.append(button);
    return button;
  };
  line(items.length + '/' + SLOT_COUNT + ' slot   ·   Dipegang · ' +
    (items[active] ? itemName(items[active]) : 'Tidak ada'), 'pack-summary');
  const status = (id: string) => id === 'Stun Device' ? stunStatus(state.charges,state.cooldown)
    : id === 'Flashlight' ? (lit ? 'Menyala' : 'Mati') : 'Dibawa';
  const detail = document.createElement('article');
  detail.className = 'pack-detail';
  detail.setAttribute('aria-live','polite');
  const slots: HTMLButtonElement[] = [];
  const preview = (index: number) => {
    state.select(index);
    const id = items[index];
    const heading = document.createElement('h3');
    heading.textContent = id ? itemName(id) : 'Inventaris kosong';
    const text = document.createElement('p');
    text.textContent = id ? descriptions[id] : 'Barang yang kamu ambil akan tersimpan di sini.';
    const badge = document.createElement('small');
    badge.textContent = id ? status(id) + (index === active ? ' · Dipegang' : '') : '';
    detail.replaceChildren(heading, text, badge);
    slots.forEach((slot,i) => slot.setAttribute('aria-current',String(i === index)));
    use.hidden = !['Flashlight','Stun Device'].includes(id);
    use.textContent = id === 'Flashlight' ? (lit ? 'Matikan' : 'Nyalakan') : 'Setrum';
  };
  for (let i = 0; i < SLOT_COUNT; i++) {
    const id = items[i];
    if (!id) {
      line(String(i + 1) + '   Kosong','pack-empty');
      continue;
    }
    const button = action(itemName(id) + ' · ' + status(id), () => {
      state.select(i);
      state.equip();
    }, 'pack-slot');
    const icon = document.createElement('span');
    icon.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' + icons[id] + '</svg>';
    button.append(icon);
    button.title = 'Pegang ' + itemName(id);
    button.addEventListener('focus', () => preview(i));
    button.addEventListener('mouseenter', () => button.focus());
    slots.push(button);
  }
  menu.append(detail);
  const use = action('Gunakan', state.use);
  if (items.length && !state.hidden) action('Jatuhkan',state.drop);
  action('Jurnal',state.journal);
  action('Tutup',state.close);
  line('Gantungan kunci   ·   ' + keys.size + '/4','ring-title');
  KEY_IDS.forEach((id,i) => {
    const owned = keys.has(id);
    const row = line(keyName(id) + (owned ? ' · Dimiliki — ' + locks[i] : ' · Belum ditemukan'),
      'ring-key' + (owned ? ' owned' : ''));
    const icon = document.createElement('span');
    icon.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' + icons['Master Key'] + '</svg>';
    row.append(icon);
  });
  const missing = ['Flashlight','Master Key','Fuse'].filter(id => !items.includes(id))
    .map(id => itemName(id) + (state.installed && id === 'Fuse' ? ' · Terpasang' : ' · Tidak dibawa'));
  if (missing.length) line(missing.join('     /     '),'pack-missing');
  preview(state.selected);
}
