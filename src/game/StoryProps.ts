import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// The phone briefly shows the very page Nara photographed in the opening.
export function registerImage() {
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
  return canvas;
}

// A temporary page on the guard's book. It never becomes a collectible or a collider.
export function registerPage(house: THREE.Object3D) {
  const book = house.getObjectByName('Duty register');
  if (!book) return;
  const canvas = registerImage();
  if (!canvas) return;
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

// bindEstateGate keeps both leaves in a single non-indexed iron mesh.
function splitLeaves(gate: THREE.Object3D, iron: THREE.Mesh) {
  const pos = iron.geometry.getAttribute('position');
  const sides: number[][] = [[], []];
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    // Only the inner faces of the meeting stiles overlap the seam by 1 cm.
    const left = Math.abs(x) < .015 ? x > 0 : x < 0;
    sides[left ? 0 : 1].push(i, i + 1, i + 2);
  }
  return sides.map((indices, index) => {
    const hinge = new THREE.Group();
    hinge.position.x = index === 0 ? -3.5 : 3.5;
    const geometry = iron.geometry.clone();
    geometry.setIndex(indices);
    const bars = new THREE.Mesh(geometry, iron.material);
    bars.position.copy(iron.position).sub(hinge.position);
    hinge.add(bars);
    gate.add(hinge);
    return { hinge, geometry };
  });
}

// The victory save already records the successful exit. Only the scene owns
// the temporary latch, including on builds without separable ironwork.
export function storyGate(gate: THREE.Object3D) {
  const iron = gate.children.find(node => node instanceof THREE.Mesh && node.material.name === 'iron');
  const leaves = iron instanceof THREE.Mesh ? splitLeaves(gate, iron) : [];
  const visible = gate.visible, ironVisible = iron?.visible;
  const { isOpen, locked } = gate.userData;
  let latched = false;
  return {
    close(progress: number) {
      latched ||= progress >= 1;
      gate.visible = latched || leaves.length > 0;
      if (latched) {
        gate.userData.isOpen = false;
        gate.userData.locked = true;
      }
      if (iron) iron.visible = latched;
      for (const [i, { hinge }] of leaves.entries()) {
        hinge.visible = !latched;
        hinge.rotation.y = latched ? 0 : (i === 0 ? 1 : -1) * (1 - progress) * Math.PI / 2;
      }
    },
    dispose() {
      gate.visible = visible;
      if (iron) iron.visible = ironVisible!;
      if (isOpen === undefined) delete gate.userData.isOpen;
      else gate.userData.isOpen = isOpen;
      if (locked === undefined) delete gate.userData.locked;
      else gate.userData.locked = locked;
      for (const { hinge, geometry } of leaves) {
        hinge.removeFromParent();
        geometry.dispose();
      }
    },
  };
}

// Share the loaded meshes and textures, but keep bones, clip times and transforms
// independent of the live guard, even if he was stunned when the gate opened.
export function storyGuard(source: THREE.Group, world: THREE.Scene) {
  const actor = clone(source);
  // The live rig may have a height offset from climbing stairs.
  if (actor.children[0]) actor.children[0].position.y = 0;
  const visible = source.visible;
  source.visible = false;
  actor.visible = true;
  world.add(actor);
  const mixer = new THREE.AnimationMixer(actor);
  const play = (name: string) => {
    const clip = actor.animations.find(a => a.name.toLowerCase() === name);
    return clip && mixer.clipAction(clip).play();
  };
  const idle = play('idle'), walk = play('walk');
  return {
    actor,
    atDoor(threshold: THREE.Vector3, time: number) {
      actor.position.copy(threshold);
      actor.position.z += .55;
      actor.rotation.y = Math.PI;
      idle?.setEffectiveWeight(1);
      walk?.setEffectiveWeight(0);
      // The idle clip turns his head away. Leave him staring into the cell.
      mixer.setTime(1.5 * (1 - THREE.MathUtils.smoothstep(time, .5, 1.55)));
    },
    atGate(threshold: THREE.Vector3, eye: THREE.Vector3, rush: number, steps: number) {
      actor.position.copy(threshold);
      // GhostAI's model pivot already faces local +Z. Aim that axis along
      // the actual path, then follow Nara with the gaze from inside the bars.
      const dx = -.3, dz = 13;
      actor.position.x += .24 - dx * (1 - rush);
      actor.position.z -= .62 + dz * (1 - rush);
      const still = THREE.MathUtils.smoothstep(rush, .96, 1);
      const watch = Math.atan2(eye.x - actor.position.x, eye.z - actor.position.z);
      actor.rotation.set(0, THREE.MathUtils.lerp(Math.atan2(dx, dz), watch, still), 0);
      idle?.setEffectiveWeight(still);
      walk?.setEffectiveWeight(1 - still);
      // One loop covers two 65 cm steps. Stop advancing when the feet stop.
      if (walk) walk.time = (rush * steps / 2 % 1) * walk.getClip().duration;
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
