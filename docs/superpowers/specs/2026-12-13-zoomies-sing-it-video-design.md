# Video "Zoomies Sing It" (bản dài, nối vòng) — thiết kế

Ngày: 2026-12-13 · Tiếp nối `2026-12-12-song-map-design.md`

## 1. Mục đích

Làm video cho bài "Zoomies Sing It" với bộ chữ Zoomies (ảnh Gemini, 26 chữ × 6 tư thế). Bài gốc chỉ 1:56 nên người dùng muốn dài gấp đôi. Video phải cho trẻ 2–4 tuổi thấy đúng điều đang được hát: tên chữ, từ, rồi động tác ("A, A, apple, reach up high") để trẻ làm theo.

Khác với bản nháp hiện có (`out/zoomies-song-zoomies-draft.mp4`, chữ bên trái, nhân vật đứng vẫy bên phải): nhân vật ở giữa và **làm đúng động tác trong lời**, nền đổi theo đoạn bài hát, và lượt hát thứ hai trông khác lượt đầu.

## 2. Mục tiêu / không làm / thất bại

**Mục tiêu**
- Một video 16:9, 1920×1080, 30 fps, dài khoảng 3:28 (nhạc 3:25 cộng vài giây chào), render bằng lệnh `render:song` như các bài khác.
- Mỗi chữ làm động tác khớp lời của nó, đúng lúc lời động tác được hát.
- Lượt 2 không lặp y nguyên lượt 1 (nền, kiểu vào cảnh, có bạn làm theo).
- Các phần mới nằm trong engine chung; bộ chữ khác và bài khác vẫn chạy như cũ.

**Không làm**
- Không tạo ảnh Gemini mới, không vẽ lại nhân vật bằng code.
- Không làm bản dọc 9:16.
- Không chạy chữ karaoke theo từng âm tiết.
- Không làm cử động từng tay chân của nhân vật (ảnh chỉ có 6 tư thế tĩnh).

**Coi là thất bại nếu**
- Động tác hoặc chữ lệch nhạc tới mức thấy được (quá khoảng 1/4 phách).
- Nền sặc sỡ hơn nhân vật, hoặc đổi cảnh dồn dập làm rối mắt.
- Ảnh nhân vật bị kéo méo tới mức xấu (co giãn quá khoảng ±25%).
- Lượt 2 trông như chiếu lại lượt 1.
- Các bài và bộ chữ đang có đổi hình (test hiện có phải vẫn qua).

## 3. Ràng buộc đã đo

- Bài gốc `~/Downloads/Zoomies Sing It.mp3`: 116,24 s, 111,06 BPM, phách đầu 0,371 s (máy dò). Đã nhập thành `zoomies-sing-it` (`src/songs/zoomies-sing-it.json`, lời và bản nghe ở `sets-src/songs/zoomies-sing-it/`).
- Cấu trúc theo phách (phách 0 = 0,371 s): intro nói 0–12; điệp khúc 12–28; A–H 28–60; điệp khúc 60–76; I–P 76–108; điệp khúc 108–124; Q–X 124–156; bridge Y 156–164, Z 164–176; điệp khúc cuối lên tông 176–192; **thêm một điệp khúc thường 192–208** (không có trong lời người dùng đưa); "Zoom!" khoảng phách 212.
- Mỗi câu chữ dài 4 phách (2,16 s). Trong câu: tên chữ hát ở khoảng phách 0,3 và 0,7; từ ở khoảng 1,3–1,6; lời động tác từ khoảng 2,2 tới hết câu.
- Mốc máy ghi sai ở verse 3: U, V, W, X thật ra bắt đầu ở phách 140, 144, 148, 152 (máy ghi 140, 143, 149, 152 và V là mốc đoán); Y bắt đầu ở phách 156 (máy ghi 157). Y dài 8 phách, Z dài 12 phách (bridge chậm).
- Ảnh Zoomies: mỗi chữ có `stand, wave, jump, lean, spin, action`; tư thế `action` đã vẽ sẵn động tác của lời (ví dụ C là mèo cuộn tròn).
- Đã xem cả 26 ảnh `action`. Nhiều ảnh có sẵn đạo cụ và hướng chạy: D (chó chạy sang trái, có vạch gió), V (xe chạy sang trái, có vạch gió và khói), Z (ngựa vằn chạy sang phải, có vạch gió và bụi), E (trứng đã nứt, gà con chui ra), F (bong bóng nước), H (bụi dưới chân), I (bông tuyết, vạch run), J (vạch rung), S (tia nắng), P (heo đã nằm nghiêng), M (đang bám dây leo), N (có cánh), Y (có yo-yo).
- Sau tiếng "Zoom!" cuối (khoảng 114,9 s của bài gốc) nhạc chỉ còn khoảng 0,6 s rồi hết tiếng.
- Nền của bộ chữ hiện chỉ nhận `beat` và `color`; chưa biết bài đang ở đoạn nào.
- Cảnh điệp khúc hiện đưa lên các chữ **vừa hát xong**, không phải các chữ sắp tới.

## 4. Các cách đã cân nhắc

**Kéo dài bài**
| Cách | Được | Mất |
|---|---|---|
| Phát nguyên bài hai lần | Không cắt gì | Giữa video có đoạn kết rồi mở đầu lại, lộ là ghép |
| **Nối vòng thành một bài liền** (đã chọn) | Một mở đầu, một kết, nghe như một bài dài | Phải cắt đúng phách |
| Tạo lại bản dài ở nơi làm nhạc | Nhạc liền thật | Tốn lượt tạo, phải nhập lại |

Người dùng đã nghe bản cắt thử `out/zoomies-sing-it-x2-test.mp3` và duyệt điểm nối.

**Con vật**
| Cách | Được | Mất |
|---|---|---|
| Vẽ lại nhân vật bằng code | Cử động tự do | Nét kém hẳn ảnh Gemini |
| **Giữ ảnh, code lo chuyển động và đạo cụ** (đã chọn) | Nhân vật đẹp như cũ, động tác đúng lời | Chỉ di chuyển, xoay, co giãn cả hình |
| Thêm hình minh hoạ nhỏ vẽ bằng code | Thêm hình cho từ | Thừa, vì nhân vật đã là con vật |

**Nền**: một sân khấu đổi màu (đơn điệu cho 3:25) / **vài cảnh theo đoạn bài hát** (đã chọn) / mỗi chữ một cảnh (đổi mỗi 2 giây, rối mắt).

**Bố cục**: chữ trái, nhân vật phải (thiếu chỗ chạy, lăn) / **nhân vật ở giữa** (đã chọn) / thẻ flashcard (không hợp bài vận động).

## 5. Thiết kế

### 5.1 Âm thanh và bản đồ bài hát

- Bài dài có id `zoomies-sing-it-x2`, tạo bằng một script chạy lại được từ file gốc: lấy 0 → 95,09 s (tắt dần 50 ms cuối), chèn 31 ms im lặng, rồi nối 6,52 s → hết (vào dần 20 ms). Dài 204,84 s. Lưới phách giữ nguyên: phần sau lệch đúng 164 phách (88,601 s).
- Thứ tự bài dài: intro nói, điệp khúc, A–H, điệp khúc, I–P, điệp khúc, Q–X, bridge Y–Z | điệp khúc, A–H, điệp khúc, I–P, điệp khúc, Q–X, bridge Y–Z, điệp khúc cuối lên tông, điệp khúc thường, "Zoom!".
- Bản đồ bài dài suy ra từ bản đồ bài gốc sau khi đã sửa tay mốc U, V, W, X, Y: các câu trước phách 176 giữ nguyên, rồi lặp lại các câu từ phách 12 trở đi với mốc cộng 88,601 s. Không cần nghe lại bài dài. (Người làm có thể chọn nghe lại bằng `npm run song` nếu thấy chắc hơn, miễn kết quả khớp lưới.)
- Intro nói là một đoạn riêng (phách 0–12), không gộp vào điệp khúc đầu như máy đang ghi.
- "Zoom!" cuối bài máy không nghe ra; thêm tay vào bản đồ.

### 5.2 Bố cục khung hình (câu của một chữ)

```
+------------------------------------------------------------+
|  A B C D E F G H I J K L M N O P Q R S T U V W X Y Z       |  dải tiến độ (giữ như cũ)
|  +------+                                                  |
|  |  Aa  |                                                  |  huy hiệu chữ, góc trên trái
|  +------+              ( nhân vật )                        |
|                        to, ở giữa                          |
|                                                            |
|  ~~~~~~~~~~~~~~~~~~~~~ mặt đất ~~~~~~~~~~~~~~~~~~~~~~~~~~~ |
|            [  apple  ]   reach up high!                    |  từ + lời động tác
+------------------------------------------------------------+
```

- Nhân vật đứng giữa khung, cao khoảng nửa khung hình, có đủ chỗ hai bên để chạy và lăn.
- Huy hiệu "Aa" ở góc trên trái, màu của chữ.
- Hàng dưới: thẻ từ (chữ cái đầu tô màu; riêng X tô chữ "x" trong "fox" như đang làm) và lời động tác hiện bên cạnh. Đây là đề xuất của tôi thay cho karaoke từng từ: ít chữ hơn, trẻ chưa biết đọc không bị phân tâm.
- Dải tiến độ ở lượt 2 giữ nguyên trạng thái đầy; chữ đang hát nhún lên.

### 5.3 Nhịp của một câu chữ (4 phách)

| Phách | Hát | Trên hình |
|---|---|---|
| −0,5 → 0 | | Nhân vật vào cảnh |
| 0,3 và 0,7 | "A, A" | Huy hiệu "Aa" bật hai nhịp; nhân vật vẫy |
| ~1,4 | "apple" | Thẻ từ bật lên |
| ~2,2 → 3,6 | "reach up high" | Nhân vật chuyển sang tư thế `action` và làm chuyển động; lời động tác hiện ra |
| 3,6 → 4 | | Rời cảnh, nhường chữ sau (chữ kiểu "chạy" đã tự chạy ra) |

Câu dài hơn 4 phách (Y 8 phách, Z 12 phách): động tác lặp lại chậm cho tới gần hết câu, không đứng im.

### 5.4 Động tác theo lời

Tám kiểu chuyển động dùng chung, mỗi kiểu là di chuyển, xoay, co giãn cả hình nhân vật theo phách. Kiểu của từng chữ khai trong bộ Zoomies; bộ chữ nào không khai thì nhảy như hiện nay.

Ba quy tắc rút ra từ việc xem ảnh:
- **Không bao giờ lật gương ảnh**: chữ bị lật là chữ sai trong video dạy chữ. Hướng chạy theo đúng hướng trong ảnh.
- **Ảnh đã có đạo cụ thì code không vẽ thêm đạo cụ đó.** Code chỉ thêm ở những chỗ ghi trong bảng.
- Chữ kiểu "chạy" không quay lại giữa: nó chạy luôn ra khỏi khung theo hướng trong ảnh, và đó cũng là cách nó rời cảnh.

| Kiểu | Chuyển động | Chữ (code vẽ thêm) |
|---|---|---|
| vươn | kéo dài lên rồi về | A apple (vài tia lấp lánh phía trên), Y yo-yo (lên xuống chậm, hai lần) |
| nảy | bật khỏi mặt đất nhiều lần, bẹp khi chạm đất | B ball, G goat, K kangaroo (bụi nhỏ mỗi lần chạm đất) |
| thu | cúi hoặc cuộn nhỏ lại rồi bung ra | C cat (chữ "z z" nhỏ), Q queen, X fox (cúi chào) |
| chạy | chạy ra khỏi khung theo hướng trong ảnh | D dog (sang trái), V van (sang trái), Z zebra (sang phải), T tiger (rón rén sang phải, chậm, bước nhỏ) |
| rung | lắc nhanh tại chỗ | E egg (xem dưới), I igloo, J jelly, W worm |
| xoay | quay tại chỗ hoặc lăn | S sun, U umbrella (quay tại chỗ), P pig (lăn ngang trên đất) |
| đu | lắc qua lại như con lắc | M monkey (treo từ trên), N nest (nhún theo nhịp vỗ), O octopus, F fish (lượn ngang, thêm một đường sóng nước) |
| giậm | nhún nặng, màn hình rung nhẹ | H hippo (chậm), R robot (giật cục, thêm vạch "beep"), L lion (vồ tới trước) |

**Riêng E**: ảnh `action` là trứng đã nở, nên giữ tư thế đứng và rung ở hai tiếng "crack" đầu, tới tiếng "crack" thứ ba mới đổi sang ảnh `action`.

Bảng này là đề xuất của tôi theo lời bài hát; người làm được chỉnh độ lớn và tốc độ từng chữ cho đẹp, nhưng giữ ý nghĩa động tác.

### 5.5 Điệp khúc (16 phách, 4 câu × 4 phách)

Điệp khúc đưa lên **8 chữ của verse sắp tới** (điệp khúc đầu: A–H). Engine hiện tại đưa chữ vừa hát và có test giữ hành vi đó, nên cách mới cùng bố cục mới là một bộ biên đạo riêng, chỉ video này chọn dùng; bài khác không đổi.

| Câu | Trên hình |
|---|---|
| "Zoom, zoom, A-B-C" | Hai lượt chữ lao ngang có vệt tốc độ theo hai tiếng "zoom"; A, B, C bật ra to ở giữa theo từng tiếng |
| "Say it, move it, follow me" | 8 chữ nối đuôi đi vào thành hàng |
| "Zoom, zoom, A to Z" | Dải 26 chữ phía trên gợn sóng từ A tới Z |
| "Zoomies sing it, you and me" | Cả hàng nhảy, vẫy về phía người xem |

Dòng lời điệp khúc không hiện chữ, trừ tiêu đề ở điệp khúc đầu.

### 5.6 Các đoạn riêng

- **Intro (phách 0–12)**: tiêu đề "Zoom Zoom ABC"; A, B, C đứng ở vạch xuất phát. "Three, two, one, go!": số 3, 2, 1 bật to theo từng tiếng, "GO!" thì ba chữ lao đi.
- **Chỗ nối sang lượt 2**: trong đoạn trống dồn, thẻ "One more time!" bật ra rồi biến mất ở câu đầu điệp khúc. Lời này không có trong bài hát; là đề xuất của tôi để báo lượt hai, bỏ được nếu người dùng không thích.
- **Bridge (Y, Z)**: nhịp chậm, nền dịu lại, đèn rọi vào nhân vật.
- **Điệp khúc cuối lên tông + điệp khúc thường (32 phách)**: cả 26 chữ trên sân khấu, pháo giấy, nền tiệc. 16 phách sau đổi điệu nhảy để không đứng một kiểu.
- **Kết**: "See you soon!" hiện ra ở câu cuối của điệp khúc cuối cùng ("…you and me"), khi cả nhóm đang vẫy. Tới "Zoom!" cả nhóm lao khỏi khung hình. Sau đó hình giữ nền và lời chào thêm khoảng 2,5 giây không nhạc rồi mờ dần. Đây là đề xuất của tôi, vì sau "Zoom!" nhạc hết gần như ngay.

### 5.7 Nền

Năm nơi, vẽ bằng code, màu nhạt để nhân vật luôn là thứ sáng nhất; vài lớp xa gần trôi chậm:

| Nơi | Dùng cho | Có gì |
|---|---|---|
| công viên | intro, điệp khúc 1, A–H | đồi cỏ, mây, hàng rào thấp |
| rừng | điệp khúc 2, I–P | tán lá, dây leo, đồi xa |
| con đường | điệp khúc 3, Q–X | đường, cột đèn, nhà xa |
| đồi sao | bridge Y–Z | đồi tối dịu, sao, trăng (tối ở cả hai lượt) |
| tiệc | điệp khúc cuối tới hết | cờ dây, bóng bay, đèn |

- Điệp khúc dùng nơi của verse sắp tới, nên cảnh chỉ đổi 4–5 lần mỗi lượt, chuyển bằng mờ chồng khoảng 1 phách.
- **Lượt 1 là ban ngày, lượt 2 là buổi tối**: cùng năm nơi, đổi bảng màu sang chiều tối và thêm đom đóm, đèn. Nơi "tiệc" chỉ xuất hiện một lần ở cuối.
- Màu của chữ đang hát chỉ nhuộm nhẹ mặt đất, không nhuộm cả nền như hiện nay.
- Bản đồ bài hát ghi nơi và buổi cho từng đoạn; nền của bộ chữ nhận thông tin đó. Bộ chữ khác bỏ qua thông tin này và vẽ nền như cũ.

### 5.8 Lượt 2 khác lượt 1

- Nền buổi tối (mục 5.7).
- Mỗi chữ vào cảnh bằng kiểu khác lượt 1 (rơi xuống, chạy vào, bật ra từ chùm sao); engine đã xoay kiểu cho chữ lặp lại.
- "Cùng làm nào": hai chữ đứng sau, nhỏ và nhạt hơn, làm theo cùng kiểu chuyển động của chữ chính. Hai chữ này là hai chữ liền trước trong bảng chữ cái (A lấy Y và Z).

## 6. Phần để người làm quyết

- Tên file, tên kiểu cảnh, cách truyền "nơi và buổi" xuống nền, cách cho điệp khúc biết các chữ sắp tới.
- Hình cụ thể của từng nơi và từng đạo cụ, trong giới hạn "nhạt hơn nhân vật".
- Con số cụ thể của từng chuyển động (biên độ, đường cong), trong giới hạn co giãn ±25%.
- Vị trí và cỡ chính xác của huy hiệu, thẻ từ, lời động tác.

## 7. Kiểm tra

- Test hiện có vẫn qua; thêm test cho: bản đồ bài dài (đủ 26 chữ hai lần, mọi mốc nằm trên lưới phách), điệp khúc lấy đúng 8 chữ sắp tới, mỗi chữ của Zoomies có kiểu động tác.
- Ảnh tĩnh ở các mốc chính (intro, một chữ của mỗi kiểu động tác, mỗi nơi ở cả hai buổi, chỗ nối, kết) để người dùng duyệt hình trước khi render cả bài.
- Bản nháp cả bài `out/zoomies-sing-it-x2-zoomies-draft.mp4` để người dùng xem có lệch nhạc không, rồi mới render 1080p.
