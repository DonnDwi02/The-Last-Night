import * as THREE from 'three';
import type { Ambience } from '../systems/Ambience';
import { StoryPhone } from './StoryPhone';
import { registerPage, slidingPanels, storyGate, storyGuard } from './StoryProps';

const { smoothstep, lerp } = THREE.MathUtils;
const INTRO_END = 13;
const GATE_START = 5.65;
const GATE_SHUT = 8.5;
const CHASE_START = 4.65;
const AT_BARS = GATE_SHUT + 1.65;
const CHASE_STEPS = 20;
const RETREAT = 13;
const PHONE_UP = 15.7;
const CALL_AT = 18;
const ESCAPE_END = CALL_AT + 12.9;

function chaseProgress(t: number) {
  const linear = THREE.MathUtils.clamp((t - CHASE_START) / (AT_BARS - CHASE_START), 0, 1);
  return lerp(linear, smoothstep(linear, 0, 1), .35);
}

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
  private readonly zoom: number;
  private readonly threshold?: THREE.Vector3;
  private readonly panels?: ReturnType<typeof slidingPanels>;
  private page?: ReturnType<typeof registerPage>;
  private guard?: ReturnType<typeof storyGuard>;
  private readonly pane?: ReturnType<typeof porchWindow>;
  private readonly fog?: THREE.Fog;
  private readonly gateLight?: THREE.PointLight;
  private readonly gate?: ReturnType<typeof storyGate>;
  private readonly escapeAudio?: ReturnType<Ambience['prepareEscapeAudio']>;
  private phone?: StoryPhone;
  private callTrack?: HTMLAudioElement;
  private callWait = 0;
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
    private readonly renderer: THREE.WebGLRenderer,
    private readonly husband?: THREE.Group,
  ) {
    this.origin = camera.position.clone();
    this.view = camera.quaternion.clone();
    this.zoom = camera.zoom;
    const door = house.getObjectByName(kind === 'intro' ? 'Bedroom Door' : 'Main Exit Door');
    this.threshold = door?.position.clone();
    if (kind === 'intro') {
      this.panels = slidingPanels(door, house.getObjectByName('Keypad'));
      this.page = registerPage(house);
    } else {
      this.escapeAudio = audio.prepareEscapeAudio();
      if (door) this.gate = storyGate(door);
      this.pane = porchWindow(house);
      this.gateLight = new THREE.PointLight(0xa6d6ff, 0, 9);
      this.gateLight.position.set(.35, 2.6, (this.threshold?.z ?? 34) + 2.3);
      world.add(this.gateLight);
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
    // Audio starts asynchronously, especially on slower devices. Keep the
    // subtitles and phone on its clock, but never hang on a stalled download.
    const track = this.callTrack;
    if (track && !track.paused && !track.ended && Number.isFinite(track.currentTime)) {
      const ahead = prev + dt - CALL_AT - track.currentTime;
      const wait = Math.min(dt, 2 - this.callWait, Math.max(0, ahead));
      dt -= wait;
      this.callWait += wait;
    }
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
      const closed = smoothstep(t, GATE_START, GATE_SHUT);
      const rush = chaseProgress(t);
      this.escape(t, closed, rush);
      for (let i = 0; i < 6; i++) if (cue(.16 + i * .39)) play(this.audio.escapeStep(i));
      for (let i = 0; i < 6; i++) if (cue(RETREAT + .22 + i * .52)) play(this.audio.escapeStep(i));
      // In Walk, right and left soles land at .39 and .89 of each cycle.
      // Play one contact even if a slow frame crossed multiple steps.
      const contacts = Math.floor(rush * CHASE_STEPS + .22);
      if (contacts > Math.floor(chaseProgress(prev) * CHASE_STEPS + .22)) {
        play(this.audio.approachingStep(contacts - 1, rush));
      }
      if (cue(GATE_SHUT)) this.audio.latch(false).forEach(play);
      if (cue(GATE_SHUT + .6)) this.pane?.off();
      if (cue(PHONE_UP)) {
        this.phone = new StoryPhone();
        this.dialog.append(this.phone.element);
        play(this.audio.archivePaper());
      }
      if (cue(CALL_AT)) this.callTrack = this.escapeAudio?.play();
      const callTime = t - CALL_AT;
      const lift = smoothstep(t, PHONE_UP, PHONE_UP + .85);
      const reflection = this.phone?.frame(callTime, lift, this.reduced, this.guard?.actor, this.renderer) ?? 0;
      const fade = smoothstep(callTime, 10.45, 12.5);
      this.escapeAudio?.frame(closed, reflection * (1 - fade));
      this.shade(.65 * lift + .35 * fade, fade);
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
    this.panels?.slide(-1.46 * (1 - closed));
    const rise = this.reduced ? 1 : smoothstep(t, 6.65, 10);
    this.camera.position.copy(this.origin);
    this.camera.position.y -= (1 - rise) * .86;
    this.camera.position.z += (1 - rise) * 1.05;
    this.camera.quaternion.copy(this.view);
    this.camera.rotateX(.23 * (1 - rise));
    this.shade(1 - smoothstep(t, 3.6, 4.35));
  }

  private escape(t: number, closed: number, rush: number): void {
    const through = this.reduced ? 1 : smoothstep(t, 0, 2.55);
    const turn = this.reduced ? 1 : smoothstep(t, 2.15, 5.3);
    const retreat = this.reduced ? Number(t >= RETREAT + 1.5) : smoothstep(t, RETREAT, PHONE_UP + .5);
    const lookDown = this.reduced ? 0 : smoothstep(t, PHONE_UP, PHONE_UP + .95);
    this.camera.position.x = lerp(this.origin.x, 0, through) + retreat * .55;
    this.camera.position.y = lerp(this.origin.y, 1.65, through);
    this.camera.position.z = lerp(this.origin.z, (this.threshold?.z ?? 34) + 4, through) + retreat * 3.65;
    const pitch = .065 * turn - .08 * smoothstep(t, GATE_SHUT, AT_BARS);
    this.camera.rotation.set(pitch - lookDown * .84, Math.PI * (1 - turn) + .065 * retreat, 0, 'YXZ');
    // Keep both posts in shot until the leaves meet. Only then push in on the face.
    const wide = Math.min(1.15, this.camera.aspect * .81);
    const closeUp = this.reduced ? 0 : smoothstep(t, GATE_SHUT + .2, AT_BARS + 1.45) * (1 - retreat);
    this.setZoom(lerp(wide, 2.45, closeUp));
    if (this.gateLight) {
      this.gateLight.intensity = (15 + 3 * smoothstep(t, GATE_SHUT, AT_BARS)) * turn * (1 - retreat * .85);
    }
    this.gate?.close(closed);
    if (this.threshold) {
      this.showGuard();
      this.guard?.atGate(this.threshold, this.camera.position, rush, CHASE_STEPS);
    }
    const callTime = t - CALL_AT;
    this.subtitle(t < 3.6 ? 'Gerbangnya terbuka. Lari!' :
      t < GATE_START ? 'Dia masih mengejarku.' :
      t < GATE_SHUT ? '[Gerbang besi berderit]' :
      t < AT_BARS ? '[Selot terkunci]' :
      t < RETREAT ? 'Dia tertahan di balik pagar.' :
      t < 15.2 ? 'Aku berhasil keluar.' :
      callTime < 0 ? 'Foto daftar tahanan itu masih tersimpan.' :
      callTime < 2.15 ? '[Ponsel berdering]' :
      callTime < 2.65 ? '' :
      callTime < 6 ? '“Kamu belum benar-benar pergi.”' : '');
  }

  private setZoom(zoom: number): void {
    if (this.camera.zoom === zoom) return;
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
  }

  private shade(darkness: number, fade = 0): void {
    this.dialog.setAttribute('style', '--gelap:' + darkness + ';--fade:' + fade);
  }

  private stopSounds(): void {
    for (const sound of this.sounds) this.audio.stopCue(sound);
    this.sounds.length = 0;
  }

  dispose(): void {
    this.stopSounds();
    this.escapeAudio?.dispose();
    this.gate?.dispose();
    this.gateLight?.removeFromParent();
    this.setZoom(this.zoom);
    this.camera.position.copy(this.origin);
    this.camera.quaternion.copy(this.view);
    this.guard?.dispose();
    this.page?.dispose();
    this.panels?.dispose();
    this.pane?.dispose();
    if (this.fog) this.world.fog = this.fog;
    this.dialog.close();
    this.dialog.remove();
  }
}
