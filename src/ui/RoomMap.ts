import * as THREE from 'three';

export class RoomMap {
  readonly element = document.createElement('canvas');
  private readonly plans = new Map<string, HTMLCanvasElement>();
  private readonly ctx = this.element.getContext('2d')!;

  constructor() {
    this.element.className = 'room-map';
    this.element.width = 640;
    this.element.height = 320;
    this.element.hidden = true;
  }

  update(root: THREE.Object3D, camera: THREE.Camera, level: string): void {
    const yard = level === 'Courtyard';
    const basement = level.startsWith('B1');
    const scale = yard ? 7 : 12;
    const x = (v: number) => 332 + v * scale;
    const z = (v: number) => (yard ? 72 : basement ? 130 : 174) + v * scale;
    let plan = this.plans.get(level);
    if (!plan) {
      plan = document.createElement('canvas');
      plan.width = 640;
      plan.height = 320;
      const g = plan.getContext('2d')!;
      g.strokeStyle = '#e2d4b7';
      g.lineWidth = 3;
      g.font = 'bold 21px system-ui';
      g.fillStyle = '#fff2d6';
      g.fillText(level, 20, 28);
      g.textAlign = 'center';
      const label = (name: string, px: number, pz: number) => g.fillText(name, x(px), z(pz) + 7);
      if (yard) {
        g.strokeRect(x(-24), z(-4), 46 * scale, 11 * scale);
        g.strokeRect(x(-18), z(13), 18 * scale, scale);
        g.strokeRect(x(-1), z(7), 2 * scale, 26 * scale);
        label('Mansion', 0, 2);
        label('B1', -22, 13);
        label('Gate', 6, 33);
      } else {
        // Slice vertical faces once per floor, keeping the GLB doorway gaps.
        const y = basement ? -3.2 : level.startsWith('L1') ? 2.6 : 6;
        const sections = basement ? ['B1_Prison', 'B1_Entrance'] : [level.slice(0, 2) + '_Architecture'];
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
          label('Cell', -17.6, -3.6);
          label('Vault', 4, -3);
          label('Stairs', -13, 10);
        } else {
          const rooms = level.startsWith('L1')
            ? ['Library','Kitchen','Music','Guest','Living','Dining','Study','Lounge']
            : ['Primary','Bath','Bed 3','Bed 4','Child','Family','Study','Archive'];
          rooms.forEach((room,i) => label(room, [-18,-9,9,17.5][i%4], i < 4 ? -4.2 : 3.6));
          label('Stairs', 0, -2.8);
        }
      }
      this.plans.set(level, plan);
    }
    if (this.element.hidden || this.element.getAttribute('aria-label') !== level) {
      this.element.setAttribute('aria-label', level);
      this.element.hidden = false;
    }
    const c = this.ctx;
    c.clearRect(0,0,640,320);
    c.drawImage(plan,0,0);
    c.save();
    c.translate(x(camera.position.x),z(camera.position.z));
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
    c.fillStyle = '#78fff1';
    c.fill();
    c.restore();
  }
}
