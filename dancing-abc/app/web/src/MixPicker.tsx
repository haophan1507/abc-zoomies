// The mixed set's choices (the format's options offered with the sets, FlagDef.at "set": --mix-sets and --mix-seed):
// which sets take part (ticks; a set that lacks letters cannot, and says so), "Trộn kiểu khác" for another way of
// sharing the letters, and the 26 letters as they come out. Used by the sets' step of Làm video mới and by the page
// of a mixed video.
import { Button, Checkbox, cn } from "@/ui";
import { useId } from "react";
import type { SetChoice } from "./data";
import type { FlagValues } from "./FormatOptions";
import { MixPreview } from "./MixPreview";

export const MIX = "mix";
const SETS = "--mix-sets";
const SEED = "--mix-seed";

/** a seed the page draws: a whole number a person can read */
export const newSeed = (not?: number) => {
  for (;;) {
    const s = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9999);
    if (s !== not) return s;
  }
};
/** the sets that can be mixed (every letter drawn) */
export const mixable = (sets: SetChoice[]) => sets.filter((s) => s.id !== MIX && !s.missing?.length);
/** the mixed set's values with what is missing filled in: every set that can be mixed, a new seed */
export const withMixDefaults = (values: FlagValues, sets: SetChoice[]): FlagValues => ({
  ...values,
  ...(typeof values[SETS] === "string" ? {} : { [SETS]: mixable(sets).map((s) => s.id).join(",") }),
  ...(typeof values[SEED] === "string" ? {} : { [SEED]: String(newSeed()) }),
});

export function MixPicker({
  sets,
  values,
  disabled,
  busy,
  onChange,
}: {
  sets: SetChoice[];
  values: FlagValues;
  disabled?: boolean;
  busy?: boolean;
  onChange: (next: FlagValues) => void;
}) {
  const id = useId();
  const ok = mixable(sets);
  const lacking = sets.filter((s) => s.id !== MIX && s.missing?.length);
  const ticked = typeof values[SETS] === "string" ? (values[SETS] as string).split(",").filter(Boolean) : ok.map((s) => s.id);
  const seed = Number(values[SEED] ?? 0);
  const titles = Object.fromEntries(sets.map((s) => [s.id, s.title]));
  const set = (patch: FlagValues) => {
    if (!busy) onChange({ ...values, ...patch });
  };
  const tick = (sid: string, on: boolean) => set({ [SETS]: ok.map((s) => s.id).filter((x) => (x === sid ? on : ticked.includes(x))).join(",") });
  const shown = ticked.filter((x) => ok.some((s) => s.id === x));
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <div>
        <div className="font-semibold">Trộn bộ</div>
        <p className="m-0 text-sm text-muted-foreground">Mỗi chữ lấy nhân vật, từ và động tác từ một bộ, chia đều cho các bộ được đánh dấu. Nền là một nền chung, nhẹ nhàng.</p>
      </div>
      <div role="group" aria-labelledby={`${id}-sets`} className="flex flex-col gap-1.5">
        <div id={`${id}-sets`} className="text-sm font-semibold">
          Các bộ được trộn
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-3 gap-y-1">
          {ok.map((s) => {
            const on = ticked.includes(s.id);
            const last = on && shown.length <= 2;
            return (
              <label key={s.id} className={cn("flex items-center gap-2 py-0.5", disabled || busy ? "cursor-default" : "cursor-pointer")} title={last ? "Cần ít nhất 2 bộ để trộn" : undefined}>
                <Checkbox
                  checked={on}
                  disabled={disabled || last}
                  aria-busy={busy || undefined}
                  onCheckedChange={(c) => tick(s.id, c === true)}
                />
                {/* a page, not a video: the browser's own image */}
                {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
                {s.image ? <img src={`/${s.image}`} alt="" width={320} height={180} loading="lazy" className="h-6 w-auto rounded-[4px] bg-muted" /> : null}
                <span>{s.title}</span>
              </label>
            );
          })}
        </div>
        {lacking.length ? (
          <p className="m-0 text-sm text-muted-foreground">
            {lacking.map((s) => `${s.title} thiếu chữ ${s.missing.join(", ")}`).join("; ")}, nên không trộn được.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" disabled={disabled} busy={busy} onClick={() => set({ [SEED]: String(newSeed(seed)) })}>
          Trộn kiểu khác
        </Button>
        <span className="text-sm text-muted-foreground">Kiểu trộn số {seed}. Bấm để chia lại chữ cho các bộ.</span>
      </div>
      {shown.length >= 2 ? <MixPreview sets={shown} seed={seed} titles={titles} /> : <p className="m-0 text-sm text-destructive">Đánh dấu ít nhất 2 bộ để trộn.</p>}
    </div>
  );
}
