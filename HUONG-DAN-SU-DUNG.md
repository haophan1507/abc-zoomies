# Hướng dẫn dùng Xưởng video ABC

Xưởng video ABC là một trang mở trong trình duyệt, giúp bạn làm video bài hát chữ cái cho bé: thêm một bài hát, soát lại lời máy nghe được, chọn bộ chữ, xem bản nháp, rồi làm bản đẹp 1080p.

Bạn không cần biết code. Chỉ phần cài lần đầu cần gõ vài dòng lệnh, và mỗi dòng đều được ghi sẵn ở dưới.

## 1. Cài lần đầu

Máy cần ba thứ: **Node** (chạy ứng dụng), **ffmpeg** (ghép hình và tiếng thành video), **git** (để cập nhật ứng dụng). Cài một lần là xong.

### Lấy thư mục dự án

Chủ dự án sẽ gửi bạn thư mục dự án (chép sang ổ USB, hoặc gửi đường tải về từ GitHub).

1. Đặt thư mục vào chỗ dễ tìm. Tên thư mục có dấu cách hay dấu tiếng Việt cũng được.
   - Trên Mac: ví dụ trong thư mục Tài liệu (Documents).
   - Trên Windows: **không** đặt trong Documents hay Desktop (Màn hình nền): OneDrive hay đồng bộ hai thư mục đó và làm hỏng phần cài của ứng dụng. Đặt ở một thư mục riêng trên ổ C, ví dụ `C:\Video-chu-cai\`.
2. Mở thư mục ra. Bạn sẽ thấy hai file `Mo-ung-dung.command`, `Mo-ung-dung.bat`, file hướng dẫn này, và thư mục `dancing-abc`.
3. Nếu thư mục được chép từ một máy khác, mở `dancing-abc` và xoá hai thư mục này trong đó (nếu có):
   - `node_modules`: ứng dụng sẽ tự cài lại cho đúng máy của bạn.
   - `app` → `data`: trong đó là số luồng, hàng đợi và khoá của máy kia. Ứng dụng tự tạo lại cho máy của bạn.

Nếu bạn tải về dạng file nén (.zip) từ GitHub thì vẫn làm video bình thường, chỉ có nút cập nhật ứng dụng là không dùng được. Khi có bản mới, hỏi chủ dự án.

### Trên máy Mac

1. Cài **Node bản 24**: vào trang https://nodejs.org/download/release/latest-v24.x/ (hoặc trang nodejs.org → phần tải các bản khác, chọn bản 24), tải file có đuôi **.pkg** (ví dụ `node-v24.24.0.pkg`), mở file vừa tải và bấm Tiếp tục cho tới khi xong.
2. Mở ứng dụng **Terminal** (bấm Cmd + Dấu cách, gõ "Terminal", bấm Enter). Một cửa sổ chữ hiện ra.
3. Vào trang **brew.sh**, chép dòng lệnh cài Homebrew ở đầu trang, dán vào Terminal, bấm Enter. Máy có thể hỏi mật khẩu đăng nhập máy Mac: gõ vào (chữ không hiện ra) rồi bấm Enter. Đợi tới khi Terminal báo xong. Homebrew cài kèm luôn git.
4. Gõ dòng sau vào Terminal rồi bấm Enter, đợi tới khi xong:

   ```
   brew install ffmpeg
   ```

5. Đóng Terminal.

### Trên máy Windows

1. Cài **Node bản 24**: vào trang https://nodejs.org/download/release/latest-v24.x/ (hoặc trang nodejs.org → phần tải các bản khác, chọn bản 24), tải file có đuôi **-x64.msi** (ví dụ `node-v24.24.0-x64.msi`; máy chip ARM thì file **-arm64.msi**), mở file vừa tải và bấm Next cho tới khi xong.
2. Bấm nút Start, gõ "PowerShell", bấm Enter. Một cửa sổ chữ hiện ra.
3. Gõ dòng sau rồi bấm Enter. Nếu cửa sổ hỏi có đồng ý điều khoản không, gõ `Y` rồi Enter. Đợi tới khi xong:

   ```
   winget install Gyan.FFmpeg
   ```

4. Gõ tiếp dòng sau, bấm Enter, đợi xong:

   ```
   winget install Git.Git
   ```

5. Đóng cửa sổ đó. Máy chỉ nhận ffmpeg và git ở những cửa sổ mở sau khi cài.

Nếu cửa sổ báo "winget is not recognized" (không có lệnh winget): mở **Microsoft Store**, tìm "App Installer", bấm Cài đặt (hoặc Cập nhật), rồi mở lại PowerShell và gõ lại hai dòng trên.

Cài xong mà trang Cài đặt vẫn báo đỏ ở ffmpeg hay git dù đã mở lại ứng dụng: đăng xuất khỏi Windows rồi đăng nhập lại (hoặc khởi động lại máy), rồi mở ứng dụng lần nữa.

### Kiểm tra đã cài đủ chưa

1. Mở ứng dụng như ở mục 2 dưới đây.
2. Bấm **Cài đặt** ở thanh trên cùng. Mục "Máy này đã có đủ chưa" liệt kê từng thứ.
3. Dòng **Node.js**, **ffmpeg** và **git** có dấu ✓ xanh là đã có. Dòng có dấu ✕ đỏ ghi ngay bên dưới cách sửa.
4. Dòng **Claude Code** chỉ cần cho việc hỏi Claude (mục 5); chưa dùng thì đỏ cũng không sao.
5. Dòng git xanh mà khối **Phiên bản** ghi `Bản ?` thì thư mục là bản tải dạng .zip: làm video bình thường, chỉ không tự cập nhật được.
6. Cài thêm gì xong thì tắt ứng dụng, mở lại, rồi bấm **Kiểm tra lại**.

Nếu thiếu Node hoặc ffmpeg, ứng dụng tự mở trang Cài đặt ngay khi bật.

## 2. Mở và tắt ứng dụng

### Mở

1. Trong thư mục dự án, bấm đúp **`Mo-ung-dung.command`** (Mac) hoặc **`Mo-ung-dung.bat`** (Windows).
2. Một cửa sổ đen hiện ra với dòng "Đừng đóng cửa sổ này khi đang dùng ứng dụng." **Cửa sổ đen phải để mở suốt lúc dùng**, bạn có thể thu nhỏ nó xuống.
   - Trên Windows, đừng bấm chuột hay bôi đen chữ trong cửa sổ đen: khi còn chữ đang được bôi đen, ứng dụng đứng lại (trang không chạy tiếp) cho tới khi bạn bấm **Esc**. Lỡ bấm vào thì bấm Esc.
3. Lần mở đầu tiên, cửa sổ ghi "Đang cài các gói cần thiết" và mất vài phút (có khi lâu hơn trên máy yếu). Cứ đợi. Những lần sau mở nhanh.
4. Trình duyệt tự mở trang **Xưởng video ABC** (địa chỉ dạng `http://127.0.0.1:4173`).

Bấm đúp lần nữa khi ứng dụng đang chạy thì chỉ mở lại trang, không sao cả.

Lần đầu trên Mac, nếu máy báo không mở được file vì "nhà phát triển không xác định": bấm chuột phải vào file, chọn **Mở**, rồi bấm **Mở** lần nữa.

Lần đầu trên Windows (nhất là khi dự án tải về dạng .zip):
- Nếu hiện hộp "Open File – Security Warning" (Mở file – Cảnh báo bảo mật): bấm **Run** (Chạy).
- Nếu hiện khung xanh "Windows đã bảo vệ máy tính": bấm **Thông tin thêm** rồi **Vẫn chạy**.

### Tắt

1. Bấm vào cửa sổ đen, rồi bấm Ctrl + C. Trên Windows, nếu cửa sổ hỏi có dừng không (Y/N), gõ `Y` rồi Enter.
2. Đóng cửa sổ đen. Bấm thẳng nút đóng của cửa sổ cũng được.
3. Trang trong trình duyệt hiện dải "Ứng dụng đã tắt. Bấm đúp lại file mở ứng dụng."

Nếu đang làm video mà tắt ứng dụng, việc đó dừng lại và ghi "bị ngắt" (xem mục 4).

## 3. Làm một video từ đầu đến cuối

Ứng dụng có sáu trang, chọn ở thanh trên cùng: **Video** (bảng mọi video, xếp theo bài), **Bài hát & bộ đố** (các bài hát và bộ đố của máy: thêm, đổi tên, soát, xoá), **Hàng đợi** (các việc máy đang làm), **Đã đăng** (bài nào đã đăng với bộ chữ nào, ngày nào), **Sổ video** (mọi video ở mọi máy), **Cài đặt**. Claude nằm ở nút tròn màu cam góc phải dưới mọi trang.

### Bước 1: Thêm bài hát và chọn bài

Thêm bài hát ở trang **Bài hát & bộ đố**. Làm xong một lần thì bài nằm đó, lần sau chỉ việc chọn bài để làm video.

1. Bấm **Bài hát & bộ đố** ở thanh trên cùng, rồi bấm **Thêm bài hát mới**. Một khung mở ra ngay trên danh sách.
2. Kéo file nhạc thả vào khung "Kéo file nhạc thả vào đây", hoặc bấm **Chọn file nhạc**. Máy nhận file .mp3, .wav hoặc .m4a. Khi xong, khung ghi cỡ file và chữ "đã nhận".
3. Ô **Tên bài** đã điền sẵn theo tên file. Sửa lại nếu muốn: tên này hiện trên bảng video, dấu tiếng Việt sẽ được bỏ đi.
4. Nếu có lời bài hát, dán vào ô **Lời bài hát**, mỗi câu một dòng. Có lời thì máy làm đúng hơn nhiều: lời cho biết hát những gì (chữ nào, từ nào), máy chỉ nghe xem hát lúc nào. Không có lời cũng được, nhưng bạn sẽ phải soát lại nhiều câu hơn.
5. Bấm **Thêm bài**. Trang vẫn ở đó: một thẻ "Thêm bài: …" hiện ngay trên danh sách, ghi "Máy đang nghe…" kèm tiến độ. Máy làm lần lượt: chỉnh âm lượng, tìm nhịp, nghe lời, lập bản đồ. **Lần đầu thêm bài, máy phải tải bộ nghe khoảng 590 MB**, nên lâu hơn hẳn; những lần sau không phải tải nữa. Bạn có thể đóng trang, việc vẫn chạy (miễn cửa sổ đen còn mở). Lúc này máy chưa làm video nào.

Khi máy làm xong, thẻ đó đổi thành khung xanh "Bài … đã sẵn sàng." với hai nút **Soát lời** và **Làm video**, và bài nằm trong danh sách. Bị lỗi thì thẻ ghi lỗi và có nút **Chạy lại**. Mỗi bài trong danh sách có một thẻ ghi tên, độ dài, số video đang dùng bài và, nếu máy còn đoán chỗ nào, dòng đỏ "Còn N câu cần soát". Trên thẻ có các nút (ba việc cuối nằm trong nút **…** ở góc phải thẻ):
- **Nghe thử**: nghe bài ngay trong trang.
- **Làm video với bài này**: mở trang "Làm video mới" với bài đã chọn sẵn.
- **Soát lời**: mở trang soát (xem Bước 4). Dùng được cả khi bài chưa có video nào.
- **Đổi tên**: chỉ đổi tên hiện trên các trang. Video đã làm không đổi.
- **Nhập lại từ đầu**: thêm lại bài từ một file nhạc, giữ tên cũ. Trang hỏi lại, vì nhập lại từ đầu sẽ mất những gì bạn đã sửa tay trong bài này. Sau đó làm như khi thêm bài mới (file nhạc, lời), rồi bấm **Nhập lại bài**.
- **Xoá bài**: trang hỏi lại. File của bài bị xoá khỏi máy, không lấy lại được. Nếu có video dùng bài này, các video đó cũng bị xoá, cùng bản nháp, bản đẹp và ảnh bìa của chúng. Bài đang được nhập, hoặc có video đang có việc chờ hay đang chạy, thì chưa xoá được: đợi hoặc huỷ việc đó trong hàng đợi rồi xoá lại.

Bài có sẵn trong dự án (không phải bài bạn tự thêm) mà bạn xoá thì mới chỉ mất trên máy này. Lần cập nhật ứng dụng sau sẽ báo có thay đổi và hỏi có bỏ chúng không: bỏ thì bài có sẵn trở lại (xem mục 6, khối **Phiên bản**).

Để làm video: bấm **Video**, rồi **Làm video mới**. Trang mở ra với ba bước: Bài hát, Bộ chữ, Bản nháp. Ở bước **Bài hát**, bấm một bài trong danh sách. Bài nào cũng có nút **Nghe thử** để nghe trước khi chọn. Chưa thấy bài mình cần thì bấm **Thêm bài hát mới** dưới danh sách: nút đó đưa bạn tới trang **Bài hát & bộ đố**.

Chọn bài xong, dưới danh sách có các lựa chọn (không bắt buộc):
- **Tốc độ**: Chậm (0,85), Nhanh (1,15), Nhanh hơn (1,25). Giọng hát vẫn như cũ, chỉ nhanh hay chậm hơn.
- **Hát hai lượt**: bài được hát hai lần liền nhau. Lượt hai vào buổi tối. Giữa hai lượt có một dòng chữ hiện trên màn hình. Video dài gấp đôi. Câu chào cuối bài chỉ hát một lần, ở cuối.
- **Chữ giữa hai lượt**: chọn dòng chữ hiện khi lượt hai bắt đầu. Có "One more time!" (máy chọn sẵn), "Again!", "Let's sing again!", "Sing with me!", "One, two, three!", hoặc **Không hiện chữ**. Đây chỉ là chữ trên màn hình, không có giọng đọc. Ô này chỉ hiện khi bật **Hát hai lượt**.

Đã chọn bài có sẵn thì bấm **Nghe thử** cạnh các lựa chọn này để nghe đúng bản sẽ dùng (lần đầu máy mất vài giây để làm). Dòng bên cạnh ghi video dài khoảng bao lâu. Bài gốc không đổi: danh sách bài và trang Soát lời vẫn là bài gốc. Đổi các lựa chọn này sau khi có bản nháp (ở trang video, khối **Tuỳ chọn**) thì phải làm lại bản nháp.

### Bước 2: Chọn bộ chữ

1. Ở bước **Bộ chữ**, bấm một hay nhiều bộ. Mỗi bộ thành một video riêng. Mỗi bộ có một hình nhỏ cho thấy nó trông thế nào (nền và vài chữ đứng trên đó).
2. Không biết chọn bộ nào thì bấm **Để ứng dụng chọn**: máy chọn một bộ hợp với bài nhất.
3. Bộ có nhãn "hợp với bài" là bộ máy gợi ý. Bộ có dòng "hình khác lời ở: …" là bộ có hình vẽ không khớp từ trong bài ở những chữ đó. Dòng này chỉ là lời báo: video vẫn làm được.
4. Ô **Trộn bộ** (cuối danh sách): mỗi chữ lấy nhân vật từ một bộ khác nhau. Bấm vào ô này thì bên dưới có ô đánh dấu các bộ được trộn (bộ thiếu chữ thì không trộn được, trang ghi rõ), nút **Trộn kiểu khác** để chia lại chữ cho các bộ, và hình 26 chữ sẽ ra sao. Ở trang video, khối **Tuỳ chọn** cũng có các ô này; đổi ở đó thì phải làm lại bản nháp.
5. Bộ có nhãn **Đã có video** (nền xám, nằm cuối danh sách) là bộ đã có video của bài này. Một bài với một bộ chữ chỉ có một video, nên bấm vào bộ đó là mở trang của video đã có; muốn làm lại thì làm ở đó. Nếu bộ hợp với bài nhất đã có video thì ô **Để ứng dụng chọn** cũng không bấm được.

### Bước 3: Kiểu dàn cảnh và bản nháp

1. Ở bước **Bản nháp**, ô **Kiểu dàn cảnh** để mặc định là "Mặc định: …" (kèm tên kiểu bài đó dùng, ví dụ "Mặc định: Pha trộn"). Có 20 kiểu làm sẵn để đổi: **Cổ điển**, **Nhân vật diễn theo lời**, **Pha trộn**, **Lễ hội**, **Sân chơi**, **Hội chợ**, **Bầu trời**, **Bất ngờ**, **Sân khấu**, **Chuyến đi**, **Nắng mưa**, **Vườn chơi**, **Biển cả**, **Rạp xiếc**, **Sinh nhật**, **Du hành**, **Chúc ngủ ngon**, **Truyện tranh**, **Mùa xuân**, **Bánh xe**. Chọn xong, dưới ô có một dòng giải thích kiểu đó.
   - Nếu bộ chữ đã chọn đã có video trên máy này, ô Kiểu dàn cảnh tự chọn sẵn một kiểu bộ đó chưa có (bộ Zoomies đã có đủ các kiểu thì chọn sẵn buổi chưa có), và một dòng dưới ô nói vì sao. Đó chỉ là gợi ý: bạn đổi lại được, và đã tự chọn thì ứng dụng không đổi theo nữa.
   - Dưới ô đó là các ô bật/tắt: **Đếm ngược mở đầu**, **Thẻ từ minh hoạ**, **Dải chữ A–Z phía trên**, **Dòng lời hát** (câu đang hát ở cuối khung), **Đổi nơi theo đoạn** (mỗi lần tới điệp khúc, nền đổi sang nơi khác).
2. Không bắt buộc: bấm **Tuỳ chỉnh** để mở thêm lựa chọn.
   - Với mỗi lúc trong bài (Mở đầu video, Lúc đọc liền tên các chữ, Lúc hát về một chữ, Lúc hát chung, Kết video): bấm tên lúc đó ở hàng nút phía trên, rồi bấm vào ảnh nhỏ để chọn một hay nhiều kiểu cảnh. Lúc nào đã đổi thì có chấm cam cạnh tên. Mỗi lúc có 20 kiểu để chọn. Chọn nhiều thì các kiểu thay phiên nhau. Sửa ở đây thì ô Kiểu dàn cảnh ghi "Tuỳ chỉnh"; chọn lại một kiểu trong ô đó thì bỏ phần đã sửa.
   - **Nơi chốn**: nền của video. Có 50 nơi dùng được với mọi bộ chữ, ví dụ Công viên, Bãi biển, Rừng cây, Tuyết, Vũ trụ, Lâu đài, Sở thú, Ga tàu, Lớp học, Hội đèn lồng. Có thêm vài nơi ghi "Zoomies" (như "Zoomies: Phố"): chỉ bộ Zoomies vẽ được. Chọn **Nền riêng của bộ chữ** để giữ nền của bộ.
   - **Buổi**: Ban ngày, Hoàng hôn, Ban đêm. Chọn một nơi chốn trước thì mới đổi được buổi (bộ Zoomies thì không cần).
   - **Động tác của chữ**: chọn "Mặc định" (chỉ chữ nào đã có động tác mới làm) hoặc **Tự thêm cho mọi chữ** (chữ nào được hát tới cũng làm một động tác).
   - **Bộ hình minh hoạ**: mỗi từ trong bài (apple, bear, kite…) có ba hình vẽ khác nhau, xếp thành Bộ 1, Bộ 2, Bộ 3. Chọn bộ nào thì video hiện hình của bộ đó. Không chọn thì dùng Bộ 1. Hình bạn tự thêm cho một từ vẫn được dùng trước, dù chọn bộ nào.
3. Nếu bạn chọn **từ 2 bộ chữ trở lên**, bước Bản nháp không có ô Kiểu dàn cảnh và nút Tuỳ chỉnh. Các ô bật/tắt ở trên nằm trong mục **Chung cho cả … video**: bật hay tắt thì mọi video đều theo, không chia ngẫu nhiên. Phần còn lại máy tự chia cho mỗi video một kiểu riêng, để các video không giống nhau:
   - **Mở đầu video**, **Lúc đọc liền tên các chữ**, **Kết video**: mỗi video một kiểu. Bật **Đếm ngược mở đầu** thì mọi video đều mở đầu bằng đếm ngược; tắt thì không video nào có.
   - **Lúc hát về một chữ**: mỗi video ba kiểu, thay phiên nhau. **Lúc hát chung**: mỗi video hai kiểu.
   - **Nơi chốn**: mỗi video một nơi.
   - **Bộ hình minh hoạ**: mỗi video một bộ (có ba bộ, nên từ video thứ tư bộ hình quay lại từ đầu).
   - Mỗi lần bấm máy xáo lại từ đầu. Nhiều video hơn số kiểu của một phần thì phần đó dùng lại từ đầu.
   - Muốn tự chọn thì sửa ở trang từng video sau khi làm, hoặc chỉ chọn một bộ chữ: khi đó ô Kiểu dàn cảnh và nút Tuỳ chỉnh hiện lại.
4. Bấm **Làm bản nháp** ở thanh cuối màn hình (chọn nhiều bộ thì nút ghi "Làm 3 bản nháp"). Thanh này luôn hiện, ghi bài và bộ chữ đang chọn; nút **Chỉnh kiểu video** trên đó đưa bạn xuống bước Bản nháp.
5. Bấm xong, phía trên trang hiện khung "Đã đưa vào hàng đợi" (nhiều video thì ghi số việc), có nút **Xem hàng đợi**. Khi việc xong hay bị lỗi, chỗ đó báo "Xong: …" hoặc "Lỗi: …" dù bạn đang ở trang nào; bấm **Xem** để mở. Các nút khác (lưu, đổi tên, xoá, huỷ, chạy lại…) cũng báo ở đó. Trình duyệt có thể hỏi có cho trang gửi thông báo không: bấm Cho phép thì cả khi bạn đang làm việc khác ngoài trang, máy cũng báo.
6. Trang quay về bảng Video, nơi mỗi bản nháp hiện thành một video đang chạy.

Bản nháp là để xem thử cho nhanh: hình nhỏ hơn và chuyển động hơi giật hơn bản đẹp (15 hình mỗi giây thay vì 30). Bản đẹp vẫn mượt như cũ.

**Bản nháp đầu tiên trên máy còn tải thêm một phần trình duyệt khoảng 100 MB** (cần mạng): thanh tiến độ có thể đứng ở "Đang đóng gói" vài phút, rồi tự chạy tiếp. Mỗi bản nháp mất vài phút. Bạn có thể đóng trang, việc vẫn chạy (miễn cửa sổ đen còn mở).

### Bảng Video

- Video được xếp theo bài. Mỗi bài là **một dòng**: tên bài, số video, và có bao nhiêu video ở từng giai đoạn.
- Bấm vào dòng để mở hay đóng. Mở ra thì các thẻ video nằm thành lưới. Mỗi thẻ có một chấm màu cho biết video ở giai đoạn nào.
- Một bài tự mở khi: bài đang có việc chạy, bài có video cần xem lại, bài là bài duy nhất, hoặc cả bảng có 8 video trở xuống. Đang lọc theo giai đoạn thì các bài có video khớp cũng tự mở. Bạn mở hay đóng tay thì ứng dụng theo ý bạn.
- Phía trên có bộ lọc theo giai đoạn: **Tất cả**, **Cần xem lại**, **Sẵn sàng làm nháp**, **Có bản nháp**, **Có bản đẹp**. Mỗi nút ghi sẵn số video.

### Bước 4: Soát lời

Máy nghe bài không phải lúc nào cũng đúng. Máy đánh dấu "đoán" những câu nó không chắc: câu nghe không rõ, câu có trong lời mà máy không nghe ra (máy nghe lại riêng đoạn đó; vẫn không ra thì đặt các câu đều vào chỗ trống, đúng nhịp), và câu đọc tên chữ mà máy nghe ra chưa được một nửa số chữ. Khi còn câu máy đoán, thẻ trên bảng có dòng "Còn N câu cần xem." (hoặc "Bản nháp xong; còn N câu cần xem."). Bài có chỗ sai thì dòng đó ghi thêm "bài có N chỗ sai".

1. Bấm nút **Soát lời** trên thẻ (hoặc dòng nhỏ "Soát lời →"). Nút này cũng có ở trang **Bài hát & bộ đố**, ngay khi máy nghe xong bài, trước khi có video.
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

1. Trên bảng Video, mỗi thẻ có hình của bộ chữ, giai đoạn, và dòng chữ xám ghi những lựa chọn riêng của video (nơi chốn, các kiểu cảnh…; để mặc định hết thì không có dòng này). Bấm **Xem bản nháp** trên thẻ. Trang video mở ra, video phát ngay trong trang.
2. Khối **Làm tiếp** bên phải có các nút: **Xem thử** (chạy thử ngay trên trang theo lời hiện tại, không cần đợi), **Soát lời**, **Làm lại bản nháp**, **Làm bản đẹp (1080p)**, **Thêm bộ chữ khác cho bài này**.
3. Khối **Tuỳ chọn** ở phía dưới, có khung xem thử bên cạnh: đổi gì thì khung đó hiện ngay. Khối này có ô **Kiểu dàn cảnh** để đổi kiểu, ô đánh dấu "Cho làm bản đẹp dù bài không hát đủ 26 chữ", và **Tuỳ chỉnh** như ở bước Bản nháp. Đổi tuỳ chọn sau khi đã có bản nháp thì trang ghi "Bản nháp này làm trước khi đổi tuỳ chọn (…)" kèm tên tuỳ chọn đã đổi, và nút **Làm lại bản nháp**. Bản nháp mới thay bản nháp cũ khi làm xong (trong lúc làm vẫn xem được bản cũ); bản đẹp không bị đụng tới. Muốn giữ bản nháp cũ thì bấm **Tải về** trước.
4. Nếu bản nháp ghi "Bản nháp này làm trước khi lời được sửa." thì bấm **Làm lại bản nháp** bên cạnh.

### Bước 6: Làm bản đẹp và lấy file

1. Khi bản nháp đã ổn, bấm **Làm bản đẹp (1080p)**.
   Muốn làm bản đẹp cho nhiều video một lúc: ở trang **Video**, mở nhóm của bài đó. Video nào đã có bản nháp mà chưa có bản đẹp thì trên thẻ có ô **Chọn làm bản đẹp**: đánh dấu những video bạn muốn (hoặc đánh dấu ô **Chọn tất cả bản nháp** ở dưới nhóm), rồi bấm **Làm bản đẹp cho … video đã chọn** ở góc dưới bên phải nhóm. Các video đó được xếp vào hàng đợi và máy làm lần lượt. Nút này không hỏi lại; muốn dừng thì huỷ việc ở trang **Hàng đợi**.
2. Bản đẹp lâu hơn bản nháp nhiều, trên máy yếu có thể mất cả giờ. Cứ để máy chạy, đừng đóng cửa sổ đen.
3. Xong, thẻ chuyển sang cột "Có bản đẹp" với nút **Xem video**. Trang video có hai nút **Bản đẹp (1080p)** và **Bản nháp** để chuyển qua lại.
4. Lấy file: trên trang video, khối **File trên máy** có từng bản (Bản nháp, Bản đẹp (1080p)) với hai nút:
   - **Tải về**: trình duyệt lưu một bản sao vào thư mục Tải xuống (Downloads), tên file có tên bài và tên bộ chữ.
   - **Mở thư mục chứa file**: mở Finder (Mac) hay Explorer (Windows) ở thư mục chứa video, file đó được chọn sẵn. Kéo nó đi nơi khác để dùng.
5. Ảnh bìa: làm bản đẹp xong thì máy tự làm luôn một ảnh bìa YouTube (3840×2160), mỗi bài một mẫu riêng, màu và nhân vật theo bộ chữ. Xem ở khối **Ảnh bìa YouTube** trên trang video, có nút **Tải về**. Video làm từ trước thì bấm **Làm ảnh bìa**; đổi tên hay sửa bài rồi thì bấm **Làm lại ảnh bìa**. Việc này chạy ngay, cạnh video đang làm (không phải đợi tới lượt), thường chưa tới một phút.
6. Video và ảnh bìa nằm trong thư mục dự án, ở `dancing-abc` → `out`, cùng tên (`.mp4` và `.jpg`).

Không cần video nào nữa thì bấm **Xoá video trên máy** ở cuối trang video. Bài hát vẫn còn. Muốn bỏ cả bài hát thì xoá ở trang **Bài hát & bộ đố** (xem Bước 1).

Muốn bỏ hết video của một bài cùng lúc: ở trang **Video**, mở nhóm của bài đó rồi bấm **Xoá cả … video này** ở góc dưới bên phải nhóm, sau đó bấm **Xoá hết**. Video nào đang có việc chờ hoặc đang chạy thì chưa xoá được: huỷ việc đó trong hàng đợi rồi xoá lại.

Chưa có trong trang (sẽ có ở bản sau, hoặc nhờ chủ dự án): nối bài thành bản dài (video lặp), thêm bộ chữ mới, nhờ Claude xem lỗi.

### Bước 7: Đăng lên YouTube

Cần nối kênh một lần trước (mục 6, khối **YouTube**). Chỉ bản đẹp (1080p) mới đăng được.

1. Trên trang video, khối **Trên YouTube**, bấm **Đăng lên YouTube**. Trên bảng Video, thẻ có bản đẹp mà chưa đăng cũng có nút này.
2. Trang đăng ghi sẵn tiêu đề, mô tả và thẻ bằng tiếng Anh. Tiêu đề của video bài hát mở đầu bằng cụm người ta hay tìm, rồi tới tên bài và bộ chữ (ví dụ "ABC Song for Toddlers 🎵 | Sing The Letters | Robot ABC | Learn the Alphabet A to Z"), nên các video cùng bài không trùng tên. Sửa tuỳ ý: thẻ cách nhau bằng dấu phẩy, ô nào sai thì có dòng đỏ ngay dưới. Muốn có chữ hay hơn thì bấm **Nhờ Claude viết**: Claude điền ba ô, đọc lại rồi sửa; không ưng thì bấm **Trả lại chữ của tôi**. Tiêu đề trùng với một video đã có trên kênh hoặc đang chờ đăng thì ô **Tiêu đề** hiện đỏ và ghi lý do: nên sửa, nhưng vẫn bấm đăng được. Hoa thường, dấu câu và khoảng trắng khác nhau vẫn tính là trùng. Ô tên bài, bộ đố, Shorts và video ghép cũng hiện đỏ khi trùng tên.
3. Ảnh bìa: ảnh máy đã làm được chọn sẵn (chưa có thì bấm **Làm ảnh bìa**). Ảnh bìa làm từ trước khi mẫu bìa của bài được đổi thì không còn được đưa ra: bấm **Làm ảnh bìa** để có ảnh theo mẫu mới. Muốn ảnh khác thì kéo video tới khung hình muốn dùng rồi bấm **Lấy hình này**, hoặc bấm **Hoặc chọn file ảnh**; đổi ý thì bấm **Dùng ảnh bìa này**. Bấm **Bỏ ảnh bìa** thì YouTube tự lấy một khung. Video ghép chưa có ảnh bìa máy làm: lấy một khung hình hoặc chọn file ảnh.
4. **Danh sách phát** (không bắt buộc): đánh dấu những danh sách muốn cho video vào. Lần sau đăng video khác của cùng bài, các danh sách đó được đánh dấu sẵn. Danh sách mới thì tạo trong YouTube Studio rồi bấm **Làm mới**.
5. Ô **Dành cho trẻ em** đánh dấu sẵn; để nguyên. Ô **Có nội dung làm bằng AI trông như thật** để trống.
6. Chọn một trong hai:
   - **Hẹn giờ công khai**: chọn ngày và giờ (giờ của máy này, ít nhất 15 phút nữa). Video lên kênh ở chế độ riêng tư, tới giờ YouTube tự công khai.
   - **Chỉ riêng tư, hẹn giờ sau**: video lên kênh ở chế độ riêng tư, chưa có giờ.
7. Bấm **Đăng lên YouTube**. Khi hẹn giờ, hộp "Đăng và hẹn giờ công khai?" ghi tên kênh, tiêu đề và giờ: xem đúng rồi bấm **Đăng lên YouTube** lần nữa.
8. Việc đăng vào Hàng đợi, chạy cạnh việc render. Xong, khối **Trên YouTube** ghi video đang ở đâu: "Riêng tư, chưa hẹn giờ", "Công khai lúc …", "Đã công khai · … lượt xem", "YouTube đang xử lý" hoặc "Đã gỡ khỏi kênh". Thẻ trên bảng Video cũng ghi một dòng như vậy.

Đổi giờ sau khi đăng: trong khối **Trên YouTube**, bấm **Hẹn giờ công khai** (video chưa có giờ), **Đổi giờ** hoặc **Bỏ hẹn giờ**. Video đã công khai thì không đổi được ở đây; muốn đổi thì bấm **Mở YouTube Studio**.

Ứng dụng đọc lại kênh mỗi khi mở trang. Muốn đọc ngay thì bấm **Làm mới**. Cuối bảng Video có mục **Trên kênh YouTube** với hai danh sách:
- **Trên kênh nhưng chưa có trên máy này**: video đăng từ máy khác.
- **Trên kênh, chưa nhận ra**: video đăng tay trong YouTube Studio. Chọn video trên máy tương ứng ở ô **Đây là video…** rồi bấm **Nhận**, để bảng theo dõi nó.

Ứng dụng không bao giờ xoá video trên kênh và không công khai video ngay.

### Ghép nhiều video thành một video dài

1. Trên bảng Video, bấm **Ghép video dài** (cạnh **Làm video mới**).
2. Bên trái là các video đã làm xong. Bấm **Thêm** ở từng video muốn ghép. Video có bản đẹp thì dùng bản đẹp; chưa có thì dùng bản nháp và ghi "bản nháp".
3. Bên phải là **Thứ tự ghép**: kéo thả, hoặc bấm nút mũi tên lên/xuống, để đổi thứ tự; nút **X** bỏ một video.
4. Không bắt buộc: đánh dấu **Thẻ chuyển giữa các bài** để chen một thẻ màu 2 giây ghi tên bài và bộ chữ của video tiếp theo.
5. Đặt **Tên video ghép**, xem **Tổng thời lượng**, rồi bấm **Bắt đầu ghép**. Máy không làm lại video nào, chỉ nối các file: video cùng kiểu thì ghép rất nhanh; khác cỡ hay khác âm lượng thì máy chỉnh cho đều, lâu hơn vài phút. Hàng đợi ghi máy đã chọn cách nào.
6. Xong, video ghép hiện ở mục **Video ghép** cuối bảng Video. Mục này cũng là một dòng: bấm để mở hay đóng. Nó tự mở khi có 8 video ghép trở xuống, hoặc khi đang ghép, hoặc khi có video cần ghép lại. Trang của nó có video để xem, **Tải về**, **Đổi tên**, **Sửa danh sách** và **Xoá video ghép**.
7. Làm lại hay xoá một video trong danh sách sau khi ghép thì video ghép ghi **Cần ghép lại**: bấm **Ghép lại** (hoặc **Sửa danh sách rồi ghép lại** khi có video đã bị xoá).

Máy hết chỗ trống thì ứng dụng báo trước khi ghép: xoá bớt video không cần rồi ghép lại.

### Làm Shorts từ một video

Shorts là video dọc ngắn, cắt từ một video đã có bản đẹp (1080p). Máy không vẽ lại hình, chỉ cắt và ghép, nên xong trong vài giây.

1. Trên trang video, khối **Shorts**, bấm **Làm Shorts**.
2. Ở **Gợi ý đoạn hay**, máy đề xuất tối đa 3 đoạn, dựa vào nhạc sôi động, hình chuyển động nhiều, mở đầu cuốn và kết trọn câu. Đoạn đầu được chọn sẵn; bấm **Xem** để xem, **Chọn đoạn này** để đổi. Máy không biết trước lượt xem, nên hãy xem thử rồi quyết.
3. Muốn tự chọn thì đánh dấu từng câu ở **Chọn các câu**. Bấm **Xem** để xem câu đó. Các câu liền nhau thì nhạc chạy êm nhất.
4. Bên phải, sửa **Tiêu đề** và **Dòng phụ**: hai dòng chữ nằm phía trên hình, cũng là tiêu đề điền sẵn khi đăng. Tiêu đề ghi sẵn tên bài và các chữ cái của những câu đang chọn (ví dụ "Sing The Letters: A to G"), tự đổi theo khi chọn câu khác, tới khi bạn tự gõ. Đã có Shorts cùng tên từ video này thì thêm số, như "(2)". Dòng phụ ghi sẵn bộ chữ.
5. Xem **Tổng độ dài** (tối đa 3 phút, nên dưới 1 phút) rồi bấm **Bắt đầu làm**.
6. Xong, trang của Shorts có video để xem, **Tải về**, **Sửa câu và chữ**, **Làm lại** và **Xoá Shorts**. Một video có thể có nhiều Shorts.
7. Đăng: khối **Trên YouTube**, bấm **Đăng lên YouTube**, rồi làm như Bước 7. Trang đăng Shorts không có mục ảnh bìa. Danh sách phát đã chọn cho Shorts được nhớ riêng, không lẫn với video dài.

Làm lại bản đẹp của video sau khi cắt thì Shorts ghi "nên làm lại": bấm **Làm lại**. Xoá video gốc thì Shorts vẫn còn, tìm ở mục **Shorts** cuối bảng Video, nhưng không sửa hay làm lại được nữa.

### Đã đăng: chọn bộ chữ cho bài hôm nay

Trang **Đã đăng** (trên thanh đầu trang) cho biết bài nào đã lên YouTube với bộ chữ nào, ngày nào, kể cả video đã hẹn giờ và video đăng từ máy khác.

- **Chọn bộ chữ**: mỗi bộ chữ một dòng, mỗi bài một cột (bài chưa làm xong video nào thì không có cột).
  - Khung **Nên né** ở trên cùng ghi sẵn các bộ vừa dùng, với bài nào, ngày nào.
  - Bộ "chưa đăng" nằm trên cùng, rồi tới bộ đăng lâu nhất. Bộ có video đăng trong vòng 3 ngày trước hoặc sau thì màu đỏ và nằm dưới: nên né.
  - Máy tính theo ngày ở ô **Định đăng ngày** (lúc đầu là hôm nay). Lên lịch cho ngày khác thì đổi ngày ở đó.
  - Trong bảng: ngày là đã đăng (có chữ "hẹn" là chưa tới giờ), bấm để mở video. **có bản đẹp** là làm xong mà chưa đăng, bấm để tới trang đăng. "ở Máy …" là bản đẹp nằm ở máy khác. Dấu "–" là chưa làm.
- **Theo ngày**: mọi video đã đăng và đã hẹn, mới nhất trên cùng, có cả Shorts và video ghép. Shorts và video ghép không tính vào bảng bộ chữ.
- **Chưa rõ bài nào**: video đăng tay trong YouTube Studio. Chọn bài và bộ chữ rồi bấm **Lưu**, mỗi video một lần. Chọn nhầm thì mở video trong YouTube Studio, xoá thẻ bắt đầu bằng `abcz:` rồi bấm **Làm mới** và chọn lại.

Máy chưa nối kênh YouTube thì trang lấy từ **Sổ video**, có thể trễ khoảng 10 phút.

Trang đăng YouTube cũng nhắc khi bộ chữ của video đã dùng gần ngày đang hẹn. Chỉ là lời nhắc, vẫn đăng được.

### Sổ video

Trang **Sổ video** (trên thanh đầu trang) cho biết mọi video đã làm ở mọi máy: file bản đẹp ở máy nào, đã đăng YouTube chưa. Sổ là một Google Sheet mà ai có link cũng xem và sửa được, kể cả trên điện thoại. File video không được gửi đi đâu, vẫn ở từng máy.

Cần nối sổ một lần trên mỗi máy (mục 6, khối **Sổ video chung**). Chưa nối thì trang chỉ cho thấy những gì máy này biết.

- Ứng dụng tự đồng bộ mỗi phút. Muốn ngay thì bấm **Đồng bộ ngay**. Mất mạng thì vẫn render bình thường, có mạng lại máy tự gửi.
- Phần **Video**: mỗi video một dòng. Lọc theo bài, bộ chữ, hoặc tình trạng ("Chưa đăng", "Đã hẹn giờ", "Đã đăng", "Có file trên máy này").
- Phần **Lịch sử render**: mỗi lần render (nháp, đẹp, ghép, Shorts) một dòng, với các lựa chọn đã dùng.
- Bấm **Sửa** ở một dòng để đánh dấu **Đã đăng**, ghi **Link**, **Ghi chú**, hoặc **Ẩn khỏi sổ**. Muốn hiện lại thì đánh dấu **Xem video đã ẩn**, bấm **Sửa** rồi bỏ dấu ẩn.
- Máy đã nối kênh YouTube tự ghi tình trạng trên kênh vào sổ (trễ nhất khoảng 10 phút), nên máy chưa nối kênh cũng thấy. Video công khai được tự đánh dấu **Đã đăng** và ghi link; video còn riêng tư thì không ghi link.
- Xoá video trên máy không làm mất dòng trong sổ: dòng chỉ bỏ tên máy đó ở cột **Bản đẹp ở máy**.

Khi sửa thẳng trên Google Sheet:
- Sửa các cột màu cam: **Đã đăng**, **Link**, **Ghi chú**, **Ẩn**. Các cột màu xám do máy ghi; Sheet sẽ cảnh báo nếu bạn sửa.
- Đổi thứ tự cột, sắp xếp, lọc đều được. Đừng đổi tên cột, tên hai trang tính, hay cột **Mã**.
- Thêm được dòng của riêng bạn: ghi tên ở cột **Bài**, máy tự điền cột **Mã**.
- Muốn bỏ một video thì đánh dấu **Ẩn** thay vì xoá dòng. Dòng bị xoá sẽ tự trở lại nếu còn máy giữ file video đó.
- Lỡ tay thì vào **Tệp** → **Lịch sử phiên bản** để lấy lại bản cũ.

### Dạng video "Đố tìm chữ"

Ngoài bài hát, ứng dụng làm được video đố: hỏi "Where is the letter B?", vài chữ đứng trên màn, đếm ngược, rồi chữ đúng nhảy lên.

1. Thêm bộ đố ở trang **Bài hát & bộ đố**: bấm **Thêm bộ câu đố mới**. Khung mở ra có:
   - Đưa vào **một file tiếng** cho cả video (giọng hỏi và nhạc nền đã trộn sẵn).
   - Dán **Các câu hỏi**, mỗi dòng một câu, đúng như trong file tiếng. Ví dụ: `Where is the letter B?`
   - Máy nghe file và tìm xem mỗi câu được hỏi lúc nào, lúc nào thì đáp.
   Bấm **Thêm bộ đố**. Máy nghe file, chưa làm video nào. Mỗi bộ đố trên trang có các nút như bài hát: **Nghe thử**, **Đổi tên**, **Soát câu đố**, **Nhập lại từ đầu**, **Xoá bộ đố** (ba nút **Đổi tên**, **Nhập lại từ đầu**, **Xoá bộ đố** nằm trong nút **…**).
2. Làm video: bấm **Làm video mới**, chọn **Đố tìm chữ** ở hàng nút trên cùng, rồi chọn một bộ đố (hoặc bấm **Làm video với bộ đố này** trên thẻ của bộ).
3. Chọn **Bộ chữ** như với bài hát.
4. Ở bước **Bản nháp** có các lựa chọn: **Số chữ mỗi câu** (3, 4 hoặc 6), **Các chữ sai** (chữ bất kỳ hoặc chữ dễ nhầm), **Cách hiện đáp án** (Nhảy lên, Đèn chiếu, Bóng bay). Bấm **Tuỳ chỉnh** để chọn thêm nơi chốn và buổi.
5. **Soát câu đố** (nút trên thẻ bộ đố ở trang **Bài hát & bộ đố**, hoặc trên bảng Video): mỗi câu có chữ cần tìm, câu hỏi, **Lúc hỏi**, **Lúc đáp**. Bấm **Nghe câu này** để nghe lại. Câu nào máy không nghe ra thì được đánh dấu để bạn xem và chỉnh giờ. Sửa xong bấm **Lưu**.

Các bước còn lại (xem bản nháp, làm bản đẹp, ghép video dài) giống như với bài hát.

## 4. Hàng đợi: dừng, huỷ, làm lại

Máy chỉ làm **một video một lúc**. Các việc khác xếp hàng, ghi "đang chờ". Riêng làm ảnh bìa, đăng lên YouTube và việc của Claude có hàng riêng, chạy cạnh video đang làm. Bảng Video có dòng "Đang làm: …" và đường **Mở hàng đợi →**.

Trang **Hàng đợi** liệt kê mọi việc, mỗi việc một thẻ có tiến độ và thời gian còn lại. Trạng thái: đang chờ, đang làm, xong, lỗi, đã huỷ, bị ngắt.

- Phía trên có các nút lọc theo trạng thái, mỗi nút ghi sẵn số việc: **Tất cả**, **Đang chạy, đang chờ**, **Đã xong**, **Lỗi**, **Đã huỷ**.
- Bên cạnh có ô **Sắp xếp**: Đang chạy trước, Mới nhất trước, Cũ nhất trước, Theo tên A → Z.
- Mỗi trang hiện 10 việc. Bấm **Trước** hay **Sau** để đổi trang.

- **Huỷ**: bấm **Huỷ** trên thẻ. Việc đang làm thì trang hỏi lại, bấm **Huỷ việc này** (hoặc **Để chạy tiếp** nếu đổi ý). Phần đã làm bị bỏ.
- **Dừng tất cả**: nút ở góc trên bên phải trang. Việc đang làm dừng lại và quay về chờ, các việc khác đứng yên; không việc nào bị mất. Việc mới thêm vào lúc này cũng chờ, trừ ảnh bìa. Việc của Claude không bị dừng. Video đã tải xong lên YouTube thì máy làm nốt phần còn lại.
- **Bắt đầu lại tất cả**: hiện ở cùng chỗ khi hàng đợi đang dừng. Máy làm tiếp theo thứ tự cũ; việc đang làm dở thì làm lại từ đầu. Việc bị lỗi, đã huỷ hay bị ngắt thì vẫn bấm **Chạy lại** trên từng thẻ.
- **Chạy lại**: việc bị lỗi, đã huỷ hay bị ngắt có nút **Chạy lại**. Việc làm lại từ đầu.
- **Xoá khỏi danh sách**: dọn thẻ của việc đã kết thúc cho gọn. Video không bị xoá. Video vẫn nằm trên trang Video; muốn bỏ video thì xoá ở đó.
- **chi tiết**: bấm để xem nhật ký của việc. Khi nhờ chủ dự án xem lỗi, gửi phần này.
- Nếu ứng dụng bị tắt giữa lúc làm, việc đó ghi "bị ngắt". Lần mở sau, các việc còn chờ đứng yên và trang ghi "Có N việc đang chờ từ lần trước." Bấm **Chạy tiếp** để máy làm tiếp.

## 5. Hỏi Claude

Claude là trợ lý trong lúc làm video. Bạn hỏi bằng tiếng Việt thường ("Bước tiếp theo của tôi là gì?") và Claude trả lời ngay trong trang, chữ hiện ra dần. Khi bạn **nhờ làm, đổi hay thêm** điều gì ("Làm bài này nhanh hơn", "Tạo một bộ chữ mới"), Claude **sửa luôn ứng dụng** trên máy này, rồi đưa thay đổi ra cho bạn xem trước khi giữ.

Có hai chỗ hỏi:

- **Bong bóng Claude** (nút tròn màu cam ở góc phải dưới mọi trang). Bấm vào để mở khung trò chuyện ngay trên trang đang làm; Claude biết bạn đang ở trang nào, bước nào của "Làm video mới", đã chọn bài, bộ chữ, kiểu dàn cảnh nào. Bấm dấu **×** hoặc phím **Esc** để đóng; chữ đang gõ dở vẫn còn khi mở lại. Nút **Cuộc trò chuyện mới** để hỏi chuyện khác, nút hình hai mũi tên để mở trang Claude đầy đủ. Trên bong bóng có chấm xanh khi Claude đang làm, và số **1** đỏ khi có một thay đổi đang chờ bạn quyết.
- **Trang Claude** (mở bằng nút hình hai mũi tên trong khung của bong bóng): các cuộc trò chuyện nằm ở cột bên trái, mới nhất ở trên.

**Nên hỏi gì ở từng bước làm video**

Khung trống luôn có vài câu gợi ý hợp với trang đang mở; bấm một câu để đưa nó vào ô hỏi, sửa thêm nếu muốn, rồi gửi.

- Bước bài hát: "Ghép hai bài thành một", "Chỗ nối của bản hát hai lượt chưa êm", "Cắt bớt nhạc dạo đầu bài". (Tốc độ và hát hai lượt thì tự chọn ngay ở bước này, không cần hỏi.)
- Bước bộ chữ: "Tạo một bộ chữ mới".
- Bước bản nháp, kiểu dàn cảnh: "Thêm một kiểu dàn cảnh mới", "Cho chữ … một hoạt cảnh riêng".
- Trang nào cũng được: "Trang này làm gọn hơn được không?", hoặc hỏi vì sao, làm sao.

Chỉ hỏi thì Claude chỉ trả lời. Muốn Claude sửa thì nói rõ là nhờ làm, đổi hay thêm.

Khi hàng đợi đang làm một việc (một bản nháp, một bài đang nhập…), Claude chỉ trả lời, chưa sửa được: trên câu trả lời có dòng "Đang có việc chạy nên lúc này Claude chỉ trả lời, chưa sửa được. Xong việc rồi nhờ lại." Ngược lại, trong lúc Claude đang sửa, việc mới trong hàng đợi ghi "Đợi Claude sửa xong…" và tự chạy khi Claude xong.

**Hỏi**

1. Gõ vào ô hỏi rồi bấm **Enter** (hoặc nút **Gửi**). Muốn xuống dòng thì bấm **Shift+Enter**. Gõ tiếng Việt (Telex, VNI) bình thường: Enter lúc đang gõ dở một chữ không gửi câu hỏi. Một câu hỏi tối đa 4.000 ký tự.
2. Trong lúc chờ, trên câu trả lời có dòng Claude đang làm ("Đang đọc …", "Đang sửa …"). Nếu Claude đang bận việc khác, trang ghi "Đang chờ tới lượt…".
3. Muốn ngừng thì bấm **Dừng**. Phần đã viết được giữ, kèm chữ "đã dừng"; bấm **Hỏi lại** để Claude làm lại từ đầu. Nếu có lỗi (ví dụ hết lượt dùng), trang ghi lỗi ngay ở câu đó, kèm nút **Hỏi lại**.

**Khi Claude đã sửa: giữ hay bỏ**

Sau khi sửa, dưới câu trả lời có một khung ghi một câu tóm tắt và **Claude đã sửa N file** (bấm vào để xem tên các file). Trang đang mở thường đổi theo ngay, nên bạn xem thử được luôn. Nếu Claude sửa phần chạy ngầm của ứng dụng, trang ghi **Đang khởi động lại ứng dụng…** vài giây rồi tự nối lại; khung trò chuyện và chữ đang gõ vẫn còn.

- Hài lòng thì bấm **Giữ và gửi lên**. Ứng dụng kiểm tra mã, rồi gửi thay đổi lên GitHub của dự án cho mọi người (khung ghi "Đang kiểm tra và gửi lên…", xong thì **Đã gửi lên**).
- Không muốn thì bấm **Bỏ hết** (trang hỏi lại): mọi file trở về như trước khi nhờ, file Claude mới thêm bị xoá. File đã có trên máy từ trước không bao giờ bị xoá.
- Nhờ Claude xoá file cũng được. Claude chỉ xoá được file của dự án và file chính nó vừa thêm, để **Bỏ hết** lấy lại được. File riêng của máy này, dữ liệu của ứng dụng và các file giữ cho ứng dụng chạy được thì Claude không xoá được. Bài hát, bộ đố và video thì xoá bằng nút trên trang.
- File riêng của máy này (chưa có trong dự án chung, ví dụ ghi chú bạn tự để trong thư mục) không bao giờ nằm trong thay đổi: không được gửi lên, và **Bỏ hết** không trả chúng về. Nếu Claude đụng tới một file như vậy, khung ghi rõ.
- Nếu một file Claude sửa còn có những sửa đổi bạn làm trước đó trên máy này mà chưa gửi, khung ghi "có cả sửa đổi làm trước đó trên máy này": giữ thì chúng được gửi lên cùng. Khung cũng ghi nếu trên máy còn thay đổi khác chưa gửi, vì **Giữ và gửi lên** gửi kèm chúng.
- Muốn Claude sửa thêm thì cứ hỏi tiếp trong cùng cuộc: các lần sửa gộp vào cùng một thay đổi.
- Khi còn một thay đổi chưa quyết, các cuộc khác không gửi được câu hỏi; trang ghi "Còn một thay đổi của Claude chưa quyết. Mở cuộc đó để giữ hoặc bỏ." kèm nút **Mở cuộc đó**.

Nếu gửi lên chưa được, khung ghi lý do bằng lời thường và thay đổi vẫn nằm trên máy:

- Kiểm tra mã báo lỗi: bấm **Nhờ Claude sửa cho qua kiểm tra** (lỗi được gửi cho Claude như một câu hỏi), xong thì bấm **Giữ và gửi lên** lần nữa; hoặc **Bỏ hết**.
- Thấy trong những gì sắp gửi lên có thứ trông như khoá bí mật, email hay đường dẫn riêng (cả trong sửa đổi cũ trên máy đi kèm): nhờ Claude bỏ phần đó, hoặc **Bỏ hết**. Nếu chỗ đó nằm trong một thay đổi khác chưa gửi trên máy, nhờ chủ dự án xem.
- Không vào được GitHub (mất mạng, máy chưa đăng nhập git): thay đổi đã được giữ trên máy; bấm **Thử gửi lại** khi có mạng.
- Bản trên mạng vừa đổi đúng những file đang có sửa đổi chưa lưu trên máy: thay đổi được giữ trên máy; vào **Cài đặt** bấm **Cập nhật ứng dụng**, rồi bấm **Thử gửi lại**.

**Khi thay đổi của Claude làm hỏng ứng dụng**

- Trang bị lỗi sau một thay đổi chưa quyết: trang ghi "Trang bị lỗi sau thay đổi của Claude" kèm nút **Bỏ thay đổi của Claude**. Bấm nút đó, mọi file trở về như trước khi nhờ rồi trang mở lại.
- Ứng dụng không mở lên được nữa (cửa sổ đen báo lỗi): cửa sổ ghi "Ứng dụng không mở được sau thay đổi Claude vừa làm", tự bỏ thay đổi đó rồi mở lại ứng dụng. Trong cuộc trò chuyện, khung thay đổi ghi là đã tự bỏ vì ứng dụng không mở được.

**Hoàn tác**

Vào **Cài đặt**, khối **Thay đổi của Claude**: danh sách những gì Claude đã sửa (tóm tắt, ngày, link **Mở cuộc trò chuyện**). Bấm **Hoàn tác** ở một thay đổi (trang hỏi lại) để bỏ nó khỏi ứng dụng; với thay đổi đã gửi lên, việc bỏ đó cũng được gửi lên cho mọi người, còn thay đổi chưa gửi lên được thì chỉ bị bỏ trên máy này. Những gì sửa sau nó vẫn giữ nguyên. Thay đổi đang chờ quyết cũng nằm ở đây, với nút **Bỏ hết** (khi không mở được cuộc trò chuyện của nó).

Hoàn tác có thể bị từ chối, khung ghi lý do: các file của thay đổi đã được sửa tiếp sau đó (nhờ Claude sửa lại cho như cũ), hoặc chúng đang có sửa đổi chưa lưu trên máy này (những sửa đổi đó được giữ nguyên; nhờ chủ dự án xem).

**Hỏi về một video, một bài, một lỗi**

- Trang video, khối **Làm tiếp**: **Hỏi Claude về video này**.
- Trang soát lời: **Hỏi Claude về bài này**.
- Hàng đợi, dưới lời Claude giải thích một lỗi: **Hỏi tiếp về lỗi này**.

Hai nút đầu mở khung của nút tròn màu cam (góc phải dưới) ngay trên trang đang xem, với một cuộc trò chuyện mới về video hay bài đó. Trang không đổi. Nút **Hỏi tiếp về lỗi này** thì đưa bạn sang trang Claude đầy đủ. Cả hai đều có dòng **Gửi kèm:** trên ô hỏi. Bấm **gửi những gì?** để xem đúng những gì sẽ gửi cho Claude cùng câu hỏi. Không muốn gửi kèm thì bấm dấu **×** để gỡ. Chưa bấm gửi thì chưa có gì được gửi đi.

**Các cuộc trò chuyện**

Ở trang Claude, đưa chuột vào một cuộc (hoặc mở nó) sẽ hiện hai nút nhỏ: hình bút chì để **Đổi tên**, hình thùng rác để **Xoá** (trang hỏi lại, xoá rồi không lấy lại được). Cửa sổ hẹp thì danh sách nằm sau nút **Các cuộc trò chuyện**. Một cuộc hỏi được tối đa 40 câu; tới đó trang ghi "Cuộc trò chuyện này đã dài. Mở cuộc trò chuyện mới để hỏi tiếp."

**Gửi đi những gì, lưu ở đâu**

- **Thay đổi đã giữ là công khai**: chúng nằm trên GitHub của dự án, ai xem dự án cũng thấy. Đừng nhờ Claude đưa vào ứng dụng điều riêng tư (mật khẩu, khoá, email, số điện thoại, tên thật của trẻ).
- Mỗi lần gửi, ứng dụng gửi cho Claude câu hỏi của bạn, phần trò chuyện trước đó trong cùng cuộc, trang bạn đang ở và những gì ghi ở dòng **Gửi kèm**. Claude tự đọc thêm file của dự án khi cần, và chỉ đọc được file trong thư mục dự án. Claude không được mở thư mục dữ liệu của ứng dụng (hàng đợi, các cuộc trò chuyện); nhưng khi sửa, Claude chạy được các lệnh của dự án (làm bản nháp, nhập bài…), và những lệnh đó dùng dữ liệu của ứng dụng như khi bạn bấm nút.
- Các cuộc trò chuyện được lưu trên máy này, trong thư mục dự án ở `dancing-abc` → `app` → `data` → `chats`. Chúng không được gửi đi đâu khác.
- **Mỗi câu hỏi dùng lượt của tài khoản Claude** đăng nhập trên máy này. Nhờ sửa thường tốn nhiều lượt hơn hỏi.
- Claude có thể sai. Luôn xem thử trước khi bấm **Giữ và gửi lên**; không chắc thì **Bỏ hết** hoặc hỏi chủ dự án.

Nếu trang ghi "Máy này chưa có Claude Code" hoặc "Claude Code trên máy này chưa đăng nhập" thay cho ô hỏi, bấm **Cài đặt** trong dòng đó và làm theo dòng **Claude Code**. Các nút hỏi Claude ở trang khác cũng mờ đi cho tới khi xong.

## 6. Cài đặt

### YouTube

Khối **YouTube** nối ứng dụng với kênh, để đăng video (mục 3, Bước 7). Việc này do người phụ trách dự án và **chủ kênh** làm, một lần trên mỗi máy:

1. Bấm **Chọn file khoá Google** rồi chọn file mà người phụ trách dự án đưa.
2. Bấm **Đăng nhập Google**. Mở một cửa sổ ẩn danh, bấm **Chép đường dẫn** rồi dán vào cửa sổ đó.
3. Chủ kênh tự đăng nhập, chọn đúng kênh và bấm đồng ý, rồi đóng cửa sổ ẩn danh.
4. Quay lại Cài đặt, xem đúng tên kênh thì bấm **Đúng kênh này**. Không đúng thì bấm **Không phải** rồi đăng nhập lại.

Khi trang báo "Cần chủ kênh đăng nhập lại YouTube trên máy này", nhờ chủ kênh làm lại từ bước 2, bắt đầu bằng nút **Đăng nhập lại**. Những việc khác trong ứng dụng vẫn làm được bình thường.

### Sổ video chung

Khối **Sổ video chung** nối máy này với Google Sheet dùng chung (mục 3, phần **Sổ video**). Đặt **Tên máy này trong sổ** cho dễ nhớ, ví dụ "Máy nhà"; mỗi máy một tên khác nhau.

Máy đầu tiên, làm một lần:

1. Tạo một Google Sheet trống, bấm **Chia sẻ**, chọn **Bất kỳ ai có đường liên kết** và **Người chỉnh sửa**. Dán link vào ô **Link Google Sheet**, bấm **Chép đoạn mã**.
2. Mở trang script.new bằng tài khoản Google của bạn. Xoá hết chữ có sẵn, dán đoạn mã vào rồi bấm lưu. Đừng mở Apps Script từ trong Sheet: ai sửa được Sheet cũng sẽ sửa được đoạn mã.
3. Bấm **Triển khai** → **Tuỳ chọn triển khai mới**, chọn loại **Ứng dụng web**. Ô **Thực thi bằng** chọn **Tôi**; ô **Người có quyền truy cập** chọn **Bất kỳ ai**. Bấm **Triển khai** và cho phép khi Google hỏi (nếu Google báo ứng dụng chưa được xác minh thì mở phần nâng cao để đi tiếp: đây là đoạn mã của chính bạn).
4. Chép đường dẫn ứng dụng web (kết thúc bằng `/exec`), dán vào ô **Đường dẫn ứng dụng web** rồi bấm **Nối với sổ chung**. Sổ cũ tự được chuyển sang Sheet.

Các máy khác: chỉ cần dán đường dẫn ở bước 4. Ai có đường dẫn này cũng ghi được vào sổ, nên chỉ gửi cho máy làm video. Đường dẫn và link Sheet chỉ lưu trên máy, không lên mạng cùng mã.

Khi trang ghi "Đoạn mã của sổ đã cũ, cần thay bằng bản mới", làm lại các bước ghi ở đó, rồi dán đường dẫn mới vào từng máy.

### Số luồng render

Nhiều luồng thì nhanh hơn, nhưng máy nóng và chậm trong lúc chờ. Trang ghi máy bạn có mấy nhân và nên dùng bao nhiêu.

1. Vào **Cài đặt**, tìm khối **Số luồng render**.
2. Máy yếu, hay nóng, hay bị đơ khi làm video: bấm **Máy yếu** (2 luồng). Máy bình thường: **Vừa** (4 luồng). Máy khoẻ: **Mạnh** (6 luồng).
3. Trang ghi "Đã lưu. Lần render sau sẽ dùng số này."

### Dung lượng video

Khối **Dung lượng video** cho biết bản nháp và bản đẹp chiếm bao nhiêu chỗ. Bấm **Xoá bản nháp** để dọn mọi bản nháp; bản đẹp không bị đụng tới.

### Thay đổi của Claude

Khối này liệt kê những gì Claude đã sửa: thay đổi đã gửi lên hay còn giữ trên máy có nút **Hoàn tác**, thay đổi đang chờ quyết có nút **Bỏ hết** (xem mục 5, phần **Hoàn tác**).

### Cập nhật ứng dụng

1. Đợi máy làm xong mọi việc trong hàng đợi.
2. Ở khối **Phiên bản**, bấm **Cập nhật ứng dụng**. Nút ghi "Đang cập nhật…", có thể mất vài phút. Trong lúc đó đừng đóng cửa sổ đen. Ứng dụng cũng không nhận lưu bài, đổi tên, đổi hình hay thêm việc: trang ghi "Ứng dụng đang cập nhật." kèm "Đợi xong rồi làm lại."
3. Nếu trang ghi "Đã tải bản mới.", tắt ứng dụng rồi bấm đúp lại file mở ứng dụng. Nếu ghi "Ứng dụng đang là bản mới nhất." thì không cần làm gì.

Những gì bạn làm trong trang (lời bài đã sửa, bài đã thêm hay đã nhập lại) không mất khi cập nhật: hoặc vẫn ở chỗ cũ, hoặc được cất lại trong thư mục `kept` của dữ liệu ứng dụng và trang ghi rõ ở đâu. Khi có điều cần biết, khối **Phiên bản** ghi thành dòng và giữ các dòng đó (cả khi lần cập nhật bị lỗi) tới khi bạn bấm **Đã đọc** (lần cập nhật sau chỉ thêm dòng, không xoá dòng chưa đọc):

- "Bản cập nhật có lời mới cho bài “…”; ứng dụng vẫn giữ bản bạn đã sửa. Muốn dùng bản mới thì mở bài đó và bấm 'Trả về bản máy nghe'."
- "Bản cập nhật có bản mới của bài “…”; ứng dụng vẫn giữ bài bạn đã nhập lại trên máy này. Muốn dùng bản mới thì nhờ Claude lấy từ bản cập nhật."
- "Bản cập nhật có sẵn bài “…”; bài cùng tên trên máy này đã được cất lại trong thư mục …": bài bạn đã thêm có cùng tên với một bài mới của dự án. Từ giờ tên đó là bài của dự án; bài của bạn nằm trong thư mục được ghi, cần lấy lại (dưới tên khác) thì nhờ Claude.
- "Bài “…” đã được gỡ khỏi ứng dụng ở bản mới; bản bạn đã sửa được cất lại trong thư mục …": cần lấy lại thì nhờ Claude.
- "Lần cập nhật trước bị dừng giữa chừng, …": cửa sổ đen đã bị đóng (hoặc máy tắt) khi đang cập nhật. Ứng dụng đã làm nốt khi mở lại; làm theo phần cuối của dòng đó.
- "Chưa trả lại được …" hoặc "Chưa làm nốt được lần cập nhật bị dừng giữa chừng; …": nhờ Claude chép lại từ thư mục được ghi.
- "Bài “…” đã được sửa sau khi lần cập nhật bị dừng, nên ứng dụng giữ nguyên bản đang có; …": bạn đã lưu bài đó sau lần cập nhật bị dừng, nên bản bạn lưu sau được giữ. Bản cũ hơn vẫn nằm trong thư mục được ghi, thường không cần đến.

Nếu khối **Phiên bản** ghi "Có N file mã đã bị sửa trên máy này.", khi bấm cập nhật trang sẽ hỏi "Bỏ các sửa đổi đó và cập nhật?" kèm tên các file. Không ai nhờ sửa mã trên máy này thì bấm **Bỏ sửa đổi và cập nhật** (các sửa đổi vẫn được cất lại trên máy); không chắc thì bấm **Thôi** và hỏi chủ dự án. Nếu danh sách file đổi khác trong lúc hộp đang mở, trang hỏi lại với danh sách mới.

Máy chỉ dùng để làm video thì đừng sửa các file mã trong thư mục dự án.
Bản mới chỉ lấy về bằng nút **Cập nhật ứng dụng**, đừng tự gõ lệnh git (như `git pull` hay `git stash`).

Khối **Remotion Studio** dành cho người biết code, bạn không cần dùng.

## 7. Khi gặp trục trặc

| Bạn thấy gì | Làm gì |
|---|---|
| Cửa sổ đen ghi "Cần cài Node bản 24. Cách cài: bấm nút Start, gõ PowerShell rồi bấm Enter;" (Windows) hoặc "Cần cài Node 24: tải file .pkg ở https://nodejs.org/download/release/latest-v24.x/ rồi cài." (Mac) rồi dừng | Cài Node bản 24 như mục 1 (trên Windows cũng có thể làm đúng như cửa sổ đen ghi: gõ `winget install OpenJS.NodeJS.24` trong PowerShell), rồi bấm đúp lại file mở ứng dụng. |
| Cửa sổ đen ghi "Cài gói bị lỗi" | Kiểm tra mạng, bấm một phím để đóng, rồi bấm đúp lại. Vẫn lỗi thì chụp màn hình cửa sổ đen gửi chủ dự án. |
| Cửa sổ đen ghi "Ứng dụng đã dừng vì lỗi" | Chụp màn hình cửa sổ đen gửi chủ dự án. |
| Cửa sổ đen ghi "Mã của ứng dụng trên máy này đang dở một lần gộp chưa xong, nên ứng dụng có thể không mở được." | Có người đã tự gõ lệnh git trên máy này. Bấm một phím: ứng dụng thử mở. Mở được thì vào Cài đặt, bấm **Cập nhật ứng dụng** rồi **Bỏ sửa đổi và cập nhật** (các sửa đổi được cất lại trên máy trước khi bỏ). Không mở được thì nhờ người đã cài máy này; đừng tự gõ lệnh git. |
| Trang hiện dải "Ứng dụng đã tắt…" | Cửa sổ đen đã bị đóng. Bấm đúp lại file mở ứng dụng. |
| Trang Cài đặt có dòng ffmpeg hay git đỏ | Cài như mục 1, tắt và mở lại ứng dụng, bấm **Kiểm tra lại**. Trên Windows vẫn đỏ thì đăng xuất rồi đăng nhập lại (hoặc khởi động lại máy). |
| Cửa sổ lệnh báo "winget is not recognized" | Cài "App Installer" từ Microsoft Store (mục 1), rồi gõ lại. |
| Trang đứng, không chạy tiếp (Windows) | Có thể bạn đã bấm vào cửa sổ đen và bôi đen chữ. Bấm vào cửa sổ đen rồi bấm **Esc**. |
| Bản nháp đầu tiên đứng lâu ở "Đang đóng gói" | Bình thường: máy đang tải một phần trình duyệt khoảng 100 MB. Đợi, giữ mạng. |
| Thêm bài lần đầu rất lâu ở bước nghe lời | Bình thường: máy đang tải bộ nghe khoảng 590 MB. Đợi, đừng tắt máy. |
| Thẻ ghi "Còn N câu cần xem." | Bấm **Soát lời** (mục 3, bước 4). |
| Bài thiếu chữ nên nút **Làm bản đẹp (1080p)** bị mờ | Soát lời thêm câu cho chữ thiếu; hoặc đánh dấu "Cho làm bản đẹp dù bài không hát đủ 26 chữ" ở khối Tuỳ chọn. |
| Hộp hỏi "Bài '…' đã có." | **Nhập lại từ đầu** sẽ thay bài cũ (mất những gì đã sửa). **Đặt tên khác** để giữ cả hai. |
| Thẻ ghi "Lần làm trước bị lỗi" | Bấm **Xem trong hàng đợi**, đọc dòng lỗi, bấm **Chạy lại**. Vẫn lỗi thì bấm **chi tiết**, chép phần đó gửi chủ dự án. |
| Việc ghi "bị ngắt" | Ứng dụng đã tắt giữa chừng. Bấm **Chạy lại**. |
| Hàng đợi ghi "Có N việc đang chờ từ lần trước." | Bấm **Chạy tiếp**. |
| Việc đứng yên, ghi "Hàng đợi đang dừng…" | Mở trang **Hàng đợi**, bấm **Bắt đầu lại tất cả**. |
| Máy nóng, quạt kêu to, rất chậm | Vào Cài đặt, chọn **Máy yếu** ở Số luồng render. |
| Nút **Làm bản nháp** bị mờ trên trang video | Video đang có việc chạy. Đợi xong, hoặc huỷ trong Hàng đợi. |
| Xoá video hay bản nháp báo không xoá được | File đang mở trong chương trình xem video khác. Đóng chương trình đó rồi thử lại. |
| Việc làm bản nháp hay bản đẹp báo "Không thay được video cũ bằng video mới vì video cũ đang được mở…" | Đóng chương trình đang mở video đó, rồi bấm **Chạy lại** trong Hàng đợi. |
| Việc xong nhưng ghi "video mới được lưu thành file …-moi.mp4" | Video cũ đang mở lúc máy làm xong, nên bản mới nằm cạnh nó trong `dancing-abc` → `out` với tên có `-moi`. Đóng chương trình đang mở video cũ rồi làm lại, hoặc dùng luôn file `-moi`. |
| Cập nhật báo "Máy chưa có git nên chưa cập nhật được." | Cài git như mục 1, rồi bấm cập nhật lại. |
| Cập nhật báo "Thư mục dự án không được lấy về bằng git nên không tự cập nhật được." | Thư mục là bản .zip. Khi có bản mới, hỏi chủ dự án. |
| Cập nhật hỏi "Bỏ các sửa đổi đó và cập nhật?" | Xem mục Cập nhật ứng dụng ở trên. Không chắc thì bấm **Thôi** và hỏi chủ dự án. |
| Cập nhật báo "Không tải được bản mới." | Kiểm tra mạng rồi bấm cập nhật lại. Vẫn lỗi thì nhờ người cài máy xem. |
| Cập nhật báo "Chưa cập nhật được." | Bấm cập nhật lại. Vẫn lỗi thì bấm **chi tiết**, chép phần đó gửi chủ dự án. |
| Cập nhật báo "Một chương trình khác đang dùng thư mục dự án." | Đợi vài phút rồi bấm cập nhật lại (khoá do một lần cập nhật bị ngắt để lại sẽ tự được gỡ sau vài phút). Vẫn báo vậy thì nhờ người cài máy. |
| Cập nhật báo "Máy này có những thay đổi mã riêng đã được lưu lại…", "Thư mục dự án đang dừng ở một bản cố định…", "Thư mục dự án không gắn với bản trên mạng…", "Bản trên mạng đã được làm lại…" hoặc "Nơi giữ bản mới không cho máy này tải về." | Máy này cần người cài máy sửa một lần. Nhờ chủ dự án cập nhật giúp. |
| Cập nhật báo "Thư mục dự án có thay đổi chưa lưu, nên chưa cập nhật được." | Máy đang chạy bản cũ của ứng dụng (trước bản tự cất các bài đã sửa); bản cũ đó không tự cập nhật được khi có bài đã sửa. Nhờ chủ dự án cập nhật giúp một lần; từ bản mới trở đi nút cập nhật tự lo. |
| Cập nhật báo "Trang đang mở là bản cũ của ứng dụng nên chưa cập nhật được." | Tải lại trang (phím F5) rồi bấm cập nhật lại. |
| Lưu bài, đổi tên hay đổi hình báo "Ứng dụng đang cập nhật." | Đợi nút **Cập nhật ứng dụng** xong rồi làm lại. |
| Sổ video báo "Đường dẫn này chưa mở cho ứng dụng." | Triển khai lại đoạn mã, ô **Người có quyền truy cập** chọn **Bất kỳ ai**, rồi dán đường dẫn mới (mục 6, khối **Sổ video chung**). |
| Sổ video báo "Không kết nối được với Google Sheet." | Kiểm tra mạng. Không mất gì: máy tự gửi lại sau một phút. |
| Trang báo "Cần chủ kênh đăng nhập lại YouTube trên máy này." | Nhờ chủ kênh đăng nhập lại ở Cài đặt, khối **YouTube** (mục 6). Rồi bấm **Chạy lại** việc đăng trong Hàng đợi. |
| Việc đăng báo "Ứng dụng đã dùng hết lượt gọi YouTube của hôm nay." hoặc "Kênh đã tải lên hết số video cho phép trong ngày." | Đợi sang hôm sau (lượt mới có vào khoảng 14 đến 15 giờ chiều) rồi bấm **Chạy lại**. |
| Việc đăng xong nhưng báo "Giờ hẹn đã qua trong lúc chờ tải lên.", "Chưa đặt được ảnh bìa" hoặc "Chưa thêm được vào danh sách phát" | Video đã lên kênh. Giờ hẹn thì đặt lại ở khối **Trên YouTube**; ảnh bìa và danh sách phát thì làm trong YouTube Studio. |
| Thẻ ghi "Lần đăng trước bị lỗi" | Bấm **Xem trong hàng đợi**, đọc dòng lỗi, sửa theo đó rồi bấm **Chạy lại**. Chạy lại không tạo video thứ hai trên kênh. |

Khi nhờ chủ dự án, gửi kèm: bạn đã bấm gì, trang ghi gì, phần **chi tiết** của việc trong Hàng đợi, và ảnh chụp cửa sổ đen.
