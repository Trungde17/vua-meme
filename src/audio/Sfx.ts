import { Howl } from 'howler';
import correctUrl from './correct.mp3';
import wrongUrl from './answer-wrong.mp3';

/** Hiệu ứng âm thanh khi trả lời đúng / sai. */
export class Sfx {
  private correctSound = new Howl({ src: [correctUrl], volume: 0.6, preload: true });
  private wrongSound = new Howl({ src: [wrongUrl], volume: 0.6, preload: true });

  correct(): void {
    this.correctSound.stop();
    this.correctSound.play();
  }

  wrong(): void {
    this.wrongSound.stop();
    this.wrongSound.play();
  }
}
