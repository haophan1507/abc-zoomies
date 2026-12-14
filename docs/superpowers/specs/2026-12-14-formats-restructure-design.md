# Thiết kế: dự án gọn, nhiều dạng video

*Ngày 14/12/2026. Trạng thái: chờ duyệt.*

## 1. Mục đích
Kênh sẽ làm nhiều dạng video chữ cái, không chỉ bài hát A→Z: đố tìm chữ, ghép chữ thành từ, chữ hoa gặp chữ thường, mỗi chữ một câu chuyện, tập nhiều thế giới. Dự án `dancing-abc` hiện chỉ có chỗ cho bài hát, và còn mang theo code của các video làm thử trước đây.

Sau việc này, nhìn vào dự án là biết: cái gì dùng chung cho mọi dạng, mỗi dạng video nằm ở đâu, và thêm một dạng mới thì làm những gì, không phải đụng vào dạng đã có.

Việc này **chỉ dọn và dựng khung**. Chưa thêm dạng video mới nào; dạng đầu tiên (đố tìm chữ) có bản thiết kế riêng ngay sau đó.

## 2. Hiện trạng
`dancing-abc/src` có ba lớp code chồng lên nhau:

| Lớp | Nằm ở | Số phận |
|---|---|---|
| Bốn video làm thử, mỗi cái viết riêng | `DancingABC.tsx`, `song.ts`, `dance.ts`, `layout.ts`, `theme.ts`, `scenes/`, `components/`, `sprout/`, `circle/`, `googly/` | xoá, trừ những phần code giữ lại còn dùng (xem mục 7) |
| Khung mốc điền tay (composition `Set-<bộ>`, video câm theo `Cues`) | `engine/AlphabetVideo.tsx`, `engine/timeline.ts`, `engine/scenes/CueOverlay.tsx`, `scripts/render-set.mjs` | xoá |
| Khung bài hát (composition `Song`, chạy theo bản đồ bài hát) | `engine/song/`, `engine/scenes/`, `engine/SongVideo.tsx`, `songs/`, `songtools/` | giữ, thành dạng `song` |
| Đồ dùng chung | `engine/characters/`, `engine/fx/`, `engine/solid/`, `motion`, `poses`, `moves`, `stage`, `word`, `SetContext`, `sets/` (16 bộ chữ) | giữ, thành `kit` |
| Sổ công thức (vừa làm hôm nay) | `src/recipes/`, `recipes.json`, phần gắn trong `render-song.mjs` | gỡ |

Phần dùng chung và phần bài hát hiện lẫn trong cùng thư mục `engine/`: ví dụ `engine/scenes/LetterScene.tsx` (một chữ rơi xuống, nhảy, rời đi) không biết gì về bài hát, còn `engine/scenes/registry.ts` thì gắn chặt với câu hát.

## 3. Mục tiêu / Không làm / Không được xảy ra
**Mục tiêu**
- Ba tầng rõ ràng: đồ dùng chung, các dạng video, danh sách video.
- Một "hợp đồng" cho dạng video: thêm dạng mới = thêm một thư mục và một dòng đăng ký.
- Một lệnh render chung cho mọi dạng.
- Tài liệu `HUONG-DAN.md` viết lại theo cấu trúc mới, có mục "Thêm một dạng video".

**Không làm (lần này)**
- Không thêm dạng video mới, bộ chữ mới, kiểu cảnh mới.
- Không đổi hình của video bài hát.
- Không đổi cách nhập bài hát (nghe lời, dò nhịp, bản đồ bài hát).

**Không được xảy ra**
- Video bài hát render ra khác trước (xem mục 8).
- Đồ dùng chung biết về một dạng video cụ thể, hoặc dạng này dùng code của dạng kia.
- Mất ảnh nhân vật hay bản đồ bài hát đã sửa tay.

## 4. Cấu trúc mới
```
dancing-abc/
  src/
    kit/                 đồ dùng chung, không biết về dạng video nào
      characters/ fx/ solid/        (nguyên như engine/ hiện nay)
      acts/                         các màn diễn dùng lại được: một chữ lên sân khấu, một nhóm nhảy, tiệc cuối, thẻ chữ, chữ + từ
      Show.tsx                      vỏ chung của một video: nền, đồng hồ phách, mờ dần ở cuối, tiếng
      motion.ts poses.ts moves.ts stage.ts word.ts stageColor.ts SetContext.ts types.ts places.ts
    sets/                16 bộ chữ, giữ nguyên
    formats/
      registry.ts        danh sách các dạng video
      types.ts           hợp đồng của một dạng
      song/              dạng bài hát A→Z
        index.ts         khai báo dạng
        SongVideo.tsx  plan.ts  choreo.ts  strip.ts  types.ts
        scenes/          các cảnh nhận một câu hát
        import/          nghe lời, dò nhịp, dựng bản đồ (songtools hiện nay)
        songs/           các bản đồ bài hát (.json) và registry các cặp ghép
    tools/               công cụ đo font, bảng xem thử (giữ nguyên)
    Root.tsx             sinh composition từ formats/registry
  scripts/
    render.mjs           render một dạng bất kỳ
    make.mjs             chuẩn bị (nếu dạng đó có bước chuẩn bị) rồi render
    song/                các lệnh riêng của dạng bài hát: nhập bài, nối bài, xuất ảnh soát
    art/                 cắt ảnh nhân vật, đo font, bảng xem thử
    lib/
```

Tên thư mục bằng tiếng Anh (`kit`, `formats`) cho khớp phần còn lại của code; đây là quyết định của người viết.

### Hai luật ranh giới (có test giữ)
1. File trong `src/kit/` và `src/sets/` không import gì từ `src/formats/`.
2. File trong `src/formats/<a>/` không import gì từ `src/formats/<b>/`.

### Chia `engine/scenes/` thế nào
Luật: file nào dùng kiểu `Shot`, `SongMap` hay `Choreo` (tức là biết về câu hát) thì thuộc `formats/song/scenes/`. File không dùng thì thuộc `kit/acts/`. File vừa có phần này vừa có phần kia thì tách đôi theo đúng luật đó. Dự kiến: `LetterScene`, `LetterText`, `Chorus` (nhóm nhảy), `Finale`, `Card`, `TitleBanner`, `Intro` sang `kit/acts/`; `registry`, `Strip`, `Recite`, `ZoomChorus`, `ZoomParty`, `ActLetter`, `SongOverlay`, `SongProblems`, `zoomMarks` ở lại với bài hát.

## 5. Hợp đồng của một dạng video
Mỗi dạng là một thư mục có `index.ts` khai:

```ts
type Format<Script> = {
  id: string;                      // "song"
  title: string;                   // tên hiện trong tài liệu và báo lỗi
  schema: z.ZodType<Script>;       // kiểm tra file kịch bản
  /** các lỗi của kịch bản mà người dùng sửa được, bằng tiếng Việt; rỗng = ổn */
  problems: (script: Script) => string[];
  durationFrames: (script: Script, fps: number) => number;
  /** các tuỳ chọn riêng của dạng (bài hát: choreo), có giá trị mặc định */
  options: z.ZodObject<…>;
  Video: React.FC<{ script: Script; set: SetDef; options: …; debug: boolean }>;
  /** cảnh báo cần cả kịch bản lẫn bộ chữ (bài hát: từ của bài khác hình của bộ ảnh); in ra khi mở composition */
  warnings?: (script: Script, set: SetDef) => string[];
  /** các kịch bản có sẵn trong dự án, để hiện trong Studio */
  library: { id: string; script: unknown; set: string; options?: … }[];
};
```

- **Kịch bản** là một file JSON mô tả một video của dạng đó. Với bài hát, kịch bản chính là bản đồ bài hát hiện nay, không đổi định dạng.
- `Root.tsx` sinh cho mỗi dạng một composition chung tên `<id>` (nhận kịch bản, bộ chữ, tuỳ chọn qua props), và mỗi mục trong `library` một composition `<id>-<kịch bản>-<bộ chữ>`. Tên composition bài hát đổi từ `Song` thành `song`, từ `Song-<bài>-<bộ>` thành `song-<bài>-<bộ>`.
- Kịch bản có lỗi không làm sập Studio: composition đó hiện băng báo lỗi như hiện nay.
- **Phần chạy ngoài lúc dựng hình** nằm trong file thứ hai của dạng, `cli.ts`, là code thuần (không React) để các lệnh trong `scripts/` nạp được:

```ts
type FormatCli<Script> = {
  id: string;
  /** thư mục chứa kịch bản có sẵn, để tìm theo tên */
  scriptsDir: string;
  /** các cờ riêng của dạng trên dòng lệnh (bài hát: --choreo, --allow-missing) */
  flags: { name: string; valued: boolean; help: string }[];
  /** tuỳ chọn mặc định cho một kịch bản và bộ chữ (bài hát: biên đạo của cặp ghép, không có thì "mix") */
  defaultOptions: (scriptId: string, set: string) => Record<string, unknown>;
  /** kiểm tra trước khi render: lỗi thì dừng, cảnh báo thì in rồi chạy tiếp; biết bản nháp hay bản 1080p */
  gate: (a: { script: Script; set: SetInfo; draft: boolean; flags: … }) => { ok: boolean; messages: string[] };
  /** bộ chữ cho --set auto */
  pickSet: (script: Script, sets: SetInfo[], scriptId: string) => string;
  /** bước chuẩn bị của `make` (bài hát: nhập file nhạc thành bản đồ); dạng không cần thì không khai */
  prepare?: { usage: string; run: (args: string[]) => Promise<{ scriptId: string }> };
};
```

  `formats/registry.ts` đăng ký phần React, `formats/cli.ts` đăng ký phần dòng lệnh. Thêm một dạng mới = một thư mục và **hai** dòng đăng ký. `scripts/render.mjs` và `scripts/make.mjs` không có nhánh riêng cho dạng nào. Đây là quyết định của người viết: cách còn lại (để hai lệnh tự rẽ nhánh theo `song`) nhanh hơn nhưng làm dạng mới phải sửa lệnh chung.
- Các việc bài hát đang làm ngoài lúc dựng hình đều đi qua `cli.ts`: từ chối bản 1080p khi bản đồ thiếu chữ (`--allow-missing`), chọn bộ chữ theo từ của bài, biên đạo mặc định theo cặp ghép, cảnh báo khi từ của bài khác hình của bộ ảnh, bước nhập bài của `make`.
- `kit/Show.tsx` lo phần mọi dạng đều cần: cung cấp bộ chữ cho các nhân vật, vẽ nền (kèm nơi chốn và màu sân khấu), tính phách hiện tại từ BPM và phách đầu, mờ hình và tiếng ở cuối, phát file tiếng. Dạng video chỉ vẽ phần nội dung bên trong.

## 6. Lệnh
| Lệnh | Việc |
|---|---|
| `npm run render -- <dạng> <kịch bản> [--set <bộ\|a,b\|all\|auto>] [--draft] [tuỳ chọn của dạng]` | render; `<kịch bản>` là tên trong thư mục của dạng hoặc đường dẫn file JSON |
| `npm run make -- song <file.mp3> [--lyrics …] [--set …] [--final] …` | như `make` hiện nay: nhập bài rồi render |
| `npm run song -- <file.mp3> …` | chỉ nhập bài (không đổi) |
| `npm run loop`, `npm run song:stills` | công cụ riêng của bài hát; `song:stills` là tên mới cho `node scripts/song-stills.mjs`, cách dùng không đổi |
| `npm run dev`, `test`, `lint`, `measure`, `sheets` | không đổi |

- Bỏ: `render` cũ (DancingABC), `render:draft`, `render:circle*`, `render:sprout*`, `render:zoomies*`, `render:set*`, `render:song` (thay bằng `render -- song`), `recipes`, `stills` nếu chỉ phục vụ composition đã xoá.
- Mọi cờ hiện có của `render:song` và `make` giữ nguyên nghĩa (`--choreo`, `--allow-missing`, `--new-only`, `--force`, `--id`), trừ `--allow-similar` bị bỏ cùng sổ công thức.
- File ra: `out/<dạng>-<kịch bản>-<bộ>[-draft].mp4`.

## 7. Thứ bị xoá
- Toàn bộ dòng "xoá" và "gỡ" ở bảng mục 2, kèm test của chúng (`timeline.test.ts`, `recipes*.test.ts`, phần `Cues` trong `stageColor.test.ts`).
- Các trường của bộ chữ chỉ khung cũ dùng: `cues`, `groups`, `music`. Trường `texts` và `palette` giữ.
- `public/zoomies-song.mp3` nếu không còn gì dùng (các bài đang dùng nằm ở `public/songs/`).
- Giữ: `public/letters/actions/` (ảnh của bộ Sprout), `public/sets/`, `public/songs/`, `public/fonts/`, toàn bộ `sets-src/`.
- `theme.ts` và `sprout/data.ts` đang được code giữ lại dùng (chuyển động, hiệu ứng, chữ + từ, dải chữ, màu sân khấu, hai bộ Zoomies và Sprout). Phần còn dùng chuyển vào `kit/` và `sets/sprout/`; phần còn lại mới xoá.
- `stageColor.ts`, `places.ts` và kiểu `TimeOfDay` hiện lẫn phần chung với phần bài hát: kiểu dùng chung (nơi chốn, buổi trong ngày, màu sân khấu) về `kit/`, hàm nào nhận câu hát hay bản đồ bài hát về `formats/song/`.
- `scripts/stills.mjs` giữ: nó là công cụ so ảnh mà mục 8 dùng.
- Giữ từ đợt sổ công thức: `src/sets/zoomies/places.ts` và việc `setInfos()` trả về `places`.
- Hai tài liệu về sổ công thức trong `docs/superpowers/` được ghi thêm dòng trạng thái "Đã gỡ ngày 14/12/2026", không xoá.

Mọi thứ bị xoá vẫn lấy lại được từ git (commit ngay trước đợt này sẽ được ghi vào `HUONG-DAN.md`).

## 8. Cách biết là không làm hỏng gì
- Trước khi sửa: xuất ảnh của video `zoomies-sing-it-x2` + `zoomies` + `zoom` tại 12 thời điểm trải đều các đoạn (dạo đầu, điệp khúc, chữ thường, Y–Z, "One more time", tiệc cuối, lúc lao đi), và của `zoomies-theme` + `sticker` + `mix` tại 6 thời điểm. Cất làm ảnh mốc ngoài git.
- Sau mỗi bước lớn và ở cuối: xuất lại đúng các thời điểm đó, so với ảnh mốc. Yêu cầu: giống nhau tới mức sai khác do nén ảnh (ngưỡng của công cụ so ảnh đang có trong dự án: 0,995).
- `npm test` và `npm run lint` qua sau mỗi bước.
- Cuối cùng render một bản nháp đầy đủ `zoomies-sing-it-x2` + `zoomies` và nghe/xem tiếng khớp hình ở đầu, giữa, cuối.

## 9. Các cách đã cân nhắc
- **Sắp xếp lại tại chỗ, mỗi dạng tự có khung dựng hình riêng, dùng chung bộ đồ nghề và vỏ video (đã chọn).** Bài hát giữ nguyên bộ máy đang chạy tốt; dạng mới không bị ép vào khái niệm "câu hát".
- **Một bộ máy "cảnh trên dòng thời gian" chung cho mọi dạng.** Gọn về lý thuyết, nhưng phải viết lại mọi cảnh bài hát đang chạy đúng, và phải đoán trước nhu cầu của các dạng chưa thiết kế.
- **Dự án mới bên cạnh, chép phần tốt sang.** Sạch ngay từ đầu, nhưng phải nuôi hai bản nhân vật và bộ chữ cho tới khi bỏ bản cũ.

## 10. Thứ tự làm
1. Xuất ảnh mốc.
2. Gỡ sổ công thức (giữ `places.ts`).
3. Xoá bốn video làm thử và khung mốc điền tay.
4. Chuyển đồ dùng chung sang `kit/`, tách `engine/scenes/`.
5. Chuyển bài hát sang `formats/song/`, thêm hợp đồng, `Show`, registry, `Root.tsx` mới.
6. Lệnh `render` và `make` chung; sắp lại `scripts/`.
7. Viết lại `HUONG-DAN.md`; test ranh giới.

Mỗi bước một commit trở lên, dự án chạy được sau từng bước.

## 11. Để lại cho người làm
- File nào trong `engine/scenes/` cần tách đôi và tách ở đâu, theo luật ở mục 4.
- `Show.tsx` nhận những props nào, miễn là dạng bài hát dùng nó và không còn tự lo nền, mờ dần, tiếng.
- `scripts/sheets.mjs`: giữ nếu còn chạy được với composition còn lại (sửa tên composition nếu cần), xoá nếu chỉ phục vụ thứ đã xoá.
- Cách test hai luật ranh giới (đọc các dòng import của file nguồn là đủ).
