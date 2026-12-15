// A look not yet used with the set chosen (GET /api/suggest, FormatCli.suggest), for the drafts' step of Làm video mới:
// its values are put into the options chosen while the user has not chosen any by hand there, and taken out again for
// another set's. `why` = the sentence to show under the preset; `byHand` = call it on a change the user makes.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { FlagValues } from "./FormatOptions";

type Suggestion = { values: Record<string, string>; why: string | null };

export function useSuggestion(format: string | null, script: string | null, set: string | null, setPicked: (f: (p: FlagValues) => FlagValues) => void) {
  const [why, setWhy] = useState<string | null>(null);
  const hand = useRef(false);
  // the values the last suggestion put in, to take out for the next one
  const put = useRef<Record<string, string>>({});
  useEffect(() => {
    if (hand.current) return;
    const take = (next: Suggestion) => {
      const before = put.current;
      put.current = next.values;
      setWhy(next.why);
      setPicked((p) => {
        const out = { ...p };
        for (const [k, v] of Object.entries(before)) if (out[k] === v) delete out[k];
        return { ...out, ...next.values };
      });
    };
    if (!format || !set) {
      take({ values: {}, why: null });
      return;
    }
    let live = true;
    const q = new URLSearchParams({ format, set, ...(script ? { script } : {}) });
    api.get<Suggestion>(`/api/suggest?${q}`).then(
      (r) => live && !hand.current && take(r),
      () => live && !hand.current && take({ values: {}, why: null }),
    );
    return () => {
      live = false;
    };
  }, [format, script, set, setPicked]);
  const byHand = useCallback(() => {
    hand.current = true;
    setWhy(null);
  }, []);
  return { why, byHand };
}
