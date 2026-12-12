// Fonts the measuring and sheet tools can load, by id (the id names the generated metrics file).
import { loadFont as baloo2 } from "@remotion/google-fonts/Baloo2";
import { loadFont as chewy } from "@remotion/google-fonts/Chewy";
import { loadFont as dynaPuff } from "@remotion/google-fonts/DynaPuff";
import { loadFont as fredoka } from "@remotion/google-fonts/Fredoka";
import { loadFont as grandstander } from "@remotion/google-fonts/Grandstander";
import { loadFont as luckiestGuy } from "@remotion/google-fonts/LuckiestGuy";
import { loadFont as rammettoOne } from "@remotion/google-fonts/RammettoOne";
import { loadFont as modak } from "@remotion/google-fonts/Modak";
import { loadFont as sniglet } from "@remotion/google-fonts/Sniglet";
import { loadFont as titanOne } from "@remotion/google-fonts/TitanOne";

type Loaded = { fontFamily: string; waitUntilDone: () => Promise<unknown> };
export type CatalogFont = { load: () => Loaded; weight: number };

const font = (weight: number, f: (style: "normal", o: { weights: string[]; subsets: string[] }) => Loaded): CatalogFont => ({
  weight,
  load: () => f("normal", { weights: [String(weight)], subsets: ["latin"] }),
});

export const FONT_CATALOG: Record<string, CatalogFont> = {
  "fredoka-700": font(700, fredoka as never),
  "baloo2-800": font(800, baloo2 as never),
  "titan-one": font(400, titanOne as never),
  "luckiest-guy": font(400, luckiestGuy as never),
  chewy: font(400, chewy as never),
  sniglet: font(800, sniglet as never),
  modak: font(400, modak as never),
  dynapuff: font(700, dynaPuff as never),
  grandstander: font(900, grandstander as never),
  "rammetto-one": font(400, rammettoOne as never),
};
