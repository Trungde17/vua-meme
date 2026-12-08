/** Giao diện HTML đè lên canvas: điểm, đồng hồ, thông báo. */
export class Hud {
  private score = this.el('score');
  private timer = this.el('timer');
  private message = this.el('message');
  private overlay = this.el('overlay');
  private startBtn = this.el('start-btn') as HTMLButtonElement;
  private replayBtn = this.el('replay-btn');
  private messageTimeout = 0;

  onStart(cb: () => void): void {
    this.startBtn.addEventListener('click', cb);
  }

  /** Nút nghe lại trên màn hình cảm ứng */
  onReplay(cb: () => void): void {
    this.replayBtn.addEventListener('click', cb);
  }

  /** Khóa nút bắt đầu và hiện tiến độ tải; khi xong thì mở lại */
  setLoading(done: number, total: number): void {
    const loading = done < total;
    this.startBtn.disabled = loading;
    this.startBtn.textContent = loading ? 'Đang tải…' : 'Bắt đầu';
  }

  setScore(v: number): void { this.score.textContent = String(v); }
  setTimer(seconds: number): void { this.timer.textContent = Math.max(0, Math.ceil(seconds)).toString(); }

  flash(text: string, kind: 'ok' | 'fail', ms = 1200): void {
    this.message.textContent = text;
    this.message.className = kind;
    clearTimeout(this.messageTimeout);
    this.messageTimeout = window.setTimeout(() => this.message.classList.add('hidden'), ms);
  }

  showOverlay(title?: string, buttonText = 'Chơi lại'): void {
    if (title) this.overlay.querySelector('h1')!.textContent = title;
    this.startBtn.textContent = buttonText;
    this.overlay.classList.remove('hidden');
  }

  hideOverlay(): void { this.overlay.classList.add('hidden'); }

  private el(id: string): HTMLElement {
    const e = document.getElementById(id);
    if (!e) throw new Error(`Thiếu phần tử #${id} trong index.html`);
    return e;
  }
}
