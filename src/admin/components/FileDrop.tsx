import { useEffect, useRef, useState } from 'react';
import { EXTENSIONS, SIZE_HINT, formatSize, validateFile, type Kind } from '../utils';

interface Props {
  kind: Kind;
  label: string;
  hint: string;
  /** File vừa chọn (chưa lưu) */
  file: File | null;
  /** Đang sửa meme có sẵn */
  isEdit: boolean;
  /** URL file hiện tại của meme đang sửa (null nếu meme chưa có file) */
  existingUrl: string | null;
  onPick: (file: File) => void;
  onError: (message: string) => void;
}

const NOUN: Record<Kind, string> = { image: 'ảnh', sound: 'âm thanh' };

/** Ô kéo thả / bấm để chọn file, có xem trước ảnh hoặc nghe thử âm thanh */
export function FileDrop({ kind, label, hint, file, isEdit, existingUrl, onPick, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  // Tạo URL tạm để xem trước file vừa chọn, dọn đi khi đổi file
  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(picked: File | undefined) {
    if (!picked) return;
    const error = validateFile(kind, picked);
    if (error) onError(error);
    else onPick(picked);
  }

  const previewUrl = file ? objectUrl : existingUrl;

  let info = '';
  let warn = false;
  if (file) {
    warn = file.size > SIZE_HINT[kind];
    info = `${file.name} · ${formatSize(file.size)}${warn ? ' · hơi nặng, nên nén lại' : ''}`;
  } else if (isEdit && existingUrl) {
    info = `Đang dùng ${NOUN[kind]} hiện tại. Thả file mới vào để thay.`;
  } else if (isEdit) {
    info = `Chưa có ${NOUN[kind]}. Hãy thêm ${NOUN[kind]}.`;
    warn = true;
  }

  return (
    <div className="field">
      <span>{label}</span>
      <div
        className={`drop drop-${kind} ${dragging ? 'dragging' : ''} ${previewUrl ? 'filled' : ''}`}
        tabIndex={0}
        role="button"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={EXTENSIONS[kind].join(',')}
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {kind === 'sound' && !previewUrl && (
          <svg className="drop-note" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M24 46V12l28-6v34" />
            <path d="M24 22l28-6" />
            <ellipse cx="17" cy="46" rx="8" ry="6" />
            <ellipse cx="45" cy="40" rx="8" ry="6" />
          </svg>
        )}

        {previewUrl && (
          <div className="drop-preview">
            {kind === 'image' ? (
              <img src={previewUrl} alt="" />
            ) : (
              // Bấm vào trình phát không được mở hộp chọn file
              <audio src={previewUrl} controls onClick={(e) => e.stopPropagation()} />
            )}
          </div>
        )}

        <p className="drop-hint">{hint}</p>
        {info && <p className={`drop-info ${warn ? 'warn' : ''}`}>{info}</p>}
      </div>
    </div>
  );
}
