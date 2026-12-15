// What a song video can be told besides its choreography: other scene styles per kind of shot, the backdrop, and what
// shows on top (word card, letter strip, lyric line). Plain TypeScript, read by the video, the command line and the app's
// page (through cli.ts). Every option is absent by default, and an absent option leaves the video exactly as before.
import type { PlaceMark, TimeOfDay } from "../../kit/places.ts";
import { isSharedPlace, SHARED_PLACES } from "../../kit/scenery/places.ts";
import { CHOREOS, type Choreo, type ShotKind } from "./choreo.ts";
import type { SongLine } from "./types.ts";

export const KINDS: ShotKind[] = ["intro", "recite", "letter", "group", "finale"];

/** a scene style as the app's page offers it: its name in scenes/registry.ts, its name and one line in plain words */
export type StyleInfo = { id: string; label: string; hint: string };

/** every style of scenes/registry.ts, by kind of shot */
const EVERY_STYLE: Record<ShotKind, StyleInfo[]> = {
  intro: [
    { id: "title", label: "Tên bộ chữ", hint: "Tên bộ chữ hiện ra, ba nhân vật nhảy ra chào." },
    { id: "countdown", label: "Đếm ngược", hint: "Màn hình đếm 3-2-1 rồi \"GO!\"." },
    { id: "curtain", label: "Kéo màn", hint: "Tấm màn đỏ kéo ra, ba nhân vật nhảy ra chào." },
    { id: "runBy", label: "Chữ chạy qua", hint: "Một hàng chữ chạy ngang màn hình, tên bộ chữ hiện ra." },
    { id: "sunrise", label: "Mặt trời mọc", hint: "Mặt trời mọc sau đồi, ba nhân vật lần lượt hiện lên, tên bộ chữ hiện ra." },
    { id: "giftBox", label: "Hộp quà", hint: "Hộp quà to rung lắc rồi mở nắp, ba nhân vật nhảy ra, tên bộ chữ hiện ra." },
    { id: "balloons", label: "Chùm bóng bay", hint: "Chùm bóng bay hạ ba nhân vật xuống, tên bộ chữ hiện ra." },
    { id: "book", label: "Sách mở", hint: "Cuốn sách to lật trang, ba nhân vật bật lên như sách nổi, tên bộ chữ hiện ra." },
    { id: "train", label: "Tàu vào ga", hint: "Tàu hoả chạy vào rồi dừng lại, ba nhân vật bước xuống, tên bộ chữ hiện ra." },
    { id: "rocket", label: "Tên lửa đáp", hint: "Tên lửa hạ xuống, cửa mở, ba nhân vật nhảy ra, tên bộ chữ hiện ra." },
    { id: "egg", label: "Trứng nở", hint: "Ba quả trứng rung rồi nứt, mỗi quả một nhân vật chui ra, tên bộ chữ hiện ra." },
    { id: "rainbow", label: "Vẽ cầu vồng", hint: "Cầu vồng vẽ ngang trời, ba nhân vật trượt xuống, tên bộ chữ hiện ra." },
    { id: "knock", label: "Gõ cửa", hint: "Tiếng gõ làm cánh cửa rung, cửa mở, ba nhân vật ùa ra, tên bộ chữ hiện ra." },
    { id: "bubbles", label: "Bong bóng nổ", hint: "Ba bong bóng to bay lên rồi nổ, mỗi bóng một nhân vật, tên bộ chữ hiện ra." },
    { id: "magicHat", label: "Mũ ảo thuật", hint: "Đũa thần gõ vào mũ, ba nhân vật nhảy ra khỏi mũ, tên bộ chữ hiện ra." },
    { id: "hotAir", label: "Khinh khí cầu", hint: "Khinh khí cầu hạ xuống, ba nhân vật vẫy chào từ giỏ rồi nhảy ra, tên bộ chữ hiện ra." },
    { id: "chalk", label: "Bảng phấn", hint: "Tên bộ chữ được viết bằng phấn lên bảng, ba nhân vật ló lên từ mép bảng." },
    { id: "blocks", label: "Xếp khối gỗ", hint: "Các khối gỗ rơi xuống xếp thành tên bộ chữ, ba nhân vật nhảy ra chào." },
    { id: "lights", label: "Bật đèn", hint: "Màn hình tối, đèn bật từng ngọn, ba nhân vật hiện ra, tên bộ chữ hiện ra." },
    { id: "flowers", label: "Hoa nở", hint: "Ba bông hoa to nở, mỗi bông một nhân vật, tên bộ chữ hiện ra." },
  ],
  recite: [
    { id: "rows", label: "Xếp hàng", hint: "Hát tới tên chữ nào, chữ đó đáp xuống đứng vào hàng." },
    { id: "train", label: "Đoàn tàu", hint: "Mỗi toa tàu chở một chữ. Hát tới tên chữ nào, chữ đó nhảy lên." },
    { id: "boxes", label: "Bật từng hộp", hint: "Một hàng hộp quà. Hát tới tên chữ nào, chữ đó bật ra khỏi hộp." },
    { id: "rainbow", label: "Cầu vồng", hint: "Hát tới tên chữ nào, chữ đó đáp xuống đứng trên cầu vồng." },
    { id: "stairs", label: "Cầu thang", hint: "Hát tới tên chữ nào, chữ đó đáp lên một bậc, cả hàng leo dần lên cao." },
    { id: "bubbles", label: "Bong bóng", hint: "Mỗi chữ bay lên trong một bong bóng xà phòng, hát tới tên thì bóng nổ và chữ đáp xuống hàng." },
    { id: "piano", label: "Đàn piano", hint: "Một hàng phím đàn to. Hát tới tên chữ nào, phím đó sáng lên và chữ đó nhảy lên đứng." },
    { id: "clothesline", label: "Dây phơi", hint: "Một sợi dây phơi. Hát tới tên chữ nào, chữ đó được kẹp lên dây." },
    { id: "balloons", label: "Bóng bay", hint: "Mỗi chữ cầm một quả bóng bay. Hát tới tên chữ nào, bóng kéo chữ đó nhấc lên." },
    { id: "flowers", label: "Hàng hoa", hint: "Một hàng nụ hoa. Hát tới tên chữ nào, nụ đó nở ra chữ." },
    { id: "windows", label: "Cửa sổ", hint: "Ngôi nhà nhiều cửa sổ. Hát tới tên chữ nào, cửa đó mở và chữ ló ra." },
    { id: "stars", label: "Sao trời", hint: "Hát tới tên chữ nào, một ngôi sao sáng lên thành chữ đó." },
    { id: "lilyPads", label: "Lá sen", hint: "Một hàng lá sen trên mặt nước. Hát tới tên chữ nào, chữ đó nhảy lên lá của nó." },
    { id: "eggs", label: "Trứng nở", hint: "Một hàng trứng. Hát tới tên chữ nào, trứng đó nứt và chữ chui ra." },
    { id: "conveyor", label: "Băng chuyền", hint: "Băng chuyền chạy. Hát tới tên chữ nào, chữ đó được đưa ra trên băng chuyền." },
    { id: "clouds", label: "Đám mây", hint: "Mỗi chữ ngồi trên một đám mây. Hát tới tên chữ nào, chữ đó hiện ra và mây nhún." },
    { id: "drums", label: "Hàng trống", hint: "Một hàng trống. Hát tới tên chữ nào, chữ đó nảy lên trên mặt trống." },
    { id: "boats", label: "Thuyền giấy", hint: "Mỗi chữ một thuyền giấy trôi trên sóng. Hát tới tên chữ nào, chữ đó nhảy lên thuyền." },
    { id: "lanterns", label: "Đèn lồng", hint: "Một hàng đèn lồng. Hát tới tên chữ nào, đèn đó sáng lên và hiện chữ." },
    { id: "cards", label: "Lật thẻ", hint: "Một hàng thẻ úp. Hát tới tên chữ nào, thẻ đó lật ngửa ra chữ." },
  ],
  letter: [
    { id: "drop", label: "Rơi xuống", hint: "Chữ rơi từ trên xuống, đứng cạnh hình." },
    { id: "slide", label: "Chạy ngang", hint: "Chữ chạy vào từ bên trái, hát xong chạy ra bên phải." },
    { id: "pop", label: "Bật ra", hint: "Chữ bật ra giữa chùm sao lấp lánh." },
    { id: "balloon", label: "Bóng bay", hint: "Chữ bay vào bằng bóng bay, hát xong bóng kéo chữ bay đi." },
    { id: "actDrop", label: "Chữ to: rơi xuống", hint: "Chữ hiện thật to, rơi xuống rồi diễn theo lời hát." },
    { id: "actRun", label: "Chữ to: chạy vào", hint: "Chữ hiện thật to, chạy vào rồi diễn theo lời hát." },
    { id: "actPop", label: "Chữ to: bật ra", hint: "Chữ hiện thật to, bật ra rồi diễn theo lời hát." },
    { id: "door", label: "Cửa mở", hint: "Cánh cửa mở ra, chữ bước ra nhảy. Hát xong chữ đi vào, cửa đóng lại." },
    { id: "chute", label: "Cầu tuột", hint: "Chữ trượt cầu tuột xuống, đứng cạnh hình." },
    { id: "far", label: "Từ xa chạy tới", hint: "Chữ từ xa chạy lại gần, to dần. Hát xong chạy về xa." },
    { id: "spotlight", label: "Đèn sân khấu", hint: "Sân khấu hơi tối, đèn rọi theo chữ đi vào đứng cạnh hình." },
    { id: "rocket", label: "Tên lửa", hint: "Chữ bay vào bằng tên lửa nhỏ, hát xong bay đi." },
    { id: "umbrella", label: "Dù bay", hint: "Chữ cầm dù bay xuống, đáp cạnh hình." },
    { id: "car", label: "Lái xe", hint: "Chữ lái ô tô nhỏ vào, đứng cạnh hình. Hát xong lái đi." },
    { id: "spring", label: "Lò xo", hint: "Chữ bật lên từ hộp lò xo, đứng cạnh hình." },
    { id: "cloud", label: "Cưỡi mây", hint: "Đám mây chở chữ hạ xuống cạnh hình. Hát xong mây chở chữ bay đi." },
    { id: "skate", label: "Ván trượt", hint: "Chữ trượt ván vào, phanh lại cạnh hình. Hát xong trượt đi." },
    { id: "boat", label: "Chèo thuyền", hint: "Chữ ngồi thuyền trôi vào, đứng cạnh hình. Hát xong thuyền trôi đi." },
    { id: "frame", label: "Khung tranh", hint: "Chữ bước ra từ khung tranh. Hát xong chữ bước vào lại." },
    { id: "swing", label: "Xích đu", hint: "Chữ đu xích đu vào rồi nhảy xuống đứng cạnh hình." },
  ],
  group: [
    { id: "row", label: "Xếp hàng", hint: "Các chữ vừa hát đứng thành một hàng rồi cùng nhảy." },
    { id: "wave", label: "Lượn sóng", hint: "Cả hàng chữ lần lượt nhún lên như làn sóng." },
    { id: "circle", label: "Vòng tròn", hint: "Các chữ đứng thành vòng tròn và xoay chậm." },
    { id: "parade", label: "Diễu hành", hint: "Các chữ nối đuôi nhau đi ngang màn hình." },
    { id: "zoomChorus", label: "Lao ngang", hint: "Các chữ sắp được hát chạy ngang màn hình, rồi cả hàng ra chào." },
    { id: "ferris", label: "Đu quay", hint: "Các chữ ngồi trên vòng đu quay quay chậm." },
    { id: "jumpRope", label: "Nhảy dây", hint: "Các chữ đứng thành hàng, cùng nhảy dây theo nhịp." },
    { id: "seesaw", label: "Bập bênh", hint: "Các chữ ngồi trên vài chiếc bập bênh, lên xuống theo nhịp." },
    { id: "conga", label: "Rồng rắn", hint: "Các chữ nối thành một hàng dài uốn lượn ngang màn hình." },
    { id: "hideSeek", label: "Trốn tìm", hint: "Các chữ lần lượt thò đầu ra sau bụi cây, rồi cùng nhảy ra." },
    { id: "pyramid", label: "Xếp tháp", hint: "Các chữ xếp thành tầng như kim tự tháp rồi cùng nhún." },
    { id: "carousel", label: "Ngựa gỗ quay", hint: "Các chữ cưỡi vòng ngựa gỗ quay chậm, lên xuống theo nhịp." },
    { id: "coaster", label: "Tàu lượn", hint: "Các chữ ngồi toa tàu lượn chạy lên xuống dốc." },
    { id: "trampoline", label: "Nhảy bạt", hint: "Các chữ thay nhau nảy trên tấm bạt nhún." },
    { id: "band", label: "Ban nhạc", hint: "Các chữ đứng trên bục như ban nhạc, nốt nhạc bay lên." },
    { id: "tugOfWar", label: "Kéo co", hint: "Hai nhóm chữ kéo co, kéo qua kéo lại theo nhịp." },
    { id: "kites", label: "Thả diều", hint: "Mỗi chữ thả một con diều bay lượn trên trời." },
    { id: "disco", label: "Sàn nhảy", hint: "Các ô sàn đổi màu theo nhịp, các chữ nhảy trên sàn." },
    { id: "rowBoat", label: "Chèo thuyền", hint: "Cả nhóm ngồi một chiếc thuyền dài, chèo theo nhịp." },
    { id: "swings", label: "Hàng xích đu", hint: "Các chữ ngồi một hàng xích đu, đu so le nhau." },
  ],
  finale: [
    { id: "party", label: "Tiệc cuối", hint: "Cả 26 chữ cùng ra, pháo giấy rơi, rồi lời chào tạm biệt." },
    { id: "fireworks", label: "Pháo hoa", hint: "Cả 26 chữ ngắm pháo hoa, rồi lời chào tạm biệt." },
    { id: "zoomParty", label: "Nhảy rồi lao đi", hint: "Cả nhóm nhảy, chào, rồi cùng chạy khỏi màn hình." },
    { id: "groups", label: "Chào từng nhóm", hint: "26 chữ ra từng hàng một, vẫy tay chào, rồi lời chào tạm biệt." },
    { id: "liftoff", label: "Bay lên trời", hint: "Mỗi chữ cầm một quả bóng bay rồi bay lên trời, còn lại lời chào tạm biệt." },
    { id: "bus", label: "Xe buýt", hint: "Xe buýt hai tầng chở cả 26 chữ chạy vào, các chữ vẫy chào, rồi xe chạy đi." },
    { id: "stageBow", label: "Cúi chào", hint: "Cả 26 chữ đứng trên sân khấu cúi chào hai lần, màn khép lại, hiện lời chào." },
    { id: "train", label: "Tàu hoả", hint: "Đoàn tàu chở cả 26 chữ chạy vào, các chữ vẫy chào, lời chào tạm biệt, rồi tàu chạy đi." },
    { id: "cake", label: "Bánh sinh nhật", hint: "Cả 26 chữ quanh chiếc bánh to, nến tắt, pháo giấy rơi, rồi lời chào tạm biệt." },
    { id: "photo", label: "Chụp ảnh", hint: "Cả 26 chữ xếp hàng, đèn chớp, cả nhóm thành một tấm ảnh, rồi lời chào tạm biệt." },
    { id: "goodnight", label: "Chúc ngủ ngon", hint: "Trăng lên, cả 26 chữ ngáp rồi ngủ, hiện lời chào tạm biệt." },
    { id: "rocket", label: "Tên lửa", hint: "Cả 26 chữ lên một tên lửa to rồi bay đi, còn lại lời chào tạm biệt." },
    { id: "hotAir", label: "Khinh khí cầu", hint: "Các khinh khí cầu chở 26 chữ bay lên trời, còn lại lời chào tạm biệt." },
    { id: "ship", label: "Tàu ra khơi", hint: "Con tàu chở cả 26 chữ rời bến, các chữ vẫy chào, rồi lời chào tạm biệt." },
    { id: "rainbow", label: "Cầu vồng", hint: "Cả 26 chữ đứng trên cầu vồng vẫy chào, rồi lời chào tạm biệt." },
    { id: "starShower", label: "Mưa sao", hint: "Cả 26 chữ nhảy rồi hoá thành sao bay lên trời, còn lại lời chào tạm biệt." },
    { id: "marching", label: "Kèn trống", hint: "Cả 26 chữ diễu hành kèn trống ra khỏi màn hình, còn lại lời chào tạm biệt." },
    { id: "trophy", label: "Trao cúp", hint: "Cả 26 chữ quanh bục có cúp vàng, pháo giấy rơi, rồi lời chào tạm biệt." },
    { id: "bubbles", label: "Bong bóng", hint: "Bong bóng bay khắp nơi, cả 26 chữ nhảy lên chạm bóng, rồi lời chào tạm biệt." },
    { id: "lanterns", label: "Thả đèn trời", hint: "Mỗi chữ thả một chiếc đèn lồng bay lên trời, rồi lời chào tạm biệt." },
  ],
};

/** styles registered but not offered yet (none now; a style still being drawn or put right goes here) */
const NOT_READY: Partial<Record<ShotKind, string[]>> = {};
/** the styles a video can be given, by kind of shot (a style missing here is not offered on the page) */
export const STYLES = Object.fromEntries(KINDS.map((k) => [k, EVERY_STYLE[k].filter((st) => !NOT_READY[k]?.includes(st.id))])) as Record<ShotKind, StyleInfo[]>;

/** the Zoomies' own places (the song map's `places`; only sets with a places.ts draw them, other sets keep their backdrop) */
export const PLACES: { id: string; label: string }[] = [
  { id: "park", label: "Công viên" },
  { id: "jungle", label: "Rừng" },
  { id: "road", label: "Phố" },
  { id: "stars", label: "Đồi sao" },
  { id: "party", label: "Bữa tiệc" },
];
/** `--place plain`: no place at all, the set's own backdrop, even where the song map names places */
export const PLAIN = "plain";
export const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: "day", label: "Ban ngày" },
  { id: "sunset", label: "Hoàng hôn" },
  { id: "night", label: "Ban đêm" },
];
/** the places every set can stand in (kit/scenery): any set draws them instead of its own backdrop */
export { SHARED_PLACES };
/** a time of day with no place named anywhere needs one to be seen: this one */
const TIME_PLACE = "park";

/** "Động tác của chữ": absent = as the song and the set say (today's videos); auto = every letter line gets a move */
export const MOVES: { id: "auto"; label: string; hint: string }[] = [
  { id: "auto", label: "Tự thêm cho mọi chữ", hint: "Hát tới chữ nào, chữ đó cũng làm một động tác: nhảy, xoay, gật gù…" },
];

/**
 * The song's options of a video. choreo = choreography id (choreo.ts); scenes = styles that replace the choreography's for
 * some kinds of shot; place, time = the backdrop instead of the song map's places; wordCard/strip false = hide the word
 * card / the letter strip; lyric = show the line being sung at the bottom; mix = what a video of the mixed set mixes.
 */
export type SongOptions = {
  choreo: string;
  scenes?: Partial<Record<ShotKind, string[]>>;
  place?: string;
  time?: TimeOfDay;
  wordCard?: boolean;
  strip?: boolean;
  lyric?: boolean;
  /** the mixed set (set "mix", src/sets/mixed.ts): the sets it takes letters from and the seed of how they share them */
  mix?: { sets: string[]; seed: number };
  /** "auto": a letter line with no move of its own gets one (kit/acts/autoMove.ts), in every letter scene */
  moves?: "auto";
  /** move on to the next place at each part the whole group sings (off when absent) */
  cycle?: boolean;
  /** the set of word pictures ("2", "3"; absent = set 1): kit/wordKey.ts */
  pictures?: string;
};

/** the sets of word pictures a video can ask for; the first is the one a video without the option shows */
export const PICTURES = [
  { id: "1", label: "Bộ 1" },
  { id: "2", label: "Bộ 2" },
  { id: "3", label: "Bộ 3" },
];

/** "intro:countdown,letter:drop+balloon" -> the styles per kind, or the mistake in words */
export const parseScenes = (text: string): { scenes: Partial<Record<ShotKind, string[]>> } | { problem: string } => {
  const scenes: Partial<Record<ShotKind, string[]>> = {};
  for (const part of text.split(",").filter(Boolean)) {
    const [kind, list = ""] = part.split(":");
    const known = Object.hasOwn(STYLES, kind) ? STYLES[kind as ShotKind] : undefined;
    if (!known) return { problem: `kiểu cảnh "${part}": không có loại câu "${kind}". Đang có: ${KINDS.join(", ")}` };
    const names = list.split("+").filter(Boolean);
    const bad = names.filter((n) => !known.some((s) => s.id === n));
    if (!names.length || bad.length) return { problem: `kiểu cảnh "${part}": loại "${kind}" có ${known.map((s) => s.id).join(", ")}` };
    scenes[kind as ShotKind] = [...new Set(names)];
  }
  return { scenes };
};

/** what is wrong with the options a video was given, in words; empty = fine */
export const optionProblems = (o: Partial<SongOptions>): string[] => {
  const out: string[] = [];
  if (o.choreo !== undefined && !CHOREOS[o.choreo]) out.push(`không có bộ biên đạo "${o.choreo}". Đang có: ${Object.keys(CHOREOS).join(", ")}`);
  // a style or place that is drawn but not offered yet is still a valid choice by name
  for (const [kind, names] of Object.entries(o.scenes ?? {})) {
    const known = Object.hasOwn(EVERY_STYLE, kind) ? EVERY_STYLE[kind as ShotKind] : undefined;
    if (!known || !Array.isArray(names) || !names?.length || names.some((n) => !known.some((s) => s.id === n))) out.push(`kiểu cảnh cho "${kind}" không đúng`);
  }
  if (o.place !== undefined && o.place !== PLAIN && !PLACES.some((p) => p.id === o.place) && !isSharedPlace(o.place))
    out.push(`không có nơi "${o.place}". Đang có: ${[PLAIN, ...SHARED_PLACES.map((p) => p.id), ...PLACES.map((p) => p.id)].join(", ")}`);
  if (o.moves !== undefined && !MOVES.some((m) => m.id === o.moves)) out.push(`không có cách động tác "${o.moves}". Đang có: ${MOVES.map((m) => m.id).join(", ")}`);
  if (o.pictures !== undefined && !PICTURES.some((p) => p.id === o.pictures)) out.push(`không có bộ hình "${o.pictures}". Đang có: ${PICTURES.map((p) => p.id).join(", ")}`);
  if (o.time !== undefined && !TIMES.some((t) => t.id === o.time)) out.push(`không có buổi "${o.time}". Đang có: ${TIMES.map((t) => t.id).join(", ")}`);
  return out;
};

/** the choreography with the styles the options choose instead of its own */
export const withScenes = (choreo: Choreo, scenes: SongOptions["scenes"]): Choreo => (scenes ? { ...choreo, ...scenes } : choreo);

/** the time of day of the second pass of a song sung twice (import/loop.ts SECOND) */
const SECOND_TIME: TimeOfDay = "night";

/**
 * The places of a video: the song map's, unless the options name a place (plain = none) or a time of day
 * (then every place at that time; a song without places goes to the park, where a time of day shows).
 */
export const placesOf = (marks: PlaceMark[] | undefined, place: string | undefined, time: TimeOfDay | undefined, secondAt?: number): PlaceMark[] | undefined => {
  if (place === PLAIN) return undefined;
  if (place) {
    const first = time ?? marks?.[0]?.time ?? "day";
    // a song sung twice goes on at night in its second pass, unless the video chose its time of day
    return [{ at: 0, place, time: first }, ...(secondAt !== undefined && !time && first !== SECOND_TIME ? [{ at: secondAt, place, time: SECOND_TIME }] : [])];
  }
  if (!time) return marks;
  return marks?.length ? marks.map((m) => ({ ...m, time })) : [{ at: 0, place: TIME_PLACE, time }];
};

/**
 * "Đổi nơi theo đoạn": the video starts at `place` (the first shared place when none) and moves on to the next place of
 * the same list (the shared places, or the Zoomies' own when `place` is one of those) each time a part sung by the whole
 * group begins (a run of group lines; one that starts the song stays at the first place). All at `time` (day when none).
 */
export const cyclePlaces = (lines: SongLine[], place: string | undefined, time: TimeOfDay | undefined, secondAt?: number): PlaceMark[] => {
  const list: string[] = PLACES.some((p) => p.id === place) ? PLACES.map((p) => p.id) : SHARED_PLACES.map((p) => p.id);
  let i = Math.max(0, list.indexOf(place ?? ""));
  const night = (at: number): TimeOfDay => time ?? (secondAt !== undefined && at >= secondAt ? SECOND_TIME : "day");
  const marks: PlaceMark[] = [{ at: 0, place: list[i], time: night(0) }];
  let inGroup = false;
  for (const l of [...lines].sort((a, b) => a.start - b.start)) {
    const group = l.kind === "group";
    if (group && !inGroup && l.start > 0) {
      i = (i + 1) % list.length;
      marks.push({ at: l.start, place: list[i], time: night(l.start) });
    }
    inGroup = group;
  }
  // the second pass opens at night where it starts, in the place the video is in by then
  if (secondAt !== undefined && !time && !marks.some((m) => m.at === secondAt)) {
    const before = [...marks].reverse().find((m) => m.at < secondAt);
    if (before) marks.push({ at: secondAt, place: before.place, time: SECOND_TIME });
    marks.sort((a, b) => a.at - b.at);
  }
  return marks;
};
