import * as THREE from 'three';
import { CONFIG } from '../config';
import { assetUrl, type Meme } from '../data/memes';

interface Slot {
  frame: THREE.Mesh;
  pad: THREE.Mesh;
  padMaterial: THREE.MeshStandardMaterial;
  borderMaterial: THREE.MeshStandardMaterial;
  center: THREE.Vector2;
}

const PAD_COLOR = 0x3b82f6;
const BORDER_COLOR = 0xfacc15;
/** Số lần chớp mỗi giây */
const BLINK_RATE = 4;

/** Sân chơi: mặt sàn, các khung ảnh meme dựng đứng và tấm đệm dưới chân. */
export class Arena {
  readonly object = new THREE.Group();
  private slots: Slot[] = [];
  private loader = new THREE.TextureLoader();
  /** Ảnh đã tải (hoặc đang tải), giữ lại để dùng lại giữa các câu */
  private textures = new Map<string, Promise<THREE.Texture | null>>();
  /** Ảnh đã tải xong, dùng ngay không cần chờ */
  private ready = new Map<string, THREE.Texture>();
  /** Meme đang hiển thị ở từng khung, để bỏ qua ảnh tải xong muộn của câu cũ */
  private slotImages: string[] = [];
  /** Các khung đang chớp: chỉ số khung -> màu */
  private blinking = new Map<number, number>();
  private blinkTime = 0;

  constructor() {
    const size = CONFIG.arenaHalfSize * 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x2d3748 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.object.add(floor);

    const n = CONFIG.choicesPerRound;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * CONFIG.slotSpacing;
      this.slots.push(this.createSlot(x, CONFIG.slotZ));
    }
  }

  get slotCount(): number { return this.slots.length; }

  /** Tải trước ảnh của tất cả meme; onProgress(đã xong, tổng) được gọi sau mỗi ảnh */
  async preload(memes: Meme[], onProgress?: (done: number, total: number) => void): Promise<void> {
    let done = 0;
    onProgress?.(0, memes.length);
    await Promise.all(
      memes.map((m) =>
        this.texture(m.image).then(() => onProgress?.(++done, memes.length)),
      ),
    );
  }

  /** Gán meme cho từng khung ảnh */
  setMemes(memes: Meme[]): void {
    memes.forEach((meme, i) => {
      const mat = this.slots[i].frame.material as THREE.MeshBasicMaterial;
      this.slotImages[i] = meme.image;
      const cached = this.ready.get(meme.image);
      if (cached) {
        this.setMap(mat, cached);
        return;
      }
      // Ảnh tạm chỉ hiện nếu ảnh thật chưa tải xong
      this.setMap(mat, this.placeholderTexture(meme.name));
      this.texture(meme.image).then((tex) => {
        if (tex && this.slotImages[i] === meme.image) this.setMap(mat, tex);
      });
    });
    this.resetHighlights();
  }

  /** Lấy ảnh từ bộ nhớ, hoặc tải nếu chưa có. Lỗi tải trả về null (giữ ảnh tạm). */
  private texture(path: string): Promise<THREE.Texture | null> {
    let p = this.textures.get(path);
    if (!p) {
      p = this.loader.loadAsync(assetUrl(path)).then(
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.ready.set(path, tex);
          return tex;
        },
        () => {
          console.warn(`Không tải được ảnh: ${path} — dùng ảnh tạm`);
          this.textures.delete(path); // cho phép thử lại lần sau
          return null;
        },
      );
      this.textures.set(path, p);
    }
    return p;
  }

  /** Đổi ảnh của khung; chỉ giải phóng ảnh tạm, ảnh thật được giữ lại để dùng tiếp */
  private setMap(mat: THREE.MeshBasicMaterial, tex: THREE.Texture): void {
    if (mat.map instanceof THREE.CanvasTexture) mat.map.dispose();
    mat.map = tex;
    mat.needsUpdate = true;
  }

  /** Trả về chỉ số tấm đệm mà vị trí (x, z) đang đứng lên, hoặc -1 */
  padIndexAt(x: number, z: number): number {
    const p = new THREE.Vector2(x, z);
    return this.slots.findIndex((s) => s.center.distanceTo(p) <= CONFIG.padRadius);
  }

  /** Cho viền khung ảnh và tấm đệm của một ô chớp sáng theo màu */
  blink(index: number, color: number): void {
    this.blinking.set(index, color);
    this.blinkTime = 0;
    this.applyBlink();
  }

  /** Gọi mỗi khung hình để chạy hiệu ứng chớp */
  update(dt: number): void {
    if (this.blinking.size === 0) return;
    this.blinkTime += dt;
    this.applyBlink();
  }

  resetHighlights(): void {
    this.blinking.clear();
    this.slots.forEach((_, i) => this.setSlotColor(i, null));
  }

  private applyBlink(): void {
    const on = Math.floor(this.blinkTime * BLINK_RATE * 2) % 2 === 0;
    for (const [i, color] of this.blinking) this.setSlotColor(i, on ? color : null);
  }

  /** Tô màu viền + tấm đệm; null = trả về màu gốc */
  private setSlotColor(index: number, color: number | null): void {
    const { padMaterial: pad, borderMaterial: border } = this.slots[index];
    pad.color.setHex(color ?? PAD_COLOR);
    pad.emissive.setHex(color ?? 0x000000);
    border.color.setHex(color ?? BORDER_COLOR);
    border.emissive.setHex(color ?? 0x000000);
    border.emissiveIntensity = color === null ? 1 : 1.5;
  }

  private createSlot(x: number, z: number): Slot {
    const size = CONFIG.frameSize;
    const postHeight = 0.8;
    const frameY = postHeight + size / 2;

    // Khung ảnh dựng đứng phía sau tấm đệm
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    frame.position.set(x, frameY, z - 2.2);
    const borderMaterial = new THREE.MeshStandardMaterial({ color: BORDER_COLOR });
    const border = new THREE.Mesh(new THREE.BoxGeometry(size + 0.4, size + 0.4, 0.2), borderMaterial);
    border.position.set(x, frameY, z - 2.32);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, postHeight),
      new THREE.MeshStandardMaterial({ color: 0x999999 }),
    );
    post.position.set(x, postHeight / 2, z - 2.32);

    // Tấm đệm dưới chân
    const padMaterial = new THREE.MeshStandardMaterial({ color: PAD_COLOR, emissiveIntensity: 0.6 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(CONFIG.padRadius, CONFIG.padRadius, 0.12, 40), padMaterial);
    pad.position.set(x, 0.06, z);
    pad.receiveShadow = true;

    this.object.add(border, frame, post, pad);
    return { frame, pad, padMaterial, borderMaterial, center: new THREE.Vector2(x, z) };
  }

  /** Ảnh tạm có ghi tên meme, dùng khi chưa có file ảnh */
  private placeholderTexture(label: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = `hsl(${Math.floor(Math.random() * 360)}, 60%, 45%)`;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 52px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 256, 470);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
