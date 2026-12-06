import { useEffect, type ReactNode } from 'react';

interface Props {
  onClose: () => void;
  children: ReactNode;
}

/** Hộp nổi giữa màn hình. Đóng bằng nút ×, phím Esc hoặc bấm ra vùng tối bên ngoài. */
export function Modal({ onClose, children }: Props) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    // Không cho trang phía sau cuộn khi đang mở hộp
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      // Chỉ đóng khi bấm đúng vùng tối, không đóng khi bấm bên trong hộp
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal" role="dialog" aria-modal="true">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
