# Nghiệm thu lần chạy đầu trên Windows

Tờ này cho chủ dự án, chạy một lần trên máy Windows yếu trước khi giao cho người dùng. Chặng 5 chỉ soát code bằng đọc trên macOS: mọi dòng dưới đây là thứ chưa ai chạy thật trên Windows.

Cách ghi: đánh `[x]` khi thấy đúng như cột "Phải thấy". Khác thì chép lại theo cột "Nếu khác, chép lại" vào ngay dưới dòng đó.

Lỗi nằm ở đâu:
- **Cửa sổ đen**: cửa sổ mở ra khi bấm đúp `Mo-ung-dung.bat`. Chép cả đoạn chữ cuối (bôi đen bằng chuột rồi Ctrl+C, hoặc chuột phải để chép tuỳ loại cửa sổ), hoặc chụp màn hình.
- **"chi tiết" của việc**: trang Hàng đợi, thẻ của việc, nút "chi tiết". Chép cả khối chữ hiện ra.
- **Khung lỗi trên trang**: khung có dấu "!" và nút "chi tiết" nếu có.
- **Tiến trình**: Task Manager (Ctrl + Shift + Esc), thẻ Details, sắp theo Name; tìm `chrome.exe`/`chrome-headless-shell.exe`, `ffmpeg.exe`, `node.exe`.

Ghi chung trước khi bắt đầu:

- Máy: CPU ………, số nhân (trang Cài đặt ghi "Máy này có N nhân") ………, RAM ………, Windows 10 / 11 ………
- Thư mục dự án đặt ở: ……… (nên chạy cả lượt ở một đường dẫn có dấu cách và chữ có dấu, xem mục 7)
- Lấy dự án bằng: git clone / chép thư mục / .zip từ GitHub ………

## 1. Cài đặt và mở lần đầu

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 1.1 | Cài Node 24 bằng bộ cài .msi ở nodejs.org. Chưa cài ffmpeg, git. Bấm đúp `Mo-ung-dung.bat`. | Cửa sổ đen hiện chữ tiếng Việt đúng dấu (không ra ký tự lạ), "Đừng đóng cửa sổ này khi đang dùng ứng dụng.", rồi "Đang cài các gói cần thiết, lần đầu có thể mất vài phút…". | Cửa sổ đen; thời gian cài. |
| 1.2 | Đợi cài xong. | `npm install` xong không lỗi (đặc biệt các gói có phần biên dịch sẵn của Remotion, esbuild, rollup cho win32-x64); trình duyệt tự mở `http://127.0.0.1:4173`. Ghi thời gian cài: ……… phút. | Cửa sổ đen (đoạn lỗi của npm). |
| 1.3 | Trang vừa mở (chưa có ffmpeg). | Trang tự chuyển sang Cài đặt. Dòng ffmpeg đỏ ✕ kèm "winget install Gyan.FFmpeg, rồi mở lại ứng dụng."; dòng Node.js xanh ✓ kèm số phiên bản; câu trên cùng ghi "Dấu xanh là đã có. Dòng đỏ ghi cách sửa trên Windows." | Ảnh chụp khối "Máy này đã có đủ chưa". |
| 1.4 | Review Focus 5 (thiếu git). Xem khối Phiên bản khi chưa có git. | Ghi lại đúng chữ đang hiện (dự kiến `Bản ?` và "Thư mục dự án có thay đổi chưa lưu."). Trang Cài đặt có nói thiếu git và cách cài trên Windows không? | Chữ của khối Phiên bản và khối kiểm; nếu không có dòng nào nói thiếu git thì ghi "không báo thiếu git". |
| 1.5 | Bấm **Cập nhật ứng dụng** khi chưa có git. | Một khung lỗi bằng lời thường, không treo, nút trở lại bình thường. | Khung lỗi + "chi tiết"; cửa sổ đen. |
| 1.6 | Mở Terminal từ Start, chạy `winget install Gyan.FFmpeg` và `winget install Git.Git`. Đóng cửa sổ đen, bấm đúp lại `.bat`, vào Cài đặt, bấm **Kiểm tra lại**. | Node.js và ffmpeg xanh ✓ (ffmpeg kèm dòng phiên bản); khối Phiên bản ghi `Bản <mã>` (khi thư mục là bản git). Claude Code và YouTube đỏ là đúng: phần sau. | Chữ của từng dòng kiểm. Nếu ffmpeg vẫn đỏ: chạy `where ffmpeg` trong Terminal mới, chép kết quả. |
| 1.7 | Bấm đúp `.bat` lần nữa khi ứng dụng đang chạy. | Chỉ mở thêm một thẻ trình duyệt; cửa sổ đen mới ghi "Ứng dụng đang chạy rồi: …" rồi tự đóng; không có máy chủ thứ hai. | Cả hai cửa sổ đen. |

## 2. Số luồng và máy yếu

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 2.1 | Cài đặt → Số luồng render. | Câu "Máy này có N nhân; nên dùng M." Ghi N = ……, M = …… | Câu đó. |
| 2.2 | Bấm **Máy yếu**. | "Đã lưu. Lần render sau sẽ dùng số này."; nút Máy yếu được chọn. | Khung lỗi. |

## 3. Thêm bài hát (bộ nghe lời trên Windows là điều chưa biết lớn nhất)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 3.1 | Làm video mới → Bài mới → kéo một file .mp3 vào, dán lời, chọn **Để ứng dụng chọn**, bấm **Làm bản nháp**. | Trang về bảng Video; thẻ đang chạy "Video sẽ hiện trên bảng khi máy nghe xong bài và chọn được bộ chữ."; tiến độ qua các bước chỉnh âm lượng, tìm nhịp, nghe lời, lập bản đồ. | "chi tiết" của việc (Hàng đợi). |
| 3.2 | Bước nghe lời lần đầu. | Bộ nghe (whisper.cpp qua `remotion whisper`) và mô hình ~590 MB được tải về, rồi chạy được trên Windows. Ghi: tải mất ……… phút, nghe mất ……… phút. | Toàn bộ "chi tiết"; cửa sổ đen; có thư mục nào chứa whisper được tạo ra không (đường dẫn). |
| 3.3 | Đợi việc xong. | Thẻ video hiện trên bảng (thường ở "Có bản nháp", kèm dòng "… câu cần xem"); có bản nháp xem được. | "chi tiết"; trạng thái việc. |
| 3.4 | Thêm bài thứ hai **không dán lời**. | Việc xong; nhiều câu có nhãn "máy đoán" trong trang Soát lời. Không tải lại mô hình. | "chi tiết". |
| 3.5 | Soát lời bài thứ hai: sửa một câu, **Lưu**, bấm **▶ Nghe câu này**. | "Đã lưu."; nghe đúng đoạn; khung xem thử chạy. | Khung lỗi trên trang. |

## 4. Bản nháp, huỷ, bản đẹp

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 4.1 | Trên trang video, **Làm lại bản nháp**. Đợi xong. | Việc xong, video phát trong trang. Ghi thời gian bản nháp (thẻ việc ghi "Xong lúc …, mất …"): ……… với …… luồng. | "chi tiết". |
| 4.2 | Review Focus 2. Làm bản nháp khác; khi tiến độ đang chạy phần render (ffmpeg/Chrome đang chạy trong Task Manager), Hàng đợi → **Huỷ** → **Huỷ việc này**. | Thẻ chuyển "đã huỷ" trong vài giây. Sau ~10 giây, Task Manager không còn `chrome*.exe`/`ffmpeg.exe` nào do ứng dụng mở. Thư mục `dancing-abc\out\` không còn file `*.part.*` hay `*.remotion-in-progress`. | Tên các tiến trình còn sót; tên file sót trong `out\`; "chi tiết". |
| 4.3 | **Chạy lại** việc vừa huỷ. | Việc làm lại từ đầu và xong. | "chi tiết". |
| 4.4 | **Làm bản đẹp (1080p)**. | Việc xong; thẻ sang "Có bản đẹp"; trang video có nút "Bản đẹp (1080p)" / "Bản nháp". Ghi thời gian: ……… | "chi tiết"; máy có đơ không. |
| 4.5 | Mở `dancing-abc\out\` trong Explorer. | Có `song-<bài>-<bộ>.mp4` và `…-draft.mp4`; mở được bằng trình phát của Windows. | Danh sách file. |

## 5. Đóng cửa sổ đen giữa lúc render (Review Focus 3)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 5.1 | Bắt đầu một bản nháp. Khi đang render, bấm X đóng cửa sổ đen. | Trang hiện "Ứng dụng đã tắt. Bấm đúp lại file mở ứng dụng." Trong ~10 giây, Task Manager không còn `node.exe`, `chrome*.exe`, `ffmpeg.exe` của ứng dụng. | Tiến trình còn sót. |
| 5.2 | Bấm đúp lại `.bat`. | Ứng dụng mở bình thường (không báo đang chạy rồi, không đợi mãi "đang mở ở cửa sổ khác"). Hàng đợi: việc cũ ghi "bị ngắt". Nếu còn việc chờ: dải "Có N việc đang chờ từ lần trước." với nút **Chạy tiếp**. | Cửa sổ đen; nội dung `dancing-abc\app\data\server.lock` nếu ứng dụng không mở. |
| 5.3 | Xem `dancing-abc\out\`. | Không còn file dở của việc bị ngắt. | Tên file sót. |
| 5.4 | Làm lại 5.1 nhưng bằng Ctrl+C trong cửa sổ đen (trả lời Y nếu hỏi). | Như 5.1 và 5.2; cửa sổ đen không báo "Ứng dụng đã dừng vì lỗi". | Cửa sổ đen. |
| 5.5 | Đóng cửa sổ đen **trong lúc** "Đang cài các gói cần thiết" (xoá `dancing-abc\node_modules` trước để có lần cài). Mở lại ngay. | Lần mở sau cài tiếp được (có thể đợi khoá `install.lock`, tối đa 15 phút) và mở trang. | Cửa sổ đen. |

## 6. File đang bị giữ (Review Focus 4)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 6.1 | Mở một bản nháp trong trình phát của Windows (để nguyên). Trên trang video, **Làm lại bản nháp**. | Hoặc xong và thay file, hoặc báo lỗi bằng lời thường (đóng trình phát rồi thử lại). Không treo, không để file `.part` lại. | Khung lỗi + "chi tiết". |
| 6.2 | Vẫn mở trình phát. **Xoá video trên máy** → **Xoá video**. | Báo bằng lời thường rằng file đang được mở, hoặc xoá được; trang không treo. | Khung lỗi. |
| 6.3 | Vẫn mở trình phát. Cài đặt → **Xoá bản nháp**. | "Không xoá được bản nháp nào: có thể chúng đang được mở để xem." hoặc xoá được những bản không bị giữ. | Ghi chú hiện ra. |
| 6.4 | Mở thư mục `dancing-abc\out\` trong Explorer (để nguyên), làm một bản nháp. | Xong bình thường. | "chi tiết". |

## 7. Đường dẫn có dấu cách và chữ có dấu (Review Focus 1)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 7.1 | Chép cả thư mục dự án (không kèm `node_modules`) vào `C:\Users\<tên>\Video chữ cái\` (nếu được, dùng tài khoản Windows có tên có dấu, ví dụ `Nguyễn Văn A`). Bấm đúp `.bat` ở đó. | Cài gói và mở trang được. | Cửa sổ đen. |
| 7.2 | Ở thư mục đó: thêm một bài (file nhạc có tên có dấu cách và dấu, ví dụ `Bài hát chữ cái.mp3`), làm bản nháp, huỷ một bản nháp, làm bản đẹp, Mở Remotion Studio, Cập nhật ứng dụng. | Mọi việc chạy như ở mục 3–5. | "chi tiết" của việc hỏng; cửa sổ đen. |

## 8. Cập nhật

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 8.1 | Thư mục là bản git, không có việc đang chạy. Đẩy một commit nhỏ lên nhánh chính từ máy khác, rồi bấm **Cập nhật ứng dụng**. | Nút ghi "Đang cập nhật…", rồi "Đã tải bản mới. Tắt ứng dụng rồi bấm đúp lại file mở ứng dụng để dùng bản mới." | Khung lỗi + "chi tiết"; cửa sổ đen. |
| 8.2 | Tắt, mở lại. | Khối Phiên bản ghi mã mới. Nếu `package-lock.json` đổi, cửa sổ đen cài lại gói. | Cửa sổ đen. |
| 8.3 | Bấm **Cập nhật ứng dụng** khi có một việc đang chờ hoặc đang chạy. | "Đang có việc render hoặc nhập bài trong hàng đợi." | Khung lỗi. |

## 9. Ghi chung sau lượt chạy

- Số luồng đã dùng: ……; một bản nháp mất ………; một bản đẹp mất ………
- Máy có đơ, nóng, hay quạt to khi render không: ………
- Thông báo của trình duyệt ("Xong: …") có hiện không: ………
- Chỗ nào trong `HUONG-DAN-SU-DUNG.md` không khớp với những gì thấy trên Windows: ………

## Mục bổ sung từ lượt soát code

Mục này sẽ được điền thêm từ kết quả soát code Windows (việc 1 của chặng 5).
