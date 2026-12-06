/** Theo dõi bàn phím và chuột (pointer lock / kéo chuột) cho điều khiển góc nhìn thứ 3. */
export class Input {
  private keys = new Set<string>();
  private pressedOnce = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private zoomDelta = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'AltLeft' || e.code === 'AltRight' || e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) this.pressedOnce.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.dragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      const locked = document.pointerLockElement === this.canvas;
      if (!locked && !this.dragging) return;

      const dx = locked ? e.movementX : (e.movementX || e.clientX - this.lastPointerX);
      const dy = locked ? e.movementY : (e.movementY || e.clientY - this.lastPointerY);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.lookX += dx;
      this.lookY += dy;
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomDelta += e.deltaY;
      },
      { passive: false },
    );
  }

  /** Vector hướng theo camera (chưa chuẩn hoá): x sang phải, z về phía sau */
  direction(): { x: number; z: number } {
    const k = this.keys;
    const x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const z = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    return { x, z };
  }

  /** Giữ Alt để nhìn tự do xung quanh nhân vật (giống PUBG) */
  isFreeLook(): boolean {
    return this.keys.has('AltLeft') || this.keys.has('AltRight');
  }

  /** Lấy và reset độ dịch chuyển chuột tích luỹ trong frame */
  consumeLook(): { x: number; y: number } {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  /** Lấy và reset độ cuộn chuột tích luỹ trong frame */
  consumeZoom(): number {
    const z = this.zoomDelta;
    this.zoomDelta = 0;
    return z;
  }

  requestPointerLock(): void {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const maybePromise = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      maybePromise?.catch?.(() => {});
    } catch {
      // Trình duyệt có thể từ chối pointer lock; vẫn dùng được bằng kéo chuột.
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }

  /** true đúng một lần cho mỗi lần nhấn phím */
  consume(code: string): boolean {
    return this.pressedOnce.delete(code);
  }
}
