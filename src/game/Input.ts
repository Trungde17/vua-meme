import { CONFIG } from '../config';

/**
 * Theo dõi bàn phím và chuột (pointer lock / kéo chuột) cho điều khiển góc nhìn thứ 3.
 * Trên màn hình cảm ứng: chạm nửa trái là joystick di chuyển, nửa phải vuốt để xoay camera, chụm 2 ngón để zoom.
 */
export class Input {
  private keys = new Set<string>();
  private pressedOnce = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private zoomDelta = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  /**
   * Đang dùng màn hình cảm ứng: theo loại màn hình lúc đầu, sau đó theo thao tác gần nhất
   * (chạm thì bật; dùng chuột hoặc bàn phím thì tắt).
   */
  private touchMode = false;
  private joystick = document.getElementById('joystick');
  private joystickKnob = this.joystick?.querySelector<HTMLElement>('.knob') ?? null;
  private joyId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyX = 0;
  private joyZ = 0;
  /** Các ngón đang vuốt xoay camera / zoom, lưu vị trí lần cuối */
  private lookTouches = new Map<number, { x: number; y: number }>();

  constructor(private canvas: HTMLCanvasElement) {
    const coarse = window.matchMedia('(pointer: coarse)');
    this.setTouchMode(coarse.matches);
    // Đổi thiết bị khi trang đang mở (vd. bật/tắt giả lập điện thoại trong DevTools)
    coarse.addEventListener('change', (e) => this.setTouchMode(e.matches));
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') this.setTouchMode(true);
        else if (e.pointerType === 'mouse') this.setTouchMode(false);
      },
      { capture: true },
    );
    this.setupTouch();

    window.addEventListener('keydown', (e) => {
      this.setTouchMode(false);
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
      this.releaseJoystick();
      this.lookTouches.clear();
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

  /**
   * Vector hướng theo camera: x sang phải, z về phía sau.
   * Bàn phím cho giá trị -1/0/1 (chưa chuẩn hoá); joystick cho độ dài 0..1 để đi chậm khi đẩy nhẹ.
   */
  direction(): { x: number; z: number } {
    const k = this.keys;
    const x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const z = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    if (x !== 0 || z !== 0) return { x, z };
    return { x: this.joyX, z: this.joyZ };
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
    if (this.touchMode || document.pointerLockElement === this.canvas) return;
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

  private setTouchMode(on: boolean): void {
    if (this.touchMode === on) return;
    this.touchMode = on;
    document.body.classList.toggle('touch', on);
    if (!on) {
      this.releaseJoystick();
      this.lookTouches.clear();
    }
  }

  private setupTouch(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      // Chặn sự kiện chuột giả lập do trình duyệt sinh ra từ lần chạm
      e.preventDefault();
      this.setTouchMode(true);

      if (this.joyId === null && e.clientX < window.innerWidth / 2) {
        this.joyId = e.pointerId;
        this.joyOriginX = e.clientX;
        this.joyOriginY = e.clientY;
        this.joyX = 0;
        this.joyZ = 0;
        if (this.joystick) {
          this.joystick.classList.add('active');
          this.joystick.style.left = `${e.clientX}px`;
          this.joystick.style.top = `${e.clientY}px`;
          this.joystick.style.bottom = 'auto';
        }
        this.moveKnob(0, 0);
      } else {
        this.lookTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') return;

      if (e.pointerId === this.joyId) {
        const radius = CONFIG.touch.joystickRadius;
        let dx = e.clientX - this.joyOriginX;
        let dy = e.clientY - this.joyOriginY;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) {
          dx = (dx / dist) * radius;
          dy = (dy / dist) * radius;
        }
        this.moveKnob(dx, dy);
        const strength = Math.min(dist, radius) / radius;
        if (strength < CONFIG.touch.joystickDeadZone) {
          this.joyX = 0;
          this.joyZ = 0;
        } else {
          this.joyX = dx / radius;
          this.joyZ = dy / radius;
        }
        return;
      }

      const prev = this.lookTouches.get(e.pointerId);
      if (!prev) return;

      if (this.lookTouches.size >= 2) {
        // Chụm / mở 2 ngón để zoom: dùng 2 ngón đầu tiên
        const [a, b] = [...this.lookTouches.entries()];
        const before = Math.hypot(a[1].x - b[1].x, a[1].y - b[1].y);
        this.lookTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a2, b2] = [...this.lookTouches.values()];
        const after = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        this.zoomDelta -= (after - before) * CONFIG.touch.pinchZoomScale;
        return;
      }

      this.lookX += (e.clientX - prev.x) * CONFIG.touch.lookScale;
      this.lookY += (e.clientY - prev.y) * CONFIG.touch.lookScale;
      this.lookTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });

    const end = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return;
      if (e.pointerId === this.joyId) this.releaseJoystick();
      this.lookTouches.delete(e.pointerId);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  private releaseJoystick(): void {
    this.joyId = null;
    this.joyX = 0;
    this.joyZ = 0;
    if (this.joystick) {
      this.joystick.classList.remove('active');
      this.joystick.style.left = '';
      this.joystick.style.top = '';
      this.joystick.style.bottom = '';
    }
    this.moveKnob(0, 0);
  }

  private moveKnob(dx: number, dy: number): void {
    if (this.joystickKnob) this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}
