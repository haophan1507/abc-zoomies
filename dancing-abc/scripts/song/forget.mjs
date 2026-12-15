// Takes a song out of what lists it by hand: its import and entry in songs/registry.ts, its pairings in songs/pairings.ts.
// A song the importer made and nobody listed has nothing to take out. Usage: node scripts/song/forget.mjs <song id>
import { dropLines, idArg, importedAs } from "../lib/forget.mjs";

const id = idArg();
const dir = "src/formats/song/songs";
const registry = `${dir}/registry.ts`;
const name = importedAs(registry, `./${id}.json`);
if (name) {
  dropLines(registry, (l) => l.startsWith(`import ${name} from "./${id}.json"`) || new RegExp(`^\\s*"${id}":\\s*${name},?\\s*$`).test(l));
}
dropLines(`${dir}/pairings.ts`, (l) => new RegExp(`^\\s*\\{\\s*song:\\s*"${id}",`).test(l));
