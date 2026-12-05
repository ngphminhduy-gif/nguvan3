# Trình chiếu & Khảo sát QR 2 Màn Hình — Ngữ văn 12 (12 Slide Morph & Từng Bước)

**Đề tài:** *Công nghệ số và mạng xã hội: BỆ PHÓNG hay LỰC CẢN đối với hành trình gìn giữ bản sắc văn hóa dân tộc của người trẻ?*

## 1. Kiến trúc 2 màn hình & Định tuyến Hash

Ứng dụng dùng định tuyến bằng **Hash (`#/`)** để chạy ổn định trên mọi nền tảng hosting tĩnh:

- **`#/`**: Trang chọn nhanh gồm 3 nút: **Mở màn hình CHIẾU**, **Mở màn hình ĐIỀU HÀNH**, và **Diễn tập**.
- **`#/chieu`**: **Màn hình Chiếu** dành riêng cho máy chiếu lớp học (16:9 toàn màn hình, chỉ hiển thị slide, hiệu ứng Morph và xuất hiện từng bước, không nút điều khiển, không đồng hồ, tự ẩn con trỏ chuột sau 2 giây, hỗ trợ màn hình đen `B` và tia laze ảo `L`).
- **`#/dieu-hanh`**: **Màn hình Điều hành** dành cho người thuyết trình:
  - Bảo vệ bằng **mã PIN 4 số** ở lần đầu mở (mặc định: **`1234`**, lưu trong `localStorage`). *Lưu ý: Đây chỉ là lớp bảo vệ đơn giản ở mức lớp học để tránh học sinh mở nhầm.*
  - Bố cục tối giản vừa khít `1366×768` (không cuộn trang): cột trái xem trước **Slide đang chiếu** (hỗ trợ vuốt trái/phải để chuyển, góc có nút **Màn đen (B)** và **Laze (L)**) + **Slide kế tiếp**; cột phải là **Lời thuyết trình** + **“Bước kế tiếp sẽ hiện gì”** + ghi chú kiểm chứng (chỉ hiện ở Điều hành); chân trang ghim cố định **`◀ Trước` / `Sau ▶`** và dải 12 số slide.
  - Thanh trạng thái trên cùng hiển thị trạng thái kết nối **Firestore/Cục bộ**, **Màn CHIẾU**, số phản hồi **V1/V2**, nút **Chỉnh sửa (E)** mở trình sửa toàn màn hình `#/dieu-hanh/sua`, nút phím tắt **`?`** và ngăn kéo **`Công cụ (G)`**.
- **`#/dieu-hanh/sua`**: **Trình chỉnh sửa toàn màn hình (WYSIWYG)** gồm dải 12 slide thu nhỏ (trái), khung 16:9 phóng lớn + đường gióng + vùng an toàn 5% (giữa), bảng **Thuộc tính** & **Bố cục ảnh** 0–6 (phải), và thanh trên cùng có **Tạm dừng Chiếu / Áp dụng** + **Xem thử**.
- **`#/khao-sat/1`** và **`#/khao-sat/2`**: Trang khảo sát ẩn danh trên điện thoại học sinh (tự động mở vòng 1 ở Slide 3–4, tự động mở vòng 2 ở Slide 10–11; vẫn có thể bật/tắt tay trong Điều hành).

## 2. Phím tắt tại Màn hình Điều hành & Trình chỉnh sửa

- **`→` / `Space` / `PageDown`**: Hiện bước tiếp theo trên slide, hoặc chuyển sang slide kế tiếp (chặn nhấn đúp trong 150ms).
- **`←` / `PageUp`**: Lùi một bước hiệu ứng, hoặc quay lại slide trước.
- **`1` – `5`**: Nhấn mạnh thẻ số 1–5 trên màn hình chiếu (nhấn lại phím đó để bỏ).
- **`0` hoặc `Esc`**: Bỏ nhấn mạnh thẻ (hoặc đóng hộp thoại / ngăn Công cụ; trong `#/dieu-hanh/sua` quay lại `#/dieu-hanh`).
- **`B` / `F` / `G` / `L` / `?`**: Màn đen / Toàn màn hình / Ngăn Công cụ / Tia laze ảo / Bảng phím tắt.
- **`E`**: Mở Trình chỉnh sửa toàn màn hình `#/dieu-hanh/sua`.
- Trong `#/dieu-hanh/sua`: **`Ctrl+Z` / `Ctrl+Shift+Z`** (Hoàn tác / Làm lại), **`Ctrl+S`** (Lưu ngay), **`PageUp` / `PageDown`** (Đổi slide), **`Ctrl+D`** (Nhân đôi thẻ), **`Delete`** (Xóa phần tử đang chọn).

## 3. Chỉnh sửa trực tiếp & Bố cục hình ảnh nhiều khung

- **Trình sửa toàn màn hình (`#/dieu-hanh/sua`):** Bấm **“Chỉnh sửa (E)”** để sửa trực tiếp tiêu đề, thẻ nội dung, câu chốt, lời thuyết trình, gợi ý bước kế tiếp và ghi chú kiểm chứng với hoàn tác 50 bước, chế độ **Tạm dừng Chiếu** trước khi **Áp dụng**, và nút **Khôi phục slide / Khôi phục tất cả** về bản gốc `src/content/slides.ts`.
- **7 bố cục ảnh (`0..6`):** Chọn *Không dùng ảnh*, *Ảnh nền mờ*, *Ảnh lớn bên cạnh (trái/phải)*, *Dải 3 ảnh ngang*, *Lưới 2×2*, *Ảnh + câu trích*, hoặc *Băng chuyền từng bước*. Khi thu hẹp số khung ảnh, ảnh dư tự động lưu trong **Kho ảnh slide** (không bị mất). Slide 3, 10 khóa không chèn ảnh để bảo vệ QR tĩnh; Slide 12 tự động thu thập nguồn ảnh từ toàn bộ các khung ảnh.
- **Tải & căn chỉnh ảnh:** Hỗ trợ kéo thả, chọn tệp hoặc dán **`Ctrl+V`**, tự nén ≤ 760KB, chọn *Ảnh minh họa* / *Ảnh minh chứng*, phóng to, kéo vị trí, phủ kín/vừa khung, bo góc, xoay 90° và sửa chú thích nguồn.
- **Sao lưu `.json`:** Dùng nút **Xuất .json** / **Nhập .json** trong bảng Thuộc tính để sao lưu hoặc khôi phục nhanh.

## 4. Cách chỉnh file gốc (`src/content/slides.ts`) & Bật Firebase

Toàn bộ chữ gốc của 12 slide, ghi chú và cấu hình hiệu ứng nằm trong **`src/content/slides.ts`** (`transitionMode`, `effects`, `stepsCount`, `verificationNotes`). Mã QR ở Slide 3, 4 và 10 luôn đứng tĩnh hoàn toàn.

1. **Bật Anonymous Authentication (Đăng nhập ẩn danh):**
   - Mở [Firebase Console](https://console.firebase.google.com/) → **Authentication** → **Sign-in method** → **Anonymous** → **Enable** → **Save**.
2. **Thêm Authorized Domains (tên miền đã Deploy):**
   - Trong **Authentication** → tab **Settings** → **Authorized domains** → nhấn **Add domain** → thêm tên miền ứng dụng sau khi Deploy (ví dụ `ten-app.web.app` hoặc `ten-app.run.app`).
3. **Cập nhật Firestore Security Rules (`firestore.rules`):**
   - Đọc công khai `responses`, `live`, `assets`, `config`.
   - Cho phép ghi `live/state`, `live/overrides`, `assets/{slotId}`, `config/state` khi client đã đăng nhập ẩn danh.
   - Cho phép tạo `responses/{round}_{uid}` đúng định dạng khi đã đăng nhập ẩn danh; cấm sửa/xóa phản hồi thật từ client (chỉ cho xóa dữ liệu diễn tập có `fake == true`).

> **Dự phòng khi chưa có Firebase:** Hai màn hình trên cùng một máy vẫn đồng bộ tức thì qua `BroadcastChannel`. Nếu mất mạng khi đang chỉnh sửa, bản ghi đè được lưu tạm vào `localStorage` và tự động đồng bộ lại lên Firestore khi có kết nối.

## 5. Deploy, Kiểm tra QR & Chế độ Diễn tập

1. Build ứng dụng:
   ```bash
   npm install
   npm run build
   ```
2. Deploy thư mục `dist/` lên Firebase Hosting, Cloud Run, Vercel hoặc Netlify.
3. Mở `#/dieu-hanh` (PIN mặc định `1234`), dán link `https://...` vừa Deploy vào ô **“Địa chỉ công khai của app”**.
   - **Không** dùng link `localhost`, địa chỉ IP nội bộ hoặc link xem thử AI Studio (`ais-dev-...`) vì điện thoại học sinh không mở được.
4. Tại mục **“Kiểm tra QR”** ở màn điều hành: mở điện thoại **tắt Wi-Fi (dùng 4G/5G)**, quét thử trước giờ học.
5. Bấm **“Mở cửa sổ chiếu”** để kéo sang màn hình máy chiếu và nhấn **“Nhấn để bật toàn màn hình”**.
6. **Chế độ diễn tập:** Nhấn **“Diễn tập”** ở `#/` hoặc bật **“Chế độ diễn tập”** trong `#/dieu-hanh`, bấm **“+32 giả V1” / “+32 giả V2”** để chạy thử biểu đồ Slide 4 & 11, rồi nhấn **“Xóa dữ liệu giả”** trước khi dạy thật.
