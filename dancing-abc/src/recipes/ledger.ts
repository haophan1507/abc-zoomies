// The ledger of exported videos (recipes.json), oldest first, and what has not been used lately. Pure.
import { z } from "zod";
import { RULE, type Recipe } from "./recipe.ts";

const recipeSchema: z.ZodType<Recipe> = z.object({
  id: z.string().min(1),
  date: z.string(),
  file: z.string(),
  song: z.string(),
  format: z.string().min(1),
  words: z.array(z.string()).length(26),
  backdrop: z.string(),
  places: z.array(z.string()),
  set: z.string(),
  choreo: z.string(),
});
const ledgerSchema = z.object({ videos: z.array(recipeSchema) });

/** The file is hand-editable: a wrong shape is an error that names the file and the field. */
export const parseLedger = (json: unknown): Recipe[] => {
  const r = ledgerSchema.safeParse(json);
  if (r.success) return r.data.videos;
  throw new Error(`recipes.json: ${r.error.issues.map((i) => `${i.path.join(".") || "(gốc)"}: ${i.message}`).join("; ")}`);
};

/** the entry with the same id is dropped, the new one goes last */
export const record = (ledger: Recipe[], r: Recipe): Recipe[] => [...ledger.filter((x) => x.id !== r.id), r];

const rested = (ids: string[], used: string[]): string[] => {
  const recent = new Set(used.slice(-RULE.recent));
  const last = (id: string) => used.lastIndexOf(id);
  // never used (-1) first, in the order given; then the one used longest ago
  return ids.filter((id) => !recent.has(id)).sort((a, b) => last(a) - last(b));
};

/** sets and choreographies not in the RULE.recent newest videos: never used first, then least recently used */
export const suggest = (ledger: Recipe[], setIds: string[], choreoIds: string[]): { sets: string[]; choreos: string[] } => ({
  sets: rested(setIds, ledger.map((r) => r.set)),
  choreos: rested(choreoIds, ledger.map((r) => r.choreo)),
});
