/**
 * Plugin Vite cho trang quản lý meme (admin.html).
 *
 * Chỉ chạy khi `npm run dev` (apply: 'serve'), không có trong bản build.
 * API ghi trực tiếp vào public/memes/: ảnh, âm thanh và memes.json.
 *
 *   GET    /__admin/api/memes        danh sách meme (+ cờ có/thiếu file)
 *   POST   /__admin/api/memes        thêm meme { id, name, image, sound }
 *   PUT    /__admin/api/memes/:id    sửa tên / thay ảnh / thay âm thanh
 *   DELETE /__admin/api/memes/:id    xóa meme và file của nó
 *
 * File gửi lên dạng { filename, data } với data là base64.
 */
import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

interface MemeEntry {
  id: string;
  name: string;
  image: string;
  sound: string;
}

type Kind = 'image' | 'sound';

interface Upload {
  ext: string;
  buf: Buffer;
}

const API = '/__admin/api/memes';
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BODY = 40 * 1024 * 1024;
const NAME_MAX = 60;

const EXTENSIONS: Record<Kind, string[]> = {
  image: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  sound: ['.mp3', '.ogg', '.wav', '.m4a'],
};

const FOLDER: Record<Kind, string> = { image: 'images', sound: 'sounds' };

const MIME: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function memeAdmin(): Plugin {
  let publicDir = '';
  let memesDir = '';
  let jsonPath = '';

  // Xếp hàng các thao tác ghi để memes.json không bị ghi đè lẫn nhau
  let queue: Promise<unknown> = Promise.resolve();
  function exclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  }

  async function readList(): Promise<MemeEntry[]> {
    if (!existsSync(jsonPath)) return [];
    const data: unknown = JSON.parse(await fs.readFile(jsonPath, 'utf8'));
    if (!Array.isArray(data)) throw new HttpError(500, 'memes.json không phải là một mảng');
    return data as MemeEntry[];
  }

  async function writeList(list: MemeEntry[]): Promise<void> {
    // Giữ định dạng mỗi meme một dòng cho dễ đọc và dễ xem diff trong git
    const lines = list.map(
      (m) =>
        `  { "id": ${JSON.stringify(m.id)}, "name": ${JSON.stringify(m.name)}, ` +
        `"image": ${JSON.stringify(m.image)}, "sound": ${JSON.stringify(m.sound)} }`,
    );
    await fs.mkdir(memesDir, { recursive: true });
    const json = lines.length ? `[\n${lines.join(',\n')}\n]\n` : '[]\n';
    await fs.writeFile(jsonPath, json, 'utf8');
  }

  /** Đường dẫn tuyệt đối, chỉ khi nằm trong public/memes */
  function resolveInside(rel: string): string | null {
    const abs = path.resolve(publicDir, rel);
    return abs.startsWith(memesDir + path.sep) ? abs : null;
  }

  function withStatus(m: MemeEntry) {
    const img = resolveInside(m.image);
    const snd = resolveInside(m.sound);
    return {
      ...m,
      hasImage: !!img && existsSync(img),
      hasSound: !!snd && existsSync(snd),
    };
  }

  async function saveUpload(id: string, kind: Kind, up: Upload): Promise<string> {
    const rel = `memes/${FOLDER[kind]}/${id}${up.ext}`;
    const abs = resolveInside(rel);
    if (!abs) throw new HttpError(400, 'Đường dẫn không hợp lệ');
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, up.buf);
    return rel;
  }

  /** Xóa file nếu không còn meme nào dùng tới */
  async function removeFile(rel: string, stillUsed: MemeEntry[]): Promise<void> {
    if (stillUsed.some((m) => m.image === rel || m.sound === rel)) return;
    const abs = resolveInside(rel);
    if (!abs) return;
    try {
      await fs.unlink(abs);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
  }

  async function createMeme(body: unknown) {
    const b = asObject(body);
    const id = typeof b.id === 'string' ? b.id.trim() : '';
    if (!ID_RE.test(id)) {
      throw new HttpError(400, 'ID chỉ gồm chữ thường không dấu, số và dấu gạch ngang (vd: bruh-sound)');
    }
    const name = parseName(b.name);
    const image = parseUpload(b.image, 'image');
    const sound = parseUpload(b.sound, 'sound');
    if (!image || !sound) throw new HttpError(400, 'Cần có cả ảnh và âm thanh');

    const list = await readList();
    if (list.some((m) => m.id === id)) throw new HttpError(409, `ID "${id}" đã tồn tại`);

    const entry: MemeEntry = {
      id,
      name,
      image: await saveUpload(id, 'image', image),
      sound: await saveUpload(id, 'sound', sound),
    };
    list.push(entry);
    await writeList(list);
    return withStatus(entry);
  }

  async function updateMeme(id: string, body: unknown) {
    const b = asObject(body);
    const list = await readList();
    const entry = list.find((m) => m.id === id);
    if (!entry) throw new HttpError(404, `Không tìm thấy meme "${id}"`);

    if (b.name !== undefined) entry.name = parseName(b.name);
    const others = list.filter((m) => m !== entry);

    for (const kind of ['image', 'sound'] as const) {
      const up = parseUpload(b[kind], kind);
      if (!up) continue;
      const oldRel = entry[kind];
      const newRel = await saveUpload(id, kind, up);
      entry[kind] = newRel;
      // Đổi đuôi file (vd .jpg -> .webp) thì xóa file cũ
      if (oldRel !== newRel) await removeFile(oldRel, others);
    }

    await writeList(list);
    return withStatus(entry);
  }

  async function deleteMeme(id: string) {
    const list = await readList();
    const entry = list.find((m) => m.id === id);
    if (!entry) throw new HttpError(404, `Không tìm thấy meme "${id}"`);
    const rest = list.filter((m) => m !== entry);
    await writeList(rest);
    await removeFile(entry.image, rest);
    await removeFile(entry.sound, rest);
    return { ok: true };
  }

  async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length > 1) throw new HttpError(404, 'Không có API này');
    const id = parts[0] ? decodeURIComponent(parts[0]) : null;

    switch (req.method) {
      case 'GET':
        if (id) throw new HttpError(404, 'Không có API này');
        return send(res, 200, (await readList()).map(withStatus));
      case 'POST': {
        if (id) throw new HttpError(405, 'Dùng PUT để sửa meme');
        const body = await readJson(req);
        return send(res, 201, await exclusive(() => createMeme(body)));
      }
      case 'PUT': {
        if (!id) throw new HttpError(400, 'Thiếu ID meme');
        const body = await readJson(req);
        return send(res, 200, await exclusive(() => updateMeme(id, body)));
      }
      case 'DELETE':
        if (!id) throw new HttpError(400, 'Thiếu ID meme');
        return send(res, 200, await exclusive(() => deleteMeme(id)));
      default:
        throw new HttpError(405, 'Phương thức không được hỗ trợ');
    }
  }

  return {
    name: 'vua-meme-admin',
    apply: 'serve',

    configResolved(config) {
      publicDir = path.resolve(config.publicDir);
      memesDir = path.join(publicDir, 'memes');
      jsonPath = path.join(memesDir, 'memes.json');
    },

    configureServer(server) {
      server.middlewares.use(API, (req, res) => {
        handleApi(req, res).catch((err: unknown) => {
          if (err instanceof HttpError) return send(res, err.status, { error: err.message });
          if (err instanceof SyntaxError) return send(res, 400, { error: 'Dữ liệu JSON không hợp lệ' });
          server.config.logger.error(`[meme-admin] ${String(err)}`);
          send(res, 500, { error: err instanceof Error ? err.message : 'Lỗi máy chủ' });
        });
      });

      // Phục vụ public/memes trực tiếp từ ổ đĩa, không cache:
      // ảnh/âm thanh vừa thêm hoặc vừa thay sẽ hiện ngay, không cần chờ Vite quét lại.
      server.middlewares.use('/memes', (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        const { pathname } = new URL(req.url ?? '/', 'http://localhost');
        const abs = resolveInside(`memes${decodeURIComponent(pathname)}`);
        if (!abs || !existsSync(abs)) return next();
        fs.stat(abs)
          .then((stat) => {
            if (!stat.isFile()) return next();
            res.setHeader('Content-Type', MIME[path.extname(abs).toLowerCase()] ?? 'application/octet-stream');
            res.setHeader('Content-Length', stat.size);
            res.setHeader('Cache-Control', 'no-store');
            if (req.method === 'HEAD') return void res.end();
            createReadStream(abs).pipe(res);
          })
          .catch(next);
      });
    },
  };
}

function asObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Dữ liệu gửi lên không hợp lệ');
  }
  return body as Record<string, unknown>;
}

function parseName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new HttpError(400, 'Chưa nhập tên meme');
  if (name.length > NAME_MAX) throw new HttpError(400, `Tên tối đa ${NAME_MAX} ký tự`);
  return name;
}

function parseUpload(value: unknown, kind: Kind): Upload | null {
  if (value === undefined || value === null) return null;
  const { filename, data } = asObject(value);
  if (typeof filename !== 'string' || typeof data !== 'string') {
    throw new HttpError(400, 'File gửi lên không hợp lệ');
  }
  const ext = path.extname(filename).toLowerCase();
  if (!EXTENSIONS[kind].includes(ext)) {
    const label = kind === 'image' ? 'Ảnh' : 'Âm thanh';
    throw new HttpError(400, `${label} định dạng "${ext || '?'}" không hỗ trợ. Dùng: ${EXTENSIONS[kind].join(', ')}`);
  }
  const buf = Buffer.from(data, 'base64');
  if (buf.length === 0) throw new HttpError(400, `File ${filename} rỗng`);
  return { ext: ext === '.jpeg' ? '.jpg' : ext, buf };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new HttpError(413, 'File quá lớn (tối đa khoảng 30 MB)');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function send(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}
