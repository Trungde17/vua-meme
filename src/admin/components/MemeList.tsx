import { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../../config';
import type { AdminMeme } from '../api';
import { assetUrl, slugify } from '../utils';
import { MemeCard } from './MemeCard';

interface Props {
  memes: AdminMeme[];
  editingId: string | null;
  version: number;
  loadError: string | null;
  /** Bấm thẻ "+" */
  onAdd: () => void;
  onEdit: (meme: AdminMeme) => void;
  /** Trả về true nếu đã xóa */
  onDelete: (meme: AdminMeme) => Promise<boolean>;
  onError: (message: string) => void;
}

/** Game cần ít nhất bằng số khung ảnh mỗi vòng */
const MIN_MEMES = CONFIG.choicesPerRound;

export function MemeList({ memes, editingId, version, loadError, onAdd, onEdit, onDelete, onError }: Props) {
  const [search, setSearch] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);

  // Một trình phát dùng chung cho cả danh sách
  useEffect(() => {
    const player = new Audio();
    player.addEventListener('ended', () => setPlayingId(null));
    playerRef.current = player;
    return () => {
      player.pause();
      playerRef.current = null;
    };
  }, []);

  function stop() {
    playerRef.current?.pause();
    setPlayingId(null);
  }

  function togglePlay(meme: AdminMeme) {
    const player = playerRef.current;
    if (!player) return;
    if (playingId === meme.id) return stop();
    player.src = assetUrl(meme.sound, version);
    setPlayingId(meme.id);
    player.play().catch(() => {
      setPlayingId(null);
      onError('Không phát được âm thanh');
    });
  }

  async function handleDelete(meme: AdminMeme) {
    const deleted = await onDelete(meme);
    if (deleted && playingId === meme.id) stop();
  }

  const shown = useMemo(() => {
    const raw = search.trim().toLowerCase();
    if (!raw) return memes;
    const slug = slugify(search);
    return memes.filter(
      (m) => m.name.toLowerCase().includes(raw) || (slug && (m.id.includes(slug) || slugify(m.name).includes(slug))),
    );
  }, [memes, search]);

  const warnings: string[] = [];
  if (loadError) {
    warnings.push(loadError);
  } else {
    if (memes.length < MIN_MEMES) warnings.push(`Game cần ít nhất ${MIN_MEMES} meme để chơi (hiện có ${memes.length}).`);
    const incomplete = memes.filter((m) => !m.hasImage || !m.hasSound).length;
    if (incomplete) warnings.push(`${incomplete} meme còn thiếu ảnh hoặc âm thanh.`);
  }

  return (
    <>
      <div className="list-head">
        <h2>
          Danh sách <span className="muted">({memes.length})</span>
        </h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc ID…"
        />
      </div>

      {warnings.length > 0 && <p className="warning">{warnings.join(' ')}</p>}

      <div className="grid">
        {/* Thẻ "+" luôn nằm đầu danh sách: bấm để mở form thêm meme */}
        <button type="button" className="add-card" onClick={onAdd} disabled={loadError !== null}>
          <span className="add-icon">+</span>
          <span>Thêm meme</span>
        </button>

        {shown.map((meme) => (
          <MemeCard
            key={meme.id}
            meme={meme}
            version={version}
            isEditing={meme.id === editingId}
            isPlaying={meme.id === playingId}
            onPlay={() => togglePlay(meme)}
            onEdit={() => onEdit(meme)}
            onDelete={() => void handleDelete(meme)}
          />
        ))}
      </div>

      {search.trim() !== '' && shown.length === 0 && <p className="empty">Không tìm thấy meme nào.</p>}
    </>
  );
}
