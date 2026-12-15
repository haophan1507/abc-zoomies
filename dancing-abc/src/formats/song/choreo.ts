// Choreographies: which scene styles a video may use for each kind of shot.
// Adding a style = one scene file + one entry in scenes/registry.ts + its name in a choreography here.
export type ShotKind = "intro" | "recite" | "letter" | "group" | "finale";
/** groupIds: who a group line puts on stage: the letters just sung (default) or the ones coming up. groupMax: at most this many (default 9). */
/** strip "lively": the top strip stays through group lines, waves in a chorus, and a letter sung again hops. */
/** label, hint: its name and one line on how it differs, in plain words for the app's page. */
export type Choreo = { id: string; label: string; hint: string; groupIds?: "sung" | "upcoming"; groupMax?: number; strip?: "plain" | "lively" } & Record<ShotKind, string[]>;

export const CHOREOS: Record<string, Choreo> = {
  classic: { id: "classic", label: "Cổ điển", hint: "Mỗi chữ rơi xuống sân khấu; câu hát chung xếp các chữ vừa hát thành hàng.", intro: ["title"], recite: ["rows"], letter: ["drop"], group: ["row"], finale: ["party"] },
  // the character centre stage, acting out its line; choruses show the letters coming up
  zoom: { id: "zoom", label: "Nhân vật diễn giữa sân khấu", hint: "Đếm ngược mở màn; mỗi chữ đứng to giữa sân khấu, diễn theo lời; điệp khúc đưa ra các chữ sắp tới.", groupIds: "upcoming", groupMax: 8, strip: "lively", intro: ["countdown"], recite: ["rows"], letter: ["actDrop", "actRun", "actPop"], group: ["zoomChorus"], finale: ["zoomParty"] },
  mix: { id: "mix", label: "Pha trộn", hint: "Chữ vào sân khấu mỗi lần một kiểu (rơi, chạy ngang, bật ra); câu hát chung lúc xếp hàng, lúc lượn sóng.", intro: ["title"], recite: ["rows"], letter: ["drop", "slide", "pop"], group: ["row", "wave"], finale: ["party"] },
  // the newer styles: balloons, a ring, a parade and fireworks
  festival: { id: "festival", label: "Lễ hội", hint: "Chữ bay vào dưới bóng bay, chạy ngang hay bật ra; câu hát chung lúc nhảy vòng tròn, lúc diễu hành; kết bằng pháo hoa.", intro: ["title"], recite: ["rows"], letter: ["balloon", "slide", "pop"], group: ["circle", "parade"], finale: ["fireworks"] },
};
