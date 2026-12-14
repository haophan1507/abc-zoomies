# Thiết kế: sổ công thức video

*Đã gỡ ngày 14/12/2026: người dùng tự lo việc tránh trùng lặp.*

*Ngày 14/12/2026. Trạng thái: chờ duyệt.*

## 1. Mục đích
Kênh sẽ đăng nhiều video chữ cái. YouTube hạn chế nội dung làm hàng loạt theo một khuôn, chỉ đổi lớp ngoài. Hiện lệnh `make --set all` cho ra 16 video cùng bài, cùng diễn biến, chỉ khác bộ chữ, và không có gì trong dự án cho biết video sắp làm giống video trước đến mức nào.

Sổ công thức ghi lại mỗi video đã xuất gồm những gì, và chặn video mới quá giống các video gần đây. Đây là bước đầu của hướng "mở thêm dạng video": có thước đo trước, rồi mỗi dạng mới (đầu tiên là đố tìm chữ) có bản thiết kế riêng.

## 2. Mục tiêu / Không làm / Không được xảy ra
**Mục tiêu**
- Mỗi bản 1080p xuất ra được ghi một dòng công thức vào sổ.
- Trước khi render, lệnh `make` và `render:song` so công thức mới với 5 video gần nhất và in bảng so sánh.
- Bản nháp chỉ cảnh báo; bản 1080p bị từ chối nếu vi phạm luật, trừ khi thêm `--allow-similar`.
- Một lệnh xem sổ và gợi ý bộ chữ, biên đạo lâu chưa dùng.

**Không làm (lần này)**
- Không thêm dạng video, nơi chốn, biên đạo hay bộ chữ mới.
- Không xét tiêu đề, ảnh bìa, mô tả.
- Không tự động biết video nào đã đăng lên YouTube.

**Không được xảy ra**
- Sổ làm hỏng hoặc chặn việc render bản nháp.
- Luật cho qua hai video chỉ khác bộ chữ.

## 3. Công thức gồm 5 lớp
| Lớp | Giá trị ghi lại | Coi là khác khi |
|---|---|---|
| 1. Dạng video | tên dạng; hiện chỉ có `song-az` (bài hát A→Z) | tên khác |
| 2. Nội dung | 26 từ thực sự hiện trên hình (lấy từ bản đồ bài hát sau khi ghép với bộ chữ) | khác từ 9 từ trở lên |
| 3. Thế giới | tên nền của bộ chữ và danh sách nơi chốn có dùng | tên nền khác, hoặc danh sách nơi chốn khác |
| 4. Nhân vật | tên bộ chữ | tên khác |
| 5. Biên đạo | tên bộ biên đạo | tên khác |

Ngoài 5 lớp, sổ ghi thêm tên bài hát, ngày xuất và tên file. Bài hát không tính vào 5 lớp (âm thanh nằm ngoài phạm vi lần này), nhưng nếu bài đã xuất hiện trong 5 video gần nhất thì in một dòng cảnh báo riêng.

## 4. Luật
Video mới phải khác **từng** video trong 5 video gần nhất ở **ít nhất 3 lớp**, trong đó có lớp 1 hoặc lớp 2.

Hệ quả hiện tại: vì mới có một dạng video, mỗi video mới phải có danh sách từ khác (tức bài hát có lời khác) so với 5 video trước. Đây là chủ ý: nó cho thấy cần thêm dạng mới và chủ đề từ mới.

Số 5, số 3 và ngưỡng 9 từ nằm ở một chỗ trong code, dễ đổi.

## 5. Người dùng thấy gì
```
npm run make -- bai.mp3 --lyrics loi.txt --set neon --final

So với 5 video gần nhất:
  video                         dạng  nội dung  thế giới  nhân vật  biên đạo  khác
  zoomies-sing-it-x2 / zoomies   =     = (2/26)    ≠         ≠         ≠       3, thiếu lớp 1 hoặc 2
Từ chối: quá giống "zoomies-sing-it-x2 / zoomies". Thêm --allow-similar nếu vẫn muốn xuất.
Gợi ý: bộ chữ chưa dùng: chalk, comic, cloud…; biên đạo chưa dùng: classic.
```
- `npm run recipes`: in sổ và phần gợi ý.
- Xoá một video khỏi sổ (render rồi nhưng không đăng): xoá dòng đó trong file sổ.

## 6. Các cách đã cân nhắc
- **Sổ trước, rồi từng dạng mới (đã chọn).** Có thước đo ngay; mỗi dạng mới thấy rõ nó mở thêm bao nhiêu tổ hợp.
- **Làm ngay 2 dạng mới, sổ để sau.** Có video khác biệt sớm hơn, nhưng không gì ngăn việc lại sinh hàng loạt video giống nhau trong mỗi dạng.
- **Nội dung trước (10 chủ đề từ + hình), vẫn dạng bài hát.** Tốn nhiều lượt vẽ ảnh, bộ xương video vẫn y nguyên.

## 7. Các quyết định của người viết (chưa hỏi người dùng)
- Sổ là `dancing-abc/recipes.json`, đưa vào git.
- Ghi sổ khi xuất bản 1080p xong, không ghi bản nháp. "Đã xuất 1080p" được coi là "sẽ đăng".
- Xuất lại cùng một cặp bài và bộ chữ thì thay dòng cũ, không tự so với chính nó.
- 12 bộ chữ vẽ bằng code được tính là 12 nhân vật khác nhau. Luật vẫn an toàn vì lớp nhân vật một mình không bao giờ đủ.
- 4 video dạng cũ (Dancing ABC, Sprout ABC, Vòng tròn chữ cái, Zoom Zoom ABC) không tự ghi sổ; nếu đã đăng thì thêm tay, mỗi cái một tên dạng riêng.
- Phần tính toán là code thuần trong `src/recipes/`, có test; hai lệnh `make` và `render:song` chỉ gọi nó.

## 8. Để lại cho người làm
- Cách trình bày bảng trên màn hình.
- Cách lấy 26 từ từ bản đồ bài hát khi một chữ được hát nhiều lần với từ khác nhau (đề nghị: lấy từ của lần hát đầu).
