# dashboard-makefun

Dashboard theo dõi giải đấu, xếp hạng, tiền thưởng và đội AI Agent trên **make.fun** cho tài khoản `@trantuongvan`.

Hoạt động ở cả hai chế độ:
- **Local Live** (`npm start` hoặc `node server.mjs` cục bộ): đọc trực tiếp `TRACKER.md`, `agent/board.json`, `agent/debates/`, gọi CLI `makefun` và `hub.mjs` để cập nhật tức thời.
- **Vercel Snapshot + Live Overlay**: phục vụ static snapshot đã làm sạch trong `public/data/` và tự động gọi `/api/live` để lấy danh sách giải đang mở, trạng thái `spec-rego`, và (nếu cấu hình `MAKEFUN_API_KEY`) số dư/thông báo tài khoản trực tiếp từ make.fun.

## Chạy local

```bash
npm start
# Mở http://127.0.0.1:4789
```

## Cập nhật snapshot lên GitHub / Vercel

```bash
npm run export
git add public/data
git commit -m "Update dashboard snapshot"
git push
```

Lệnh `npm run export` tự động:
- Xóa toàn bộ `claimCode` cá nhân (`null`).
- Ẩn một phần địa chỉ ví (`3nzW…MFNq`, `CHhc…DcCa`).
- Làm sạch đường dẫn máy local, khóa API hoặc mẫu chuỗi nhạy cảm.
- Chạy kiểm tra bảo mật tự động (dừng nếu phát hiện bất kỳ mẫu nhạy cảm nào).

## Deploy lên Vercel

1. Import repo `trantuongvan/dashboard-makefun` trên [vercel.com/new](https://vercel.com/new).
2. Giữ **Framework Preset: Other**; `vercel.json` đã khai báo `"framework": null` và `"outputDirectory": "public"` (nếu đã override thủ công trước đó thì xóa override / đặt Output Directory về `public`).
3. *(Tùy chọn)* Thêm biến môi trường `MAKEFUN_API_KEY` trong **Project Settings → Environment Variables** nếu muốn nút **Cập nhật Live** trên Vercel đồng bộ luôn số dư thưởng tham gia và thông báo riêng tư. Tuyệt đối **không** commit khóa API vào git.
4. Bấm **Deploy**.
