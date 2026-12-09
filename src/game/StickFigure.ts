import * as THREE from 'three';
import { CONFIG } from '../config';

/** Người que 3D dựng từ hình trụ và hình cầu, hoạt ảnh chạy bằng code. */
export class StickFigure {
  readonly object = new THREE.Group();
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private leftLeg: THREE.Group;
  private rightLeg: THREE.Group;
  private phase = 0;

  constructor(color = 0xffffff) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const limbRadius = 0.07;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), mat);
    head.position.y = 1.85;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(limbRadius, limbRadius, 0.8, 10), mat);
    body.position.y = 1.2;

    // Mỗi chi là một Group có gốc xoay ở khớp vai/hông
    const limb = (length: number, pivotY: number, x: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, pivotY, 0);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(limbRadius, limbRadius, length, 8), mat);
      mesh.position.y = -length / 2;
      pivot.add(mesh);
      return pivot;
    };

    this.leftArm = limb(0.65, 1.5, -0.12);
    this.rightArm = limb(0.65, 1.5, 0.12);
    this.leftLeg = limb(0.8, 0.8, -0.1);
    this.rightLeg = limb(0.8, 0.8, 0.1);

    this.object.add(head, body, this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);
    this.object.traverse((o) => { o.castShadow = true; });
    this.object.scale.setScalar(CONFIG.playerScale);
  }

  setScale(scale: number): void {
    this.object.scale.setScalar(scale);
  }

  /** Cập nhật hoạt ảnh. `speed` = tốc độ hiện tại (0 = đứng yên). */
  animate(dt: number, speed: number): void {
    const moving = speed > 0.01;
    if (moving) this.phase += dt * 12;
    const swing = moving ? Math.sin(this.phase) * 0.8 : 0;
    // Nội suy về tư thế đứng khi dừng
    const lerp = (g: THREE.Group, target: number) => {
      g.rotation.x += (target - g.rotation.x) * Math.min(1, dt * 15);
    };
    lerp(this.leftArm, swing);
    lerp(this.rightArm, -swing);
    lerp(this.leftLeg, -swing);
    lerp(this.rightLeg, swing);
  }

  /** Xoay người que theo hướng di chuyển (mượt theo `dt` nếu truyền vào) */
  faceDirection(x: number, z: number, dt?: number): void {
    if (x === 0 && z === 0) return;
    const target = Math.atan2(x, z);
    if (dt === undefined) {
      this.object.rotation.y = target;
      return;
    }
    const diff = Math.atan2(Math.sin(target - this.object.rotation.y), Math.cos(target - this.object.rotation.y));
    this.object.rotation.y += diff * Math.min(1, dt * 14);
  }
}
