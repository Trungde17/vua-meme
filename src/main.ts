import { loadMemes } from './data/memes';
import { Game } from './game/Game';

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
