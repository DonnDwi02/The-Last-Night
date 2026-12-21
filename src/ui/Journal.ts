import type { PuzzleClue } from '../systems/Puzzle';

export interface JournalDocument {
  id: string;
  title: string;
  body: string;
  category: string;
  location: string;
  order: number;
  found: boolean;
  read: boolean;
}

export const documents = [
  { id: 'ledger', node: 'Caretaker ledger', title: 'Catatan Penjaga Rumah', location: 'Lantai 1',
    body: '14 Oktober. Sang pemilik menyimpan kunci arsip di kamar pribadinya. Cari benda berwarna gading di ruang makan.\nTuan minta kamar Nyonya dirapikan. Semuanya harus terlihat seolah dia pergi membawa barang-barangnya.' },
  { id: 'panel', node: 'Panel note', title: 'Catatan Panel', location: 'Lantai 2',
    body: 'Stopkontak listrik berada di lantai bawah, di samping pintu masuk depan.' },
  { id: 'archive', node: 'Archive note', title: 'Catatan Arsip', location: 'Lantai 2',
    body: 'Lewati ruang kerja timur menuju arsip. Periksa peti-peti kayu. Pengaman gerbang di ruang santai lantai 1 memakai urutan kontak II → III → I.' },
];

export function journalEntries(clues: readonly PuzzleClue[], found: ReadonlySet<string>): JournalDocument[] {
  return [
    ...clues.map((clue, order) => ({
      id: clue.id, title: clue.title, body: clue.information, category: 'Petunjuk',
      location: 'Sel B1', order, found: clue.examined, read: clue.examined,
    })),
    ...documents.map((doc, index) => ({
      ...doc, category: 'Dokumen', order: 10 + index, found: found.has(doc.id), read: found.has(doc.id),
    })),
  ];
}

export function showJournal(menu: HTMLDialogElement, entries: JournalDocument[], back: () => void) {
  const paper = document.createElement('article');
  paper.className = 'journal-paper';
  paper.setAttribute('aria-live', 'polite');
  const ordered = [...entries].sort((a,b) => a.order - b.order);
  const buttons = ordered.map((doc, i) => {
    const button = document.createElement('button');
    button.textContent = String(i + 1).padStart(2, '0') + '   ' + (doc.found ? doc.title : 'Belum ditemukan');
    const read = () => {
      const heading = document.createElement('h3');
      const body = document.createElement('p');
      const meta = document.createElement('small');
      heading.textContent = doc.found ? doc.title : 'Halaman kosong';
      meta.textContent = doc.found ? doc.category + '  /  ' + doc.location : 'Belum ditemukan';
      body.textContent = doc.found ? doc.body : 'Petunjuk yang kamu periksa akan tersimpan di sini.';
      paper.replaceChildren(meta, heading, body);
      paper.scrollTop = 0;
      buttons.forEach(b => b.setAttribute('aria-current', String(b === button)));
    };
    button.addEventListener('focus', read);
    button.addEventListener('click', read);
    return button;
  });
  const close = document.createElement('button');
  close.textContent = 'Kembali';
  close.addEventListener('click', back);
  menu.append(...buttons, paper, close);
  return Math.max(0, ordered.findIndex(doc => doc.found));
}
