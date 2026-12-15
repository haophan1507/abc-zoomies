// Choreographies: which scene styles a video may use for each kind of shot.
// Adding a style = one scene file + one entry in scenes/registry.ts + its name in a choreography here.
export type ShotKind = "intro" | "recite" | "letter" | "group" | "finale";
/** groupIds: who a group line puts on stage: the letters just sung (default) or the ones coming up. groupMax: at most this many (default 9). */
/** strip "lively": the top strip stays through group lines, waves in a chorus, and a letter sung again hops. */
/** label, hint: its name and one line on how it differs, in plain words for the app's page. */
export type Choreo = { id: string; label: string; hint: string; groupIds?: "sung" | "upcoming"; groupMax?: number; strip?: "plain" | "lively" } & Record<ShotKind, string[]>;

export const CHOREOS: Record<string, Choreo> = {
  classic: { id: "classic", label: "Cổ điển", hint: "Đơn giản nhất. Hát tới chữ nào, chữ đó rơi xuống đứng cạnh hình minh hoạ. Ở đoạn cả bài hát chung (không nói về chữ nào), các chữ vừa hát đứng thành hàng và nhảy.", intro: ["title"], recite: ["rows"], letter: ["drop"], group: ["row"], finale: ["party"] },
  // the character centre stage, acting out its line; choruses show the letters coming up
  zoom: { id: "zoom", label: "Nhân vật diễn theo lời", hint: "Mở đầu bằng đếm ngược 3-2-1. Hát tới chữ nào, chữ đó hiện to giữa màn hình và làm động tác theo lời hát. Ở đoạn hát chung, các chữ sắp tới chạy ra chào.", groupIds: "upcoming", groupMax: 8, strip: "lively", intro: ["countdown"], recite: ["rows"], letter: ["actDrop", "actRun", "actPop"], group: ["zoomChorus"], finale: ["zoomParty"] },
  mix: { id: "mix", label: "Pha trộn", hint: "Như Cổ điển nhưng đỡ lặp: mỗi chữ vào một kiểu khác nhau (rơi xuống, chạy ngang, bật ra). Ở đoạn hát chung, các chữ lúc đứng thành hàng, lúc làm sóng.", intro: ["title"], recite: ["rows"], letter: ["drop", "slide", "pop"], group: ["row", "wave"], finale: ["party"] },
  // the newer styles: balloons, a ring, a parade and fireworks
  festival: { id: "festival", label: "Lễ hội", hint: "Vui nhộn nhất: chữ bay vào bằng bóng bay, chạy ngang hoặc bật ra. Ở đoạn hát chung, các chữ đứng vòng tròn hoặc diễu hành. Cuối video có pháo hoa.", intro: ["title"], recite: ["rows"], letter: ["balloon", "slide", "pop"], group: ["circle", "parade"], finale: ["fireworks"] },
};
