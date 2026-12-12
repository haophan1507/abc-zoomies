# Bộ chữ khối 3D (Puffy ABC) — thiết kế

Ngày: 2026-12-13 · Tiếp nối `2026-12-12-code-sets-fonts-design.md`

## 1. Mục đích

Có một bộ chữ vẽ bằng code mà nhìn "xịn" hơn hẳn các bộ phẳng: chữ là khối phồng thật, có ánh sáng thật và xoay được quanh trục. Không tốn lượt Gemini. Bản thử ngày 2026-12-13 (4 chữ A, B, O, S, `src/spike3d`) cho thấy làm được và render không chậm đáng kể; người dùng duyệt làm thành bộ hoàn chỉnh.

## 2. Mục tiêu / không làm / thất bại

**Mục tiêu**
- Kiểu nhân vật thứ ba trong bộ máy: chữ khối 3D (`kind: "solid"`), dùng được ở mọi cảnh và mọi bài hát như bộ ảnh và bộ chữ phẳng.
- Một bộ mới **Puffy ABC**: 26 chữ phồng bóng như đồ chơi bơm hơi, font Baloo 2, 26 màu rực, nền riêng, từ vựng `basicWords`.
- Động tác xoay: chữ quay đủ một vòng. Lúc đứng: lắc nhẹ, thấy được mặt bên.

**Không làm**
- Không làm chữ hoá con vật/đồ vật (để Gemini).
- Không dựng một khung 3D chung cho cả cảnh; chữ này không đổ bóng lên chữ kia. Bóng dưới chân vẫn là bóng bầu dục 2D sẵn có.
- Không đổi các bộ cũ.

**Coi là thất bại nếu**
- Hình của bất kỳ bộ cũ nào thay đổi.
- Chữ khó đọc với trẻ nhỏ: lỗ chữ bị lấp, nét bị dính, góc bị nhăn như bản thử.
- Mắt hoặc miệng lơ lửng ngoài thân chữ; tay bị thân che khi nhìn thẳng.
- Màu xỉn hơn các bộ phẳng (trẻ nhỏ cần màu rực).
- Render một bài chậm quá gấp đôi bộ phẳng.

## 3. Các hướng đã cân nhắc

| Hướng | Được | Mất |
|---|---|---|
| **A. Mỗi chữ là một `<canvas>` 2D, vẽ bằng một máy vẽ WebGL dùng chung** *(người dùng chọn)* | Không sửa cảnh nào; xếp lớp, độ mờ, thanh 26 chữ chạy như cũ; vẫn xoay thật | Không có bóng đổ giữa các chữ |
| B. Một khung 3D lớn cho cả cảnh | Ánh sáng, bóng đổ chung | Viết lại gần hết các cảnh; chữ và hiệu ứng khó xen giữa nhân vật |
| C. Xuất sẵn 156 ảnh như bộ Gemini | Nhanh, không đụng bộ máy | Mất xoay thật và chuyển tư thế mượt |

Một `<canvas>` WebGL cho mỗi chữ bị loại: trình duyệt giới hạn khoảng 16 khung WebGL, trong khi thanh chữ cái có 26 chữ.

## 4. Thiết kế

Các quyết định dưới đây là của Claude, trừ khi ghi khác.

### 4.1 Thân chữ phồng
- Đường viền chữ lấy từ file font (đọc bằng `opentype.js`), đặt vào không gian nhân vật 100 đơn vị giống chữ phẳng (đỉnh chữ hoa y=6, chân chữ y=84, ép ngang khi rộng quá 82).
- Thân chữ **không** dùng cách đùn khối + bo cạnh của bản thử (gây nhăn ở góc nhọn). Thay vào đó: tính khoảng cách từ mỗi điểm trong chữ tới viền, độ dày tại điểm đó theo biên dạng tròn (mép = 0, giữa nét = dày nhất). Mặt trước và mặt sau đối xứng, khép kín ở viền. Kết quả giống bóng bơm hơi: nét to thì phồng nhiều, góc nhọn tự tròn, hình bóng chữ giữ nguyên.
- Phần tính lưới là hàm thuần, có test (khép kín, mép dày 0, lỗ chữ còn nguyên).

### 4.2 Mặt, tay chân
- Vị trí mặt, vai, hông: đo font Baloo 2 bằng công cụ đo sẵn có (`npm run measure`), sửa tay từng chữ qua file overrides khi cần.
- Mắt, miệng, má là vật 3D nhỏ nằm trên bề mặt cong của chữ (mỗi thứ tự bám theo độ dày tại chỗ nó đứng).
- Tay mọc từ **mép ngoài** của nét chữ, hơi đưa ra trước; chân từ đáy chữ; giày tròn. Tư thế dùng lại `glyphPoses` (cùng góc tay chân với chữ phẳng).
- Chất liệu: bóng, có phản chiếu môi trường và một vệt sáng trắng kiểu hoạt hình ở góc trên trái.

### 4.3 Máy vẽ dùng chung
- Một bộ dựng hình WebGL duy nhất cho cả trang, không gắn vào màn hình. Mỗi nhân vật là một `<canvas>` 2D đặt đúng vị trí như chữ phẳng; mỗi khung hình nó nhờ máy vẽ dựng hình của mình rồi chép sang.
- Vẽ đồng bộ ngay trong lúc dựng khung hình (không hoạt ảnh tự chạy): cùng một khung hình luôn ra cùng một ảnh.
- Font tải một lần; Remotion chờ font xong mới chụp.
- Không dùng React Three Fiber và `@remotion/three` (gỡ khỏi dự án); chỉ giữ `three` và `opentype.js`.

### 4.4 Chuyển động
- `Look` có thêm trường tuỳ chọn `since` (số nhịp từ lúc vào tư thế hiện tại), do `poseAt` điền. Các kiểu nhân vật cũ bỏ qua trường này.
- Tư thế `spin`: quay đủ 360° trong khoảng 1,5 nhịp đầu rồi đứng thẳng mặt. Các tư thế khác: lắc nhẹ quanh trục đứng theo thời gian của video.
- `rot`, `sx`, `sy`, `opacity` áp vào `<canvas>` y như chữ phẳng.

### 4.5 Bộ Puffy ABC
- `src/sets/puffy/` theo mẫu các bộ code: 26 màu rực (hàng xóm khác tông), nền riêng sáng màu để khối bóng nổi lên, câu chào và 3 chữ intro riêng, đăng ký trong `registry.ts`.
- Chữ trên màn hình (từ, tiêu đề) dùng Baloo 2 như bộ Balloon.

### 4.6 Điểm dừng
- Xuất bảng 26 chữ (`npm run sheets puffy`) cho người dùng duyệt trước khi render video nháp một bài.

## 5. Rủi ro
- **Tốc độ:** thanh 26 chữ nhỏ vẽ lại mỗi khung hình. Nếu chậm: giảm độ mịn lưới cho chữ nhỏ, hoặc vẽ một lần rồi dùng lại cho chữ đứng yên.
- **Chữ nét mảnh hoặc phức tạp** (W, M, K, I): chưa thử ở bản thử; kiểm tra trên bảng 26 chữ.

## 6. Dọn bản thử
- Xoá `src/spike3d`, `public/spike3d`, dòng `Spike3D` trong `src/tools/Root.tsx`.
