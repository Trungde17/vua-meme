# Vua Meme 🎵

Game 3D chạy trên trình duyệt: nghe một đoạn **sound meme**, điều khiển **người que 3D** chạy tới tấm đệm dưới bức ảnh meme khớp với âm thanh.

- Chọn đúng → được tối đa 100 điểm (3 giây đầu giữ nguyên 100, sau đó giảm đều còn 20 lúc hết giờ), sang vòng mới
- Chọn sai hoặc hết giờ → thua ngay, phải chơi lại từ đầu
- Meme đã làm đáp án đúng không xuất hiện lại trong lượt chơi; meme của câu trước tạm nghỉ một câu (trừ khi không đủ meme)
- Không còn đủ meme cho một câu → thắng, thành **Vua Meme**

Ý tưởng chi tiết: [doc/y-tuong.md](doc/y-tuong.md)

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Đồ họa 3D | [Three.js](https://threejs.org/) |
| Ngôn ngữ | TypeScript |
| Build / dev server | [Vite](https://vite.dev/) |
| Âm thanh | [Howler.js](https://howlerjs.com/) |
| Giao diện (HUD) | HTML/CSS đè lên canvas |

## Bắt đầu

Yêu cầu: Node.js 18 trở lên.

```bash
npm install      # cài thư viện
npm run dev      # chạy dev server tại http://localhost:5173
npm run build    # kiểm tra kiểu + build ra thư mục dist/
npm run preview  # xem thử bản build
```

## Điều khiển

| Phím | Tác dụng |
|---|---|
| `W A S D` / phím mũi tên | Di chuyển |
| `R` | Phát lại âm thanh |

Trên điện thoại / máy tính bảng:

| Thao tác | Tác dụng |
|---|---|
| Chạm và kéo ở nửa trái màn hình | Joystick ảo để di chuyển (đẩy nhẹ thì đi chậm) |
| Vuốt ở nửa phải màn hình | Xoay camera |
| Chụm / mở 2 ngón ở nửa phải | Zoom |
| Nút 🔊 | Phát lại âm thanh |

Nên xoay ngang điện thoại để thấy rõ cả 3 khung ảnh. Trang admin chỉ dùng trên máy tính.

## Cấu trúc thư mục

```
vua meme/
├── index.html              # Trang chính: canvas + HUD + màn hình bắt đầu
├── admin.html              # Trang quản lý meme (chỉ khi npm run dev)
├── plugins/meme-admin.ts   # API của trang quản lý: ghi file vào public/memes
├── public/
│   └── memes/
│       ├── memes.json      # Danh sách meme (id, tên, ảnh, âm thanh)
│       ├── images/         # Ảnh meme (.jpg/.png/.webp)
│       └── sounds/         # Âm thanh meme (.mp3/.ogg)
├── src/
│   ├── main.ts             # Điểm khởi động: tải dữ liệu, tạo Game
│   ├── config.ts           # Thông số cân bằng (thời gian, tốc độ...)
│   ├── style.css
│   ├── data/memes.ts       # Kiểu Meme, đọc memes.json, chọn ngẫu nhiên
│   ├── audio/SoundPlayer.ts# Phát / dừng / phát lại âm thanh (Howler)
│   ├── ui/Hud.ts           # Điểm, đồng hồ, thông báo, overlay
│   ├── admin/              # Trang quản lý meme (React)
│   │   ├── App.tsx         # Bố cục trang, giữ danh sách meme
│   │   ├── api.ts          # Gọi API thêm / sửa / xóa
│   │   └── components/     # MemeForm, FileDrop, MemeList, MemeCard, Toast
│   └── game/
│       ├── Game.ts         # Vòng lặp game và luật chơi
│       ├── Arena.ts        # Sân, khung ảnh, tấm đệm, phát hiện đứng lên đệm
│       ├── StickFigure.ts  # Người que 3D + hoạt ảnh chạy
│       └── Input.ts        # Bàn phím, chuột, cảm ứng (joystick ảo)
└── doc/                    # Tài liệu thiết kế
```

## Thêm meme mới

### Cách 1: Trang quản lý (khuyên dùng)

1. Chạy `npm run dev`.
2. Mở <http://localhost:5173/admin.html>.
3. Nhập tên, kéo thả ảnh và âm thanh vào (ảnh có thể dán bằng Ctrl+V), rồi bấm **Thêm meme**. Trang cũng cho nghe thử, sửa tên, thay file và xóa meme.
4. Trang sẽ ghi file vào `public/memes/` và cập nhật `memes.json`. Sau đó commit và deploy như bình thường.

Trang này chỉ có khi chạy `npm run dev` (code ở [`plugins/meme-admin.ts`](plugins/meme-admin.ts)). Bản build cho người chơi không có nó.

### Cách 2: Thủ công

1. Bỏ ảnh vào `public/memes/images/` và âm thanh vào `public/memes/sounds/`.
2. Thêm một dòng vào `public/memes/memes.json`:

   ```json
   { "id": "ten-meme", "name": "Tên hiển thị", "image": "memes/images/ten-meme.jpg", "sound": "memes/sounds/ten-meme.mp3" }
   ```

Cần ít nhất 3 meme. Khi chưa có file ảnh, game hiện ảnh tạm có ghi tên meme. Khi thiếu file âm thanh, game ghi cảnh báo ra console.

> **Lưu ý:**
> - Tải file về để trong dự án, đừng dẫn link trực tiếp từ TikTok hay Facebook (link hết hạn, lỗi CORS).
> - Cân nhắc bản quyền nếu phát hành công khai.
> - Trình duyệt chặn tự phát âm thanh, nên game cần nút **Bắt đầu** trước vòng đầu tiên.

## Tùy chỉnh

Thời gian mỗi vòng, tốc độ chạy, khoảng cách các khung ảnh... đều nằm trong [`src/config.ts`](src/config.ts).

## Hướng phát triển

- [x] Joystick ảo cho điện thoại
- [ ] Tăng độ khó theo vòng (giảm thời gian, thêm khung ảnh)
- [ ] Bảng xếp hạng (localStorage)
- [ ] Hiệu ứng âm thanh khi đúng/sai, hạt (particles) khi chọn
- [ ] Màn hình chọn chủ đề meme
