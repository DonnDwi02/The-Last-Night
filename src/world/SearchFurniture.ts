import * as THREE from 'three';

// Local +Z faces the player. Keys stay siblings so save IDs and world positions
// remain independent of the moving panels.
export class SearchFurniture extends THREE.Group {
  private readonly panel = new THREE.Group();
  private progress = 0;
  onPanelMoved?: (panel: THREE.Group) => void;
  private readonly drawer: boolean;
  private requestedOpen = false;
  get open(): boolean { return this.requestedOpen; }
  set open(value: boolean) {
    this.requestedOpen = value;
    if (!value && !this.key.userData.dropped) this.key.visible = false;
  }

  constructor(readonly key: THREE.Object3D, readonly label: string, floor: number, yaw = Math.PI) {
    super();
    this.name = label;
    this.position.set(key.position.x, floor, key.position.z);
    this.rotation.y = yaw;
    const fridge = label === 'Kulkas';
    this.drawer = label.startsWith('Laci');
    const finish = new THREE.MeshStandardMaterial({ color: fridge ? 0xbab9a3 : 0x67432d, roughness: fridge ? .42 : .86 });
    const trim = new THREE.MeshStandardMaterial({ color: fridge ? 0x41494a : 0x322019 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc39652, metalness: .45 });
    const box = (parent: THREE.Group, mat: THREE.Material, w:number,h:number,d:number,x:number,y:number,z:number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
      mesh.position.set(x,y,z);
      mesh.userData.collisionEligible = parent !== this.panel;
      mesh.userData.collisionIgnore = parent === this.panel;
      parent.add(mesh);
      return mesh;
    };
    this.add(this.panel);
    if (this.drawer) {
      key.userData.inDrawer = true;
      key.rotation.y += yaw;
      box(this, finish, 1.1,.07,.58,-.17,.94,0);
      box(this, trim,.06,.91,.5,-.67,.455,0);
      box(this, trim,.62,.66,.5,0,.33,0);
      box(this, trim,.62,.25,.04,0,.78,-.24);
      for (const x of [-.32,.32]) box(this, trim,.04,.245,.48,x,.7825,0);
      // Rest the coil or key shaft on the moving tray.
      key.position.y = floor + .7125 + (key.name === 'Stun Device' ? .082 : .035 / 2);
      box(this.panel, finish,.62,.23,.05,0,.785,.26);
      box(this.panel, trim,.58,.035,.48,0,.695,0);
      for (const x of [-.28,.28]) box(this.panel, finish,.03,.14,.48,x,.77,0);
      box(this.panel, finish,.53,.14,.025,0,.77,-.225);
      box(this.panel, brass,.19,.035,.06,0,.79,.31);
      if (key.name === 'Basement Key') {
        // A bound duty register and pen distinguish the guard's station.
        const paper = new THREE.MeshStandardMaterial({color:0xc4ae85});
        box(this, trim,.32,.012,.4,-.48,.981,0);
        box(this, paper,.3,.038,.38,-.48,1.006,0);
        box(this, trim,.32,.012,.4,-.48,1.031,0).name = 'Duty register';
        box(this, brass,.16,.004,.07,-.48,1.039,-.06);
        box(this, brass,.018,.018,.2,-.23,.984,.04);
      }
    } else {
      const height = fridge ? 1.86 : 1.68;
      box(this, trim,.68,.77,.47,0,.41,0);
      box(this, trim,.76,height,.05,0,height/2,-.25);
      for (const x of [-.36,.36]) box(this, finish,.04,height,.51,x,height/2,0);
      for (const y of [.04,.82,1.39,height-.03]) box(this, finish,.7,.05,.5,0,y,0);
      key.position.y = floor + .845 + .035 / 2;
      this.panel.position.set(-.38,0,.27);
      box(this.panel, finish,.76,height,.05,.38,height/2,0);
      box(this.panel, brass,.04,.29,.07,.66,1,.055);
      if (fridge) box(this.panel, trim,.76,.018,.01,.38,1.39,.028);
      else for (const y of [.43,1.25]) box(this.panel, trim,.47,.62,.015,.34,y,.03);
    }
    this.reset();
  }

  facesPlayer(eye: THREE.Vector3): boolean {
    const local = this.worldToLocal(eye.clone());
    return local.z > .3 && Math.abs(local.x) < local.z && local.y > .8 && local.y < 2.1;
  }

  canTake(eye: THREE.Vector3): boolean {
    return this.open && this.progress === 1 && this.key.visible && this.facesPlayer(eye);
  }

  reset(): void {
    this.open = false;
    this.progress = 0;
    this.updateMotion(0, false);
  }

  updateMotion(dt: number, owned: boolean): void {
    const previous = this.progress;
    this.progress = THREE.MathUtils.clamp(this.progress + (this.open ? dt : -dt) / .4, 0, 1);
    if (!this.key.userData.dropped) this.key.visible = !owned && this.open && this.progress === 1;
    if (this.progress === previous && dt !== 0) return;
    const t = THREE.MathUtils.smoothstep(this.progress, 0, 1);
    if (this.drawer) {
      this.panel.position.z = t * .45;
      if (!this.key.userData.dropped) {
        this.key.position.x = this.position.x + this.panel.position.z * Math.sin(this.rotation.y);
        this.key.position.z = this.position.z + this.panel.position.z * Math.cos(this.rotation.y);
      }
    } else this.panel.rotation.y = -t * 1.75;
    this.panel.updateWorldMatrix(true, true);
    this.onPanelMoved?.(this.panel);
    this.key.updateWorldMatrix(true, true);
  }
}
