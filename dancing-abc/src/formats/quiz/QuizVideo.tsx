// The quiz video: an intro, one round per question (the letters drop in, a countdown, the answer is shown), a goodbye.
import React, { useMemo } from "react";
import { Actor } from "../../kit/characters/Character";
import { Confetti } from "../../kit/fx/Confetti";
import { Puff } from "../../kit/fx/Puff";
import { clamp01, drop, DROP_TOTAL, idle, leave, popIn, REST, smooth, type Motion } from "../../kit/motion";
import { placeAtBeat } from "../../kit/places";
import { poseAt, type Sched } from "../../kit/poses";
import { Show, useBeat } from "../../kit/Show";
import { useSet } from "../../kit/SetContext";
import { outlineText, rgba, W } from "../../kit/stage";
import type { SetDef } from "../../kit/types";
import { outroSlots, slotsFor, type Slot } from "./layout";
import { DEFAULT_OPTIONS, placeMarks, roundEnd, roundLetters, type QuizOptions } from "./options";
import { DEFAULT_BPM, DEFAULT_TITLE, type QuizScript } from "./types";

const ENTER = 0.35; // seconds before the first letter drops in, and between letters
const LEAVE = 0.6; // seconds the letters take to leave at the end of a round
const COUNTDOWN = 3; // seconds of 3-2-1
const MIN_COUNTDOWN = 4.5; // a round shorter than this (ask to reveal) has none

/** a pose schedule in seconds instead of beats */
const posesAt = (s: Sched, t: number) => poseAt(s, t);

const Balloon: React.FC<{ x: number; knotY: number; w: number; h: number; color: string; tilt: number }> = ({ x, knotY, w, h, color, tilt }) => (
  <svg width={w} height={h + 14} viewBox={`0 0 ${w} ${h + 14}`} style={{ position: "absolute", left: x - w / 2, top: knotY - h - 6, rotate: `${tilt}deg`, transformOrigin: `${w / 2}px ${h + 6}px`, overflow: "visible" }}>
    <ellipse cx={w / 2} cy={h / 2} rx={w / 2 - 3} ry={h / 2 - 3} fill={color} stroke="#FFFFFF" strokeWidth={5} />
    <ellipse cx={w * 0.33} cy={h * 0.3} rx={w * 0.09} ry={h * 0.13} fill="#FFFFFF" opacity={0.6} transform={`rotate(-20 ${w * 0.33} ${h * 0.3})`} />
    <path d={`M${w / 2 - 10} ${h + 6} L${w / 2} ${h - 5} L${w / 2 + 10} ${h + 6} Z`} fill={color} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
  </svg>
);

/** the question, the wanted letter in its own colour; t = seconds since the round began, out = 0..1 while it leaves */
const Question: React.FC<{ text: string; letter: string; t: number; out: number; size: number }> = ({ text, letter, t, out, size }) => {
  const { set, letters } = useSet();
  const pop = popIn(t, 0.45);
  const color = letters[letter.charCodeAt(0) - 65]?.color ?? set.palette.goodbye;
  const font = Math.min(size, Math.floor(1700 / (Math.max(1, text.length) * 0.55)));
  const parts = text.split(/(\b[A-Z]\b)/);
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: 36, textAlign: "center", whiteSpace: "nowrap", scale: pop, opacity: clamp01(pop * 2) * (1 - out), translate: `0 ${-out * 160}px`, transformOrigin: "50% 0%" }}>
      {parts.map((p, k) =>
        p === letter ? (
          <span key={k} style={{ display: "inline-block", fontSize: font * 1.25, ...outlineText(set.font.family, set.palette.ink, color, font * 0.03), WebkitTextStroke: `${font * 0.022}px ${set.palette.ink}`, paintOrder: "stroke fill", scale: 1 + 0.06 * Math.sin(t * 6), margin: "0 0.1em" }}>
            {p}
          </span>
        ) : (
          <span key={k} style={{ fontSize: font, ...outlineText(set.font.family, set.palette.ink, set.palette.ink, font * 0.14), WebkitTextFillColor: set.palette.ink }}>
            {p}
          </span>
        ),
      )}
    </div>
  );
};

/** "B – Ball" under the letters; t = seconds since the answer was shown */
const AnswerCard: React.FC<{ letter: string; t: number; out: number; top: number; size: number }> = ({ letter, t, out, top, size }) => {
  const { set, letters } = useSet();
  const L = letters[letter.charCodeAt(0) - 65];
  const pop = popIn(t - 0.4, 0.45);
  if (!L || pop <= 0) return null;
  const font = Math.min(size, Math.floor(1500 / ((L.word.length + 4) * 0.58)));
  return (
    <div style={{ position: "absolute", left: 0, width: W, top, textAlign: "center", whiteSpace: "nowrap", scale: pop * (1 - 0.2 * out), opacity: clamp01(pop * 2) * (1 - out), rotate: `${-2 + Math.sin(t * 3) * 1}deg` }}>
      <span style={{ fontSize: font * 1.2, ...outlineText(set.font.family, set.palette.ink, L.color, font * 0.14) }}>{letter}</span>
      <span style={{ fontSize: font, ...outlineText(set.font.family, set.palette.ink, set.palette.ink, font * 0.14), WebkitTextFillColor: set.palette.ink }}>{` – ${L.word[0].toUpperCase()}${L.word.slice(1)}`}</span>
    </div>
  );
};

/** the 3-2-1 before the answer; r = seconds relative to the reveal (negative before it) */
const Digits: React.FC<{ r: number; y: number; size: number }> = ({ r, y, size }) => {
  const { set } = useSet();
  if (r >= 0 || r < -COUNTDOWN) return null;
  const n = Math.ceil(-r);
  const f = r + COUNTDOWN - Math.floor(r + COUNTDOWN); // 0..1 inside this second
  const pop = popIn(f, 0.3);
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: y - size / 2, textAlign: "center", fontSize: size, ...outlineText(set.font.family, set.palette.ink, set.palette.goodbye, size * 0.1), scale: pop, opacity: clamp01(pop * 2) * (1 - smooth((f - 0.82) / 0.18)) }}>
      {n}
    </div>
  );
};

type RoundProps = { script: QuizScript; i: number; options: QuizOptions; sec: number; beat: number };

/** one question, from its ask to the start of the next */
const RoundScene: React.FC<RoundProps> = ({ script, i, options, sec, beat }) => {
  const { set, letters: all } = useSet();
  const round = script.rounds[i];
  const bpm = script.bpm ?? DEFAULT_BPM;
  const { letters, answer } = useMemo(() => roundLetters(round, i, options), [round, i, options]);
  const slots = useMemo(() => slotsFor(letters.length), [letters.length]);
  const t = sec - round.askAt;
  const dur = roundEnd(script, i) - round.askAt;
  const r = sec - round.revealAt; // seconds since the answer was shown
  const te = t - (dur - LEAVE); // seconds since the letters began to leave
  const out = clamp01(te / LEAVE);
  const six = slots[0].h < 300;
  const hasCountdown = round.revealAt - round.askAt >= MIN_COUNTDOWN;
  const bpmK = bpm / 60;
  const reveal = options.reveal;

  const actors = letters.map((u, k) => {
    const s: Slot = slots[k];
    const enter = ENTER + k * ENTER;
    const isAnswer = k === answer;
    const sc = s.h / 300;
    const tb = (t - enter) * bpmK; // beats since this letter began to fall
    if (t < enter) return null;

    let m: Motion = tb < DROP_TOTAL ? drop(tb, 900) : idle(beat + k * 0.35, 10 * sc);
    let sched: Sched = [
      [-9, "jump"],
      [enter + 0.45, "stand"],
      [enter + 1.2, "wave"],
      [enter + 2.2, "stand"],
    ];
    let opacity = 1;
    let rot = 0;
    let lift = 0;
    let grow = 1;
    if (r >= 0) {
      if (isAnswer) {
        sched = [[-9, "stand"], [0, "jump"], [1.1, "action"], [2.6, "wave"]];
        const hop = (u: number, a: number) => (u > 0 && u < 1 ? a * 4 * u * (1 - u) : 0);
        if (reveal === "jump") {
          grow = 1 + 0.3 * smooth(r / 0.4);
          lift = hop(r / 0.5, 110 * sc) + hop((r - 0.5) / 0.5, 70 * sc);
        } else if (reveal === "spotlight") {
          grow = 1 + 0.22 * smooth(r / 0.5);
          lift = hop(r / 0.6, 90 * sc);
        } else {
          grow = 1 + 0.08 * smooth(r / 0.5);
          lift = 70 * sc * smooth(r / 1.1) + Math.sin(r * 3) * 5 * smooth(r - 1);
          sched = [[-9, "stand"], [0, "wave"], [2, "action"]];
        }
        rot = reveal === "balloon" ? Math.sin(r * 2.2) * 3 : 0;
        const bob = r < 1.1 ? REST : idle(beat + k * 0.35, 8 * sc);
        m = { ...bob, h: lift + bob.h, scale: grow };
      } else {
        const f = smooth(r / 0.5);
        opacity = 1 - 0.65 * f;
        m = { ...REST, h: 0, scale: 1 - 0.14 * f };
        sched = [[-9, "stand"]];
      }
    }
    if (te - k * 0.05 >= 0) {
      const lv = leave(Math.max(0, te - k * 0.05), 200 * sc);
      m = { ...lv, h: lv.h + (isAnswer ? lift : 0), scale: lv.scale * (isAnswer ? grow : 1) };
    }
    return { u, k, s, m, opacity, rot, look: posesAt(sched, t), isAnswer, lift, grow, tb, enter };
  });

  const ans = actors[answer];
  const spotlight = reveal === "spotlight" && r >= 0 ? smooth(r / 0.5) * (1 - out) : 0;
  const L = all[round.letter.charCodeAt(0) - 65];
  const digitY = six ? 300 : 345;
  const cardTop = six ? 925 : 880;

  const draw = (a: NonNullable<(typeof actors)[number]>) => (
    <React.Fragment key={`${i}-${a.k}`}>
      {a.tb > DROP_TOTAL - 0.6 && a.tb < DROP_TOTAL + 1.2 ? <Puff x={a.s.x} y={a.s.foot} t={a.tb - DROP_TOTAL + 0.6} spread={a.s.h * 0.45} /> : null}
      <Actor upper={a.u} look={a.look} x={a.s.x} footY={a.s.foot} height={a.s.h} m={a.m} rot={a.rot} opacity={a.opacity} />
    </React.Fragment>
  );

  return (
    <>
      {actors.map((a) => (a && !(spotlight > 0 && a.isAnswer) ? draw(a) : null))}
      {spotlight > 0 && ans ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(circle at ${ans.s.x}px ${ans.s.foot - ans.s.h * 0.5}px, rgba(0,0,0,0) ${ans.s.h * 0.85}px, ${rgba("#000000", 0.6 * spotlight)} ${ans.s.h * 1.15}px)`,
          }}
        />
      ) : null}
      {spotlight > 0 && ans ? draw(ans) : null}
      {reveal === "balloon" && ans && r >= 0 ? (
        <BalloonFor a={ans} r={r} color={L?.color ?? "#FF4D4D"} out={out} />
      ) : null}
      {r >= 0 ? <Confetti t={r * 2.5} seed={`quiz${i}`} colors={set.palette.confetti} count={60} /> : null}
      {hasCountdown ? <Digits r={r} y={digitY} size={six ? 170 : 240} /> : null}
      <Question text={round.ask} letter={round.letter} t={t} out={out} size={six ? 100 : 112} />
      {r >= 0 ? <AnswerCard letter={round.letter} t={r} out={out} top={cardTop} size={six ? 100 : 118} /> : null}
    </>
  );
};

/** the balloon over the lifted letter, with its string */
const BalloonFor: React.FC<{ a: { s: Slot; lift: number; grow: number; rot: number }; r: number; color: string; out: number }> = ({ a, r, color, out }) => {
  const head = a.s.foot - a.lift - (a.s.h * (a.grow + 1)) / 2;
  const w = a.s.h * 0.46;
  const h = a.s.h * 0.56;
  const f = smooth(r / 0.3) * (1 - smooth(out * 2.5));
  if (f <= 0) return null;
  const knotY = head - 26 * (a.s.h / 300);
  const sway = Math.sin(r * 2.2) * 8;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: f, scale: 0.4 + 0.6 * f, transformOrigin: `${a.s.x}px ${head}px` }}>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <path d={`M${a.s.x} ${head + 14} Q ${a.s.x + sway} ${(head + knotY) / 2} ${a.s.x + sway} ${knotY}`} stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" />
      </svg>
      <Balloon x={a.s.x + sway} knotY={knotY} w={w} h={h} color={color} tilt={sway * 0.6} />
    </div>
  );
};

/** the opening: the title drops in letter by letter, three friends land and wave, then everything leaves */
const IntroScene: React.FC<{ title: string; sec: number; beat: number; len: number }> = ({ title, sec, beat, len }) => {
  const { set, letters } = useSet();
  const font = set.font.family;
  const up = smooth((sec - (len - 1)) / 0.8);
  const size = Math.min(180, Math.floor(1700 / (title.length * 0.62)));
  const xs = [560, 960, 1360];
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: W, top: 140, textAlign: "center", whiteSpace: "nowrap", translate: `0 ${-up * 340}px`, opacity: 1 - up }}>
        {title.split("").map((ch, k) => {
          const tb = beat + 0.4 - k * 0.12;
          if (ch === " ") return <span key={k} style={{ display: "inline-block", width: size * 0.3 }} />;
          const m = tb < 0 ? { ...REST, h: 2000 } : tb < DROP_TOTAL ? drop(tb, 420) : idle(beat + k * 0.15, 10);
          return (
            <span key={k} style={{ display: "inline-block", fontSize: size, ...outlineText(font, set.palette.ink, letters[(k * 5) % 26].color, size * 0.11), translate: `0 ${-m.h}px`, transformOrigin: "50% 100%", scale: `${m.sx} ${m.sy}`, opacity: tb < 0 ? 0 : 1 }}>
              {ch}
            </span>
          );
        })}
      </div>
      {set.texts.introCast.map((u, k) => {
        const start = 0.6 + k * 0.3;
        const t = sec - start;
        if (t < 0) return null;
        const tb = t * 2;
        const te = sec - (len - 0.6 - 0.1 * (2 - k));
        let m: Motion = tb < DROP_TOTAL ? drop(tb, 950) : idle(beat, 10);
        if (te >= 0) m = leave(te, 220);
        const look = poseAt([[-9, "jump"], [start + 0.3, "stand"], [start + 1.0, "wave"], [len - 0.8, "jump"]], sec);
        return (
          <React.Fragment key={u}>
            <Puff x={xs[k]} y={900} t={tb - 0.5} spread={170} />
            <Actor upper={u} look={look} x={xs[k]} footY={900} height={330} m={m} />
          </React.Fragment>
        );
      })}
    </>
  );
};

/** the goodbye: every asked letter comes back in a row and waves */
const OutroScene: React.FC<{ asked: string[]; t: number; beat: number }> = ({ asked, t, beat }) => {
  const { set } = useSet();
  const slots = useMemo(() => outroSlots(asked.length), [asked.length]);
  const pop = popIn(t - 0.2, 0.7);
  const size = 190;
  return (
    <>
      <Confetti t={Math.max(0, t - 0.3) * 2.5} seed="quizout" colors={set.palette.confetti} count={70} />
      {asked.map((u, k) => {
        const s = slots[k];
        const start = 0.3 + k * 0.15;
        const tb = (t - start) * 2;
        if (t < start) return null;
        const m: Motion = tb < DROP_TOTAL ? drop(tb, 800) : idle(beat + k * 0.3, 10 * (s.h / 300));
        const look = poseAt([[-9, "jump"], [start + 0.4, "stand"], [start + 0.9 + (k % 3) * 0.1, "wave"]], t);
        return <Actor key={u} upper={u} look={look} x={s.x} footY={s.foot} height={s.h} m={m} />;
      })}
      <div style={{ position: "absolute", left: 0, width: W, top: slots.length > 8 ? 40 : 90, textAlign: "center", whiteSpace: "nowrap", fontSize: size, ...outlineText(set.font.family, set.palette.ink, set.palette.goodbye, size * 0.115), scale: pop, opacity: clamp01(pop * 2), translate: `0 ${Math.sin(beat * Math.PI * 0.5) * 8}px` }}>
        Great job!
      </div>
    </>
  );
};

const Stage: React.FC<{ script: QuizScript; options: QuizOptions }> = ({ script, options }) => {
  const { sec, beat } = useBeat();
  const first = script.rounds[0]?.askAt ?? script.outroAt;
  const asked = useMemo(() => [...new Set(script.rounds.map((r) => r.letter))], [script]);
  const roundNow = script.rounds.findIndex((_, i) => sec >= script.rounds[i].askAt && sec < roundEnd(script, i));
  return (
    <>
      {sec < first ? <IntroScene title={script.title || DEFAULT_TITLE} sec={sec} beat={beat} len={first} /> : null}
      {roundNow >= 0 ? <RoundScene script={script} i={roundNow} options={options} sec={sec} beat={beat} /> : null}
      {sec >= script.outroAt ? <OutroScene asked={asked} t={sec - script.outroAt} beat={beat} /> : null}
    </>
  );
};

export const QuizVideo: React.FC<{ set: SetDef; script: QuizScript; options: Partial<QuizOptions> }> = ({ set, script, options: given }) => {
  const options = useMemo<QuizOptions>(() => ({ ...DEFAULT_OPTIONS, ...given }), [given]);
  const bpm = script.bpm ?? DEFAULT_BPM;
  const marks = useMemo(() => placeMarks(script, options), [script, options]);
  return (
    <Show set={set} bpm={bpm} firstBeatSec={0} audio={script.audio || null} stageColor={() => set.palette.neutralStage} place={(beat) => placeAtBeat(marks, beat, (s) => (s * bpm) / 60)}>
      <Stage script={script} options={options} />
    </Show>
  );
};
