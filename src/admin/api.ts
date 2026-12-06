/** Gọi API của plugin plugins/meme-admin.ts (chỉ có khi chạy `npm run dev`). */

export interface AdminMeme {
  id: string;
  name: string;
  /** Đường dẫn ảnh, tương đối với public/ */
  image: string;
  /** Đường dẫn âm thanh, tương đối với public/ */
  sound: string;
  /** File ảnh có thật trên ổ đĩa không */
  hasImage: boolean;
  /** File âm thanh có thật trên ổ đĩa không */
  hasSound: boolean;
}

export interface UploadPayload {
  filename: string;
  /** Nội dung file dạng base64 */
  data: string;
}

export interface MemeInput {
  id?: string;
  name: string;
  image?: UploadPayload;
  sound?: UploadPayload;
}

const API = '/__admin/api/memes';

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Không phải JSON: thường là đang không chạy `npm run dev`
  }
  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error;
    throw new Error(message ?? `Lỗi máy chủ (${res.status})`);
  }
  return data as T;
}

export const memeApi = {
  async list(): Promise<AdminMeme[]> {
    const data = await request<AdminMeme[] | null>(API);
    if (!Array.isArray(data)) {
      throw new Error('Không kết nối được API quản lý. Trang này chỉ chạy khi dùng lệnh `npm run dev`.');
    }
    return data;
  },

  create(input: MemeInput): Promise<AdminMeme> {
    return request(API, { method: 'POST', body: JSON.stringify(input) });
  },

  update(id: string, input: MemeInput): Promise<AdminMeme> {
    return request(`${API}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) });
  },

  remove(id: string): Promise<void> {
    return request(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};

/** Đọc file người dùng chọn thành dạng gửi được qua API */
export function fileToPayload(file: File): Promise<UploadPayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      resolve({ filename: file.name, data: url.slice(url.indexOf(',') + 1) });
    };
    reader.onerror = () => reject(new Error(`Không đọc được file ${file.name}`));
    reader.readAsDataURL(file);
  });
}
