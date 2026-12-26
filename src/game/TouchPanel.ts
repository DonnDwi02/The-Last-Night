import { arrangeTouch, touchIds, touchLabels, type Box, type TouchId, type TouchLayout } from './TouchLayout';

const paths: Record<Exclude<TouchId, 'Stick'>, string> = {
  KeyI: 'M9 5V3h6v2M5 20V10a7 5 0 0 1 14 0v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1ZM8 20v-6h8v6M10 9h4',
  KeyJ: 'M12 7Q7 4 2 5v14q5-1 10 2 5-3 10-2V5q-5-1-10 2v14',
  KeyM: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
  Escape: 'M6 4h4v16H6zM14 4h4v16h-4z',
  ShiftLeft: 'M14 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM5 11l3-4 6 1 3 5h4M14 8l-4 6 5 2 1 6M10 14l-4 5H2',
  KeyC: 'M15 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM16 10l-5-2-6 6 8 1 5 6M13 9l3 5h5M6 14l4 6H3',
  KeyF: 'M7 7h10v4l-2 3v8H9v-8l-2-3ZM12 1v2M4 2l2 2m14-2-2 2M8 11h8M12 16v1',
  KeyQ: 'M14 2 4 14h7l-1 8 10-12h-7z',
  KeyG: 'M12 2v12m-5-5 5 5 5-5M4 15v5h16v-5',
  KeyE: 'M7 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 4-2 7-7 7-3 0-5-2-7-5l-2-4q1-3 4 0Z',
};

export function place(element: HTMLElement, box: Box): void {
  Object.assign(element.style, {
    left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px',
  });
}

// Both the editor and live controls use identical art, hit areas and safe-area insets.
export class TouchPanel {
  readonly root = document.createElement('div');
  readonly knob = document.createElement('span');
  readonly items = new Map<TouchId, HTMLElement>();

  constructor() {
    this.root.className = 'touch-controls';
    for (const id of touchIds) {
      const item = document.createElement(id === 'Stick' ? 'div' : 'button');
      item.dataset.action = id;
      item.setAttribute('aria-label', touchLabels[id]);
      if (id === 'Stick') {
        item.className = 'touch-stick';
        item.append(this.knob);
      } else {
        item.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>${touchLabels[id]}`;
      }
      this.root.append(item);
      this.items.set(id, item);
    }
  }

  arrange(layout: TouchLayout) {
    const state = arrangeTouch(this.root.clientWidth, this.root.clientHeight, layout);
    this.items.forEach((item, id) => place(item, state.boxes[id]));
    return state;
  }
}
