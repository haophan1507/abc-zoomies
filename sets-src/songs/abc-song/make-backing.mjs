// The backing of the traditional ABC song, made from nothing but arithmetic: no recording of anyone's is used.
//   node make-backing.mjs            writes guide.wav (count-in + loud melody, to sing along to) and
//                                    backing.wav (the same music with the melody soft, to mix the voice over)
// Both start at the same instant and have the same length, so a voice sung to the guide lines up with the backing.
// The tune ("Ah! vous dirai-je, maman", 1761) and the words (1835) are in the public domain.
import fs from "node:fs";
import path from "node:path";

const RATE = 44100;
const BPM = 100;
const BEAT = 60 / BPM;
const BAR = 4 * BEAT;

const NOTE = { C3: 130.81, F2: 87.31, G2: 98.0, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25 };
const CHORD = { C: ["C4", "E4", "G4"], F: ["C4", "F4", "A4"], G: ["D4", "G4", "B4"] };
const ROOT = { C: "C3", F: "F2", G: "G2" };

// One verse: 12 bars. Each note is [name, beats]. Two chords a bar.
const MELODY = [
  ["C4", 1], ["C4", 1], ["G4", 1], ["G4", 1], ["A4", 1], ["A4", 1], ["G4", 2], // A B C D E F G
  ["F4", 1], ["F4", 1], ["E4", 1], ["E4", 1], ["D4", 0.5], ["D4", 0.5], ["D4", 0.5], ["D4", 0.5], ["C4", 2], // H I J K LMNO P
  ["G4", 1], ["G4", 1], ["F4", 2], ["E4", 1], ["E4", 1], ["D4", 2], // Q R S, T U V
  ["G4", 0.5], ["G4", 0.5], ["G4", 1], ["F4", 2], ["E4", 1], ["E4", 1], ["D4", 2], // W X, Y and Z
  ["C4", 1], ["C4", 1], ["G4", 1], ["G4", 1], ["A4", 1], ["A4", 1], ["G4", 2], // Now I know my A B Cs
  ["F4", 1], ["F4", 1], ["E4", 1], ["E4", 1], ["D4", 1], ["D4", 1], ["C4", 2], // Next time won't you sing with me
];
const CHORDS = ["C", "C", "F", "C", "F", "C", "G", "C", "C", "F", "C", "G", "C", "F", "C", "G", "C", "C", "F", "C", "F", "C", "G", "C"];
const LAST_PHRASE = MELODY.slice(-7);

// The song in bars: count-in 1, intro 4 (its last two play the closing phrase, to give the singer the pitch),
// verse 12, break 2, verse 12, ending 2.
const COUNT = 1;
const INTRO = 4;
const BREAK = 2;
const END = 2;
const VERSE = 12;
const bars = COUNT + INTRO + VERSE + BREAK + VERSE + END;
const total = Math.ceil((bars * BAR + 1.5) * RATE);

const tracks = { melody: new Float32Array(total), band: new Float32Array(total), count: new Float32Array(total) };

const add = (track, at, seconds, fn) => {
  const from = Math.round(at * RATE);
  const n = Math.min(Math.round(seconds * RATE), total - from);
  for (let i = 0; i < n; i++) track[from + i] += fn(i / RATE);
};
const TAU = 2 * Math.PI;
// a struck metal bar: a pure tone, a bright overtone that dies fast, a soft click at the start
const bell = (track, at, freq, beats, gain = 1) =>
  add(track, at, Math.max(1.6, beats * BEAT + 0.8), (t) => gain * (0.55 * Math.sin(TAU * freq * 2 * t) * Math.exp(-3.2 * t) + 0.22 * Math.sin(TAU * freq * 5.4 * t) * Math.exp(-14 * t) + 0.3 * Math.sin(TAU * freq * t) * Math.exp(-2.2 * t)) * Math.min(1, t * 400));
// a plucked string, for the chords
const pluck = (track, at, freq, gain = 1) =>
  add(track, at, 1.2, (t) => gain * (Math.sin(TAU * freq * t) + 0.45 * Math.sin(TAU * 2 * freq * t) + 0.2 * Math.sin(TAU * 3 * freq * t)) * Math.exp(-5.5 * t) * Math.min(1, t * 300));
const bass = (track, at, freq, beats, gain = 1) =>
  add(track, at, beats * BEAT, (t) => gain * (Math.sin(TAU * freq * t) + 0.3 * Math.sin(TAU * 2 * freq * t)) * Math.exp(-2.5 * t) * Math.min(1, t * 200));
let seed = 7;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31 - 1);
const shake = (track, at, gain) => add(track, at, 0.06, (t) => gain * noise() * Math.exp(-70 * t));
const clap = (track, at, gain) => add(track, at, 0.12, (t) => gain * noise() * Math.exp(-45 * t) * (1 + Math.sin(TAU * 1100 * t)) * 0.5);
const click = (track, at, high) => add(track, at, 0.05, (t) => 0.8 * Math.sin(TAU * (high ? 1760 : 1320) * t) * Math.exp(-60 * t));

const playMelody = (notes, at, gain = 1) => {
  let t = at;
  for (const [name, beats] of notes) {
    bell(tracks.melody, t, NOTE[name], beats, gain);
    t += beats * BEAT;
  }
};
// one bar of the band: bass on beats 1 and 3, the chord plucked on the off-beats, a shaker on the eighths
const playBar = (at, first, second, claps) => {
  [first, second].forEach((ch, half) => {
    const t0 = at + half * 2 * BEAT;
    bass(tracks.band, t0, NOTE[ROOT[ch]], 2, 0.5);
    for (const off of [0.5, 1, 1.5]) CHORD[ch].forEach((n, k) => pluck(tracks.band, t0 + off * BEAT + k * 0.012, NOTE[n], off === 1 ? 0.1 : 0.075));
  });
  for (let e = 0; e < 8; e++) shake(tracks.band, at + (e * BEAT) / 2, e % 2 ? 0.05 : 0.03);
  if (claps) for (const b of [1, 3]) clap(tracks.band, at + b * BEAT, 0.16);
};

let bar = 0;
for (let b = 0; b < 4; b++) click(tracks.count, b * BEAT, b === 0);
bar += COUNT;
const starts = {};
starts.intro = bar * BAR;
["C", "F", "F", "G"].forEach((ch, i) => playBar((bar + i) * BAR, ch, "C", false));
playMelody(LAST_PHRASE, (bar + 2) * BAR, 0.9);
bar += INTRO;
for (const pass of [1, 2]) {
  starts[`verse${pass}`] = bar * BAR;
  for (let i = 0; i < VERSE; i++) playBar((bar + i) * BAR, CHORDS[2 * i], CHORDS[2 * i + 1], pass === 2);
  playMelody(MELODY, bar * BAR);
  bar += VERSE;
  if (pass === 1) {
    playBar(bar * BAR, "C", "F", false);
    playBar((bar + 1) * BAR, "C", "G", false);
    // a little run up to the second pass
    playMelody([["E5", 1], ["D5", 1], ["C5", 2], ["G4", 1], ["A4", 1], ["B4", 2]], bar * BAR, 0.6);
    bar += BREAK;
  }
}
starts.ending = bar * BAR;
playBar(bar * BAR, "F", "G", true);
playMelody([["F4", 1], ["A4", 1], ["G4", 1], ["B4", 1]], bar * BAR, 0.6);
bass(tracks.band, (bar + 1) * BAR, NOTE.C3, 4, 0.6);
["C4", "E4", "G4", "C5"].forEach((n, k) => bell(tracks.melody, (bar + 1) * BAR + k * 0.07, NOTE[n], 4, 0.6));
const endSec = (bar + END) * BAR + 1;

const write = (file, mix) => {
  const out = new Float32Array(total);
  let peak = 0;
  for (let i = 0; i < total; i++) {
    out[i] = mix(i);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const n = Math.min(total, Math.round(endSec * RATE));
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  const fadeFrom = n - RATE * 0.8;
  for (let i = 0; i < n; i++) {
    const fade = i > fadeFrom ? (n - i) / (n - fadeFrom) : 1;
    buf.writeInt16LE(Math.round(((out[i] / peak) * 0.89 * fade) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(import.meta.dirname, file), buf);
};
write("guide.wav", (i) => tracks.count[i] + tracks.melody[i] + 0.7 * tracks.band[i]);
write("backing.wav", (i) => 0.32 * tracks.melody[i] + tracks.band[i]);

const sec = (x) => x.toFixed(2);
console.log(`bpm ${BPM}, ${sec(endSec)} s`);
for (const [k, v] of Object.entries(starts)) console.log(`${k.padEnd(8)} ${sec(v)} s`);
