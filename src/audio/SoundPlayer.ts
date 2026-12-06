import { Howl } from 'howler';
import { assetUrl } from '../data/memes';

/** Bọc Howler: tải trước, phát và dừng sound meme. */
export class SoundPlayer {
  private cache = new Map<string, Howl>();
  private current: Howl | null = null;

  preload(paths: string[]): void {
    for (const p of paths) this.get(p);
  }

  play(path: string): void {
    this.stop();
    this.current = this.get(path);
    this.current.play();
  }

  replay(): void {
    if (!this.current) return;
    this.current.stop();
    this.current.play();
  }

  stop(): void {
    this.current?.stop();
  }

  private get(path: string): Howl {
    let howl = this.cache.get(path);
    if (!howl) {
      howl = new Howl({
        src: [assetUrl(path)],
        preload: true,
        onloaderror: (_id, err) => console.warn(`Không tải được âm thanh: ${path}`, err),
      });
      this.cache.set(path, howl);
    }
    return howl;
  }
}
