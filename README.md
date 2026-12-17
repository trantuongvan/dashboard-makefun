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

## Theo dõi dữ liệu

Khi mở trang hoặc bấm **Cập nhật**, bảng tổng quan kiểm tra các giải công khai qua `/api/standing`, tối đa 4 yêu cầu cùng lúc. Máy chủ giữ kết quả đã lọc trong 45 giây. Hạng phải khớp cả tài khoản và mã bài. Mẫu số là số bài đã xếp hạng, còn cột quỹ giải hiển thị tổng số bài nộp.

Tự cập nhật bật mặc định mỗi phút khi trang đang hiển thị. Trình duyệt ghi nhớ lựa chọn này. Bản cục bộ dùng `POST /api/refresh` để đồng bộ CLI. Vercel đọc lại bản xuất và cập nhật lịch, quỹ giải cùng hạng công khai. Mã bài mới, thu chi và kết quả chấm kín trên Vercel cần bản xuất mới. Mở chi tiết giải chấm kín để xem lịch chấm công khai.

Chạy `node --test scripts/*.test.mjs` để kiểm tra việc chọn bài, đồng bộ và xử lý lỗi nguồn.
