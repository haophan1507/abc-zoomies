// The YouTube thumbnail of a song video: each song of the project has a layout of its own, so that two songs are never
// mixed up; any other song gets three picture cards under its name. The letter set gives the characters and the colors.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Badge, Big, Note, Picture, Rays, Star, THUMB_EDGE } from "../../kit/thumb";
import { WordPictures } from "../../kit/WordArt.tsx";
import type { ThumbnailProps } from "../types";
import type { SongOptions } from "./options";
import type { SongMap } from "./types";

const FULL: React.CSSProperties = { position: "absolute", left: 0, top: 0, overflow: "visible" };

// Zoomies Sing It: A, B and C riding a rocket
const Rocket: React.FC<{ title: string; sky: string[] }> = ({ title, sky }) => (
  <>
    <AbsoluteFill style={{ background: `linear-gradient(150deg, ${sky[0]}EB, ${sky[1]}DD)` }} />
    <svg width={1920} height={1080} style={FULL}>
      {[[180, 960, 1.3], [1660, 1000, 1.5], [900, 1060, 1.2]].map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill="#fff" opacity={0.85}><circle r={70} /><circle cx={85} cy={15} r={55} /><circle cx={-85} cy={18} r={50} /><rect x={-130} y={10} width={265} height={60} rx={30} /></g>
      ))}
    </svg>
    <div style={{ position: "absolute", inset: 0, width: 1920, height: 1080, transformOrigin: "960px 880px", rotate: "-13deg" }}>
      <svg width={1920} height={1080} style={{ ...FULL, filter: THUMB_EDGE }}>
        <path d="M480 780 Q250 740 60 880 Q160 885 130 930 Q250 920 240 985 Q380 1010 480 970Z" fill="#FF8A00" />
        <path d="M480 815 Q330 800 210 885 Q300 890 300 930 Q400 950 480 940Z" fill="#FFE11A" />
        <path d="M620 780 L470 640 H700 L860 780Z M620 970 L470 1110 H700 L860 970Z" fill="#7A2BE2" />
        <path d="M470 770 H1400 Q1640 790 1760 875 Q1640 960 1400 980 H470Z" fill="#FF3348" />
        <path d="M1400 770 Q1640 790 1760 875 Q1640 960 1400 980Z" fill="#FFD400" />
        <rect x={450} y={755} width={70} height={240} rx={28} fill="#2A2350" />
        {[720, 960, 1200].map((x) => <circle key={x} cx={x} cy={878} r={56} fill="#9BEBFF" stroke="#fff" strokeWidth={18} />)}
      </svg>
      <Star u="A" x={800} foot={795} h={370} pose="jump" />
      <Star u="B" x={1110} foot={795} h={370} pose="wave" />
      <Star u="C" x={1400} foot={795} h={370} pose="jump" />
    </div>
    <Big t="ZOOMIES" x={70} y={95} size={235} font="zoom" colors={["#FFE11A"]} rot={-3} wob={2} ink="#16227A" />
    <Big t="SING IT!" x={85} y={365} size={150} font="zoom" colors={["#FF4F9A"]} rot={-3} wob={2} ink="#16227A" />
    <Badge t={title} x={1180} y={60} bg="#FF6A00" rot={2} />
  </>
);

// Sing the Letters: one singer in the spotlight
const Sing: React.FC<{ title: string; cast: string[]; accent: string; sky: string[] }> = ({ title, cast, accent, sky }) => (
  <>
    <AbsoluteFill style={{ background: `linear-gradient(90deg, ${sky[0]} 25%, ${sky[0]}66 62%, ${sky[0]}22), radial-gradient(circle at 1400px 560px, rgba(20,5,60,0) 480px, rgba(20,5,60,.6) 1300px)` }} />
    <svg width={1920} height={1080} style={{ position: "absolute" }}>
      <path d="M1300 -20 H1500 L1880 1080 H920Z" fill="rgba(255,244,170,.5)" />
      <ellipse cx={1400} cy={1020} rx={500} ry={75} fill="rgba(255,244,170,.85)" />
    </svg>
    <Star u={cast[0]} x={1400} foot={1045} h={890} pose="wave" edge={10} />
    {/* microphone on its stand */}
    <svg width={1920} height={1080} style={{ position: "absolute", filter: "drop-shadow(0 8px 6px rgba(20,10,50,.4))" }}>
      <g transform="translate(1090 560) rotate(28)">
        <rect x={-34} y={40} width={68} height={300} rx={30} fill="#2A2350" stroke="#fff" strokeWidth={12} />
        <rect x={-58} y={30} width={116} height={36} rx={18} fill="#FFD21F" stroke="#fff" strokeWidth={10} />
        <circle r={92} cy={-40} fill="#C9D2E6" stroke="#fff" strokeWidth={14} />
        {[-50, -18, 14, 46].map((d) => <path key={d} d={`M${d - 12} -108 L${d + 12} 26 M-84 ${d - 38} L84 ${d - 44}`} stroke="#7E89A8" strokeWidth={7} />)}
        <circle r={92} cy={-40} fill="none" stroke="#fff" strokeWidth={14} />
      </g>
    </svg>
    <Note x={1690} y={120} s={190} c="#FF3D8B" rot={14} two />
    <Note x={1010} y={60} s={150} c="#19C8F0" rot={-14} />
    <Big t="SING" x={60} y={50} size={370} font="sing" colors={["#FF4D6D", "#FFC300", "#35D46A", "#22B8F0"]} wob={5} />
    <Big t="THE" x={80} y={455} size={150} font="sing" colors={["#22B8F0"]} wob={2} />
    <Big t="LETTERS" x={60} y={635} size={218} font="sing" colors={["#F9D36B"]} wob={3} />
    <Badge t={title} x={60} y={915} bg={accent} />
  </>
);

/** sets whose own yellow would run into the yellow half behind the apple */
const APPLE_SKY: Record<string, [string, string]> = { comic: ["#1565E0", "#5CC8FF"], crayon: ["#18A0A8", "#9BE7DF"] };

// A to Z ABC Song: the hook "A-A-Apple", letter and word side by side
const Apple: React.FC<{ title: string; sky: string[] }> = ({ title, sky }) => (
  <>
    <AbsoluteFill style={{ background: `linear-gradient(${sky[1]}D0, ${sky[0]}C0)` }} />
    <svg width={1920} height={1080} style={{ position: "absolute" }}>
      <path d="M1060 -20 H1940 V1100 H860Z" fill="#FFD400" stroke="#fff" strokeWidth={26} />
    </svg>
    <AbsoluteFill style={{ clipPath: "polygon(55.2% 0,100% 0,100% 100%,44.8% 100%)" }}>
      <Rays cx={1430} cy={430} n={18} color="rgba(255,255,255,.38)" />
    </AbsoluteFill>
    <Star u="A" x={660} foot={830} h={710} pose="wave" edge={10} />
    <Picture word="apple" x={1130} y={175} size={610} rot={8} />
    <Big t="A-A-APPLE!" x={60} y={800} size={212} font="apple" colors={["#FF2E3F", "#FF2E3F", "#FF2E3F", "#FF2E3F", "#FF2E3F"]} wob={2} ink="#5A0A1E" />
    <Big t="A to Z" x={50} y={45} size={125} font="apple" colors={["#FFE11A"]} wob={2} />
    <Badge t={title} x={1130} y={34} bg="#0FA958" rot={2} />
  </>
);

/** a name on one line, or on two when it is long: its lines, and the size that fits the width of the page */
const nameLines = (name: string): { lines: string[]; size: number } => {
  const t = name.toUpperCase().trim();
  let lines = [t];
  if (t.length > 16) {
    const cuts = [...t.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2));
    if (cuts.length) lines = [t.slice(0, cuts[0]), t.slice(cuts[0] + 1)];
  }
  const fit = (12 * 285) / Math.max(...lines.map((l) => l.length));
  return { lines, size: Math.min(lines.length > 1 ? 160 : 232, fit) };
};

// Three picture cards, A, B and C, each with the word the song sings for it; nothing behind the letters but their card
const Cards: React.FC<{ title: string; name: string; words: string[]; sky: [string, string, string]; edge: number }> = ({ title, name, words, sky, edge }) => {
  const { lines, size } = nameLines(name);
  // the name sits on the lower edge; two lines take more room, so the letters move up
  const top = lines.length > 1 ? 1035 - size * 2.2 : 815 + (232 - size) / 2;
  const up = lines.length > 1 ? 60 : 0;
  return (
    <>
      {["A", "B", "C"].map((u, k) => (
        <React.Fragment key={u}>
          <div style={{ position: "absolute", left: k * 640, top: 0, width: 640, height: 1080, background: sky[k], borderLeft: k ? "16px solid #fff" : undefined, boxSizing: "border-box" }} />
          <Star u={u} x={k * 640 + 250} foot={745 - up} h={570 - up} pose={k === 1 ? "jump" : "wave"} edge={edge} />
          <Picture word={words[k]} x={k * 640 + 345} y={520 - up} size={280} rot={k % 2 ? -7 : 7} />
        </React.Fragment>
      ))}
      {lines.map((l, k) => (
        <Big key={k} t={l} x={70} y={top + k * size * 1.12} size={size} font="family" colors={["#FFE11A"]} wob={3} ink="#3A0F7A" />
      ))}
      <Badge t={title} x={36} y={26} bg="#7A3FF2" />
    </>
  );
};

export const SongThumbnail: React.FC<ThumbnailProps<SongMap, SongOptions>> = ({ script, scriptId, name, set, options, look }) => {
  const { sky, badge } = look;
  const layout = () => {
    // "-x2" = the same song sung twice (npm run loop)
    switch (scriptId.replace(/-x2$/, "")) {
      case "zoomies-sing-it":
        return <Rocket title={badge} sky={sky} />;
      case "sing-the-letters":
        return <Sing title={badge} cast={set.texts.introCast} accent="#FF3D8B" sky={sky} />;
      case "a-to-z-abc-song":
        return <Apple title={badge} sky={APPLE_SKY[set.id] ?? sky} />;
      default: {
        const words = ["A", "B", "C"].map((u, i) => script.lines.flatMap((l) => (l.kind === "letter" && l.letter === u && l.word ? [l.word] : []))[0] ?? set.letters[i].word);
        // "Our Alphabet Song" reads better without its last word
        const title = /^our-alphabet-song(-x2)?$/.test(scriptId) ? "Our Alphabet" : name;
        return <Cards title={badge} name={title} words={words} sky={sky} edge={set.id === "neon" ? 0 : 9} />;
      }
    }
  };
  return <WordPictures.Provider value={options.pictures}>{layout()}</WordPictures.Provider>;
};
