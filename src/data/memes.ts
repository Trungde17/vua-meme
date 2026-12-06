export interface Meme {
  id: string;
  /** Tên hiển thị (dùng khi chưa có ảnh) */
  name: string;
  /** Đường dẫn ảnh, tương đối với public/ */
  image: string;
  /** Đường dẫn âm thanh, tương đối với public/ */
  sound: string;
}

/** Đọc danh sách meme từ public/memes/memes.json */
export async function loadMemes(): Promise<Meme[]> {
  const res = await fetch(`${import.meta.env.BASE_URL}memes/memes.json`);
  if (!res.ok) throw new Error(`Không tải được memes.json (${res.status})`);
  const memes = (await res.json()) as Meme[];
  return memes;
}

export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

/** Lấy ngẫu nhiên `count` phần tử khác nhau */
export function pickRandom<T>(items: readonly T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}
