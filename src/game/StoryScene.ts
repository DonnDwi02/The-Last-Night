import * as THREE from 'three';
import type { Ambience } from '../systems/Ambience';
import { registerPage, slidingPanels, storyGuard } from './StoryProps';

const { smoothstep, lerp } = THREE.MathUtils;
const INTRO_END = 13;
const ESCAPE_END = 10.5;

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
  private readonly threshold?: THREE.Vector3;
  private readonly panels: ReturnType<typeof slidingPanels>;
  private page?: ReturnType<typeof registerPage>;
  private guard?: ReturnType<typeof storyGuard>;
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
    private readonly husband?: THREE.Group,
  ) {
    this.origin = camera.position.clone();
    this.view = camera.quaternion.clone();
    const door = house.getObjectByName(kind === 'intro' ? 'Bedroom Door' : 'Main Exit Door');
    this.threshold = door?.position.clone();
    this.panels = slidingPanels(door, kind === 'intro' ? house.getObjectByName('Keypad') : undefined);
    if (kind === 'intro') this.page = registerPage(house);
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
      this.update(INTRO_END - this.elapsed, true);
    } else this.finish(pad);
  }

  update(dt: number, skip = false): void {
    if (this.ready) return;
    const prev = this.elapsed;
    const t = this.elapsed += dt;
    const cue = (at: number) => !skip && prev < at && t >= at;
    const play = (sound?: HTMLAudioElement) => { if (sound) this.sounds.push(sound); };
    if (this.kind === 'intro') {
      if (cue(.35)) play(this.audio.archivePaper());
      if (cue(3.25)) this.audio.playLatch();
      if (cue(6.65)) this.audio.latch(false).forEach(play);
      for (let i = 0; i < 6; i++) if (cue(7 + i * .72)) play(this.audio.departingStep(i));
      this.intro(t);
      if (t >= INTRO_END) {
        this.ready = true;
        this.button.textContent = 'Mulai';
        this.dialog.className = 'story-scene story-ready';
      }
    } else {
      for (let i = 0; i < 6; i++) if (cue(4.35 + i * .5)) play(this.audio.departingStep(5 - i));
      if (cue(6.2)) this.pane?.off();
      if (cue(7.4)) this.audio.latch(true).forEach(play);
      this.escape(t);
      if (t >= ESCAPE_END) this.finish(false);
    }
  }

  private subtitle(text: string): void {
    if (this.caption.textContent !== text) this.caption.textContent = text;
  }

  private showGuard(): void {
    // The model loads asynchronously. Never hold up a scene or a skip for it.
    if (!this.guard && this.husband?.children.length) this.guard = storyGuard(this.husband, this.world);
  }

  private intro(t: number): void {
    this.subtitle(t < 3.6 ? 'Katanya Mira pergi. Tapi namanya ada di daftar tahanan.' :
      t < 6.65 ? 'Pemilik rumah memergokiku memotret halaman itu.' :
      t < 10 ? 'Dia mengunciku di bawah tanah. Aku harus keluar.' :
      'Nomor di pintu ini sama dengan nomor sel di sebelah nama Mira.');
    if (t < 3.6 && this.page) {
      this.page.frame(this.camera, this.reduced ? .65 : smoothstep(t, 0, 3.2));
      this.dialog.className = 'story-scene story-photo';
      this.shade(1 - smoothstep(t, 0, .45) + smoothstep(t, 3.2, 3.45));
      return;
    }
    if (this.page) {
      this.page.dispose();
      this.page = undefined;
      this.dialog.className = 'story-scene';
    }
    if (this.threshold && t >= 3.6 && t < 6.65) {
      this.showGuard();
      this.guard?.atDoor(this.threshold, t - 3.6);
    } else if (this.guard) {
      this.guard.dispose();
      this.guard = undefined;
    }
    const closed = this.reduced ? Number(t >= 6.65) : smoothstep(t, 6.12, 6.65);
    this.panels.slide(-1.46 * (1 - closed));
    const rise = this.reduced ? 1 : smoothstep(t, 6.65, 10);
    this.camera.position.copy(this.origin);
    this.camera.position.y -= (1 - rise) * .86;
    this.camera.position.z += (1 - rise) * 1.05;
    this.camera.quaternion.copy(this.view);
    this.camera.rotateX(.23 * (1 - rise));
    this.shade(1 - smoothstep(t, 3.6, 4.35));
  }

  private escape(t: number): void {
    const through = this.reduced ? 1 : smoothstep(t, 0, 1.6);
    const turn = this.reduced ? 1 : smoothstep(t, 1.6, 5.5);
    this.camera.position.x = lerp(this.origin.x, 0, through);
    this.camera.position.z = lerp(this.origin.z, 35.8, through);
    const pitch = this.reduced ? .09 : .2 * turn - .23 * smoothstep(t, 6.2, 7.25);
    this.camera.rotation.set(pitch, Math.PI * (1 - turn), 0, 'YXZ');
    if (this.threshold && t >= 4) {
      this.showGuard();
      this.guard?.atGate(this.threshold, t);
    }
    if (this.reduced ? t >= 7.4 : t >= 6.65) this.panels.slide(-7.1 * (1 - smoothstep(t, 6.65, 7.4)));
    this.subtitle(t < 3.5 ? 'Aku sudah di luar.' :
      t < 6.2 ? 'Langkah itu lagi. Makin dekat.' :
      t < 8.25 ? 'Kututup gerbang tepat di depannya.' :
      'Saat fajar, kuserahkan foto itu ke polisi.');
    this.shade(smoothstep(t, 8, 8.25));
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
    this.guard?.dispose();
    this.page?.dispose();
    this.panels.dispose();
    this.pane?.dispose();
    if (this.fog) this.world.fog = this.fog;
    this.dialog.close();
    this.dialog.remove();
  }
}
