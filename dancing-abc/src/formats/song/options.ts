// What a song video can be told besides its choreography: other scene styles per kind of shot, the backdrop, and what
// shows on top (word card, letter strip, lyric line). Plain TypeScript, read by the video, the command line and the app's
// page (through cli.ts). Every option is absent by default, and an absent option leaves the video exactly as before.
import type { PlaceMark, TimeOfDay } from "../../kit/places.ts";
import { SHARED_PLACES } from "../../kit/scenery/places.ts";
import { CHOREOS, type Choreo, type ShotKind } from "./choreo.ts";
import type { SongLine } from "./types.ts";

export const KINDS: ShotKind[] = ["intro", "recite", "letter", "group", "finale"];

/** a scene style as the app's page offers it: its name in scenes/registry.ts, its name and one line in plain words */
export type StyleInfo = { id: string; label: string; hint: string };

/** every style of scenes/registry.ts, by kind of shot (a style missing here is not offered on the page) */
export const STYLES: Record<ShotKind, StyleInfo[]> = {
  intro: [
    { id: "title", label: "Tên bộ chữ", hint: "Tên bộ chữ hiện ra, ba nhân vật nhảy ra chào." },
    { id: "countdown", label: "Đếm ngược", hint: "Màn hình đếm 3-2-1 rồi \"GO!\"." },
    { id: "curtain", label: "Kéo màn", hint: "Tấm màn đỏ kéo ra, ba nhân vật nhảy ra chào." },
    { id: "runBy", label: "Chữ chạy qua", hint: "Một hàng chữ chạy ngang màn hình, tên bộ chữ hiện ra." },
    { id: "sunrise", label: "Mặt trời mọc", hint: "Mặt trời mọc sau đồi, ba nhân vật lần lượt hiện lên, tên bộ chữ hiện ra." },
    { id: "giftBox", label: "Hộp quà", hint: "Hộp quà to rung lắc rồi mở nắp, ba nhân vật nhảy ra, tên bộ chữ hiện ra." },
  ],
  recite: [
    { id: "rows", label: "Xếp hàng", hint: "Hát tới tên chữ nào, chữ đó đáp xuống đứng vào hàng." },
    { id: "train", label: "Đoàn tàu", hint: "Mỗi toa tàu chở một chữ. Hát tới tên chữ nào, chữ đó nhảy lên." },
    { id: "boxes", label: "Bật từng hộp", hint: "Một hàng hộp quà. Hát tới tên chữ nào, chữ đó bật ra khỏi hộp." },
    { id: "rainbow", label: "Cầu vồng", hint: "Hát tới tên chữ nào, chữ đó đáp xuống đứng trên cầu vồng." },
    { id: "stairs", label: "Cầu thang", hint: "Hát tới tên chữ nào, chữ đó đáp lên một bậc, cả hàng leo dần lên cao." },
    { id: "bubbles", label: "Bong bóng", hint: "Mỗi chữ bay lên trong một bong bóng xà phòng, hát tới tên thì bóng nổ và chữ đáp xuống hàng." },
    { id: "piano", label: "Đàn piano", hint: "Một hàng phím đàn to. Hát tới tên chữ nào, phím đó sáng lên và chữ đó nhảy lên đứng." },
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
  ],
  finale: [
    { id: "party", label: "Tiệc cuối", hint: "Cả 26 chữ cùng ra, pháo giấy rơi, rồi lời chào tạm biệt." },
    { id: "fireworks", label: "Pháo hoa", hint: "Cả 26 chữ ngắm pháo hoa, rồi lời chào tạm biệt." },
    { id: "zoomParty", label: "Nhảy rồi lao đi", hint: "Cả nhóm nhảy, chào, rồi cùng chạy khỏi màn hình." },
    { id: "groups", label: "Chào từng nhóm", hint: "26 chữ ra từng hàng một, vẫy tay chào, rồi lời chào tạm biệt." },
    { id: "liftoff", label: "Bay lên trời", hint: "Mỗi chữ cầm một quả bóng bay rồi bay lên trời, còn lại lời chào tạm biệt." },
    { id: "bus", label: "Xe buýt", hint: "Xe buýt hai tầng chở cả 26 chữ chạy vào, các chữ vẫy chào, rồi xe chạy đi." },
    { id: "stageBow", label: "Cúi chào", hint: "Cả 26 chữ đứng trên sân khấu cúi chào hai lần, màn khép lại, hiện lời chào." },
  ],
};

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
};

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
  for (const [kind, names] of Object.entries(o.scenes ?? {})) {
    const known = Object.hasOwn(STYLES, kind) ? STYLES[kind as ShotKind] : undefined;
    if (!known || !Array.isArray(names) || !names?.length || names.some((n) => !known.some((s) => s.id === n))) out.push(`kiểu cảnh cho "${kind}" không đúng`);
  }
  if (o.place !== undefined && o.place !== PLAIN && !PLACES.some((p) => p.id === o.place) && !SHARED_PLACES.some((p) => p.id === o.place))
    out.push(`không có nơi "${o.place}". Đang có: ${[PLAIN, ...SHARED_PLACES.map((p) => p.id), ...PLACES.map((p) => p.id)].join(", ")}`);
  if (o.moves !== undefined && !MOVES.some((m) => m.id === o.moves)) out.push(`không có cách động tác "${o.moves}". Đang có: ${MOVES.map((m) => m.id).join(", ")}`);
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
