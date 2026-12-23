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

// a soft white cloud, for the bright skies
const Cloud: React.FC<{ x: number; y: number; k?: number; o?: number }> = ({ x, y, k = 1, o = 0.9 }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} fill="#fff" opacity={o}><circle r={70} /><circle cx={85} cy={15} r={55} /><circle cx={-85} cy={18} r={50} /><rect x={-130} y={10} width={265} height={60} rx={30} /></g>
);

// a microphone on its stand, in front of a singer
const Mic: React.FC<{ x: number; foot: number; h: number; c: string }> = ({ x, foot, h, c }) => (
  <g transform={`translate(${x} ${foot})`}>
    <ellipse cx={0} cy={0} rx={62} ry={15} fill="#2A2350" stroke="#fff" strokeWidth={8} />
    <rect x={-9} y={-h + 60} width={18} height={h - 60} rx={9} fill="#2A2350" stroke="#fff" strokeWidth={8} />
    <rect x={-9} y={-h + 60} width={18} height={h - 60} rx={9} fill="#2A2350" />
    <g transform={`translate(0 ${-h + 40}) rotate(-20)`}>
      <rect x={-20} y={0} width={40} height={78} rx={16} fill={c} stroke="#fff" strokeWidth={8} />
      <circle r={40} cy={-22} fill="#DCE3F2" stroke="#fff" strokeWidth={9} />
      <path d="M-30 -22 H30 M-22 -44 H22 M-22 0 H22 M0 -60 V16" stroke="#8C97B5" strokeWidth={5} />
    </g>
  </g>
);

// Sing the Letters: A, B and C sing on a stage in daylight, each at a microphone
const Sing: React.FC<{ title: string; accent: string; sky: string[] }> = ({ title, accent, sky }) => (
  <>
    <AbsoluteFill style={{ background: `linear-gradient(165deg, ${sky[1]}F2 10%, ${sky[0]}D8)` }} />
    <AbsoluteFill style={{ opacity: 0.55 }}>
      <Rays cx={1210} cy={1150} n={16} color="rgba(255,255,255,.34)" />
    </AbsoluteFill>
    <svg width={1920} height={1080} style={FULL}>
      <Cloud x={1700} y={330} k={1.1} o={0.8} />
      <Cloud x={980} y={90} k={0.8} o={0.7} />
    </svg>
    <svg width={1920} height={1080} style={{ ...FULL, filter: THUMB_EDGE }}>
      <path d="M430 1100 V930 Q1210 800 1990 930 V1100Z" fill="#7A2BE2" />
      <path d="M430 930 Q1210 800 1990 930 V985 Q1210 855 430 985Z" fill="#FFD21F" />
      {[560, 780, 1000, 1210, 1420, 1640, 1860].map((x, k) => <circle key={x} cx={x} cy={1040 - Math.abs(k - 3) * -8} r={22} fill={["#FF4D6D", "#fff", "#35D46A", "#fff", "#22B8F0", "#fff", "#FF4D6D"][k]} />)}
    </svg>
    <Star u="A" x={905} foot={915} h={440} pose="wave" edge={9} />
    <Star u="B" x={1255} foot={890} h={460} pose="jump" edge={9} />
    <Star u="C" x={1605} foot={915} h={440} pose="wave" edge={9} />
    <svg width={1920} height={1080} style={{ ...FULL, filter: "drop-shadow(0 8px 6px rgba(20,10,50,.35))" }}>
      <Mic x={1082} foot={950} h={310} c="#FF3D8B" />
      <Mic x={1432} foot={950} h={310} c="#19C8F0" />
      <Mic x={1782} foot={960} h={300} c="#35D46A" />
    </svg>
    <Note x={1700} y={70} s={170} c="#FF3D8B" rot={14} two />
    <Note x={1200} y={120} s={130} c="#FFC300" rot={-12} />
    <Note x={1480} y={40} s={110} c="#22B8F0" rot={8} />
    <Big t="SING" x={60} y={40} size={330} font="sing" colors={["#FF4D6D", "#FFC300", "#35D46A", "#22B8F0"]} wob={5} />
    <Big t="THE" x={80} y={395} size={130} font="sing" colors={["#22B8F0"]} wob={2} />
    <Big t="LETTERS" x={60} y={550} size={138} font="sing" colors={["#FFE11A"]} wob={3} />
    <Badge t={title} x={60} y={925} bg={accent} />
  </>
);

// A to Z ABC Song: the hook "A-A-Apple", with A, B and C riding one giant apple down a green hill
const Apple: React.FC<{ title: string; sky: string[] }> = ({ title, sky }) => (
  <>
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${sky[1]}F0, ${sky[0]}C8)` }} />
    <AbsoluteFill style={{ opacity: 0.6 }}>
      <Rays cx={1360} cy={640} n={18} color="rgba(255,255,255,.36)" />
    </AbsoluteFill>
    <svg width={1920} height={1080} style={FULL}>
      <Cloud x={520} y={120} k={0.9} o={0.75} />
      <Cloud x={1780} y={150} k={1} o={0.8} />
      <path d="M-40 1100 V900 Q520 760 1100 900 T1960 860 V1100Z" fill="#3FC25A" />
      <path d="M-40 1100 V960 Q520 830 1100 960 T1960 930 V1100Z" fill="#62DB6E" />
    </svg>
    <svg width={1920} height={1080} style={{ ...FULL, filter: THUMB_EDGE }}>
      <g transform="translate(1380 700) rotate(38)">
        <path d="M-6 -290 Q-4 -370 34 -415" fill="none" stroke="#7A4A21" strokeWidth={34} strokeLinecap="round" />
        <ellipse cx={120} cy={-400} rx={105} ry={50} fill="#35C45A" transform="rotate(-22 120 -400)" />
        {/* one round body: a shallow dip under the stalk, no cleft below, so it never reads as two apples */}
        <path d="M0 -305 C-110 -360 -430 -330 -430 -20 C-430 220 -230 365 0 365 C230 365 430 220 430 -20 C430 -330 110 -360 0 -305Z" fill="#FF2E3F" />
        <path d="M-150 250 C-40 320 120 315 240 235" fill="none" stroke="#D81B34" strokeWidth={30} strokeLinecap="round" opacity={0.55} />
        <path d="M-330 -120 C-330 -220 -250 -280 -170 -285" fill="none" stroke="#FFB3BA" strokeWidth={36} strokeLinecap="round" />
        <circle cx={-338} cy={-40} r={20} fill="#FFB3BA" />
      </g>
    </svg>
    <svg width={1920} height={1080} style={FULL}>
      {[[850, 640], [820, 770], [880, 890]].map(([x, y], k) => <path key={k} d={`M${x} ${y} h${-150 + k * 30}`} stroke="#fff" strokeWidth={22} strokeLinecap="round" opacity={0.85} />)}
    </svg>
    <Star u="A" x={1065} foot={500} h={310} pose="wave" rot={-10} edge={9} />
    <Star u="B" x={1265} foot={385} h={330} pose="jump" rot={-3} edge={9} />
    <Star u="C" x={1500} foot={375} h={310} pose="wave" rot={5} edge={9} />
    <Big t="A to Z" x={60} y={50} size={120} font="apple" colors={["#FFE11A"]} wob={2} />
    <Big t="A-A-" x={60} y={250} size={205} font="apple" colors={["#FF2E3F"]} wob={2} ink="#5A0A1E" />
    <Big t="APPLE!" x={60} y={490} size={178} font="apple" colors={["#FF2E3F"]} wob={2} ink="#5A0A1E" />
    <Badge t={title} x={60} y={925} bg="#0FA958" rot={-2} />
  </>
);

// Our Alphabet Song: A, B and C walk over a rainbow together
const RAINBOW = ["#FF4D6D", "#FF9F1C", "#FFE11A", "#35D46A", "#22B8F0", "#8A5BF0"];
const Rainbow: React.FC<{ title: string; sky: string[] }> = ({ title, sky }) => {
  // the rainbow is a ring around a point under the page; the letters stand on its outer edge
  const cx = 1000, cy = 1560, outer = 1190, band = 46;
  const on = (x: number) => cy - Math.sqrt(outer * outer - (x - cx) * (x - cx));
  return (
    <>
      <AbsoluteFill style={{ background: `linear-gradient(170deg, ${sky[1]}F2, ${sky[0]}CC)` }} />
      <svg width={1920} height={1080} style={FULL}>
        <Cloud x={300} y={170} k={0.9} o={0.7} />
        <Cloud x={1650} y={200} k={1} o={0.7} />
        <circle cx={cx} cy={cy} r={outer + 12} fill="none" stroke="#fff" strokeWidth={band * 6 + 44} transform={`translate(0 ${band * 3})`} />
        {RAINBOW.map((c, k) => <circle key={c} cx={cx} cy={cy} r={outer - band * (k + 0.5)} fill="none" stroke={c} strokeWidth={band + 1} />)}
        <Cloud x={130} y={985} k={2.1} o={1} />
        <Cloud x={1800} y={990} k={2.1} o={1} />
      </svg>
      <Star u="A" x={cx - 370} foot={on(cx - 370) + 22} h={350} pose="wave" rot={-9} edge={9} />
      <Star u="B" x={cx} foot={on(cx) + 18} h={370} pose="jump" edge={9} />
      <Star u="C" x={cx + 370} foot={on(cx + 370) + 22} h={350} pose="wave" rot={9} edge={9} />
      <Big t="OUR ALPHABET" x={cx} y={740} size={215} font="family" colors={["#FFE11A"]} wob={3} ink="#3A0F7A" center />
      <Badge t={title} x={30} y={24} bg="#7A3FF2" />
    </>
  );
};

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
        return <Sing title={badge} accent="#FF3D8B" sky={sky} />;
      case "a-to-z-abc-song":
        return <Apple title={badge} sky={sky} />;
      case "our-alphabet-song":
        return <Rainbow title={badge} sky={sky} />;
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
