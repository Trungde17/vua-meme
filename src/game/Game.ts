import * as THREE from 'three';
import { CONFIG } from '../config';
import { pickRandom, type Meme } from '../data/memes';
import { SoundPlayer } from '../audio/SoundPlayer';
import { Sfx } from '../audio/Sfx';
import { Hud } from '../ui/Hud';
import { Arena } from './Arena';
import { Input } from './Input';
import { StickFigure } from './StickFigure';
import { ThirdPersonCamera } from './ThirdPersonCamera';

type State = 'menu' | 'playing' | 'result' | 'gameover';

/** Vòng lặp game và luật chơi: vòng, điểm, hết giờ. Sai/hết giờ một câu là thua, chơi lại từ đầu. */
export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 100);
  private tppCamera = new ThirdPersonCamera(this.camera);
  private timer = new THREE.Timer();

  private arena = new Arena();
  private player = new StickFigure();
  private input: Input;
  private sound = new SoundPlayer();
  private sfx = new Sfx();
  private hud = new Hud();

  private state: State = 'menu';
  private score = 0;
  private timeLeft = 0;
  private roundMemes: Meme[] = [];
  /** Meme chưa từng làm đáp án đúng trong lượt chơi này */
  private remaining: Meme[] = [];
  /** Meme của câu ngay trước, tạm nghỉ một câu */
  private lastRound = new Set<Meme>();
  private answerIndex = 0;

  constructor(canvas: HTMLCanvasElement, private memes: Meme[]) {
    if (memes.length < CONFIG.choicesPerRound) {
      throw new Error(`Cần ít nhất ${CONFIG.choicesPerRound} meme trong memes.json`);
    }

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(5, 12, 8);
    sun.castShadow = true;
    this.scene.add(sun);

    this.input = new Input(canvas);
    canvas.addEventListener('click', () => {
      if (this.state === 'playing' || this.state === 'result') {
        this.input.requestPointerLock();
      }
    });

    this.scene.add(this.arena.object, this.player.object);
    this.player.object.position.set(CONFIG.playerStart.x, 0, CONFIG.playerStart.z);
    this.player.object.rotation.y = Math.PI;
    this.tppCamera.reset(this.player.object.position);

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.hud.setScore(0);
    this.hud.setTimer(CONFIG.roundTime);
    this.hud.onStart(() => this.startGame());
    this.hud.onReplay(() => {
      if (this.state === 'playing') this.sound.replay();
    });
    this.arena.setMemes(memes.slice(0, CONFIG.choicesPerRound));
    // Tải trước toàn bộ ảnh để mỗi câu hiện ảnh ngay, không phải chờ mạng
    this.arena.preload(memes, (done, total) => this.hud.setLoading(done, total));

    this.renderer.setAnimationLoop(() => this.tick());
  }

  private startGame(): void {
    this.score = 0;
    this.remaining = [...this.memes];
    this.lastRound.clear();
    this.hud.setScore(this.score);
    this.hud.hideOverlay();
    this.input.requestPointerLock();
    this.nextRound();
  }

  /**
   * Chọn meme cho câu mới:
   * - Meme đã làm đáp án đúng bị loại hẳn (không còn trong `remaining`).
   * - Meme của câu trước tạm nghỉ, chỉ được bù vào khi các meme khác không đủ.
   * Trả về null khi không còn đủ meme cho một câu.
   */
  private pickRoundMemes(): Meme[] | null {
    const need = CONFIG.choicesPerRound;
    if (this.remaining.length < need) return null;

    const fresh = this.remaining.filter((m) => !this.lastRound.has(m));
    if (fresh.length >= need) return pickRandom(fresh, need);

    const resting = this.remaining.filter((m) => this.lastRound.has(m));
    return pickRandom([...fresh, ...pickRandom(resting, need - fresh.length)], need);
  }

  private nextRound(): void {
    const picked = this.pickRoundMemes();
    if (!picked) {
      this.state = 'gameover';
      this.input.exitPointerLock();
      this.hud.showOverlay(`Bạn là Vua Meme! Điểm: ${this.score}`);
      return;
    }
    this.roundMemes = picked;
    this.lastRound = new Set(picked);
    this.answerIndex = Math.floor(Math.random() * this.roundMemes.length);
    this.arena.setMemes(this.roundMemes);
    this.sound.preload(this.roundMemes.map((m) => m.sound));

    this.player.object.position.set(CONFIG.playerStart.x, 0, CONFIG.playerStart.z);
    this.player.object.rotation.y = Math.PI;
    this.tppCamera.reset(this.player.object.position);
    this.input.consumeLook();
    this.input.consumeZoom();
    this.timeLeft = CONFIG.roundTime;
    this.state = 'playing';
    this.sound.play(this.roundMemes[this.answerIndex].sound);
  }

  private resolve(chosenIndex: number | null): void {
    this.state = 'result';
    this.sound.stop();
    const correct = chosenIndex === this.answerIndex;

    // Đáp án đúng chớp xanh; ô chọn sai chớp đỏ
    this.arena.blink(this.answerIndex, 0x22c55e);
    if (chosenIndex !== null && !correct) this.arena.blink(chosenIndex, 0xef4444);

    if (correct) {
      const answer = this.roundMemes[this.answerIndex];
      this.remaining = this.remaining.filter((m) => m !== answer);
      const points = this.currentPoints();
      this.score += points;
      this.hud.setScore(this.score);
      this.hud.flash(`Chính xác! +${points}`, 'ok');
      this.sfx.correct();
    } else {
      this.hud.flash(chosenIndex === null ? 'Hết giờ!' : 'Sai rồi!', 'fail');
      this.sfx.wrong();
    }

    setTimeout(() => {
      if (!correct) {
        this.state = 'gameover';
        this.input.exitPointerLock();
        this.hud.showOverlay(`Điểm: ${this.score}`);
      } else {
        this.nextRound();
      }
    }, CONFIG.resultDelayMs);
  }

  /** Điểm nhận được nếu trả lời đúng ngay lúc này: giữ tối đa trong vài giây đầu, sau đó giảm đều về mức sàn khi hết giờ. */
  private currentPoints(): number {
    const { pointsMax, pointsMin, pointsGraceTime, roundTime } = CONFIG;
    const elapsed = roundTime - this.timeLeft;
    const t = THREE.MathUtils.clamp((elapsed - pointsGraceTime) / (roundTime - pointsGraceTime), 0, 1);
    return Math.round(pointsMax - (pointsMax - pointsMin) * t);
  }

  private tick(): void {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.1);
    let speed = 0;

    if (this.state === 'playing' || this.state === 'result') {
      this.tppCamera.update(
        dt,
        this.player.object.position,
        this.input.consumeLook(),
        this.input.consumeZoom(),
        this.input.isFreeLook(),
      );
    } else {
      this.input.consumeLook();
      this.input.consumeZoom();
    }

    if (this.state === 'playing') {
      if (this.input.consume('KeyR')) this.sound.replay();

      const dir = this.input.direction();
      const len = Math.hypot(dir.x, dir.z);
      const fwd = this.tppCamera.forward;
      const right = this.tppCamera.right;

      if (len > 0) {
        // Bàn phím luôn chạy hết tốc độ; joystick đẩy nhẹ thì đi chậm
        speed = CONFIG.playerSpeed * Math.min(len, 1);
        const moveX = (right.x * dir.x + fwd.x * -dir.z) / len;
        const moveZ = (right.z * dir.x + fwd.z * -dir.z) / len;
        const pos = this.player.object.position;
        const lim = CONFIG.arenaHalfSize - 0.5;
        pos.x = THREE.MathUtils.clamp(pos.x + moveX * speed * dt, -lim, lim);
        pos.z = THREE.MathUtils.clamp(pos.z + moveZ * speed * dt, -lim, lim);
        this.player.faceDirection(moveX, moveZ, dt);
      } else if (!this.input.isFreeLook()) {
        this.player.faceDirection(fwd.x, fwd.z, dt);
      }

      const pad = this.arena.padIndexAt(this.player.object.position.x, this.player.object.position.z);
      if (pad >= 0) {
        this.resolve(pad);
      } else {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) this.resolve(null);
      }
      this.hud.setTimer(this.timeLeft);
    }

    this.arena.update(dt);
    this.player.animate(dt, speed);
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Màn hình hẹp: giữ góc nhìn ngang như ở tỉ lệ `minAspect` để không bị mất khung ảnh hai bên
    const { fov, minAspect, maxFov } = CONFIG.camera;
    if (aspect < minAspect) {
      const halfV = THREE.MathUtils.degToRad(fov / 2);
      const widened = THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(halfV) * minAspect) / aspect));
      this.camera.fov = Math.min(widened, maxFov);
    } else {
      this.camera.fov = fov;
    }
    this.camera.updateProjectionMatrix();

    // Điện thoại (dọc hoặc ngang): nhân vật nhỏ lại, khung ảnh đáp án nâng cao hơn
    const { maxShortSide, playerScale, boardLift } = CONFIG.smallScreen;
    const small = Math.min(w, h) < maxShortSide;
    this.player.setScale(small ? playerScale : CONFIG.playerScale);
    this.arena.setLift(small ? boardLift : 0);

    // Bề ngang nhìn thấy ở hàng khung ảnh khi đứng ở vị trí xuất phát; trừ phần camera lệch vai và chừa lề
    const { distance, shoulderOffset } = CONFIG.camera;
    const depth = CONFIG.playerStart.z + distance - Arena.boardZ;
    const halfWidth = depth * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * aspect;
    this.arena.fitWidth(halfWidth - shoulderOffset - 0.3);
  }
}
