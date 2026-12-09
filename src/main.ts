import { loadMemes } from './data/memes';
import { Game } from './game/Game';

// iOS mặc định xếp Web Audio vào loại "ambient" nên bị nút gạt im lặng tắt tiếng.
// Âm thanh meme là nội dung chính của game, nên khai báo là "playback" (Safari/WebKit 16.4+).
const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
if (audioSession) audioSession.type = 'playback';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  try {
    const memes = await loadMemes();
    new Game(canvas, memes);
  } catch (err) {
    console.error(err);
    document.body.insertAdjacentHTML(
      'beforeend',
      `<p style="position:fixed;bottom:12px;left:12px;color:#f87171">Lỗi khởi động: ${(err as Error).message}</p>`,
    );
  }
}

bootstrap();
