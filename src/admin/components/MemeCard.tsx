import { useState } from 'react';
import type { AdminMeme } from '../api';
import { assetUrl } from '../utils';

interface Props {
  meme: AdminMeme;
  version: number;
  isEditing: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Thẻ hiển thị một meme trong danh sách */
export function MemeCard({ meme, version, isEditing, isPlaying, onPlay, onEdit, onDelete }: Props) {
  const imageUrl = assetUrl(meme.image, version);
  // Ảnh tải lỗi thì hiện tên thay cho ảnh
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = meme.hasImage && failedUrl !== imageUrl;

  const missing = [!meme.hasImage && 'Thiếu ảnh', !meme.hasSound && 'Thiếu âm thanh'].filter(
    (text): text is string => Boolean(text),
  );

  return (
    <article className={`card ${isEditing ? 'editing' : ''}`}>
      <div className="thumb">
        {showImage ? (
          <img src={imageUrl} alt={meme.name} loading="lazy" onError={() => setFailedUrl(imageUrl)} />
        ) : (
          <div className="placeholder">{meme.name}</div>
        )}
      </div>

      <div className="card-body">
        <strong title={meme.name}>{meme.name}</strong>
        <code>{meme.id}</code>
        {missing.length > 0 && (
          <div className="badges">
            {missing.map((text) => (
              <span key={text} className="badge">
                {text}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card-actions">
        <button type="button" onClick={onPlay} disabled={!meme.hasSound}>
          {isPlaying ? '⏸ Dừng' : '▶ Nghe'}
        </button>
        <button type="button" onClick={onEdit}>
          Sửa
        </button>
        <button type="button" className="danger" onClick={onDelete}>
          Xóa
        </button>
      </div>
    </article>
  );
}
