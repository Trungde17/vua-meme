export type Kind = 'image' | 'sound';

export const EXTENSIONS: Record<Kind, string[]> = {
  image: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  sound: ['.mp3', '.ogg', '.wav', '.m4a'],
};

/** Quá cỡ này thì nhắc nén lại cho game tải nhanh */
export const SIZE_HINT: Record<Kind, number> = { image: 500 * 1024, sound: 400 * 1024 };

/** "Đồ ngốc à?" -> "do-ngoc-a" */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');
}

/** Thêm -2, -3... nếu ID đã có người dùng */
export function uniqueId(base: string, takenIds: string[]): string {
  if (!base) return '';
  let id = base;
  for (let n = 2; takenIds.includes(id); n++) id = `${base}-${n}`;
  return id;
}

export function extOf(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot < 0 ? '' : filename.slice(dot).toLowerCase();
}

/** Trả về câu báo lỗi nếu file sai định dạng, null nếu hợp lệ */
export function validateFile(kind: Kind, file: File): string | null {
  if (EXTENSIONS[kind].includes(extOf(file.name))) return null;
  return `File "${file.name}" không hợp lệ. Dùng: ${EXTENSIONS[kind].join(', ')}`;
}

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** URL tới file trong public/, kèm ?v= để không bị dùng bản cũ trong cache sau khi thay file */
export function assetUrl(rel: string, version: number): string {
  return `/${rel}?v=${version}`;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
