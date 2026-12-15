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
  // four more, mixing the older styles with the newest (a curtain, a train, gift boxes, a rainbow, a door, a slide, a big wheel, a skipping rope…)
  playground: { id: "playground", label: "Sân chơi", hint: "Như đi chơi công viên: một hàng chữ chạy qua giới thiệu; mỗi chữ trượt cầu tuột, mở cửa bước ra hoặc chạy ngang. Đọc tên chữ thì chữ bật ra từ hộp quà. Ở đoạn hát chung, các chữ nhảy dây hoặc làm sóng. Cuối video từng hàng chữ ra chào.", intro: ["runBy"], recite: ["boxes"], letter: ["chute", "door", "slide"], group: ["jumpRope", "wave"], finale: ["groups"] },
  fair: { id: "fair", label: "Hội chợ", hint: "Mở đầu bằng kéo màn. Chữ bay vào bằng bóng bay, từ xa chạy tới hoặc bật ra. Đọc tên chữ thì các chữ đi tàu. Ở đoạn hát chung, các chữ ngồi đu quay hoặc đứng vòng tròn. Cuối video có pháo hoa.", intro: ["curtain"], recite: ["train"], letter: ["balloon", "far", "pop"], group: ["ferris", "circle"], finale: ["fireworks"] },
  sky: { id: "sky", label: "Bầu trời", hint: "Nhẹ nhàng, thoáng đãng: chữ từ xa chạy tới, bay vào bằng bóng bay hoặc rơi xuống. Đọc tên chữ thì chữ đứng lên cầu vồng. Ở đoạn hát chung, các chữ diễu hành hoặc làm sóng. Cuối video các chữ cầm bóng bay bay lên trời.", intro: ["title"], recite: ["rainbow"], letter: ["far", "balloon", "drop"], group: ["parade", "wave"], finale: ["liftoff"] },
  surprise: { id: "surprise", label: "Bất ngờ", hint: "Chữ luôn hiện ra từ chỗ nấp: màn kéo ra, nắp hộp quà bật mở, cánh cửa mở ra hay chùm sao bật sáng. Ở đoạn hát chung, các chữ nhảy dây hoặc ngồi đu quay. Cuối video từng hàng chữ ra chào.", intro: ["curtain"], recite: ["boxes"], letter: ["door", "pop", "chute"], group: ["jumpRope", "ferris"], finale: ["groups"] },
};
