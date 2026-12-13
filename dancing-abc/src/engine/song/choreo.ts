// Choreographies: which scene styles a video may use for each kind of shot.
// Adding a style = one scene file + one entry in scenes/registry.ts + its name in a choreography here.
export type ShotKind = "intro" | "recite" | "letter" | "group" | "finale";
/** groupIds: who a group line puts on stage: the letters just sung (default) or the ones coming up. groupMax: at most this many (default 9). */
export type Choreo = { id: string; groupIds?: "sung" | "upcoming"; groupMax?: number } & Record<ShotKind, string[]>;

export const CHOREOS: Record<string, Choreo> = {
  classic: { id: "classic", intro: ["title"], recite: ["rows"], letter: ["drop"], group: ["row"], finale: ["party"] },
  // the character centre stage, acting out its line; choruses show the letters coming up
  zoom: { id: "zoom", groupIds: "upcoming", groupMax: 8, intro: ["title"], recite: ["rows"], letter: ["actDrop", "actRun", "actPop"], group: ["row"], finale: ["party"] },
  mix: { id: "mix", intro: ["title"], recite: ["rows"], letter: ["drop", "slide", "pop"], group: ["row", "wave"], finale: ["party"] },
};
