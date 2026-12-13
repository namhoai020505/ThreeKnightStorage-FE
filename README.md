# Three Knight Storage — Frontend (`ThreeKnightStorage-FE`)

Giao diện web cho hệ thống kho lưu trữ tự quản thông minh **Three Knight Storage** (React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios, SignalR).

> Mã nguồn ứng dụng nằm trong thư mục **`FE/`**. Khi deploy lên **Vercel**, bắt buộc đặt **Root Directory = `FE`**.

---

## Chạy Local

```bash
cd FE
cp .env.example .env
npm install
npm run dev
```

- FE dev server mặc định: `http://localhost:5174`
- BE mặc định (local): `http://localhost:51283/api` (`ThreeKnightStorage-BE`)

---

## Biến môi trường (`FE/.env` & Vercel)

| Biến | Mô tả | Ví dụ |
|---|---|---|
| `VITE_API_URL` | Base URL của Backend (kết thúc bằng `/api`; SignalR tự bỏ `/api` để nối `/hubs/notifications`) | `https://threeknightstorage-be.onrender.com/api` |
| `VITE_API_TIMEOUT_MS` | HTTP timeout (ms) — khuyến nghị `60000` khi dùng Render Free & AI Support | `60000` |
| `VITE_APP_NAME` | Tên hiển thị ứng dụng | `Three Knight` |
| `VITE_DEFAULT_CURRENCY` | Đơn vị tiền tệ mặc định | `VND` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID (khớp với `GoogleAuthSettings__ClientId` của BE) | `...apps.googleusercontent.com` |

---

## Scripts

```bash
npm --prefix FE run dev     # Chạy dev server
npm --prefix FE run build   # Build production (dist/)
npm --prefix FE run lint    # Kiểm tra lint (oxlint)
```
