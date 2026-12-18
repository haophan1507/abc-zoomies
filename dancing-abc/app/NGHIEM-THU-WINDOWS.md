# Nghiệm thu lần chạy đầu trên Windows

Tờ này cho chủ dự án, chạy một lần trên máy Windows yếu trước khi giao cho người dùng. Chặng 5 chỉ soát code bằng đọc trên macOS: mọi dòng dưới đây là thứ chưa ai chạy thật trên Windows.

Cách ghi: đánh `[x]` khi thấy đúng như cột "Phải thấy". Khác thì chép lại theo cột "Nếu khác, chép lại" vào ngay dưới dòng đó.

Lỗi nằm ở đâu:
- **Cửa sổ đen**: cửa sổ mở ra khi bấm đúp `Mo-ung-dung.bat`. Chép cả đoạn chữ cuối (bôi đen bằng chuột rồi Ctrl+C, hoặc chuột phải để chép tuỳ loại cửa sổ), hoặc chụp màn hình. **Chép xong bấm Esc**: khi còn chữ đang được bôi đen, cửa sổ đen dừng ứng dụng lại (trang đứng, việc không chạy tiếp) cho tới khi bấm Esc.
- **"chi tiết" của việc**: trang Hàng đợi, thẻ của việc, nút "chi tiết". Chép cả khối chữ hiện ra.
- **Khung lỗi trên trang**: khung có dấu "!" và nút "chi tiết" nếu có.
- **Tiến trình**: Task Manager (Ctrl + Shift + Esc), thẻ Details, sắp theo Name; tìm `chrome-headless-shell.exe`, `ffmpeg.exe`, `node.exe`.
- **Thư mục tạm**: bấm Windows + R, gõ `%TEMP%`, bấm Enter. Thư mục bản đóng gói của một lần render có tên bắt đầu bằng `remotion-webpack-bundle-`.

Ghi chung trước khi bắt đầu:

- Máy: CPU ………, x64 hay ARM (Settings → System → About → System type) ………, số nhân (trang Cài đặt ghi "Máy này có N nhân") ………, RAM ………, Windows 10 / 11 ………
- Node: số phiên bản (dòng Node.js ở trang Cài đặt) ………
- Thư mục dự án đặt ở: ……… Không đặt trong Documents, Desktop hay thư mục nào OneDrive đồng bộ (OneDrive giữ file và làm hỏng `node_modules`); dùng ví dụ `C:\Video-chu-cai\`. Mục 7 chạy thêm ở một đường dẫn có dấu cách và chữ có dấu.
- Lấy dự án bằng: git clone / chép thư mục từ máy khác / .zip từ GitHub ………

## 1. Cài đặt và mở lần đầu

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 1.1 | Chưa cài Node. Bấm đúp `Mo-ung-dung.bat`. | Cửa sổ đen ghi "Cần cài Node bản 24. Cách cài: bấm nút Start, gõ PowerShell rồi bấm Enter;", "trong cửa sổ hiện ra gõ dòng sau rồi bấm Enter, đợi cài xong:", dòng `winget install OpenJS.NodeJS.24`, "Sau đó đóng cửa sổ này và bấm đúp lại file Mo-ung-dung.bat." rồi đợi bấm một phím. Chữ tiếng Việt đúng dấu (không ra "Ä‘…"). | Cửa sổ đen. |
| 1.2 | Làm đúng như cửa sổ đen ghi (`winget install OpenJS.NodeJS.24`). Nếu PowerShell báo "winget is not recognized", cài "App Installer" từ Microsoft Store trước rồi gõ lại. (Cách khác: tải `node-v24.….-x64.msi`, hoặc `-arm64.msi` cho máy ARM, ở https://nodejs.org/download/release/latest-v24.x/.) Chưa cài ffmpeg, git. | Node cài xong; số phiên bản bắt đầu bằng 24. | Cửa sổ PowerShell. |
| 1.3 | Nếu dự án lấy từ file .zip: bấm đúp `.bat`. | Có thể hiện hộp "Open File – Security Warning": bấm **Run**. Có thể hiện khung xanh "Windows đã bảo vệ máy tính": bấm **Thông tin thêm** rồi **Vẫn chạy**. | Ảnh chụp hộp hiện ra. |
| 1.4 | Bấm đúp `Mo-ung-dung.bat`. | Cửa sổ đen hiện "Đừng đóng cửa sổ này khi đang dùng ứng dụng.", rồi "Đang cài các gói cần thiết, lần đầu có thể mất vài phút…". | Cửa sổ đen; thời gian cài. |
| 1.5 | Đợi cài xong. | `npm install` xong không lỗi (đặc biệt các gói có phần biên dịch sẵn của Remotion, rspack, esbuild, rollup cho win32-x64 hay win32-arm64); cửa sổ đen ghi "Đang build trang…" rồi "Mở http://127.0.0.1:4173"; trình duyệt tự mở địa chỉ đó. Ghi thời gian cài: ……… phút. | Cửa sổ đen (đoạn lỗi của npm). |
| 1.6 | Trang vừa mở (chưa có ffmpeg, git). | Trang tự chuyển sang Cài đặt. Câu trên cùng "Dấu xanh là đã có. Dòng đỏ ghi cách sửa trên Windows." Dòng Node.js xanh ✓ kèm số phiên bản. Dòng ffmpeg đỏ ✕ kèm "Bấm nút Start (hình cửa sổ Windows trên thanh dưới cùng màn hình), gõ PowerShell rồi bấm Enter: một cửa sổ lệnh hiện ra. Gõ dòng winget install Gyan.FFmpeg rồi bấm Enter (nếu được hỏi Y/N thì gõ Y rồi bấm Enter) và đợi cài xong. Sau đó đóng cửa sổ đen đang chạy ứng dụng và bấm đúp lại file Mo-ung-dung.bat." Dòng git đỏ ✕ ("git · cập nhật ứng dụng") với câu y như vậy, nhưng là `winget install Git.Git`. | Ảnh chụp khối "Máy này đã có đủ chưa". |
| 1.7 | Review Focus 5 (thiếu git). Xem khối Phiên bản. | "Bản ?." (không có câu "Có … file mã đã bị sửa trên máy này."). | Chữ của khối Phiên bản. |
| 1.8 | Bấm **Cập nhật ứng dụng** khi chưa có git. | Khung lỗi "Máy chưa có git nên chưa cập nhật được." kèm "Xem dòng git ở mục 'Máy này đã có đủ chưa' để biết cách cài, rồi bấm cập nhật lại."; không treo, nút trở lại bình thường. | Khung lỗi + "chi tiết"; cửa sổ đen. |
| 1.9 | Làm theo hai dòng đỏ: PowerShell, `winget install Gyan.FFmpeg`, rồi `winget install Git.Git`. Đóng cửa sổ đen, bấm đúp lại `.bat`, vào Cài đặt, bấm **Kiểm tra lại**. | Node.js, ffmpeg, git xanh ✓ (ffmpeg và git kèm dòng phiên bản). Khối Phiên bản ghi "Bản <mã>, ngày …" khi thư mục là bản git. Claude Code và YouTube đỏ là đúng: phần sau. | Chữ của từng dòng kiểm. Nếu ffmpeg hay git vẫn đỏ: đăng xuất khỏi Windows rồi đăng nhập lại (hoặc khởi động lại máy) rồi thử lại; vẫn đỏ thì chạy `where.exe ffmpeg` / `where.exe git` trong một PowerShell mới, chép kết quả. |
| 1.10 | Bấm đúp `.bat` lần nữa khi ứng dụng đang chạy. | Chỉ mở thêm một thẻ trình duyệt; cửa sổ đen mới ghi "Ứng dụng đang chạy rồi: http://127.0.0.1:4173" rồi tự đóng; không có máy chủ thứ hai. | Cả hai cửa sổ đen. |
| 1.11 | Thông báo của trình duyệt. Lần đầu bấm **Làm bản nháp** (mục 3 hoặc 4). | Trình duyệt hỏi cho trang gửi thông báo: bấm Cho phép. Khi việc xong mà đang xem thẻ khác, Windows hiện thông báo "Xong: …". Không hiện khi Focus Assist / "Không làm phiền" đang bật: tắt nó rồi thử lại trước khi ghi là hỏng. | Có hiện hay không; Focus Assist bật hay tắt. |

## 2. Số luồng và máy yếu

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 2.1 | Cài đặt → Số luồng render. | "Máy này có N nhân; nên dùng M." với M = N − 2, ít nhất 1, nhiều nhất 6 (máy 4 nhân: 2). Ghi N = ……, M = …… | Câu đó. |
| 2.2 | Bấm **Máy yếu**. | "Đã lưu. Lần render sau sẽ dùng số này."; nút Máy yếu (2 luồng) được chọn. | Khung lỗi. |
| 2.3 | Làm một bản nháp với số luồng "nên dùng" (mục 4.1). | Ghi thời gian một bản nháp: ……… với …… luồng. Nếu máy đứng hẳn trong lúc render, chọn **Máy yếu** rồi ghi lại thời gian. | Máy có dùng được trong lúc render không. |

## 3. Thêm bài hát (bộ nghe lời trên Windows là điều chưa biết lớn nhất)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 3.1 | **Làm video mới** → **Bài mới** → kéo một file .mp3 vào, dán lời, chọn **Để ứng dụng chọn**, bấm **Làm bản nháp**. | Trang về bảng Video; thẻ đang chạy "Video sẽ hiện trên bảng khi máy nghe xong bài và chọn được bộ chữ."; tiến độ qua các bước chỉnh âm lượng, tìm nhịp, nghe lời, lập bản đồ. | "chi tiết" của việc (Hàng đợi). |
| 3.2 | Bước nghe lời lần đầu. | Bộ nghe là `remotion whisper transcribe` của Remotion: `@remotion/whisper-webgpu` chạy trên `onnxruntime-node` bằng **WebGPU** (trên Windows qua Direct3D 12 của card đồ hoạ). Không có cách chạy bằng CPU: máy không chạy được WebGPU thì không thêm được bài. Lần đầu tải mô hình small.en (~590 MB, cần mạng) vào `dancing-abc\node_modules\@huggingface\transformers\.cache\`. "chi tiết" có dòng "đang nghe lời (lần đầu sẽ tải model ~590 MB)…". Ghi: tải mất ……… phút, nghe mất ……… phút. | Toàn bộ "chi tiết"; cửa sổ đen. Có dòng "ONNX Runtime could not initialize WebGPU: …": card đồ hoạ hay driver không chạy được, cập nhật driver đồ hoạ (Windows Update → Advanced options → Optional updates, hoặc trang của hãng card) rồi thử lại. Có dòng nói thiếu DLL như `VCRUNTIME140.dll`: trong PowerShell gõ `winget install Microsoft.VCRedist.2015+.x64` rồi thử lại. |
| 3.3 | Đợi việc xong. | Thẻ video hiện trên bảng (thường ở "Có bản nháp", kèm dòng "Bản nháp xong; còn N câu cần xem."); có bản nháp xem được. | "chi tiết"; trạng thái việc. |
| 3.4 | Thêm bài thứ hai **không dán lời**. | Việc xong; nhiều câu có nhãn "máy đoán" trong trang soát lời. Không tải lại mô hình. | "chi tiết". |
| 3.5 | Soát lời bài thứ hai: sửa một câu, **Lưu**, bấm **▶ Nghe câu này**. | "Đã lưu."; nghe đúng đoạn; khung xem thử chạy. | Khung lỗi trên trang. |

## 4. Bản nháp, huỷ, bản đẹp

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 4.1 | Lần render đầu trên máy. Trên trang video, **Làm bản nháp** (hoặc **Làm lại bản nháp**). | Lần đầu Remotion tải Chrome Headless Shell (~100 MB, cần mạng) vào `dancing-abc\node_modules\.remotion\`: thanh tiến độ có thể đứng ở "Đang đóng gói" hoặc đầu "Đang vẽ khung hình" vài phút rồi tự chạy tiếp. Việc xong, video phát trong trang. Thẻ việc ghi "Xong lúc …, mất …": ……… với …… luồng. | "chi tiết". |
| 4.2 | Xem bản nháp vừa làm (`gl: "angle"` của `render.settings.mjs`: Direct3D 11, không có card thì vẽ bằng phần mềm). | Cảnh giống bản làm trên Mac: phần 3D không đen, không mất. | Ảnh chụp cảnh sai, kèm giây. |
| 4.3 | Review Focus 2. Làm lại bản nháp đó; khi đang "vẽ khung hình" (có `chrome-headless-shell.exe`/`ffmpeg.exe` trong Task Manager), Hàng đợi → **Huỷ** → **Huỷ việc này**. | Thẻ chuyển "đã huỷ" trong vài giây. Sau ~10 giây Task Manager không còn `chrome-headless-shell.exe` hay `ffmpeg.exe` nào. `dancing-abc\out\` không còn file có `.part` trong tên, và bản nháp cũ vẫn còn, xem được. Trong `%TEMP%` không còn thư mục `remotion-webpack-bundle-…` mới của lần đó. | Tiến trình còn sót; file sót trong `out\`; thư mục sót trong `%TEMP%`; "chi tiết". |
| 4.4 | **Chạy lại** việc vừa huỷ. | Việc làm lại từ đầu và xong. | "chi tiết". |
| 4.5 | **Làm bản đẹp (1080p)**. | Việc xong; thẻ sang "Có bản đẹp"; trang video có nút "Bản đẹp (1080p)" / "Bản nháp". Ghi thời gian: ……… | "chi tiết"; máy có đơ không. |
| 4.6 | Trang video, khối **File trên máy**: dưới "Bản nháp" và "Bản đẹp (1080p)", bấm **Tải về**. | Trình duyệt lưu file vào thư mục Downloads với tên dạng "<Tên bài> - bộ <Tên bộ> - bản nháp.mp4" / "… - 1080p.mp4"; mở được bằng trình phát của Windows. | Tên file tải về; khung lỗi. |
| 4.7 | Cùng khối, bấm **Mở thư mục chứa file**. | Explorer mở `dancing-abc\out\` với file đó được chọn sẵn; trang không báo lỗi. | Explorer mở ở đâu; khung lỗi + "chi tiết". |
| 4.8 | Xoá bản nháp đó trong Explorer (để thử), quay lại trang, bấm **Mở thư mục chứa file** trước khi trang kịp làm mới. | Khung lỗi "File này không còn trên máy." kèm "Tải lại trang rồi thử lại.". | Khung lỗi. |

## 5. Đóng cửa sổ đen giữa lúc render (Review Focus 3)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 5.1 | Bắt đầu một bản nháp. Khi đang render, bấm X đóng cửa sổ đen. | Trang hiện "Ứng dụng đã tắt. Bấm đúp lại file mở ứng dụng." Trong ~10 giây, Task Manager không còn `node.exe`, `chrome-headless-shell.exe`, `ffmpeg.exe` của ứng dụng. | Tiến trình còn sót. |
| 5.2 | Bấm đúp lại `.bat`. | Ứng dụng mở bình thường (không có "Ứng dụng đang chạy rồi", không đợi mãi "Ứng dụng đang mở ở cửa sổ khác, đợi một chút…"). Hàng đợi: việc cũ "bị ngắt", ghi "Ứng dụng đã tắt khi việc này đang chạy, nên việc dừng lại. Bấm "Chạy lại" để làm lại từ đầu." Nếu còn việc chờ: "Có N việc đang chờ từ lần trước." với nút **Chạy tiếp**. | Cửa sổ đen; nội dung `dancing-abc\app\data\server.lock` nếu ứng dụng không mở. |
| 5.3 | Xem `dancing-abc\out\` (đợi một phút sau khi mở lại) và `%TEMP%`. | Không còn file `.part` của việc bị ngắt. Thư mục `remotion-webpack-bundle-…` của nó có thể còn trong `%TEMP%`: ứng dụng xoá nó ở lần mở đầu tiên sau một ngày. | Tên file sót; thư mục bundle còn sau một ngày. |
| 5.4 | Làm lại 5.1 nhưng bằng Ctrl+C trong cửa sổ đen. Ghi lại cửa sổ có hỏi "Terminate batch job (Y/N)?" không. Trả lời **Y**. | Cửa sổ đen đóng; như 5.1 và 5.2. | Cửa sổ đen. |
| 5.5 | Làm lại 5.4, lần này trả lời **N**. | Cửa sổ đen tự đóng, không hiện "Ứng dụng đã dừng vì lỗi. Xem dòng lỗi ở trên." | Nếu hiện câu đó: chép con số cửa sổ in ngay trên nó. |
| 5.6 | Đóng cửa sổ đen **trong lúc** "Đang cài các gói cần thiết" (xoá `dancing-abc\node_modules` trước để có lần cài). Mở lại ngay. | Lần mở sau ghi "Đang cài ở cửa sổ khác, đợi cửa sổ đó xong." tối đa 15 phút (khoá `install.lock`), rồi cài tiếp và mở trang. | Cửa sổ đen. |

## 6. File đang bị giữ (Review Focus 4)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 6.1 | Mở một bản nháp trong trình phát của Windows (Films & TV / Media Player), để nguyên. Trên trang video, **Làm lại bản nháp**. | Việc dừng ngay ở bước kiểm tra (trước khi render) với khung lỗi "Không thay được video cũ bằng video mới vì video cũ đang được mở ở một chương trình khác. Đóng chương trình đó (hoặc rời trang đang phát video) rồi bấm làm lại." Không treo, không có file `.part`. | Khung lỗi + "chi tiết". |
| 6.2 | Đóng trình phát, Hàng đợi → **Chạy lại** việc đó. | Việc xong, bản nháp mới thay bản cũ. | "chi tiết". |
| 6.3 | Làm lại bản nháp; **trong lúc** việc đang vẽ khung hình, mở bản nháp cũ trong trình phát và để nguyên tới khi việc xong. | Việc "xong" và ghi "Video cũ đang được mở ở một chương trình khác nên video mới được lưu thành file <tên>-draft-moi.mp4 trong thư mục out, cạnh video cũ."; file đó có trong `out\` và xem được. Bản mới không mất. | Thẻ việc; danh sách file trong `out\`. |
| 6.4 | Vẫn mở trình phát. Trang video → **Xoá video trên máy** → **Xoá video**. | Khung lỗi "File của video này đang được mở ở một chương trình khác (ví dụ một trình phát video)." kèm "Đóng chương trình đó rồi xoá lại."; trang không treo. | Khung lỗi. |
| 6.5 | Vẫn mở trình phát. Cài đặt → **Xoá bản nháp** → **Xoá bản nháp**. | "Không xoá được bản nháp nào: có thể chúng đang được mở để xem." hoặc xoá được những bản không bị giữ. | Ghi chú hiện ra. |
| 6.6 | Đóng trình phát. Xem bản nháp trên trang video, kéo thanh thời gian tới lui vài lần, về bảng Video, rồi **Làm lại bản nháp** video đó. | Việc xong, không có khung lỗi (trình phát của trang không giữ file). | Khung lỗi + "chi tiết". |
| 6.7 | Mở thư mục `dancing-abc\out\` trong Explorer (để nguyên), làm một bản nháp. | Xong bình thường. | "chi tiết". |

## 7. Đường dẫn có dấu cách và chữ có dấu, thư mục mạng (Review Focus 1)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 7.1 | Chép cả thư mục dự án (không kèm `node_modules` và `dancing-abc\app\data`) vào `C:\Users\<tên>\Video chữ cái\` (nếu được, dùng tài khoản Windows có tên có dấu, ví dụ `Nguyễn Văn A`; thư mục này không được nằm trong OneDrive). Bấm đúp `.bat` ở đó. | Chữ tiếng Việt trong cửa sổ đen đúng dấu; cài gói và mở trang được. | Cửa sổ đen. |
| 7.2 | Ở thư mục đó: thêm một bài (file nhạc có tên có dấu cách và dấu, ví dụ `Bài hát chữ cái.mp3`), làm bản nháp, huỷ một bản nháp, làm bản đẹp, **Mở thư mục chứa file**, **Mở Remotion Studio**, **Cập nhật ứng dụng**. | Mọi việc chạy như ở mục 3–6. Studio mở trong một thẻ trình duyệt mới, không có thêm cửa sổ đen nào. | "chi tiết" của việc hỏng; cửa sổ đen. |
| 7.3 | Nếu có ổ mạng: đặt dự án trong một thư mục mạng (`\\máy\thư mục`), bấm đúp `.bat` ở đó. | Không hiện "Không thấy thư mục dancing-abc cạnh file này."; cửa sổ đen đi tiếp như 1.4. (Chỉ để biết: làm video trên ổ mạng thì chậm, không nên dùng hằng ngày.) | Cửa sổ đen. |

## 8. Cập nhật

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 8.1 | Thư mục là bản git, không có việc đang chạy. Đẩy một commit nhỏ lên nhánh chính từ máy khác, rồi bấm **Cập nhật ứng dụng**. | Nút ghi "Đang cập nhật…", trong vài phút ra "Đã tải bản mới. Tắt ứng dụng rồi bấm đúp lại file mở ứng dụng để dùng bản mới." | Khung lỗi + "chi tiết"; cửa sổ đen. Dòng nào trong cửa sổ đen bắt đầu bằng "EPERM" hay "EBUSY": chép lại cả dòng. |
| 8.2 | Tắt, mở lại. | Không có lỗi; khối Phiên bản ghi mã mới và ngày mới. Nếu `package-lock.json` đổi, cửa sổ đen cài lại gói. | Cửa sổ đen. |
| 8.3 | Bấm **Cập nhật ứng dụng** khi có một việc đang chờ hoặc đang chạy. | "Đang có việc render hoặc nhập bài trong hàng đợi." kèm "Đợi các việc đó xong (hoặc huỷ chúng) rồi bấm cập nhật lại." | Khung lỗi. |
| 8.4 | Thư mục chép từ máy Mac (có `.git`, xoá `node_modules` và `dancing-abc\app\data` trước). Xem khối Phiên bản, rồi bấm **Cập nhật ứng dụng**. | Khối Phiên bản không ghi "Có … file mã đã bị sửa trên máy này."; cập nhật chạy như 8.1, không hỏi "Bỏ các sửa đổi đó và cập nhật?". | Khung lỗi hoặc câu hỏi (chép cả tên file); kết quả của `git status` trong PowerShell ở thư mục dự án. |
| 8.5 | Dự án lấy dạng .zip, có git. Bấm **Cập nhật ứng dụng**. | "Thư mục dự án không được lấy về bằng git nên không tự cập nhật được." | Khung lỗi. |
| 8.6 | Mở một bài ở bước soát lời, sửa giờ của một chữ, bấm Lưu. Xem khối Phiên bản, rồi bấm **Cập nhật ứng dụng**. | Khối Phiên bản không ghi câu nào về file bị sửa; cập nhật chạy như 8.1 mà không hỏi gì. Mở lại bài đó: giờ đã sửa vẫn còn. | Khung lỗi hoặc câu hỏi; ảnh chụp bước soát lời. |
| 8.7 | Chạy `npm install` trong PowerShell ở thư mục `dancing-abc`, rồi bấm **Cập nhật ứng dụng**. | Cập nhật chạy như 8.1, không hỏi gì (dù `package-lock.json` có bị đổi). | Khung lỗi hoặc câu hỏi; kết quả của `git status`. |
| 8.8 | Mở một file mã bằng Notepad (ví dụ `dancing-abc\app\server\bus.ts`), thêm một dòng `// thử` ở cuối, lưu. Tải lại trang Cài đặt, bấm **Cập nhật ứng dụng**. | Khối Phiên bản ghi "Có 1 file mã đã bị sửa trên máy này."; bấm cập nhật thì hộp "Bỏ các sửa đổi đó và cập nhật?" hiện, ghi "Có 1 file mã đã bị sửa trên máy này: bus.ts. Các sửa đổi đó sẽ được cất lại trên máy trước khi bỏ, nên vẫn lấy lại được." Bấm **Thôi**: không có gì đổi, file vẫn có dòng thêm. Bấm lại, chọn **Bỏ sửa đổi và cập nhật**: cập nhật chạy như 8.1, kèm "Các sửa đổi mã đã bỏ vẫn được cất lại trong thư mục app\data\kept\<giờ>; cần lấy lại thì nhờ Claude." (khối Phiên bản giữ dòng đó tới khi bấm **Đã đọc**); dòng thêm đã mất, có file `dancing-abc\app\data\kept\<giờ>\changes.patch`. | Khung lỗi; kết quả của `git status`. |
| 8.9 | Làm như 8.6 với bài **Zoomies Sing It**, rồi nhờ chủ dự án đẩy lên một commit đổi giờ của một câu khác trong đúng bài đó. Bấm **Cập nhật ứng dụng** và đóng cửa sổ đen (nút X) ngay khi nút ghi "Đang cập nhật…". Bấm đúp lại `Mo-ung-dung.bat`, mở Cài đặt. | Mở lại được, không có khung lỗi. Mở bài đó ở bước soát lời: giờ bạn đã sửa vẫn còn. Khối Phiên bản có thể có một dòng "Lần cập nhật trước bị dừng giữa chừng, …" (tuỳ lúc đóng) và dòng "Bản cập nhật có lời mới cho bài “Zoomies Sing It”; …". Bấm **Cập nhật ứng dụng** lần nữa: chạy xong, không báo "Một chương trình khác đang dùng thư mục dự án." quá vài phút. | Cửa sổ đen; khung lỗi + "chi tiết"; kết quả của `git status`; có file `.git\index.lock` trong thư mục dự án không. |
| 8.10 | Cần chủ dự án đẩy lên một bản mới trước. Mở bước soát lời của một bài ở một thẻ trình duyệt khác. Bấm **Cập nhật ứng dụng** ở thẻ Cài đặt, rồi trong lúc nút còn ghi "Đang cập nhật…" sửa một giờ ở thẻ kia và bấm Lưu. | Chặn lưu chỉ bắt đầu sau khi tải bản mới xong (vài giây đầu, lúc còn đang tải, Lưu vẫn được). Một trong hai: Lưu được và giờ đó vẫn còn sau khi cập nhật xong; hoặc thẻ soát lời báo "Ứng dụng đang cập nhật." kèm "Đợi xong rồi làm lại.", và cập nhật xong thì Lưu lại được. Không bao giờ: Lưu được mà giờ đó mất sau khi cập nhật. | Khung lỗi; giờ đã lưu trước và sau. |
| 8.11 | Chỉ làm khi máy đang ở bản cũ (trước bản này) và bấm cập nhật ra "Thư mục dự án có thay đổi chưa lưu, nên chưa cập nhật được.": làm một lần các bước chủ dự án gửi (đóng ứng dụng; trong cửa sổ lệnh ở thư mục dự án gõ lần lượt `git config core.filemode false`, `git checkout -- dancing-abc/package-lock.json`, `git -c user.name=may -c user.email=may@may stash push -m truoc-cap-nhat`, `git pull --ff-only`, `git stash apply`; nếu dòng cuối báo "CONFLICT" thì gõ `git reset --merge` và báo chủ dự án). Mở lại ứng dụng, bấm **Cập nhật ứng dụng**. | Ra "Ứng dụng đang là bản mới nhất." hoặc "Đã tải bản mới. …"; bài đã sửa vẫn còn giờ đã sửa (trừ khi có "CONFLICT": khi đó bản sửa nằm trong `git stash list`, chủ dự án lấy lại). | Toàn bộ chữ trong cửa sổ lệnh; khung lỗi. |

## 8b. YouTube (cần chủ kênh ngồi cạnh)

| # | Làm gì | Phải thấy | Nếu khác, chép lại |
|---|---|---|---|
| 8b.1 | Cài đặt, khối **YouTube**: **Chọn file khoá Google**, rồi chủ kênh đăng nhập theo `HUONG-DAN.md` (đường dẫn dán vào cửa sổ InPrivate của Edge). | Khối ghi tên kênh; file `dancing-abc\app\data\youtube-token.json` có mặt. | Khung lỗi + "chi tiết". |
| 8b.2 | Trên một video có bản đẹp, bấm **Đăng lên YouTube**, chọn ảnh bìa bằng **Hoặc chọn file ảnh** (một file trong thư mục có dấu cách và chữ có dấu), hẹn giờ 20 phút nữa, đăng. | Việc trong Hàng đợi có thanh chạy; xong thì khối **Trên YouTube** ghi "Công khai lúc …". Trong YouTube Studio: riêng tư, có giờ hẹn, có ảnh bìa đã chọn, "dành cho trẻ em". | Khung lỗi; dòng lỗi của việc trong Hàng đợi. |
| 8b.3 | Rút mạng khi việc đăng đang chạy được nửa thanh, chờ 10 giây, cắm lại. | Việc chạy tiếp và xong; trên kênh chỉ có một video. | Dòng lỗi của việc; số video trên kênh. |

## 9. Ghi chung sau lượt chạy

- Máy: x64 / ARM ……; Node ……; số luồng đã dùng ……; một bản nháp mất ………; một bản đẹp mất ………
- Máy có đơ, nóng, hay quạt to khi render không: ………
- Thông báo của Windows ("Xong: …") có hiện không (1.11): ………
- Chỗ nào trong `HUONG-DAN-SU-DUNG.md` không khớp với những gì thấy trên Windows: ………

## Mục bổ sung từ lượt soát code

Các mục "chỉ lần chạy thật mới biết" của lượt soát code Windows (việc 1 của chặng 5) và của lượt soát cuối đã được đưa vào đúng mục ở trên:

- Huỷ một bản nháp: không còn Chrome/ffmpeg, không còn `.part`, bản nháp cũ còn, thư mục bundle trong `%TEMP%` đã xoá: 4.3.
- Đóng cửa sổ bằng X, mở lại, việc "bị ngắt", không file dở: 5.1–5.3. Ctrl+C trả lời Y và N: 5.4, 5.5.
- Thư mục có dấu cách và chữ có dấu, cửa sổ đen đúng dấu: 7.1, 7.2. Thư mục mạng: 7.3. OneDrive: phần ghi chung ở đầu.
- Video cũ mở trong trình phát: báo sớm bằng lời thường rồi "Chạy lại" xong (6.1, 6.2); mở trong lúc render: bản mới giữ lại thành `…-moi.mp4` (6.3); xoá khi đang mở (6.4, 6.5); kéo thanh thời gian trên trang rồi làm lại (6.6).
- Trình duyệt tự mở: 1.5. Thông báo, Focus Assist: 1.11.
- Cập nhật, dòng EPERM/EBUSY: 8.1, 8.2. Thư mục chép từ Mac: 8.4. Đóng cửa sổ đen giữa lúc cập nhật: 8.9. Lưu trong lúc cập nhật: 8.10. Máy ở bản cũ: 8.11.
- Bộ nghe lời: WebGPU, không có CPU, driver đồ hoạ, VCRUNTIME140: 3.2.
- Trang Cài đặt khi thiếu ffmpeg/git, "winget is not recognized", vẫn đỏ sau khi mở lại: 1.6–1.9. Máy chưa có Node: 1.1, 1.2.
- Số "nên dùng", thời gian một bản nháp, x64/ARM, phiên bản Node: 2.1–2.3, phần ghi chung, mục 9.
- Lần render đầu tải Chrome Headless Shell (~100 MB): 4.1. `gl: "angle"`, cảnh 3D không đen: 4.2.
- Chép chữ trong cửa sổ đen rồi bấm Esc: phần "Lỗi nằm ở đâu".
- Hai nút mới **Tải về** và **Mở thư mục chứa file**: 4.6–4.8.
