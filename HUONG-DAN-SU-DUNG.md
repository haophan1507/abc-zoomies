# Hướng dẫn dùng Xưởng video ABC

Xưởng video ABC là một trang mở trong trình duyệt, giúp bạn làm video bài hát chữ cái cho bé: thêm một bài hát, soát lại lời máy nghe được, chọn bộ chữ, xem bản nháp, rồi làm bản đẹp 1080p.

Bạn không cần biết code. Chỉ phần cài lần đầu cần gõ vài dòng lệnh, và mỗi dòng đều được ghi sẵn ở dưới.

## 1. Cài lần đầu

Máy cần ba thứ: **Node** (chạy ứng dụng), **ffmpeg** (ghép hình và tiếng thành video), **git** (để cập nhật ứng dụng). Cài một lần là xong.

### Lấy thư mục dự án

Chủ dự án sẽ gửi bạn thư mục dự án (chép sang ổ USB, hoặc gửi đường tải về từ GitHub).

1. Đặt thư mục vào chỗ dễ tìm, ví dụ trong thư mục Tài liệu (Documents). Tên thư mục có dấu cách hay dấu tiếng Việt cũng được.
2. Mở thư mục ra. Bạn sẽ thấy hai file `Mo-ung-dung.command`, `Mo-ung-dung.bat`, file hướng dẫn này, và thư mục `dancing-abc`.
3. Nếu thư mục được chép từ một máy khác, mở `dancing-abc` và xoá thư mục `node_modules` trong đó (nếu có). Ứng dụng sẽ tự cài lại cho đúng máy của bạn.

Nếu bạn tải về dạng file nén (.zip) từ GitHub thì vẫn làm video bình thường, chỉ có nút cập nhật ứng dụng là không dùng được. Khi có bản mới, hỏi chủ dự án.

### Trên máy Mac

1. Vào trang **nodejs.org**, tải bản cài cho macOS (số phiên bản từ 24 trở lên), mở file vừa tải và bấm Tiếp tục cho tới khi xong.
2. Mở ứng dụng **Terminal** (bấm Cmd + Dấu cách, gõ "Terminal", bấm Enter). Một cửa sổ chữ hiện ra.
3. Vào trang **brew.sh**, chép dòng lệnh cài Homebrew ở đầu trang, dán vào Terminal, bấm Enter. Máy có thể hỏi mật khẩu đăng nhập máy Mac: gõ vào (chữ không hiện ra) rồi bấm Enter. Đợi tới khi Terminal báo xong. Homebrew cài kèm luôn git.
4. Gõ dòng sau vào Terminal rồi bấm Enter, đợi tới khi xong:

   ```
   brew install ffmpeg
   ```

5. Đóng Terminal.

### Trên máy Windows

1. Vào trang **nodejs.org**, tải bản cài cho Windows (số phiên bản từ 24 trở lên), mở file vừa tải và bấm Next cho tới khi xong.
2. Bấm nút Start, gõ "Terminal" (trên Windows 10 gõ "PowerShell"), bấm Enter. Một cửa sổ chữ hiện ra.
3. Gõ dòng sau rồi bấm Enter. Nếu cửa sổ hỏi có đồng ý điều khoản không, gõ `Y` rồi Enter. Đợi tới khi xong:

   ```
   winget install Gyan.FFmpeg
   ```

4. Gõ tiếp dòng sau, bấm Enter, đợi xong:

   ```
   winget install Git.Git
   ```

5. Đóng cửa sổ đó. Máy chỉ nhận ffmpeg và git ở những cửa sổ mở sau khi cài.

### Kiểm tra đã cài đủ chưa

1. Mở ứng dụng như ở mục 2 dưới đây.
2. Bấm **Cài đặt** ở thanh trên cùng. Mục "Máy này đã có đủ chưa" liệt kê từng thứ.
3. Dòng **Node.js** và **ffmpeg** có dấu ✓ xanh là đã có. Dòng có dấu ✕ đỏ ghi ngay bên dưới cách sửa.
4. Dòng **Claude Code** và **YouTube** là phần sẽ có sau. Chúng đỏ cũng không sao, bạn bỏ qua.
5. Git: ở khối **Phiên bản** có chữ "Bản" kèm một mã ngắn (ví dụ `Bản 8823795`) là git chạy được. Nếu thấy `Bản ?` thì git chưa cài, hoặc thư mục là bản tải dạng .zip.
6. Cài thêm gì xong thì tắt ứng dụng, mở lại, rồi bấm **Kiểm tra lại**.

Nếu thiếu Node hoặc ffmpeg, ứng dụng tự mở trang Cài đặt ngay khi bật.

## 2. Mở và tắt ứng dụng

### Mở

1. Trong thư mục dự án, bấm đúp **`Mo-ung-dung.command`** (Mac) hoặc **`Mo-ung-dung.bat`** (Windows).
2. Một cửa sổ đen hiện ra với dòng "Đừng đóng cửa sổ này khi đang dùng ứng dụng." **Cửa sổ đen phải để mở suốt lúc dùng**, bạn có thể thu nhỏ nó xuống.
3. Lần mở đầu tiên, cửa sổ ghi "Đang cài các gói cần thiết" và mất vài phút (có khi lâu hơn trên máy yếu). Cứ đợi. Những lần sau mở nhanh.
4. Trình duyệt tự mở trang **Xưởng video ABC** (địa chỉ dạng `http://127.0.0.1:4173`).

Bấm đúp lần nữa khi ứng dụng đang chạy thì chỉ mở lại trang, không sao cả.

Lần đầu trên Mac, nếu máy báo không mở được file vì "nhà phát triển không xác định": bấm chuột phải vào file, chọn **Mở**, rồi bấm **Mở** lần nữa. Trên Windows, nếu hiện khung xanh "Windows đã bảo vệ máy tính": bấm **Thông tin thêm** rồi **Vẫn chạy**.

### Tắt

1. Bấm vào cửa sổ đen, rồi bấm Ctrl + C. Trên Windows, nếu cửa sổ hỏi có dừng không (Y/N), gõ `Y` rồi Enter.
2. Đóng cửa sổ đen. Bấm thẳng nút đóng của cửa sổ cũng được.
3. Trang trong trình duyệt hiện dải "Ứng dụng đã tắt. Bấm đúp lại file mở ứng dụng."

Nếu đang làm video mà tắt ứng dụng, việc đó dừng lại và ghi "bị ngắt" (xem mục 4).

## 3. Làm một video từ đầu đến cuối

Ứng dụng có ba trang, chọn ở thanh trên cùng: **Video** (bảng mọi video), **Hàng đợi** (các việc máy đang làm), **Cài đặt**.

### Bước 1: Thêm bài hát

1. Ở trang **Video**, bấm **Làm video mới**. Trang "Làm video mới" mở ra với ba bước: Bài hát, Bộ chữ, Bản nháp.
2. Ở bước **Bài hát**, bấm **Bài mới**.
3. Kéo file nhạc thả vào khung "Kéo file nhạc thả vào đây", hoặc bấm **Chọn file nhạc**. Máy nhận file .mp3, .wav hoặc .m4a. Khi xong, khung ghi cỡ file và chữ "đã nhận".
4. Ô **Tên bài** đã điền sẵn theo tên file. Sửa lại nếu muốn: tên này hiện trên bảng video, dấu tiếng Việt sẽ được bỏ đi.
5. Nếu có lời bài hát, dán vào ô **Lời bài hát**, mỗi câu một dòng. Có lời thì máy nghe đúng hơn nhiều. Không có lời cũng được, nhưng bạn sẽ phải soát lại nhiều câu hơn.

Muốn làm thêm video cho bài đã thêm từ trước, bấm **Bài đã có** rồi chọn bài trong danh sách.

### Bước 2: Chọn bộ chữ

1. Ở bước **Bộ chữ**, bấm một hay nhiều bộ. Mỗi bộ thành một video riêng.
2. Không biết chọn bộ nào thì bấm **Để ứng dụng chọn**: máy chọn một bộ hợp với bài nhất.
3. Bộ có nhãn "hợp với bài" là bộ máy gợi ý. Bộ có dòng "hình khác lời ở: …" là bộ có hình vẽ không khớp từ trong bài ở những chữ đó.

### Bước 3: Kiểu dàn cảnh và bản nháp

1. Ở bước **Bản nháp**, ô **Kiểu dàn cảnh** để mặc định là "Theo mặc định của bài". Có thể đổi sang **Cổ điển**, **Nhân vật diễn giữa sân khấu** hoặc **Pha trộn**; chọn xong, dưới ô có một dòng giải thích kiểu đó.
2. Bấm **Làm bản nháp**.
3. Trình duyệt có thể hỏi có cho trang gửi thông báo không. Bấm Cho phép: khi việc xong, máy báo "Xong: …" dù bạn đang làm việc khác.
4. Trang quay về bảng Video. Bài mới hiện dạng một thẻ đang chạy, ghi "Video sẽ hiện trên bảng khi máy nghe xong bài và chọn được bộ chữ."

Máy làm lần lượt: chỉnh âm lượng, tìm nhịp, nghe lời, lập bản đồ, rồi làm bản nháp. **Lần đầu thêm bài, máy phải tải bộ nghe khoảng 590 MB**, nên lâu hơn hẳn; những lần sau không phải tải nữa. Mỗi bản nháp mất vài phút. Bạn có thể đóng trang, việc vẫn chạy (miễn cửa sổ đen còn mở).

### Bước 4: Soát lời

Máy nghe bài không phải lúc nào cũng đúng. Khi còn câu máy đoán, thẻ trên bảng có dòng "Còn N câu cần xem." (hoặc "Bản nháp xong; còn N câu cần xem."). Bài có chỗ sai thì dòng đó ghi thêm "bài có N chỗ sai".

1. Bấm nút **Soát lời** trên thẻ (hoặc dòng nhỏ "Soát lời →").
2. Trang soát mở ra: bên trái là danh sách câu, bên phải là khung xem thử video. Câu máy đoán có nhãn "máy đoán" và tô đỏ.
3. Bấm **Chỉ câu cần xem** để chỉ hiện những câu đó.
4. Với từng câu, bấm **▶ Nghe câu này** để nghe đúng đoạn đó.
5. Nếu sai, sửa ở các ô: **Loại câu** (câu của một chữ, hay câu chung), **Chữ**, **Từ**, **Lời câu hát**. Giờ bắt đầu sửa bằng ô giờ, nút **−0,1** / **+0,1**, hoặc **Lấy giờ đang phát** (lấy đúng chỗ video xem thử đang phát).
6. Câu đã đúng thì bấm **✓ Đúng rồi**.
7. Thiếu câu thì bấm **Thêm câu bên dưới**; thừa câu thì bấm **Xoá** rồi **Xoá** lần nữa.
8. Khung "Chỗ cần sửa" bên phải liệt kê lỗi của bài (ví dụ thiếu chữ). Bấm vào một dòng để nhảy tới câu đó.
9. Xong, bấm **Lưu** ở góc trên. Trang ghi "Đã lưu.". Nếu video đã có bản nháp, bên cạnh hiện nút **Làm lại bản nháp**: bấm để có bản nháp theo lời mới.

Lỡ tay thì bấm **Bỏ thay đổi** (bỏ những gì chưa lưu), hoặc **Trả về bản máy nghe** (về đúng như lúc máy nghe xong, mất cả những lần đã lưu).

### Bước 5: Xem bản nháp

1. Trên bảng Video, bấm **Xem bản nháp** trên thẻ. Trang video mở ra, video phát ngay trong trang.
2. Khối **Làm tiếp** bên phải có các nút: **Xem thử** (chạy thử ngay trên trang theo lời hiện tại, không cần đợi), **Soát lời**, **Làm lại bản nháp**, **Làm bản đẹp (1080p)**, **Thêm bộ chữ khác cho bài này**.
3. Khối **Tuỳ chọn** có ô **Kiểu dàn cảnh** để đổi kiểu, và ô đánh dấu "Cho làm bản đẹp dù bài không hát đủ 26 chữ".
4. Nếu bản nháp ghi "Bản nháp này làm trước khi lời được sửa." thì bấm **Làm lại bản nháp** bên cạnh.

### Bước 6: Làm bản đẹp và lấy file

1. Khi bản nháp đã ổn, bấm **Làm bản đẹp (1080p)**.
2. Bản đẹp lâu hơn bản nháp nhiều, trên máy yếu có thể mất cả giờ. Cứ để máy chạy, đừng đóng cửa sổ đen.
3. Xong, thẻ chuyển sang cột "Có bản đẹp" với nút **Xem video**. Trang video có hai nút **Bản đẹp (1080p)** và **Bản nháp** để chuyển qua lại.
4. Lấy file: video nằm trong thư mục dự án, ở `dancing-abc` → `out`. Tên file bắt đầu bằng `song-`, kèm tên bài và tên bộ chữ; bản nháp có thêm `-draft` ở cuối, bản đẹp thì không. Chép file bản đẹp đi nơi khác để dùng.
5. Trên Chrome hoặc Edge, bạn cũng có thể bấm nút ⋮ ở góc khung video rồi chọn Tải xuống.

Không cần video nào nữa thì bấm **Xoá video trên máy** ở cuối trang video. Bài hát vẫn còn.

## 4. Hàng đợi: huỷ, làm lại

Máy chỉ làm **một việc một lúc**. Các việc khác xếp hàng, ghi "đang chờ". Bảng Video có dòng "Đang làm: …" và đường **Mở hàng đợi →**.

Trang **Hàng đợi** liệt kê mọi việc, mỗi việc một thẻ có tiến độ và thời gian còn lại. Trạng thái: đang chờ, đang làm, xong, lỗi, đã huỷ, bị ngắt.

- **Huỷ**: bấm **Huỷ** trên thẻ. Việc đang làm thì trang hỏi lại, bấm **Huỷ việc này** (hoặc **Để chạy tiếp** nếu đổi ý). Phần đã làm bị bỏ.
- **Chạy lại**: việc bị lỗi, đã huỷ hay bị ngắt có nút **Chạy lại**. Việc làm lại từ đầu.
- **Xoá khỏi danh sách**: dọn thẻ của việc đã kết thúc cho gọn. Video không bị xoá.
- **chi tiết**: bấm để xem nhật ký của việc. Khi nhờ chủ dự án xem lỗi, gửi phần này.
- Nếu ứng dụng bị tắt giữa lúc làm, việc đó ghi "bị ngắt". Lần mở sau, các việc còn chờ đứng yên và trang ghi "Có N việc đang chờ từ lần trước." Bấm **Chạy tiếp** để máy làm tiếp.

## 5. Cài đặt

### Số luồng render

Nhiều luồng thì nhanh hơn, nhưng máy nóng và chậm trong lúc chờ. Trang ghi máy bạn có mấy nhân và nên dùng bao nhiêu.

1. Vào **Cài đặt**, tìm khối **Số luồng render**.
2. Máy yếu, hay nóng, hay bị đơ khi làm video: bấm **Máy yếu** (2 luồng). Máy bình thường: **Vừa** (4 luồng). Máy khoẻ: **Mạnh** (6 luồng).
3. Trang ghi "Đã lưu. Lần render sau sẽ dùng số này."

### Dung lượng video

Khối **Dung lượng video** cho biết bản nháp và bản đẹp chiếm bao nhiêu chỗ. Bấm **Xoá bản nháp** để dọn mọi bản nháp; bản đẹp không bị đụng tới.

### Cập nhật ứng dụng

1. Đợi máy làm xong mọi việc trong hàng đợi.
2. Ở khối **Phiên bản**, bấm **Cập nhật ứng dụng**. Nút ghi "Đang cập nhật…", có thể mất vài phút.
3. Nếu trang ghi "Đã tải bản mới.", tắt ứng dụng rồi bấm đúp lại file mở ứng dụng. Nếu ghi "Ứng dụng đang là bản mới nhất." thì không cần làm gì.

Khối **Remotion Studio** dành cho người biết code, bạn không cần dùng.

## 6. Khi gặp trục trặc

| Bạn thấy gì | Làm gì |
|---|---|
| Cửa sổ đen ghi "Cần cài Node 24" rồi dừng | Cài Node như mục 1, rồi bấm đúp lại file mở ứng dụng. |
| Cửa sổ đen ghi "Cài gói bị lỗi" | Kiểm tra mạng, bấm một phím để đóng, rồi bấm đúp lại. Vẫn lỗi thì chụp màn hình cửa sổ đen gửi chủ dự án. |
| Cửa sổ đen ghi "Ứng dụng đã dừng vì lỗi" | Chụp màn hình cửa sổ đen gửi chủ dự án. |
| Trang hiện dải "Ứng dụng đã tắt…" | Cửa sổ đen đã bị đóng. Bấm đúp lại file mở ứng dụng. |
| Trang Cài đặt có dòng ffmpeg đỏ | Cài ffmpeg như mục 1, tắt và mở lại ứng dụng, bấm **Kiểm tra lại**. |
| Thêm bài lần đầu rất lâu ở bước nghe lời | Bình thường: máy đang tải bộ nghe khoảng 590 MB. Đợi, đừng tắt máy. |
| Thẻ ghi "Còn N câu cần xem." | Bấm **Soát lời** (mục 3, bước 4). |
| Bài thiếu chữ nên nút **Làm bản đẹp (1080p)** bị mờ | Soát lời thêm câu cho chữ thiếu; hoặc đánh dấu "Cho làm bản đẹp dù bài không hát đủ 26 chữ" ở khối Tuỳ chọn. |
| Hộp hỏi "Bài '…' đã có." | **Nhập lại từ đầu** sẽ thay bài cũ (mất những gì đã sửa). **Đặt tên khác** để giữ cả hai. |
| Thẻ ghi "Lần làm trước bị lỗi" | Bấm **Xem trong hàng đợi**, đọc dòng lỗi, bấm **Chạy lại**. Vẫn lỗi thì bấm **chi tiết**, chép phần đó gửi chủ dự án. |
| Việc ghi "bị ngắt" | Ứng dụng đã tắt giữa chừng. Bấm **Chạy lại**. |
| Hàng đợi ghi "Có N việc đang chờ từ lần trước." | Bấm **Chạy tiếp**. |
| Máy nóng, quạt kêu to, rất chậm | Vào Cài đặt, chọn **Máy yếu** ở Số luồng render. |
| Nút **Làm bản nháp** bị mờ trên trang video | Video đang có việc chạy. Đợi xong, hoặc huỷ trong Hàng đợi. |
| Xoá video hay bản nháp báo không xoá được | File đang mở trong chương trình xem video khác. Đóng chương trình đó rồi thử lại. |
| Cập nhật báo "Thư mục dự án có thay đổi chưa lưu" | Nhờ chủ dự án xem. |

Khi nhờ chủ dự án, gửi kèm: bạn đã bấm gì, trang ghi gì, phần **chi tiết** của việc trong Hàng đợi, và ảnh chụp cửa sổ đen.
