import * as THREE from 'three';
import { CONFIG } from '../config';

/**
 * Camera góc nhìn thứ 3 kiểu PUBG (over-the-shoulder TPP):
 * - Nằm phía sau, hơi cao và lệch sang vai phải nhân vật.
 * - Hỗ trợ xoay chuột 360°, cuộn zoom và giữ Alt để nhìn tự do (free-look).
 */
export class ThirdPersonCamera {
  private yaw = 0;
  private pitch: number = CONFIG.camera.defaultPitch;
  private freeYaw = 0;
  private freePitch = 0;
  private distance: number = CONFIG.camera.distance;

  private smoothedTarget = new THREE.Vector3();
  private pivot = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Hướng tiến trên mặt phẳng XZ theo hướng nhìn chính (không bị ảnh hưởng bởi Alt free-look). */
  get forward(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  /** Hướng sang phải trên mặt phẳng XZ tương ứng với `forward`. */
  get right(): { x: number; z: number } {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }

  /** Đặt lại góc nhìn mặc định (nhìn về phía các khung ảnh -Z) và bám ngay vào nhân vật. */
  reset(target: THREE.Vector3): void {
    this.yaw = 0;
    this.pitch = CONFIG.camera.defaultPitch;
    this.freeYaw = 0;
    this.freePitch = 0;
    this.snap(target);
  }

  /** Đặt vị trí camera ngay lập tức theo nhân vật mà không nội suy. */
  snap(target: THREE.Vector3): void {
    this.smoothedTarget.copy(target);
    this.applyTransform();
  }

  /** Cập nhật xoay chuột, zoom và bám theo vị trí nhân vật mỗi frame. */
  update(
    dt: number,
    target: THREE.Vector3,
    lookDelta: { x: number; y: number },
    zoomDelta: number,
    freeLook: boolean,
  ): void {
    const { sensitivity, minPitch, maxPitch, zoomSpeed, minDistance, maxDistance, followSmoothness } =
      CONFIG.camera;

    if (freeLook) {
      this.freeYaw -= lookDelta.x * sensitivity;
      this.freePitch = THREE.MathUtils.clamp(
        this.freePitch + lookDelta.y * sensitivity,
        minPitch - this.pitch,
        maxPitch - this.pitch,
      );
    } else {
      this.yaw -= lookDelta.x * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch + lookDelta.y * sensitivity, minPitch, maxPitch);
      // Trả góc free-look về sau lưng nhân vật khi thả Alt
      const returnAlpha = 1 - Math.exp(-12 * dt);
      this.freeYaw += (0 - this.freeYaw) * returnAlpha;
      this.freePitch += (0 - this.freePitch) * returnAlpha;
    }

    if (zoomDelta !== 0) {
      this.distance = THREE.MathUtils.clamp(this.distance + zoomDelta * zoomSpeed, minDistance, maxDistance);
    }

    const followAlpha = 1 - Math.exp(-followSmoothness * dt);
    this.smoothedTarget.lerp(target, followAlpha);
    this.applyTransform();
  }

  private applyTransform(): void {
    const { pivotHeight, shoulderOffset, minPitch, maxPitch, lookHeightOffset } = CONFIG.camera;
    const viewYaw = this.yaw + this.freeYaw;
    const viewPitch = THREE.MathUtils.clamp(this.pitch + this.freePitch, minPitch, maxPitch);

    const fwdX = -Math.sin(viewYaw);
    const fwdZ = -Math.cos(viewYaw);
    const rightX = Math.cos(viewYaw);
    const rightZ = -Math.sin(viewYaw);

    this.pivot.set(
      this.smoothedTarget.x + rightX * shoulderOffset,
      this.smoothedTarget.y + pivotHeight,
      this.smoothedTarget.z + rightZ * shoulderOffset,
    );

    const horizDist = this.distance * Math.cos(viewPitch);
    const vertOffset = this.distance * Math.sin(viewPitch);

    this.camera.position.set(
      this.pivot.x - fwdX * horizDist,
      Math.max(0.35, this.pivot.y + vertOffset),
      this.pivot.z - fwdZ * horizDist,
    );
    this.camera.lookAt(this.pivot.x, this.pivot.y + lookHeightOffset, this.pivot.z);
  }
}
