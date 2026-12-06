import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastData {
  message: string;
  type: 'ok' | 'error';
}

/** Thông báo nhỏ ở cuối màn hình, tự ẩn sau vài giây */
export function useToast() {
  const [toast, setToast] = useState<ToastData | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string, type: ToastData['type'] = 'ok') => {
    setToast({ message, type });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), type === 'error' ? 5000 : 2500);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { toast, showToast };
}

export function Toast({ toast }: { toast: ToastData | null }) {
  if (!toast) return null;
  return <div className={`toast ${toast.type === 'error' ? 'error' : ''}`}>{toast.message}</div>;
}
