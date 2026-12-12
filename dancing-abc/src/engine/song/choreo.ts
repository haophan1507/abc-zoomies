// Choreographies: which scene styles a video may use for each kind of shot.
// Adding a style = one scene file + one entry in scenes/registry.ts + its name in a choreography here.
export type ShotKind = "intro" | "recite" | "letter" | "group" | "finale";
export type Choreo = { id: string } & Record<ShotKind, string[]>;

export const CHOREOS: Record<string, Choreo> = {
  classic: { id: "classic", intro: ["title"], recite: ["rows"], letter: ["drop"], group: ["row"], finale: ["party"] },
  mix: { id: "mix", intro: ["title"], recite: ["rows"], letter: ["drop", "slide", "pop"], group: ["row", "wave"], finale: ["party"] },
};
