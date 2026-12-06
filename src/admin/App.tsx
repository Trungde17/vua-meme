import { useCallback, useEffect, useState } from 'react';
import { memeApi, type AdminMeme } from './api';
import { errorMessage } from './utils';
import { MemeForm } from './components/MemeForm';
import { MemeList } from './components/MemeList';
import { Modal } from './components/Modal';
import { Toast, useToast } from './components/Toast';

/** null = đóng form; { meme: null } = thêm mới; { meme } = sửa meme đó */
type FormState = { meme: AdminMeme | null } | null;

export function App() {
  const [memes, setMemes] = useState<AdminMeme[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(null);
  /** Đổi sau mỗi lần lưu để trình duyệt tải lại ảnh/âm thanh vừa thay */
  const [version, setVersion] = useState(() => Date.now());
  const { toast, showToast } = useToast();

  const showError = useCallback((message: string) => showToast(message, 'error'), [showToast]);
  const closeForm = useCallback(() => setForm(null), []);

  const refresh = useCallback(async () => {
    setMemes(await memeApi.list());
    setLoadError(null);
  }, []);

  useEffect(() => {
    refresh().catch((err) => {
      setLoadError(errorMessage(err));
      showError(errorMessage(err));
    });
  }, [refresh, showError]);

  async function handleSaved(message: string) {
    setVersion(Date.now());
    await refresh();
    setForm(null);
    showToast(message);
  }

  async function handleDelete(meme: AdminMeme): Promise<boolean> {
    const ok = confirm(
      `Xóa meme “${meme.name}”?\nẢnh và âm thanh của nó cũng sẽ bị xóa khỏi thư mục public/memes.`,
    );
    if (!ok) return false;
    try {
      await memeApi.remove(meme.id);
      showToast(`Đã xóa “${meme.name}”`);
      await refresh();
      return true;
    } catch (err) {
      showError(errorMessage(err));
      return false;
    }
  }

  return (
    <>
      <header className="topbar">
        <h1>Quản lý meme</h1>
        <a className="link" href="/" target="_blank">
          ▶ Mở game
        </a>
      </header>

      <main className="layout panel">
        <MemeList
          memes={memes}
          editingId={form?.meme?.id ?? null}
          version={version}
          loadError={loadError}
          onAdd={() => setForm({ meme: null })}
          onEdit={(meme) => setForm({ meme })}
          onDelete={handleDelete}
          onError={showError}
        />
      </main>

      {form && (
        <Modal onClose={closeForm}>
          <MemeForm
            editing={form.meme}
            memes={memes}
            version={version}
            onSaved={handleSaved}
            onCancel={closeForm}
            onError={showError}
          />
        </Modal>
      )}

      <Toast toast={toast} />
    </>
  );
}
