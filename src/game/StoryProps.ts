import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// A temporary page on the guard's book. It never becomes a collectible or a collider.
export function registerPage(house: THREE.Object3D) {
  const book = house.getObjectByName('Duty register');
  if (!book) return;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 960;
  const ink = canvas.getContext('2d');
  if (!ink) return;
  const paper = ink.createLinearGradient(0, 0, 768, 90);
  paper.addColorStop(0, '#796044');
  paper.addColorStop(.09, '#cfb68a');
  paper.addColorStop(.55, '#ebdcbb');
  paper.addColorStop(1, '#b79b70');
  ink.fillStyle = paper;
  ink.fillRect(0, 0, 768, 960);
  ink.fillStyle = '#382b23';
  ink.textAlign = 'center';
  ink.font = 'bold 52px Georgia, serif';
  ink.fillText('DAFTAR TAHANAN', 384, 170);
  ink.font = 'bold 26px monospace';
  ink.fillText('N A M A', 263, 269);
  ink.fillText('S E L', 597, 269);
  ink.fillRect(80, 210, 608, 5);
  ink.fillRect(475, 215, 2, 605);
  for (let y = 300; y <= 820; y += 104) ink.fillRect(80, y, 608, 2);
  ink.font = 'italic bold 80px Georgia, serif';
  ink.fillText('Mira', 263, 483);
  ink.fillText('B1', 597, 483);
  ink.strokeStyle = '#91251a';
  ink.lineWidth = 7;
  ink.beginPath();
  ink.ellipse(263, 454, 149, 67, -.1, 0, Math.PI * 2);
  ink.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const page = new THREE.Mesh(new THREE.PlaneGeometry(.30, .38),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  page.rotation.x = -Math.PI / 2;
  page.position.y = .011;
  book.add(page);
  const target = book.localToWorld(new THREE.Vector3(0, .011, .035));
  const eye = new THREE.Vector3();
  return {
    frame(camera: THREE.PerspectiveCamera, progress: number) {
      const distance = (.37 - .12 * progress) / Math.min(1, camera.aspect);
      eye.set(.027, distance, distance * .46);
      camera.position.copy(book.localToWorld(eye));
      camera.lookAt(target);
    },
    dispose() {
      page.removeFromParent();
      page.geometry.dispose();
      page.material.dispose();
      map.dispose();
    },
  };
}

// Only the rendered panels move. The simulation is paused and retains its door/save state.
export function slidingPanels(...nodes: (THREE.Object3D | undefined)[]) {
  const panels = nodes.flatMap(node => node ? [{ node, x: node.position.x, visible: node.visible }] : []);
  return {
    slide(offset: number) {
      for (const {node, x} of panels) {
        node.visible = true;
        node.position.x = x + offset;
      }
    },
    dispose() {
      for (const {node, x, visible} of panels) {
        node.position.x = x;
        node.visible = visible;
        node.updateWorldMatrix(true, true);
      }
    },
  };
}

// Share the loaded meshes and textures, but keep bones, clip times and transforms
// independent of the live guard, even if he was stunned when the gate opened.
export function storyGuard(source: THREE.Group, world: THREE.Scene) {
  const actor = clone(source);
  const visible = source.visible;
  source.visible = false;
  actor.visible = true;
  world.add(actor);
  const mixer = new THREE.AnimationMixer(actor);
  const play = (name: string) => {
    const clip = actor.animations.find(a => a.name.toLowerCase() === name);
    return clip && mixer.clipAction(clip).play();
  };
  const idle = play('idle'), walk = play('walk'), attack = play('attack');
  return {
    atDoor(threshold: THREE.Vector3, time: number) {
      actor.position.copy(threshold);
      actor.position.z += .55;
      actor.rotation.y = Math.PI;
      idle?.setEffectiveWeight(1);
      walk?.setEffectiveWeight(0);
      attack?.setEffectiveWeight(0);
      // The idle clip turns his head away. Leave him staring into the cell.
      mixer.setTime(1.5 * (1 - THREE.MathUtils.smoothstep(time, .5, 1.55)));
    },
    atGate(threshold: THREE.Vector3, time: number) {
      const rush = THREE.MathUtils.clamp((time - 4) / 3, 0, 1);
      actor.position.copy(threshold);
      actor.position.x += .19 * rush;
      actor.position.z -= .62 + 8 * (1 - rush);
      actor.rotation.y = 0;
      const strike = THREE.MathUtils.smoothstep(time, 6.7, 7.05);
      idle?.setEffectiveWeight(0);
      walk?.setEffectiveWeight(1 - strike);
      attack?.setEffectiveWeight(strike);
      if (walk) walk.time = ((time - 4) * 1.65) % walk.getClip().duration;
      if (attack) attack.time = Math.max(0, time - 6.7);
      mixer.update(0);
    },
    dispose() {
      source.visible = visible;
      actor.removeFromParent();
      const skeletons = new Set<THREE.Skeleton>();
      actor.traverse(node => { if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton); });
      skeletons.forEach(skeleton => skeleton.dispose());
    },
  };
}
