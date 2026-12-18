import * as THREE from 'three';

export const relayOrder = [2, 3, 1] as const;

// Assemble mission props before building the static octree. Keep the original
// item nodes so pickup, drop, hand models and v1 save IDs all refer to one item.
export function prepareExploration(root: THREE.Object3D): THREE.Mesh[] {
  if (!root.userData.authoredMansion) return [];
  for (const name of ['Stun Device', 'Stun Device crate']) {
    const part = root.getObjectByName(name)!;
    part.position.set(2, part.position.y, 3.25);
  }

  // Three mechanical contacts on the lounge side of the shared wall.
  const plate = new THREE.Mesh(new THREE.BoxGeometry(.08, .55, 1.22),
    new THREE.MeshStandardMaterial({ color: 0x3c3226, roughness: .76 }));
  plate.name = 'Lounge relay';
  plate.position.set(13.12, 2.59, .44);
  root.add(plate);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc79b54, emissive: 0x613915 });
  const marks = new THREE.MeshBasicMaterial({ color: 0x251707 });
  const contacts = [1, 2, 3].map(n => {
    const contact = new THREE.Mesh(new THREE.BoxGeometry(.12, .31, .3), brass);
    contact.name = 'Relay ' + n;
    contact.position.set(.09, 0, (n - 2) * .38);
    for (let i = 0; i < n; i++) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(.008, .16, .024), marks);
      mark.position.set(.061, 0, (i - (n - 1) / 2) * .06);
      contact.add(mark);
    }
    plate.add(contact);
    return contact;
  });
  root.updateMatrixWorld(true);
  return contacts;
}

export function showRelay(contacts: THREE.Mesh[], step: number): void {
  contacts.forEach((button, i) => {
    button.position.x = relayOrder.slice(0, step).some(n => n === i + 1) ? .035 : .09;
    button.updateWorldMatrix(true, true);
  });
}
