import { useEffect, useState, type SubmitEvent } from 'react';
import { fileToPayload, memeApi, type AdminMeme, type MemeInput } from '../api';
import { assetUrl, errorMessage, slugify, uniqueId, validateFile } from '../utils';
import { FileDrop } from './FileDrop';

interface Props {
  /** Meme đang sửa; null = thêm mới */
  editing: AdminMeme | null;
  /** Danh sách hiện có, để tạo ID không trùng */
  memes: AdminMeme[];
  version: number;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
  onError: (message: string) => void;
}

/** Form thêm meme mới hoặc sửa meme có sẵn */
export function MemeForm({ editing, memes, version, onSaved, onCancel, onError }: Props) {
  const isEdit = editing !== null;
  const [name, setName] = useState(editing?.name ?? '');
  const [image, setImage] = useState<File | null>(null);
  const [sound, setSound] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Dán ảnh từ clipboard (Ctrl+V)
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      const error = validateFile('image', file);
      if (error) onError(error);
      else setImage(file);
    }
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [onError]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) return onError('Chưa nhập tên meme');
    if (!isEdit) {
      if (!image) return onError('Chưa chọn ảnh');
      if (!sound) return onError('Chưa chọn âm thanh');
    }

    setSaving(true);
    try {
      const input: MemeInput = { name: trimmedName };
      if (image) input.image = await fileToPayload(image);
      if (sound) input.sound = await fileToPayload(sound);

      if (isEdit) {
        await memeApi.update(editing.id, input);
        await onSaved(`Đã lưu “${trimmedName}”`);
      } else {
        // ID (cũng là tên file) tự tạo từ tên: "Đồ ngốc à?" -> "do-ngoc-a", trùng thì thêm -2, -3...
        // Tên toàn ký tự đặc biệt / emoji không chuyển được thì dùng "meme".
        const id = uniqueId(slugify(trimmedName) || 'meme', memes.map((m) => m.id));
        await memeApi.create({ ...input, id });
        await onSaved(`Đã thêm “${trimmedName}”`);
      }
    } catch (err) {
      onError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <>
      <h2>{isEdit ? `Sửa meme “${editing.name}”` : 'Thêm meme mới'}</h2>

      <form onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Tên hiển thị</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="VD: Bruh"
            autoComplete="off"
            autoFocus
          />
        </label>

        <FileDrop
          kind="image"
          label="Ảnh meme"
          hint="Kéo thả ảnh vào đây, bấm để chọn, hoặc dán bằng Ctrl+V"
          file={image}
          isEdit={isEdit}
          existingUrl={editing?.hasImage ? assetUrl(editing.image, version) : null}
          onPick={setImage}
          onError={onError}
        />

        <FileDrop
          kind="sound"
          label="Âm thanh meme"
          hint="Kéo thả file âm thanh vào đây hoặc bấm để chọn"
          file={sound}
          isEdit={isEdit}
          existingUrl={editing?.hasSound ? assetUrl(editing.sound, version) : null}
          onPick={setSound}
          onError={onError}
        />

        <div className="actions">
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Đang lưu…' : isEdit ? 'Lưu thay đổi' : 'Thêm meme'}
          </button>
          <button type="button" onClick={onCancel} disabled={saving}>
            Hủy
          </button>
        </div>
      </form>
    </>
  );
}
