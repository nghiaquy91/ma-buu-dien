# Happy Fruit tools

Trang công cụ dùng nội bộ của Happy Fruit: tra số vận đơn (Bưu điện Nhật, Sagawa, Yamato), đổi mã bưu điện Nhật sang địa chỉ, tìm mã từ địa chỉ (chữ Nhật hoặc chữ Latin), và dịch địa chỉ Nhật sang tiếng Việt hoặc tiếng Anh, mỗi dòng một bản dịch.

- Dữ liệu: bộ mã bưu điện của Bưu điện Nhật (日本郵便, `utf_ken_all.csv`), bản cập nhật 30/11/2026.
- Cập nhật dữ liệu: tải `utf_ken_all.csv` mới rồi chạy `python3 dong-goi.py <đường dẫn csv> <yyyy-mm-dd>`.

## Tra số vận đơn (Bưu điện Nhật, Sagawa, Yamato)

- Số của cả 3 hãng đều 12 chữ số, cùng quy tắc chữ số kiểm tra, nên trang hỏi cả 3 hãng cùng lúc rồi hiện hãng nào có hàng.
- Trang tra cứu của hãng không cho trang web khác gọi thẳng, nên trang gọi qua «trạm trung chuyển» `tram/worker.js` (Cloudflare Worker). Trạm chỉ nhận số vận đơn, chỉ hỏi đúng 3 trang tra cứu công khai của hãng, chỉ trả lời cho trang này.
- Phần đọc kết quả của hãng nằm ở `van-don.js` (hãng đổi giao diện thì sửa ở đây, không cần đụng trạm).
- Thử trên máy: chạy `node tram/chay-thu.mjs` (trạm thử, cổng 8845) rồi mở trang ở localhost.
- Trạm thật: https://tra-van-don.nghiaquy91.workers.dev/ (Cloudflare, gói miễn phí). Sửa trạm xong đưa lên lại bằng `cd tram && npx wrangler deploy`.
