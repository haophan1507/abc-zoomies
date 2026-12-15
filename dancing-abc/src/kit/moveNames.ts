// The names of every action move and every extra (moves.ts, moreMoves.ts, acts/ActProps.tsx), as plain data with no
// imports, so the song map's schema can list them on the command line too.
export const BASE_MOVES = ["reach", "bounce", "tuck", "run", "shake", "spin", "swing", "stomp"] as const;
export const MORE_MOVES = ["nod", "tiptoe", "sway", "circle", "glide", "peekaboo", "float", "bow", "hopSides", "puff", "flip", "wiggle"] as const;
export type MoreMoveKind = (typeof MORE_MOVES)[number];
export const BASE_PROPS = ["glint", "dust", "zz", "wave", "beep"] as const;
export const MORE_PROPS = ["hearts", "notes", "stars", "bubbles", "rays", "wind"] as const;
export type MorePropKind = (typeof MORE_PROPS)[number];
export const MOVE_KINDS = [...BASE_MOVES, ...MORE_MOVES] as const;
export const PROP_KINDS = [...BASE_PROPS, ...MORE_PROPS] as const;
