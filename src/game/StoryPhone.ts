import * as THREE from 'three';
import { registerImage } from './StoryProps';

// Capture the same pose once, without the bars, for the reflection in the glass.
function reflect(actor: THREE.Object3D, renderer: THREE.WebGLRenderer, screen: HTMLCanvasElement) {
  const ctx = screen.getContext('2d');
  if (!ctx) return;
  const w = screen.width = 320, h = screen.height = 640;
  const target = new THREE.WebGLRenderTarget(w, h);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const previous = renderer.getRenderTarget();
  const parent = actor.parent;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const key = new THREE.DirectionalLight(0xb9e7ff, 1.65);
  key.position.set(-1, -.6, .8);
  const lens = new THREE.PerspectiveCamera(39, w / h, .05, 3);
  lens.position.copy(actor.position);
  lens.position.y += 1.67;
  lens.position.z += 1.05;
  try {
    scene.add(actor, key);
    renderer.setRenderTarget(target);
    renderer.render(scene, lens);
    const frame = ctx.createImageData(w, h);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, new Uint8Array(frame.data.buffer));
    ctx.putImageData(frame, 0, 0);
  } finally {
    renderer.setRenderTarget(previous);
    target.dispose();
    parent?.add(actor);
  }
}

export class StoryPhone {
  readonly element = document.createElement('div');
  private readonly status = document.createElement('span');
  private readonly glass = document.createElement('canvas');
  private reflected = false;

  constructor() {
    this.element.className = 'story-phone';
    this.element.setAttribute('aria-hidden', 'true');
    const call = document.createElement('div');
    call.className = 'phone-call';
    call.innerHTML = `<strong>Nomor tak dikenal</strong>
      <svg viewBox="0 0 32 32" fill="currentColor">
        <path d="M3 17Q16 5 29 17L27 22L21 20V17Q16 15 11 17V20L5 22Z"/>
      </svg>`;
    this.glass.className = 'phone-glass';
    call.append(this.status);
    this.element.append(call);
    const register = registerImage();
    if (register) {
      const photo = document.createElement('div');
      photo.className = 'phone-archive';
      const stamp = document.createElement('time');
      stamp.dateTime = '1987-10-14';
      stamp.textContent = '14 OKT 1987';
      photo.append(register, stamp);
      this.element.append(photo);
    }
    this.element.append(this.glass);
  }

  frame(t: number, lift: number, reduced: boolean, actor: THREE.Object3D | undefined, renderer: THREE.WebGLRenderer) {
    const { smoothstep } = THREE.MathUtils;
    if (!this.reflected && actor && t >= 1) {
      reflect(actor, renderer, this.glass);
      this.reflected = true;
    }
    const ringing = t >= 0 && t < 2.15;
    const status = t < 2.15 ? 'Panggilan masuk' : t < 5.95 ? '00:0' + Math.floor(t - 2.15) : 'Panggilan berakhir';
    if (this.status.textContent !== status) this.status.textContent = status;
    // The call interrupts Nara's photo. Let the display go dark before the
    // reflection appears so neither the caller ID nor the photo covers it.
    const photo = 1 - smoothstep(t, -.15, 0);
    const call = (1 - photo) * (1 - smoothstep(t, 5.8, 6.05));
    const face = smoothstep(t, 6.25, 7.5);
    const tilt = reduced ? 0 : -3 + 12 * (1 - lift) + (ringing ? Math.sin(t * 50) * .85 : 2 * photo + 4 * face);
    this.element.setAttribute('style',
      '--lift:' + (reduced ? 1 : lift) + ';--tilt:' + tilt + 'deg;--face:' + face +
      ';--photo:' + photo + ';--call:' + call + ';--call-color:' + (ringing ? '#389a77' : '#b23e44') + ';--glow:' + lift);
    return face;
  }
}
