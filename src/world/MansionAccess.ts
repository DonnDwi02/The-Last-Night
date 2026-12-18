import * as THREE from 'three';

// Open spans measured at torso height in the L1/L2 architecture meshes.
// Names identify the opening, including rooms that have two entrances.
export function addRoomDoors(root: THREE.Group): THREE.Group[] {
  const doors: THREE.Group[] = [];
  const oak = new THREE.MeshStandardMaterial({ color: 0x603b2c, roughness: 0.81 });
  const inset = new THREE.MeshStandardMaterial({ color: 0x371f1b });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc58e48, emissive: 0x36220a });
  const lock = new THREE.MeshStandardMaterial({ color: 0xb74028, emissive: 0x500c04 });
  for (const level of [1, 2]) {
    const lower = level === 1;
    const door = (room: string, x: number, z: number, acrossX = false, width = 1.29, locked = false) => {
      const group = new THREE.Group();
      group.name = 'L' + level + ' ' + room;
      group.position.set(x, lower ? 1.27 : 4.74, z);
      group.rotation.y = acrossX ? 0 : Math.PI / 2;
      group.userData.roomDoor = true;
      const roomKey = lower ? undefined : ({
        'Primary bedroom': 'Ivory Key', 'West passage': 'Ivory Key',
        'Bedroom 3': 'Cobalt Key', 'East passage': 'Cobalt Key',
        'Bathroom': 'Copper Key', 'Bathroom passage': 'Copper Key',
      } as Record<string,string>)[room];
      group.userData.key = locked ? 'Master Key' : roomKey;
      group.userData.requiresKey = !!group.userData.key;
      group.userData.width = width;
      // Keep the archive crate in view and clear the bathtub and L1 fixtures.
      const hand = room === 'Archive' || room === 'Bathroom' || room === 'Bedroom 3' ||
        (lower && room === 'East passage') ? -1 : 1;
      // Swing away from the bathroom mirror and the music-room metalwork.
      const outward = room === 'Bathroom' || (lower && room === 'East passage');
      group.userData.swing = (outward ? -1 : 1) * hand * (acrossX || x < 0 ? 1 : -1) * Math.PI / 2;
      const hinge = new THREE.Group();
      hinge.position.x = hand * (-width / 2 + 0.04);
      group.add(hinge);
      const part = (w: number, h: number, d: number, px: number, py: number, mat: THREE.Material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(px - hinge.position.x, py, 0);
        mesh.receiveShadow = true;
        hinge.add(mesh);
        return mesh;
      };
      part(width, 2.24, 0.07, 0, 1.12, oak).userData.collisionEligible = true;
      part(width - 0.28, 0.64, 0.082, 0, 0.51, inset);
      part(width - 0.28, 1.08, 0.082, 0, 1.56, inset);
      part(0.08, 0.29, 0.095, hand * (width / 2 - 0.105), 1.04, group.userData.requiresKey ? lock : brass);
      part(0.19, 0.043, 0.155, hand * (width / 2 - 0.16), 1.07, brass);
      for (const h of [0.23, 1.11, 2]) part(0.048, 0.14, 0.094, hinge.position.x, h, brass);
      root.add(group);
      doors.push(group);
    };
    door(lower ? 'Kitchen' : 'Bathroom', -5.2, -5.54);
    door(lower ? 'Dining' : 'Family', -5.2, 1.42);
    door(lower ? 'Library' : 'Primary bedroom', -13, -4.02);
    door(lower ? 'Living room' : 'Child bedroom', -13, 3.02);
    door('West passage', -18.51, 0, true);
    door(lower ? 'Kitchen passage' : 'Bathroom passage', -9.07, lower ? -1.49 : -2.5, true);
    door(lower ? 'Music room' : 'Bedroom 3', 5.2, -5.54);
    door(lower ? 'Study' : 'Upper study', 5.2, 1.47);
    door(lower ? 'Guest room' : 'Bedroom 4', 13, -4.04);
    door(lower ? 'Lounge' : 'Archive', 13, 2.03, false, 1.29, !lower);
    door('East passage', 8.92, -1, true);
    door(lower ? 'Guest passage' : 'Archive passage', 17.5, -1, true, 1.29, !lower);
    if (lower) door('WC', 18.46, 0.8, false, 1.15);
  }
  // The narrow throat at the foot of the prison stairs is the only exit.
  const gate = new THREE.Group();
  gate.name = 'B1 Stair gate';
  gate.position.set(-18, -4.5, 5.55);
  Object.assign(gate.userData, {roomDoor:true, requiresKey:true, key:'Basement Key', swing:Math.PI/2, width:1.27});
  const hinge = new THREE.Group();
  hinge.position.x = -0.61;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.55, 0.075), inset);
  leaf.position.set(0.61,1.275,0);
  leaf.userData.collisionEligible = true;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14,0.22,0.12),lock);
  plate.position.set(1.08,1.2,0);
  hinge.add(leaf,plate);
  gate.add(hinge);
  root.add(gate);
  doors.push(gate);
  return doors;
}

// Keep the artist's original ironwork. Separate just the bars at the end of
// the drive from the combined exterior primitive so the exit owns its visuals.
export function bindEstateGate(root: THREE.Group): THREE.Group {
  const gate = new THREE.Group();
  gate.name = 'Main Exit Door';
  gate.position.z = 34;
  gate.userData.isMainExit = true;
  const iron = root.getObjectByName('Exterior_Details')?.children.find(
    o => o instanceof THREE.Mesh && o.material.name === 'iron') as THREE.Mesh | undefined;
  if (iron) {
    const geometry = iron.geometry;
    const pos = geometry.getAttribute('position');
    const bars: number[] = [], rest: number[] = [];
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? pos.count); i += 3) {
      const ids = [i, i+1, i+2].map(j => index ? index.getX(j) : j);
      const isGate = ids.every(j => Math.abs(pos.getX(j)) <= 3.51 && Math.abs(pos.getZ(j) - 34) < 0.1);
      (isGate ? bars : rest).push(...ids);
    }
    const leaf = geometry.clone();
    leaf.setIndex(bars);
    geometry.setIndex(rest);
    const mesh = new THREE.Mesh(leaf.toNonIndexed(), iron.material);
    mesh.position.z = -34;
    gate.add(mesh);
  }
  const solid = new THREE.Mesh(new THREE.BoxGeometry(7.02, 3, 0.14), new THREE.MeshBasicMaterial({visible:false}));
  solid.position.y = 1.5;
  solid.userData.collisionEligible = true;
  gate.add(solid);
  root.add(gate);
  return gate;
}

// Cabinet is baked into several material primitives. Move all its vertices
// together along the bathroom wall, clear of the bedroom threshold.
export function clearBathroom(mesh: THREE.Mesh): void {
  const p = mesh.geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (x > -12.39 && x < -11.53 && z > -4.38 && z < -2.87) {
      p.setXYZ(i, x - 0.52, p.getY(i), z - 1.8);
    }
  }
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
}

// The B1 storage bay reuses a prison cell. Remove only its baked bed and
// sanitary fixtures; shared material primitives also contain neighbouring cells.
export function clearStorageFixtures(mesh: THREE.Mesh): void {
  if (Array.isArray(mesh.material) ||
      !/^(iron|cloth|rust|TLN \| (Blackened steel|Antique brass|Burlap|Enamel|Coal))$/.test(mesh.material.name)) return;
  const { index, attributes: { position } } = mesh.geometry;
  const keep: number[] = [];
  const count = index?.count ?? position.count;
  const inside = (i: number) => position.getX(i) > .15 && position.getX(i) < 2.7 &&
    position.getZ(i) > 3 && position.getZ(i) < 5.1 &&
    position.getY(i) >= -4.52 && position.getY(i) < -3.4;
  for (let i = 0; i < count; i += 3) {
    const a = index?.getX(i) ?? i, b = index?.getX(i+1) ?? i+1, c = index?.getX(i+2) ?? i+2;
    if (!inside(a) || !inside(b) || !inside(c)) keep.push(a,b,c);
  }
  if (keep.length !== count) mesh.geometry.setIndex(keep);
}

export function addPickup(root: THREE.Group, name: 'Flashlight' | 'Stun Device', z: number): void {
  const item = new THREE.Group();
  item.name = name;
  item.position.set(-16.26, -3.414, z);
  const rubber = new THREE.MeshStandardMaterial({color:0x252a31, roughness:0.68});
  const alloy = new THREE.MeshStandardMaterial({color:0x9c9280, metalness:0.42});
  const amber = new THREE.MeshStandardMaterial({color:0xf3b453, emissive:0x713600});
  const blue = new THREE.MeshBasicMaterial({color:0x91e8ff});
  const part = (shape: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(shape, mat);
    mesh.position.set(x,y,z);
    item.add(mesh);
    return mesh;
  };
  if (name === 'Flashlight') {
    const ring = (r: number, length: number, offset: number, mat: THREE.Material) =>
      part(new THREE.CylinderGeometry(r,r,length,20), mat, 0,0,offset).rotation.x = Math.PI / 2;
    ring(0.05,0.29,-0.035,rubber);
    for (let i=0; i<5; i++) ring(0.053,0.009,-0.15+i*0.026,alloy);
    ring(0.057,0.02,0.045,amber);
    part(new THREE.CylinderGeometry(0.08,0.05,0.09,20),alloy,0,0,0.11).rotation.x = Math.PI/2;
    ring(0.081,0.04,0.17,rubber);
    ring(0.066,0.006,0.191,blue);
    item.rotation.y = -0.5;
  } else {
    // Fictional handheld pulse unit with a luminous coil and battery gauge.
    part(new THREE.CapsuleGeometry(0.074,0.155,6,16),rubber,0,0,0).rotation.x = Math.PI/2;
    for (let i=0; i<3; i++) {
      part(new THREE.TorusGeometry(0.074,0.008,6,24),i===1?blue:alloy,0,0,0.035+i*0.024);
      part(new THREE.BoxGeometry(0.012,0.052,0.012),amber,-0.074,0,-0.068+i*0.021).userData.charge = i+1;
    }
    part(new THREE.SphereGeometry(0.039,16,12),blue,0,0,0.14);
    item.rotation.y = 0.24;
  }
  root.add(item);
}

// Flatten the baked refrigerator into the rear of the interactive shell in the south-west
// corner facing into the kitchen. The source primitives share materials.
export function relocateFridge(mesh: THREE.Mesh): void {
  if (Array.isArray(mesh.material) || !/Ivory|Enamel|Blackened steel/.test(mesh.material.name)) return;
  const p = mesh.geometry.getAttribute('position');
  const n = mesh.geometry.getAttribute('normal');
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), z=p.getZ(i);
    if (x < -6.82 || x > -5.90 || z < -6.81 || z > -5.65) continue;
    p.setXYZ(i,-11.85-(x+6.361),p.getY(i),-2.07-(z+6.31)*0.025);
    if (n) n.setXYZ(i,-n.getX(i),n.getY(i),-n.getZ(i));
  }
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
}
