import * as THREE from 'three';
import { CONFIG } from '../config';
import { assetUrl, type Meme } from '../data/memes';

interface Slot {
  /** Khung ảnh + viền + cột, dựng ở kích thước gốc rồi co giãn theo bố cục */
  board: THREE.Group;
  frame: THREE.Mesh;
  border: THREE.Mesh;
  post: THREE.Mesh;
  pad: THREE.Mesh;
  padMaterial: THREE.MeshStandardMaterial;
  borderMaterial: THREE.MeshStandardMaterial;
  center: THREE.Vector2;
}

const PAD_COLOR = 0x3b82f6;
const BORDER_COLOR = 0xfacc15;
/** Số lần chớp mỗi giây */
const BLINK_RATE = 4;
/** Khung ảnh lùi sau tấm đệm một đoạn này (trục Z) */
const BOARD_BACK = 2.2;
/** Khoảng hở tối thiểu giữa hai tấm đệm khi thu gọn */
const MIN_PAD_GAP = 1;
/** Chiều cao cột đỡ khung ảnh ở kích thước gốc */
const POST_HEIGHT = 0.8;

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
  private frameSize: number = CONFIG.frameSize;
  /** Khung ảnh được nâng cao thêm đoạn này so với mặc định */
  private lift = 0;

  constructor() {
    const size = CONFIG.arenaHalfSize * 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x2d3748 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.object.add(floor);

    for (let i = 0; i < CONFIG.choicesPerRound; i++) this.slots.push(this.createSlot(CONFIG.slotZ));
    this.layout(CONFIG.frameSize);
  }

  /** Nâng các khung ảnh lên cao thêm `lift` (cột đỡ dài ra theo để khung không lơ lửng) */
  setLift(lift: number): void {
    if (lift === this.lift) return;
    this.lift = lift;
    this.layout(this.frameSize);
  }

  get slotCount(): number { return this.slots.length; }

  /** Mặt phẳng các khung ảnh nằm ở Z này */
  static get boardZ(): number { return CONFIG.slotZ - BOARD_BACK; }

  /**
   * Thu nhỏ và xích các khung lại gần nhau cho vừa bề ngang nhìn thấy được
   * (màn hình hẹp như điện thoại dựng dọc). Không bao giờ lớn hơn kích thước gốc.
   * @param visibleHalfWidth nửa bề ngang camera nhìn thấy ở mặt phẳng khung ảnh
   */
  fitWidth(visibleHalfWidth: number): void {
    const n = CONFIG.choicesPerRound;
    const ratio = CONFIG.slotSpacing / CONFIG.frameSize;
    // Nửa bề ngang cả hàng = khoảng cách từ giữa tới khung ngoài cùng + nửa khung + viền
    const halfRow = (size: number) => this.spacingFor(size, ratio) * ((n - 1) / 2) + size / 2 + 0.2;

    let size: number = CONFIG.frameSize;
    if (halfRow(size) > visibleHalfWidth) {
      size = (visibleHalfWidth - 0.2) / (ratio * ((n - 1) / 2) + 0.5);
      // Tấm đệm không được chồng lên nhau: nếu khoảng cách bị kẹp thì tính lại kích thước
      const minSpacing = 2 * CONFIG.padRadius + MIN_PAD_GAP;
      if (size * ratio < minSpacing) size = (visibleHalfWidth - 0.2 - minSpacing * ((n - 1) / 2)) * 2;
      size = THREE.MathUtils.clamp(size, CONFIG.minFrameSize, CONFIG.frameSize);
    }
    if (Math.abs(size - this.frameSize) > 0.01) this.layout(size);
  }

  private spacingFor(size: number, ratio = CONFIG.slotSpacing / CONFIG.frameSize): number {
    return Math.max(size * ratio, 2 * CONFIG.padRadius + MIN_PAD_GAP);
  }

  /** Đặt vị trí các khung và tấm đệm theo kích thước khung ảnh */
  private layout(size: number): void {
    this.frameSize = size;
    const n = this.slots.length;
    const spacing = this.spacingFor(size);
    const scale = size / CONFIG.frameSize;
    // Khung được co giãn theo `scale`, nên đổi độ nâng sang đơn vị gốc của khung
    const postHeight = POST_HEIGHT + this.lift / scale;
    const frameY = postHeight + CONFIG.frameSize / 2;
    this.slots.forEach((slot, i) => {
      slot.frame.position.y = frameY;
      slot.border.position.y = frameY;
      slot.post.scale.y = postHeight / POST_HEIGHT;
      slot.post.position.y = postHeight / 2;
      const x = (i - (n - 1) / 2) * spacing;
      slot.board.position.x = x;
      slot.board.scale.setScalar(scale);
      slot.pad.position.x = x;
      slot.center.x = x;
    });
  }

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

  /** Tạo một ô ở x = 0; vị trí ngang do `layout` đặt */
  private createSlot(z: number): Slot {
    const size = CONFIG.frameSize;
    const postHeight = POST_HEIGHT;
    const frameY = postHeight + size / 2;

    // Khung ảnh dựng đứng phía sau tấm đệm; gốc của nhóm nằm trên mặt sàn để co giãn không làm khung lơ lửng
    const board = new THREE.Group();
    board.position.set(0, 0, z - BOARD_BACK);
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    frame.position.set(0, frameY, 0);
    const borderMaterial = new THREE.MeshStandardMaterial({ color: BORDER_COLOR });
    const border = new THREE.Mesh(new THREE.BoxGeometry(size + 0.4, size + 0.4, 0.2), borderMaterial);
    border.position.set(0, frameY, -0.12);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, postHeight),
      new THREE.MeshStandardMaterial({ color: 0x999999 }),
    );
    post.position.set(0, postHeight / 2, -0.12);
    board.add(border, frame, post);

    // Tấm đệm dưới chân
    const padMaterial = new THREE.MeshStandardMaterial({ color: PAD_COLOR, emissiveIntensity: 0.6 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(CONFIG.padRadius, CONFIG.padRadius, 0.12, 40), padMaterial);
    pad.position.set(0, 0.06, z);
    pad.receiveShadow = true;

    this.object.add(board, pad);
    return { board, frame, border, post, pad, padMaterial, borderMaterial, center: new THREE.Vector2(0, z) };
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
