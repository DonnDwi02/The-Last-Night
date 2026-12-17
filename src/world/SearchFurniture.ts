import * as THREE from 'three';

// Local +Z faces the player. Keys stay siblings so save IDs and world positions
// remain independent of the moving panels.
export class SearchFurniture extends THREE.Group {
  private readonly panel = new THREE.Group();
  private progress = 0;
  private readonly home: number;
  open = false;

  constructor(readonly key: THREE.Object3D, readonly label: string, floor: number) {
    super();
    this.name = label;
    this.home = key.position.z;
    this.position.set(key.position.x, floor, this.home);
    this.rotation.y = Math.PI;
    const fridge = label === 'Kulkas';
    const desk = label === 'Laci Meja';
    const finish = new THREE.MeshStandardMaterial({ color: fridge ? 0xbab9a3 : 0x67432d, roughness: fridge ? .42 : .86 });
    const trim = new THREE.MeshStandardMaterial({ color: fridge ? 0x41494a : 0x322019 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc39652, metalness: .45 });
    const box = (parent: THREE.Group, mat: THREE.Material, w:number,h:number,d:number,x:number,y:number,z:number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
      mesh.position.set(x,y,z);
      mesh.userData.collisionEligible = parent !== this.panel;
      mesh.userData.collisionIgnore = parent === this.panel;
      parent.add(mesh);
    };
    this.add(this.panel);
    if (desk) {
      box(this, finish, 1.16,.07,.58,-.2,.94,0);
      box(this, trim,.06,.91,.5,-.73,.455,0);
      box(this, trim,.62,.66,.5,0,.33,0);
      box(this, trim,.62,.25,.04,0,.78,-.24);
      key.position.y = floor + .733;
      box(this.panel, finish,.62,.23,.05,0,.785,.26);
      box(this.panel, trim,.58,.035,.48,0,.695,0);
      for (const x of [-.28,.28]) box(this.panel, finish,.03,.14,.48,x,.77,0);
      box(this.panel, brass,.19,.035,.06,0,.79,.31);
    } else {
      const height = fridge ? 1.86 : 1.68;
      box(this, trim,.68,.77,.47,0,.41,0);
      box(this, trim,.76,height,.05,0,height/2,-.25);
      for (const x of [-.36,.36]) box(this, finish,.04,height,.51,x,height/2,0);
      for (const y of [.04,.82,1.39,height-.03]) box(this, finish,.7,.05,.5,0,y,0);
      key.position.y = floor + .864;
      this.panel.position.set(-.38,0,.27);
      box(this.panel, finish,.76,height,.05,.38,height/2,0);
      box(this.panel, brass,.04,.29,.07,.66,1,.055);
      if (fridge) box(this.panel, trim,.76,.018,.01,.38,1.39,.028);
      else for (const y of [.43,1.25]) box(this.panel, trim,.47,.62,.015,.34,y,.03);
    }
    this.reset();
  }

  reset(): void {
    this.open = false;
    this.progress = 0;
    this.updateMotion(0, false);
  }

  updateMotion(dt: number, owned: boolean): void {
    this.progress = THREE.MathUtils.clamp(this.progress + (this.open ? dt : -dt) / .4, 0, 1);
    const t = THREE.MathUtils.smoothstep(this.progress, 0, 1);
    if (this.label === 'Laci Meja') {
      this.panel.position.z = t * .45;
      this.key.position.z = this.home - this.panel.position.z;
    } else this.panel.rotation.y = -t * 1.75;
    this.key.visible = !owned && this.progress === 1;
  }
}
