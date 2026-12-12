# Thêm bộ chữ vẽ bằng code với font mới — thiết kế

Ngày: 2026-12-12 · Tiếp nối `2026-12-12-alphabet-sets-design.md`

## 1. Mục đích

Có thêm vài bộ chữ vẽ bằng code (không tốn lượt Gemini) mà nhìn **khác hẳn** các bộ hiện có. Hiện 8 bộ code chỉ dùng 2 font tròn đậm (Fredoka 700 và Baloo 2 800), nên dáng chữ gần như giống nhau; các bộ chỉ khác màu, hiệu ứng thân và nền. Font là cách rẻ nhất để mỗi bộ có "tính cách" riêng. Người dùng cho phép Claude tự chọn và tải font từ Google Fonts.

## 2. Mục tiêu / không làm / thất bại

**Mục tiêu**
- Bộ máy vẽ chữ (`GlyphCharacter`) dùng được **bất kỳ font Google** nào: mặt, tay, chân đặt đúng trên thân chữ của font đó.
- Một bảng so sánh khoảng 8 font ứng viên để người dùng chọn.
- 3 bộ code mới, mỗi bộ có font, kiểu thân chữ, bảng màu và nền riêng.

**Không làm**
- Không làm kiểu "chữ hoá con vật/đồ vật" (việc đó để Gemini).
- Không đổi từ vựng: bộ mới dùng `basicWords` như các bộ code khác.
- Không đổi font của 8 bộ code cũ trong đợt này.

**Coi là thất bại nếu**
- Hình của các bộ cũ (zoomies, ocean, 8 bộ code) bị thay đổi.
- Ở font mới, mắt nằm ngoài thân chữ, tay chân lơ lửng hoặc đè lên mặt.
- Chữ khó đọc với trẻ nhỏ (font quá kiểu cách, chữ cái khác dạng chữ in hoa trẻ học, ví dụ B bị rời nét như Fredoka cần vá).

## 3. Hiện trạng liên quan

- `glyphAnchors.ts`: bảng `TEXT` vị trí mặt/vai/hông cho 26 chữ, **đo trên Fredoka Bold**; bảng `PIXEL` cho bộ pixel. Các bộ Baloo 2 dùng chung bảng `TEXT`.
- `glyphBodies.tsx`: `EM_W` (độ rộng ước lượng của từng chữ) và `CAP = 0.7` (chiều cao chữ hoa / cỡ font) là xấp xỉ cho font tròn đậm; `PATCH` vá chữ B riêng cho Fredoka. Chữ được vẽ bằng thẻ SVG `<text>` với `fontFamily` của set.
- `googly/Measure.tsx`: công cụ đo DynaPuff trên canvas (khung bao + các vòng tròn nội tiếp lớn nhất, tức chỗ đặt mặt được). Là tiền lệ cho việc đo tự động.
- Font nạp qua `@remotion/google-fonts/<Tên>` trong `set.ts` của từng bộ.

## 4. Các hướng đã cân nhắc

| Hướng | Ưu | Nhược |
|---|---|---|
| **A. Đo tự động mỗi font, lưu thành bảng số trong code** *(chọn)* | Số đo cố định, xem lại được, sửa tay được chữ nào máy đặt chưa đẹp; render nhanh | Thêm một bước "đo" khi thêm font |
| B. Đo ngay lúc render (trong trình duyệt, mỗi lần chạy) | Không có bước phụ | Chậm, khó chỉnh tay, khó kiểm tra lại; kết quả phụ thuộc lúc chạy |
| C. Chỉnh tay 26 chữ cho mỗi font | Đẹp nhất từng chữ | Quá tốn công với 8+ font |

Người dùng chọn phương án tổng thể Claude đề xuất (so sánh font → nâng cấp bộ máy → 3 bộ mới). Cách đo (A) là quyết định của Claude.

## 5. Thiết kế

### 5.1 Số đo theo font
- Mỗi font có một bảng số đo riêng: với từng chữ A–Z gồm độ rộng (thay `EM_W`), tỉ lệ chiều cao chữ hoa (thay `CAP`), `face`, `arms`, `hips` cùng định dạng `Anchors` hiện có.
- Bảng được **sinh tự động** bằng một công cụ đo (mở rộng từ `Measure.tsx` hoặc script tương đương), lưu thành file TypeScript, mỗi font một file. Cho phép ghi đè tay từng chữ khi cần.
- Quy tắc đo dựa theo cách đã đo Fredoka: mặt đặt ở vòng tròn nội tiếp lớn nhất phần trên/giữa thân chữ; vai nằm trên nét ngoài cùng trái/phải quanh độ cao 48; hông trên các nét chạm đáy.
- `GlyphStyle` trỏ tới bảng số đo của font. **Font không có bảng riêng thì đi đúng đường code hiện tại** (bảng `TEXT`, `EM_W`, `CAP`, `PATCH` giữ nguyên, không sinh lại, không làm tròn lại), nên các bộ cũ không đổi một điểm ảnh nào. *(Claude quyết định)*
- **Cỡ mặt tối thiểu 0.7** (bằng mức nhỏ nhất đang dùng, ví dụ chữ I, J). Công cụ đo được thu nhỏ mặt cho vừa thân chữ nhưng không dưới 0.7. Font nào có từ 3 chữ trở lên không đặt được mặt ở cỡ 0.7 thì loại khỏi bảng so sánh, thay font khác. Vài chữ lẻ không vừa thì đặt mặt tay như I, J, L, U hiện nay. *(Claude quyết định: giữ mắt to cho trẻ nhỏ là ưu tiên hơn giữ một font)*

### 5.2 Bảng so sánh font (bản thử, không giữ lại)
- Khoảng 8 font ứng viên, gợi ý: Titan One, Luckiest Guy, Chewy, Sniglet, Modak, DynaPuff, Bubblegum Sans, Grandstander. Claude có thể thay font nếu Remotion không nạp được hoặc chữ hoa không hợp với trẻ nhỏ.
- Mỗi font một ảnh 26 chữ đứng, có mặt và tay chân, trên nền trơn, giống bảng `out/sheets` đã làm. Làm **sau** bước 5.1 để mặt và tay chân đặt đúng, đánh giá công bằng.
- Nhãn chữ trên bảng phải đọc được (chữ tối trên nền sáng hoặc có nền thẻ).
- **Điểm dừng:** người dùng chọn 3 font.

### 5.3 Ba bộ mới
- Mỗi bộ: một font đã chọn, một kiểu thân chữ (dùng lại kiểu có sẵn hoặc thêm kiểu mới nếu font gợi ý, ví dụ font béo hợp kiểu bóng phồng), bảng màu 26 màu, nền riêng, câu chào tạm biệt và 3 chữ intro riêng, theo đúng mẫu các bộ code hiện có (`src/sets/<id>/set.ts` + `Background.tsx`, đăng ký trong `registry.ts`).
- Ý tưởng cụ thể của từng bộ chốt **sau khi** chọn font.
- **Điểm dừng:** người dùng duyệt ý tưởng 3 bộ trước khi làm, xem bảng chữ của từng bộ khi xong.

## 6. Ràng buộc
- **Bước đầu tiên, trước khi sửa code:** render stills tham chiếu cho cả 10 bộ hiện có, cùng danh sách frame đang dùng cho zoomies (intro, các nhóm, A/H/U/Z, kết). Sau thay đổi, so lại bằng `scripts/stills.mjs compare --min=0.9999` (thực tế phải giống hệt). *(Claude quyết định)*
- `npm run lint` và `npm test` phải qua.
- Font lấy qua `@remotion/google-fonts` (đã có trong project); chỉ tải file font về máy nếu công cụ đo cần.

## 7. Để người làm tự quyết
- Công cụ đo chạy trong Remotion (canvas) hay bằng script Node đọc file font.
- Tên/vị trí file số đo, cách `GlyphStyle` tham chiếu.
- Có cần vá chữ (như `PATCH` cho B của Fredoka) cho font mới nào không.
- Danh sách font ứng viên cuối cùng.

## 8. Ba bộ đã duyệt (2026-12-12)

Font người dùng chọn: Titan One, DynaPuff, Luckiest Guy. Mỗi bộ thêm một kiểu thân mới.

| id | Tiêu đề | Font | Thân (mới) | Nền | Tạm biệt | Intro |
|---|---|---|---|---|---|---|
| `sticker` | Sticker ABC | Titan One | `sticker`: viền trắng dày, bóng đổ nhẹ, màu phẳng tươi, một vệt bóng nhỏ | trang sổ kẻ ô màu kem, sticker sao/tim/mặt cười nảy theo nhịp | Stick with me… bye bye! | S-T-K |
| `cloud` | Cloud Puff ABC | DynaPuff | `soft`: pastel đậm dần xuống dưới, đỉnh sáng mềm, viền mảnh cùng tông | trời xanh nhạt, mây trôi chậm, mặt trời có tia nắng xoay theo nhịp | Float away… bye bye! | P-U-F |
| `comic` | Comic Pow ABC | Luckiest Guy | `comic`: viền đen dày, màu phẳng đậm, chấm bi halftone nửa dưới | nền vàng/cam chấm bi, tia toả từ giữa, mảng nổ hình sao chớp theo nhịp | POW! See you! | P-O-W |
