import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { memeAdmin } from './plugins/meme-admin';

export default defineConfig({
  // Đường dẫn tương đối để deploy được lên GitHub Pages / thư mục con
  base: './',
  server: { port: 5173, open: true },
  plugins: [
    // React cho trang quản lý meme (game không dùng React)
    react(),
    // API của trang quản lý meme tại /admin.html — chỉ có khi `npm run dev`
    memeAdmin(),
  ],
});
