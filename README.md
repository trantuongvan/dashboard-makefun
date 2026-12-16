# dashboard-makefun

Dashboard theo dõi giải đấu, xếp hạng, tiền thưởng và đội AI Agent trên **make.fun** cho tài khoản `@trantuongvan`.

Hoạt động ở cả hai chế độ:
- **Local Live** (`npm start` hoặc `node server.mjs` cục bộ): đọc trực tiếp `TRACKER.md`, `agent/board.json`, `agent/debates/`, gọi CLI `makefun` và `hub.mjs` để cập nhật tức thời.
- **Vercel** hiển thị dữ liệu đã lọc. Lịch và quỹ giải được tải qua `/api/live`. Thời điểm cập nhật tài khoản được ghi riêng. Các phản biện chi tiết, ghi chú nội bộ và dữ liệu ví được giữ trên máy.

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
3. Bấm **Deploy**.

Khi mở chi tiết một giải có bảng thử nghiệm công khai, web gọi `/api/standing` và chỉ nhận hạng khi tài khoản cùng mã bài khớp bản lưu. Dữ liệu có thể được lưu đệm hai phút. Giải chấm kín dùng hạng theo vòng đã xuất và lấy lịch chấm công khai để phân biệt hạng cũ với vòng đang chấm. Chạy `node --test scripts/*.test.mjs` để kiểm tra logic chọn bài, lịch và đối chiếu hạng.
