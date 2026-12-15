// Choreographies: which scene styles a video may use for each kind of shot.
// Adding a style = one scene file + one entry in scenes/registry.ts + its name in a choreography here.
export type ShotKind = "intro" | "recite" | "letter" | "group" | "finale";
/** groupIds: who a group line puts on stage: the letters just sung (default) or the ones coming up. groupMax: at most this many (default 9). */
/** strip "lively": the top strip stays through group lines, waves in a chorus, and a letter sung again hops. */
/** label, hint: its name and one line on how it differs, in plain words for the app's page. */
export type Choreo = { id: string; label: string; hint: string; groupIds?: "sung" | "upcoming"; groupMax?: number; strip?: "plain" | "lively" } & Record<ShotKind, string[]>;

export const CHOREOS: Record<string, Choreo> = {
  classic: { id: "classic", label: "Cổ điển", hint: "Kiểu đơn giản nhất. Hát tới chữ nào thì chữ đó rơi xuống, đứng cạnh hình. Tới điệp khúc thì các chữ xếp hàng nhảy.", intro: ["title"], recite: ["rows"], letter: ["drop"], group: ["row"], finale: ["party"] },
  // the character centre stage, acting out its line; choruses show the letters coming up
  zoom: { id: "zoom", label: "Nhân vật diễn theo lời", hint: "Hát tới chữ nào thì chữ đó hiện thật to và diễn theo lời hát. Video mở đầu bằng đếm ngược 3-2-1.", groupIds: "upcoming", groupMax: 8, strip: "lively", intro: ["countdown"], recite: ["rows"], letter: ["actDrop", "actRun", "actPop"], group: ["zoomChorus"], finale: ["zoomParty"] },
  mix: { id: "mix", label: "Pha trộn", hint: "Giống Cổ điển, nhưng mỗi chữ ra một cách: rơi xuống, chạy vào hoặc bật ra. Xem đỡ lặp hơn.", intro: ["title"], recite: ["rows"], letter: ["drop", "slide", "pop"], group: ["row", "wave"], finale: ["party"] },
  // the newer styles: balloons, a ring, a parade and fireworks
  festival: { id: "festival", label: "Lễ hội", hint: "Vui nhộn nhất. Chữ bay vào bằng bóng bay, các chữ đi diễu hành, cuối video có pháo hoa.", intro: ["title"], recite: ["rows"], letter: ["balloon", "slide", "pop"], group: ["circle", "parade"], finale: ["fireworks"] },
  // four more, mixing the older styles with the newest (a curtain, a train, gift boxes, a rainbow, a door, a slide, a big wheel, a skipping rope…)
  playground: { id: "playground", label: "Sân chơi", hint: "Như đi chơi công viên: chữ trượt cầu tuột, mở cửa bước ra, nhảy dây.", intro: ["runBy"], recite: ["boxes"], letter: ["chute", "door", "slide"], group: ["jumpRope", "wave"], finale: ["groups"] },
  fair: { id: "fair", label: "Hội chợ", hint: "Như đi hội chợ: kéo màn mở đầu, chữ đi tàu, ngồi đu quay, cuối video có pháo hoa.", intro: ["curtain"], recite: ["train"], letter: ["balloon", "far", "pop"], group: ["ferris", "circle"], finale: ["fireworks"] },
  sky: { id: "sky", label: "Bầu trời", hint: "Nhẹ nhàng: chữ đứng trên cầu vồng, bay bằng bóng bay, cuối video cả nhóm bay lên trời.", intro: ["title"], recite: ["rainbow"], letter: ["far", "balloon", "drop"], group: ["parade", "wave"], finale: ["liftoff"] },
  surprise: { id: "surprise", label: "Bất ngờ", hint: "Chữ luôn hiện ra bất ngờ: từ sau tấm màn, trong hộp quà, sau cánh cửa.", intro: ["curtain"], recite: ["boxes"], letter: ["door", "pop", "chute"], group: ["jumpRope", "ferris"], finale: ["groups"] },
  // four more: a stage, a trip, the weather and a garden (a sun, bubbles, a spotlight, a rocket, an umbrella, a bus, a seesaw, hide and seek…)
  stage: { id: "stage", label: "Sân khấu", hint: "Như một buổi biểu diễn: mở đầu bằng hộp quà, chữ nhảy lên phím đàn, đèn rọi theo chữ, cuối video cả nhóm cúi chào rồi màn khép lại.", intro: ["giftBox"], recite: ["piano"], letter: ["spotlight", "pop"], group: ["conga", "row"], finale: ["stageBow"] },
  trip: { id: "trip", label: "Chuyến đi", hint: "Như một chuyến đi chơi: chữ đi tàu, leo cầu thang, bay bằng tên lửa, cuối video cả nhóm đi xe buýt.", intro: ["runBy"], recite: ["train", "stairs"], letter: ["rocket", "far", "slide"], group: ["parade", "conga"], finale: ["bus"] },
  weather: { id: "weather", label: "Nắng mưa", hint: "Mặt trời mọc, cầu vồng và bong bóng, chữ cầm dù hay bay bằng bóng bay, cuối video cả nhóm bay lên trời.", intro: ["sunrise"], recite: ["rainbow", "bubbles"], letter: ["umbrella", "balloon", "drop"], group: ["wave", "seesaw"], finale: ["liftoff"] },
  garden: { id: "garden", label: "Vườn chơi", hint: "Như chơi trong vườn: mặt trời mọc, bong bóng và hộp quà, cửa, cầu tuột, dù, trốn tìm sau bụi cây, bập bênh, nhảy dây.", intro: ["sunrise"], recite: ["bubbles", "boxes"], letter: ["door", "chute", "umbrella"], group: ["hideSeek", "seesaw", "jumpRope"], finale: ["groups"] },
};
