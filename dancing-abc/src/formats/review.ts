// The review screen of each format that has one, by format id: what the app's review page shows beside its preview.
// Apart from registry.ts on purpose: nothing the Remotion render bundle reaches (Root.tsx, registry.ts) may import
// this file, so the review screens and their CSS stay out of renders and the Studio.
import type React from "react";
import { QuizReview } from "./quiz/review/QuizReview";
import { SongReview } from "./song/review/SongReview";
import type { ReviewProps } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- formats differ in their script types
export const REVIEWS: Record<string, React.FC<ReviewProps<any>>> = { song: SongReview, quiz: QuizReview };

