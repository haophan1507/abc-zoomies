// Takes a quiz set out of what lists it by hand: its import and its entries in the library of src/formats/quiz/index.tsx.
// A set the importer made and nobody listed has nothing to take out. Usage: node scripts/quiz/forget.mjs <quiz id>
import { dropLines, idArg, importedAs } from "../lib/forget.mjs";

const id = idArg();
const index = "src/formats/quiz/index.tsx";
const name = importedAs(index, `./scripts/${id}.json`);
if (name) {
  dropLines(index, (l) => l.startsWith(`import ${name} from "./scripts/${id}.json"`) || new RegExp(`^\\s*\\{\\s*id:\\s*"${id}",\\s*script:\\s*${name},`).test(l));
}
