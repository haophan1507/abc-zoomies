// What a song video can be told besides its choreography: other scene styles per kind of shot, the backdrop, and what
// shows on top (word card, letter strip, lyric line). Plain TypeScript, read by the video, the command line and the app's
// page (through cli.ts). Every option is absent by default, and an absent option leaves the video exactly as before.
import type { PlaceMark, TimeOfDay } from "../../kit/places.ts";
import { CHOREOS, type Choreo, type ShotKind } from "./choreo.ts";

export const KINDS: ShotKind[] = ["intro", "recite", "letter", "group", "finale"];

/** a scene style as the app's page offers it: its name in scenes/registry.ts, its name and one line in plain words */
export type StyleInfo = { id: string; label: string; hint: string };

/** every style of scenes/registry.ts, by kind of shot (a style missing here is not offered on the page) */
export const STYLES: Record<ShotKind, StyleInfo[]> = {
  intro: [
    { id: "title", label: "Tên bộ chữ", hint: "Tên bộ chữ hiện ra từng chữ một, ba nhân vật nhảy ra chào." },
    { id: "countdown", label: "Đếm ngược", hint: "Ba nhân vật đứng ở vạch xuất phát, màn hình đếm 3-2-1 rồi \"GO!\"." },
    { id: "curtain", label: "Kéo màn", hint: "Video mở đầu bằng tấm màn đỏ có tên bộ chữ; màn kéo sang hai bên, ba nhân vật nhảy ra chào." },
    { id: "runBy", label: "Chữ chạy qua", hint: "Một hàng chữ A, B, C… chạy ngang qua màn hình trong khi tên bộ chữ hiện ra từng chữ." },
  ],
  recite: [
    { id: "rows", label: "Xếp hàng", hint: "Các chữ lần lượt đáp xuống thành hàng, đúng lúc tên từng chữ được hát." },
    { id: "train", label: "Đoàn tàu", hint: "Đoàn tàu chạy vào, mỗi toa ghi một chữ; hát tới tên chữ nào, chữ đó nhảy lên khỏi toa. Hát xong tàu chạy đi." },
    { id: "boxes", label: "Bật từng hộp", hint: "Một hàng hộp quà đóng nắp; hát tới tên chữ nào, nắp hộp đó bật ra và chữ nhảy lên đứng trên hộp." },
    { id: "rainbow", label: "Cầu vồng", hint: "Cầu vồng vẽ dần lên trời; hát tới tên chữ nào, chữ đó đáp xuống đứng trên cầu vồng, từ trái sang phải." },
  ],
  letter: [
    { id: "drop", label: "Rơi xuống", hint: "Chữ rơi từ trên xuống, đứng cạnh hình minh hoạ của từ." },
    { id: "slide", label: "Chạy ngang", hint: "Chữ chạy vào từ bên trái, hát xong thì chạy ra bên phải." },
    { id: "pop", label: "Bật ra", hint: "Chữ bật ra giữa một chùm sao lấp lánh." },
    { id: "balloon", label: "Bóng bay", hint: "Chữ treo dưới quả bóng bay, bay vào rồi đáp xuống; hát xong bóng kéo chữ bay đi." },
    { id: "actDrop", label: "Chữ to: rơi xuống", hint: "Chữ hiện to giữa màn hình, rơi xuống rồi làm động tác theo lời hát." },
    { id: "actRun", label: "Chữ to: chạy vào", hint: "Chữ hiện to giữa màn hình, chạy vào rồi làm động tác theo lời hát." },
    { id: "actPop", label: "Chữ to: bật ra", hint: "Chữ hiện to giữa màn hình, bật ra rồi làm động tác theo lời hát." },
    { id: "door", label: "Cửa mở", hint: "Một cánh cửa màu của chữ mở ra, chữ bước ra nhảy; hát xong chữ quay vào và cửa đóng lại." },
    { id: "chute", label: "Cầu tuột", hint: "Chữ trượt cầu tuột từ xa xuống, càng xuống càng to, đáp xuống cạnh hình minh hoạ." },
    { id: "far", label: "Từ xa chạy tới", hint: "Chữ là một chấm nhỏ ở xa, chạy lại gần to dần; hát xong chạy ngược về xa rồi biến mất." },
  ],
  group: [
    { id: "row", label: "Xếp hàng", hint: "Các chữ vừa hát rơi xuống đứng thành một hàng rồi cùng nhảy." },
    { id: "wave", label: "Lượn sóng", hint: "Cả hàng chữ chạy vào, rồi lần lượt nhún lên như làn sóng từ trái sang phải." },
    { id: "circle", label: "Vòng tròn", hint: "Các chữ đứng thành vòng, xoay chậm, chữ đi qua phía trước thì nhảy lên." },
    { id: "parade", label: "Diễu hành", hint: "Các chữ bước theo nhịp, đi ngang qua màn hình." },
    { id: "zoomChorus", label: "Lao ngang", hint: "Các chữ sắp tới lao ngang màn hình, ba chữ đầu hiện to, rồi cả hàng chạy vào chào và chạy đi." },
    { id: "ferris", label: "Đu quay", hint: "Các chữ ngồi trên vòng đu quay quay chậm; chữ nào xuống tới dưới cùng thì vẫy tay nhảy lên." },
    { id: "jumpRope", label: "Nhảy dây", hint: "Các chữ đứng thành hàng, sợi dây dài quay quanh, cả hàng cùng nhảy qua dây mỗi nhịp." },
  ],
  finale: [
    { id: "party", label: "Tiệc cuối", hint: "Cả 26 chữ cùng ra, pháo giấy rơi, rồi lời chào tạm biệt." },
    { id: "fireworks", label: "Pháo hoa", hint: "Cả 26 chữ ngắm pháo hoa nổ theo nhịp, rồi lời chào." },
    { id: "zoomParty", label: "Nhảy rồi lao đi", hint: "Cả nhóm nhảy, làm sóng, chào, rồi cùng lao ra khỏi màn hình." },
    { id: "groups", label: "Chào từng nhóm", hint: "Cả 26 chữ ra từng hàng một, mỗi hàng vừa đứng xuống là cùng vẫy tay chào, rồi cả nhóm nhảy và lời chào." },
    { id: "liftoff", label: "Bay lên trời", hint: "Cả 26 chữ nhảy, rồi mỗi chữ cầm một quả bóng bay bay lên trời, chỉ còn lời chào." },
  ],
};

/** the places the backdrop of a set may draw (the song map's `places`; only sets with a places.ts draw them) */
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
  { id: "night", label: "Ban đêm" },
];
/** a time of day with no place named anywhere needs one to be seen: this one */
const TIME_PLACE = "park";

/**
 * The song's options of a video. choreo = choreography id (choreo.ts); scenes = styles that replace the choreography's for
 * some kinds of shot; place, time = the backdrop instead of the song map's places; wordCard/strip false = hide the word
 * card / the letter strip; lyric = show the line being sung at the bottom.
 */
export type SongOptions = {
  choreo: string;
  scenes?: Partial<Record<ShotKind, string[]>>;
  place?: string;
  time?: TimeOfDay;
  wordCard?: boolean;
  strip?: boolean;
  lyric?: boolean;
};

/** "intro:countdown,letter:drop+balloon" -> the styles per kind, or the mistake in words */
export const parseScenes = (text: string): { scenes: Partial<Record<ShotKind, string[]>> } | { problem: string } => {
  const scenes: Partial<Record<ShotKind, string[]>> = {};
  for (const part of text.split(",").filter(Boolean)) {
    const [kind, list = ""] = part.split(":");
    const known = STYLES[kind as ShotKind];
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
    const known = STYLES[kind as ShotKind];
    if (!known || !names?.length || names.some((n) => !known.some((s) => s.id === n))) out.push(`kiểu cảnh cho "${kind}" không đúng`);
  }
  if (o.place !== undefined && o.place !== PLAIN && !PLACES.some((p) => p.id === o.place)) out.push(`không có nơi "${o.place}". Đang có: ${[PLAIN, ...PLACES.map((p) => p.id)].join(", ")}`);
  if (o.time !== undefined && !TIMES.some((t) => t.id === o.time)) out.push(`không có buổi "${o.time}". Đang có: ${TIMES.map((t) => t.id).join(", ")}`);
  return out;
};

/** the choreography with the styles the options choose instead of its own */
export const withScenes = (choreo: Choreo, scenes: SongOptions["scenes"]): Choreo => (scenes ? { ...choreo, ...scenes } : choreo);

/**
 * The places of a video: the song map's, unless the options name a place (plain = none) or a time of day
 * (then every place at that time; a song without places goes to the park, where a time of day shows).
 */
export const placesOf = (marks: PlaceMark[] | undefined, place: string | undefined, time: TimeOfDay | undefined): PlaceMark[] | undefined => {
  if (place === PLAIN) return undefined;
  if (place) return [{ at: 0, place, time: time ?? marks?.[0]?.time ?? "day" }];
  if (!time) return marks;
  return marks?.length ? marks.map((m) => ({ ...m, time })) : [{ at: 0, place: TIME_PLACE, time }];
};
