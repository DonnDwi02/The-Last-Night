import * as THREE from 'three';
import type { Ambience } from '../systems/Ambience';

const { smoothstep } = THREE.MathUtils;

// The round pane above the porch shares one primitive with all lit windows.
// Split only its triangles, leaving the other panes and shared material intact.
function porchWindow(house: THREE.Object3D) {
  const glass = house.getObjectByName('Exterior_Details')?.children.find(
    node => node instanceof THREE.Mesh && node.material.name === 'glass_lit');
  if (!(glass instanceof THREE.Mesh)) return;
  const original = glass.geometry;
  const pos = original.getAttribute('position');
  const pane: number[] = [], rest: number[] = [];
  for (let i = 0; i < (original.index?.count ?? pos.count); i += 3) {
    const ids = [i, i + 1, i + 2].map(j => original.index?.getX(j) ?? j);
    const inside = ids.every(j => Math.abs(pos.getX(j)) < .55 &&
      Math.abs(pos.getY(j) - 6.6) < .55 && Math.abs(pos.getZ(j) - 11.73) < .05);
    (inside ? pane : rest).push(...ids);
  }
  if (!pane.length) return;
  const geometry = original.clone();
  geometry.setIndex([...rest, ...pane]);
  geometry.clearGroups();
  geometry.addGroup(0, rest.length, 0);
  geometry.addGroup(rest.length, pane.length, 1);
  const material = glass.material;
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffdb93, fog: false, side: THREE.DoubleSide });
  glass.geometry = geometry;
  glass.material = [material, bulb];
  return {
    off() { bulb.color.setHex(0x070a10); },
    dispose() {
      glass.geometry = original;
      glass.material = material;
      geometry.dispose();
      bulb.dispose();
    },
  };
}

export class StoryScene {
  private readonly dialog = document.createElement('dialog');
  private readonly caption = document.createElement('p');
  private readonly button = document.createElement('button');
  private readonly origin: THREE.Vector3;
  private readonly view: THREE.Quaternion;
  private readonly pane?: ReturnType<typeof porchWindow>;
  private readonly fog?: THREE.Fog;
  private readonly sounds: HTMLAudioElement[] = [];
  private elapsed = 0;
  private ready = false;

  constructor(
    readonly kind: 'intro' | 'escape',
    private camera: THREE.PerspectiveCamera,
    private world: THREE.Scene,
    house: THREE.Object3D,
    private audio: Ambience,
    private reduced: boolean,
    private finish: (pad: boolean) => void,
  ) {
    this.origin = camera.position.clone();
    this.view = camera.quaternion.clone();
    if (kind === 'escape') {
      this.pane = porchWindow(house);
      if (world.fog instanceof THREE.Fog) {
        this.fog = world.fog;
        world.fog = new THREE.Fog(this.fog.color, 10, 58);
      }
    }
    this.dialog.className = 'story-scene';
    this.dialog.setAttribute('aria-label', kind === 'intro' ? 'Kebangkitan di sel' : 'Di luar gerbang');
    this.dialog.oncancel = event => event.preventDefault();
    this.caption.setAttribute('role', 'status');
    this.button.textContent = 'Lewati';
    this.button.addEventListener('click', () => this.confirm(false));
    this.dialog.append(this.caption, this.button);
    document.body.append(this.dialog);
    this.dialog.showModal();
    this.button.focus();
    this.update(0);
  }

  confirm(pad: boolean): void {
    if (this.kind === 'intro' && !this.ready) {
      this.stopSounds();
      this.update(13, true);
    } else this.finish(pad);
  }

  update(dt: number, skip = false): void {
    if (this.ready) return;
    const prev = this.elapsed;
    const t = this.elapsed += dt;
    const cue = (at: number) => !skip && prev < at && t >= at;
    const play = (sound?: HTMLAudioElement) => { if (sound) this.sounds.push(sound); };
    if (this.kind === 'intro') {
      if (cue(.45)) this.audio.latch(false).forEach(play);
      for (let i = 0; i < 6; i++) if (cue(1.5 + i * .72)) play(this.audio.departingStep(i));
      const rise = this.reduced ? 1 : smoothstep(t, 3, 10);
      this.camera.position.y = this.origin.y - (1 - rise) * .86;
      this.camera.rotation.set(-.44 * (1 - rise), Math.PI, 0, 'YXZ');
      this.shade(1 - smoothstep(t, 2, 8));
      if (t >= 10 && !this.caption.textContent) this.caption.textContent = 'Aku harus keluar dari sini.';
      if (t >= 13) {
        this.ready = true;
        this.button.textContent = 'Mulai';
        this.dialog.className = 'story-scene story-ready';
      }
    } else {
      const turn = this.reduced ? 1 : smoothstep(t, 1.6, 5.5);
      this.camera.position.z = THREE.MathUtils.lerp(this.origin.z, 35.8, this.reduced ? 1 : smoothstep(t, 0, 1.6));
      this.camera.rotation.set(.2 * turn, Math.PI * (1 - turn), 0, 'YXZ');
      if (cue(6.2)) this.pane?.off();
      if (cue(7.4)) this.audio.latch(true).forEach(play);
      this.shade(t >= 8.25 ? 1 : 0);
      if (t >= 8.25 && !this.caption.textContent) this.caption.textContent = 'Kamu berhasil kabur.';
      if (t >= 10.5) this.finish(false);
    }
  }

  private shade(darkness: number): void {
    this.dialog.setAttribute('style', '--gelap:' + darkness);
  }

  private stopSounds(): void {
    for (const sound of this.sounds) this.audio.stopCue(sound);
    this.sounds.length = 0;
  }

  dispose(): void {
    this.stopSounds();
    this.camera.position.copy(this.origin);
    this.camera.quaternion.copy(this.view);
    this.pane?.dispose();
    if (this.fog) this.world.fog = this.fog;
    this.dialog.close();
    this.dialog.remove();
  }
}
