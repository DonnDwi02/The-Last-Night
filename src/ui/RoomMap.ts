import * as THREE from 'three';

export interface KeySearchArea {
  readonly id: string;
  readonly level: 'B1' | 'courtyard' | 'L1' | 'L2';
  readonly label: string;
  /** Search zone center. B1 follows the moving drawer in the loaded mansion. */
  readonly x: number;
  readonly z: number;
  readonly radiusX: number;
  readonly radiusZ: number;
  readonly color: string;
  readonly shape: 'circle' | 'square' | 'diamond';
}

export const KEY_SEARCH_AREAS: readonly KeySearchArea[] = [
  {id:'Basement Key',level:'B1',label:'Kunci Basement',x:16.62,z:-3.35,radiusX:4.6,radiusZ:2.8,color:'#ffcb73',shape:'circle'},
  {id:'Ivory Key',level:'L1',label:'Kunci L2 • Gading',x:-8.55,z:3.75,radiusX:3.2,radiusZ:2.5,color:'#fff0c9',shape:'square'},
  {id:'Copper Key',level:'L1',label:'Kunci L2 • Tembaga',x:-9.85,z:-3.85,radiusX:3.2,radiusZ:2.5,color:'#e69b61',shape:'square'},
  {id:'Cobalt Key',level:'L1',label:'Kunci L2 • Kobalt',x:8.65,z:3.35,radiusX:3.2,radiusZ:2.5,color:'#8ac9ff',shape:'square'},
  {id:'Master Key',level:'L2',label:'Kunci Utama',x:-16.8,z:-2.1,radiusX:2.8,radiusZ:2.35,color:'#ffc05c',shape:'diamond'},
];

export interface MasterKeySearchPosition {
  readonly level: KeySearchArea['level'];
  readonly x: number;
  readonly z: number;
}

export function droppedMasterKeyArea(root: THREE.Object3D): MasterKeySearchPosition | undefined {
  const point = droppedItemArea(root, 'Master Key');
  if (point) return { level: point.level, x: point.x - 1.8, z: point.z + 1.3 };
}

export function droppedItemArea(root: THREE.Object3D, name: 'Master Key' | 'Fuse'): MasterKeySearchPosition | undefined {
  const key = root.getObjectByName(name);
  if (!key?.visible || (key.userData.inDrawer && !key.userData.dropped) || (key.userData.home && key.position.equals(key.userData.home))) return;
  const floors = root.userData.floorHeights as number[] | undefined;
  if (!floors?.length) return;
  key.getWorldPosition(_masterPosition);
  const index = floors.reduce((level, height, i) => _masterPosition.y >= height - 0.1 ? i : level, 0);
  const level = (['B1', 'courtyard', 'L1', 'L2'] as const)[index];
  return { level, x: _masterPosition.x, z: _masterPosition.z };
}

export function getVisibleKeySearchAreas(
  level: string,
  remainingKeys: ReadonlySet<string>,
  masterPosition?: MasterKeySearchPosition,
  fusePosition?: MasterKeySearchPosition,
): KeySearchArea[] {
  const areas = KEY_SEARCH_AREAS.filter(area => area.id !== 'Master Key' && area.level === level && remainingKeys.has(area.id));
  if (remainingKeys.has('Master Key')) {
    if (masterPosition) {
      if (masterPosition.level === level) {
        const base = KEY_SEARCH_AREAS.find(area => area.id === 'Master Key')!;
        areas.push({...base, level: masterPosition.level, x:masterPosition.x, z:masterPosition.z});
      }
    } else {
      const home = KEY_SEARCH_AREAS.find(area => area.id === 'Master Key')!;
      if (home.level === level) areas.push(home);
    }
  }
  if (remainingKeys.has('Fuse') && fusePosition?.level === level) {
    areas.push({ ...fusePosition, id: 'Fuse', label: 'Sekring', radiusX: 2, radiusZ: 1.6,
      color: '#e9ba80', shape: 'square' });
  }
  return areas;
}

const LEVEL_LABELS: Readonly<Record<string, string>> = {
  B1: 'B1 • Bawah Tanah',
  courtyard: 'Halaman',
  L1: 'Lantai 1 • Rumah',
  L2: 'Lantai 2 • Rumah',
};

export class RoomMap {
  readonly element = document.createElement('canvas');
  private readonly plans = new Map<string, HTMLCanvasElement>();
  private readonly ctx = this.element.getContext('2d')!;

  constructor() {
    this.element.className = 'room-map';
    this.element.width = 640;
    this.element.height = 360;
    this.element.hidden = true;
  }

  private hints?: KeySearchArea[];
  private keyMarkers = false;
  private shortcut = '';
  private readonly labelBounds: {x: number; y: number; width: number}[] = [];
  private floor = '';
  private px = NaN;
  private pz = NaN;
  private yaw = NaN;

  invalidate(): void { this.hints = undefined; }

  toggleSize(): void {
    this.element.className = this.element.className === 'room-map' ? 'room-map map-large' : 'room-map';
  }

  update(root: THREE.Object3D, camera: THREE.Camera, level: string, remainingKeys: ReadonlySet<string>,
    keyMarkers = false, shortcut = 'M'): void {
    if (!this.ctx) return;
    if (keyMarkers !== this.keyMarkers || shortcut !== this.shortcut) this.invalidate();
    this.keyMarkers = keyMarkers;
    this.shortcut = shortcut;
    const changed = this.floor !== level;
    if (!changed && this.hints && camera.position.x === this.px && camera.position.z === this.pz &&
        camera.rotation.y === this.yaw) return;
    this.floor = level;
    this.px = camera.position.x;
    this.pz = camera.position.z;
    this.yaw = camera.rotation.y;
    const yard = level === 'courtyard';
    const basement = level === 'B1';
    const scale = yard ? 3.85 : 12;
    const x = (v: number) => 332 + v * scale;
    const z = (v: number) => (yard ? 161 : basement ? 130 : 174) + v * scale;
    let plan = this.plans.get(level);
    if (!plan) {
      plan = document.createElement('canvas');
      plan.width = 640;
      plan.height = 360;
      const g = plan.getContext('2d')!;
      g.strokeStyle = '#e2d4b7';
      g.lineWidth = 3;
      g.font = 'bold 21px system-ui';
      g.fillStyle = '#fff2d6';
      g.fillText(LEVEL_LABELS[level] ?? level, 20, 28);
      g.textAlign = 'center';
      const label = (name: string, px: number, pz: number) => g.fillText(name, x(px), z(pz) + 7);
      if (yard) {
        g.strokeRect(x(-24), z(-4), 46 * scale, 11 * scale);
        g.strokeRect(x(-18), z(13), 18 * scale, scale);
        g.strokeRect(x(-1), z(7), 2 * scale, 26 * scale);
        label('Rumah', 0, 2);
        label('B1', -22, 13);
        label('Gerbang', 6, 33);
      } else {
        const y = basement ? -3.2 : level === 'L1' ? 2.6 : 6;
        const sections = basement ? ['B1_Prison', 'B1_Entrance'] : [level + '_Architecture'];
        const pts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
        g.beginPath();
        for (const section of sections) root.getObjectByName(section)?.traverse(mesh => {
          if (!(mesh instanceof THREE.Mesh)) return;
          const {index, attributes} = mesh.geometry;
          const pos = attributes.position;
          for (let i = 0; i < (index?.count ?? pos.count); i += 3) {
            pts.forEach((p, j) => p.fromBufferAttribute(pos, index ? index.getX(i+j) : i+j).applyMatrix4(mesh.matrixWorld));
            let first = true;
            for (let j = 0; j < 3; j++) {
              const a = pts[j], b = pts[(j+1)%3];
              if ((a.y > y) === (b.y > y)) continue;
              const t = (y-a.y)/(b.y-a.y);
              const u = x(a.x + t*(b.x-a.x)), v = z(a.z + t*(b.z-a.z));
              if (first) g.moveTo(u,v);
              else g.lineTo(u,v);
              first = false;
            }
          }
        });
        g.stroke();
        if (basement) {
          label('Sel', -17.6, -3.6);
          label('Ruang Arsip', 4, -3);
          label('Gudang', 2, 3.25);
          label('Tangga', -13, 10);
        } else {
          const rooms = level === 'L1'
            ? ['Perpustakaan','Dapur','Musik','Tamu','Keluarga','Makan','Kerja','Santai']
            : ['Utama','Mandi','Kamar 3','Kamar 4','Anak','Keluarga','Kerja','Arsip'];
          rooms.forEach((room,i) => label(room, [-18,-9,9,17.5][i%4], i < 4 ? -4.2 : 3.6));
          label('Tangga', 0, -2.8);
        }
      }
      this.plans.set(level, plan);
    }

    const label = LEVEL_LABELS[level] ?? level;
    if (this.element.hidden || this.element.getAttribute('aria-label') !== 'Peta ruangan: ' + label) {
      this.element.setAttribute('aria-label', `Peta ruangan: ${label}`);
      this.element.hidden = false;
    }
    this.element.setAttribute('aria-description', `Koordinat X ${camera.position.x.toFixed(1)}, Z ${camera.position.z.toFixed(1)}. Arah mata angin: Utara, Timur, Selatan, Barat. Menghadap ${compassDirection(camera.rotation.y)}.`);
    const c = this.ctx;
    c.clearRect(0,0,640,360);
    c.drawImage(plan,0,0);
    if (!this.hints || changed) {
      const master = keyMarkers && remainingKeys.has('Master Key') ? droppedMasterKeyArea(root) : undefined;
      const fuse = remainingKeys.has('Fuse') ? droppedItemArea(root, 'Fuse') : undefined;
      const targets = keyMarkers ? remainingKeys : new Set(fuse ? ['Fuse'] : []);
      this.hints = getVisibleKeySearchAreas(level, targets, master, fuse);
      if (basement && targets.has('Basement Key')) {
        const position = root.getObjectByName('Basement Key')?.getWorldPosition(new THREE.Vector3());
        if (position) this.hints = this.hints.map(area => area.id === 'Basement Key'
          ? { ...area, x: position.x, z: position.z } : area);
      }
    }
    const hints = this.hints;
    if (hints.length) {
      c.save();
      c.textAlign = 'left';
      c.font = 'bold 14px system-ui';
      c.fillStyle = '#fff2d6';
      c.fillText('Perkiraan lokasi', 20, 305);
      c.restore();
      this.labelBounds.length = 0;
      for (const hint of hints) this.drawSearchArea(c, hint, x(hint.x), z(hint.z), scale);
    }
    c.save();
    c.translate(THREE.MathUtils.clamp(x(camera.position.x),20,620),
      THREE.MathUtils.clamp(z(camera.position.z),20,300));
    c.rotate(-camera.rotation.y);
    c.beginPath();
    c.moveTo(0,-16);
    c.lineTo(12,12);
    c.lineTo(0,7);
    c.lineTo(-12,12);
    c.closePath();
    c.lineWidth = 5;
    c.strokeStyle = '#102326';
    c.stroke();
    c.fillStyle = '#f8dfac';
    c.fill();
    c.restore();
    c.fillStyle = 'rgba(5,7,9,.9)';
    c.fillRect(0, 320, 640, 40);
    c.font = 'bold 19px system-ui';
    c.textAlign = 'left';
    c.fillStyle = '#fff2d6';
    c.fillText(shortcut + '   ·   Ukuran peta', 18, 347, 308);
    const compassX = 578, compassY = 340;
    const heading = compassDirection(camera.rotation.y);
    c.textAlign = 'center';
    const names = { U: 'Utara', T: 'Timur', S: 'Selatan', B: 'Barat' };
    c.fillStyle = '#f8dfac';
    c.fillText(names[heading], 400, 347);
    c.font = 'bold 14px system-ui';
    for (const [label, dx, dy] of [['U',0,-13],['T',14,0],['S',0,13],['B',-14,0]] as const) {
      c.fillStyle = label === heading ? '#f8dfac' : '#c8baa0';
      c.fillText(label, compassX + dx, compassY + dy + 5);
    }
    c.fillStyle = '#f8dfac';
    c.beginPath();
    c.arc(compassX, compassY, 2.5, 0, Math.PI * 2);
    c.fill();
  }

  private drawSearchArea(c: CanvasRenderingContext2D, area: KeySearchArea, px: number, pz: number, scale: number): void {
    c.save();
    c.beginPath();
    c.ellipse(px, pz, area.radiusX * scale, area.radiusZ * scale, 0, 0, Math.PI * 2);
    c.fillStyle = area.color + '38';
    c.fill();
    c.setLineDash([7, 5]);
    c.lineWidth = 3;
    c.strokeStyle = area.color;
    c.stroke();
    c.setLineDash([]);
    c.translate(px, pz);
    c.fillStyle = area.color;
    c.strokeStyle = '#171512';
    c.lineWidth = 2;
    c.beginPath();
    if (area.shape === 'circle') c.arc(0, 0, 9, 0, Math.PI * 2);
    else if (area.shape === 'square') c.rect(-8, -8, 16, 16);
    else { c.moveTo(0,-10); c.lineTo(10,0); c.lineTo(0,10); c.lineTo(-10,0); c.closePath(); }
    c.fill();
    c.stroke();
    c.font = 'bold 18px system-ui';
    c.textAlign = 'center';
    const width = c.measureText(area.label).width + 12;
    const center = THREE.MathUtils.clamp(px, width / 2 + 3, 637 - width / 2);
    // Nearby drops share a search zone. Keep the two labels separate even at the edge.
    const offset = Math.max(12, area.radiusZ * scale + 2);
    let top = pz + offset;
    for (let row = 0; row <= this.labelBounds.length; row++) {
      const gap = offset + row * 28;
      const fits = (y: number) => y >= 32 && y <= 292 && !this.labelBounds.some(rect =>
        Math.abs(rect.y - y) < 27 && Math.abs(rect.x - center) < (rect.width + width) / 2 + 3);
      if (fits(pz + gap)) { top = pz + gap; break; }
      if (fits(pz - gap - 24)) { top = pz - gap - 24; break; }
    }
    top = THREE.MathUtils.clamp(top, 32, 292);
    this.labelBounds.push({x: center, y: top, width});
    c.fillStyle = 'rgba(5,7,9,.9)';
    c.fillRect(center - px - width / 2, top - pz, width, 24);
    c.fillStyle = '#fff2d6';
    c.fillText(area.label, center - px, top - pz + 18);
    c.restore();
  }
}

export function compassDirection(yaw: number): 'U' | 'T' | 'S' | 'B' {
  const normalized = ((yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const sector = Math.round(normalized / (Math.PI / 2)) % 4;
  return (['U', 'B', 'S', 'T'] as const)[sector];
}

const _masterPosition = new THREE.Vector3();
