// Toy Blocks playroom: warm wood plank floor, stacks of toy cubes at the sides, one cube hops on the beat.
import React from "react";
import { AbsoluteFill } from "remotion";

const CUBE = ["#E5322D", "#1F6FE0", "#F5A300", "#1FA64A", "#8A4FD6"];

const Cube: React.FC<{ x: number; y: number; s: number; c: string; rot?: number }> = ({ x, y, s, c, rot = 0 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: s, height: s, rotate: `${rot}deg`, borderRadius: s * 0.12, background: c, border: `${s * 0.05}px solid rgba(0,0,0,0.18)`, boxShadow: `${s * 0.08}px ${s * 0.1}px 0 rgba(0,0,0,0.22), inset 0 ${s * 0.1}px 0 rgba(255,255,255,0.3)` }}>
    <div style={{ position: "absolute", left: "50%", top: "50%", width: s * 0.38, height: s * 0.38, marginLeft: -s * 0.19, marginTop: -s * 0.19, borderRadius: "50%", background: "rgba(255,255,255,0.35)" }} />
  </div>
);

export const Background: React.FC<{ beat: number; color: string }> = ({ beat }) => {
  const t = Math.max(0, beat);
  const hop = Math.abs(Math.sin(t * Math.PI)) * 46; // one hop per beat
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#F2C987" }}>
      {/* wood planks */}
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(90deg, #F2C987 0px, #F2C987 238px, #D9A55E 238px, #D9A55E 242px)" }} />
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 358px, rgba(180,120,50,0.35) 358px, rgba(180,120,50,0.35) 362px)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 1000px 650px at 50% 55%, rgba(255,246,225,0.55) 0%, rgba(255,246,225,0) 100%)" }} />
      {/* left stack */}
      <Cube x={50} y={850} s={150} c={CUBE[0]} />
      <Cube x={210} y={890} s={110} c={CUBE[3]} rot={-6} />
      <Cube x={80} y={710} s={120} c={CUBE[1]} rot={5} />
      <Cube x={60} y={y(hop, 0.0, 610)} s={100} c={CUBE[2]} rot={-4} />
      {/* right stack */}
      <Cube x={1720} y={850} s={150} c={CUBE[1]} />
      <Cube x={1600} y={895} s={105} c={CUBE[2]} rot={7} />
      <Cube x={1740} y={705} s={125} c={CUBE[4]} rot={-5} />
      <Cube x={1760} y={y(hop, 0.6, 605)} s={100} c={CUBE[0]} rot={4} />
    </AbsoluteFill>
  );
};

function y(hop: number, k: number, base: number) {
  return base - hop * (1 - k * 0.3);
}
