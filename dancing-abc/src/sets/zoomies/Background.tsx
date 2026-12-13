// Soft pastel "playroom" backdrop for the Zoomies: a pale wash that takes on the color of the letter
// on stage, slow-moving white polka dots, floating pastel shapes (circles, rings, stars, plus signs,
// squiggles) and a gently waving floor. Everything is pale so the characters stay the brightest thing.
import React from "react";
import { AbsoluteFill, random } from "remotion";
import type { PlaceNow } from "../../engine/song/places";
import { mix } from "../../theme";
import { Scenery } from "./Scenery";
import { isPlace, type PlaceName } from "./sceneryColors";

const W = 1920;
const H = 1080;
const SHAPE_COLORS = ["#FFB3C7", "#FFD98A", "#9FE3C6", "#AFD3FF", "#D6C2FF", "#FFC49B"];

const starPath = (r: number) => {
  const pts: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = k % 2 === 0 ? r : r * 0.48;
    pts.push(`${(r + Math.cos(a) * rr).toFixed(1)},${(r + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
};

const Shape: React.FC<{ kind: number; size: number; color: string }> = ({ kind, size, color }) => {
  const s = size;
  switch (kind) {
    case 0:
      return <circle cx={s / 2} cy={s / 2} r={s / 2} fill={color} />;
    case 1:
      return <circle cx={s / 2} cy={s / 2} r={s / 2 - s * 0.12} fill="none" stroke={color} strokeWidth={s * 0.2} />;
    case 2:
      return <path d={starPath(s / 2)} fill={color} stroke={color} strokeWidth={s * 0.08} strokeLinejoin="round" />;
    case 3:
      return (
        <g fill={color}>
          <rect x={s * 0.38} y={0} width={s * 0.24} height={s} rx={s * 0.12} />
          <rect x={0} y={s * 0.38} width={s} height={s * 0.24} rx={s * 0.12} />
        </g>
      );
    default:
      return (
        <path
          d={`M${s * 0.05} ${s * 0.5} Q ${s * 0.2} ${s * 0.2} ${s * 0.35} ${s * 0.5} T ${s * 0.65} ${s * 0.5} T ${s * 0.95} ${s * 0.5}`}
          fill="none"
          stroke={color}
          strokeWidth={s * 0.14}
          strokeLinecap="round"
        />
      );
  }
};

const wavePath = (baseY: number, amp: number, phase: number) => {
  let d = `M0 ${H} L0 ${baseY}`;
  for (let x = 0; x <= W; x += 40) {
    const y = baseY + Math.sin(x / 260 + phase) * amp + Math.sin(x / 113 + phase * 1.7) * amp * 0.25;
    d += ` L${x} ${y.toFixed(1)}`;
  }
  return `${d} L${W} ${H} Z`;
};

/**
 * beat: timeline position; color: current stage color (already blended between letters);
 * place: where the song is, when its map says so: then the scenery of that place is drawn (cross-fading at a change).
 */
export const Background: React.FC<{ beat: number; color: string; place?: PlaceNow | null }> = ({ beat, color, place }) => {
  if (place && isPlace(place.place)) {
    const prev = place.prev && isPlace(place.prev.place) ? place.prev : null;
    return (
      <AbsoluteFill>
        {prev && place.mix < 1 ? <Scenery place={prev.place as PlaceName} time={prev.time} beat={beat} color={color} /> : null}
        <AbsoluteFill style={{ opacity: prev ? place.mix : 1 }}>
          <Scenery place={place.place} time={place.time} beat={beat} color={color} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  return <Playroom beat={beat} color={color} />;
};

const Playroom: React.FC<{ beat: number; color: string }> = ({ beat, color }) => {
  const t = Math.max(0, beat);
  const top = mix(color, "#FFFFFF", 0.9);
  const low = mix(color, "#FFFFFF", 0.78);
  const floorBack = mix(color, "#FFFFFF", 0.66);
  const floorFront = mix(color, "#FFFFFF", 0.56);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${top} 0%, ${low} 100%)` }} />

      {/* drifting polka dots */}
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.7) 6px, rgba(255,255,255,0) 7px)",
          backgroundSize: "84px 84px",
          backgroundPosition: `${(t * 5) % 84}px ${(t * 3) % 84}px`,
        }}
      />

      {/* big soft light pools */}
      {[0, 1, 2].map((k) => {
        const x = [380, 1300, 1650][k] + Math.sin(t * 0.05 + k * 2) * 120;
        const y = [260, 330, 120][k] + Math.cos(t * 0.04 + k) * 60;
        const r = [420, 520, 300][k];
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x - r,
              top: y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 70%)",
            }}
          />
        );
      })}

      {/* floating pastel shapes */}
      {Array.from({ length: 26 }, (_, k) => {
        const size = 26 + random(`ss${k}`) * 46;
        const span = H + 200;
        const speed = 4 + random(`sv${k}`) * 6; // px per beat, upward
        const y = ((random(`sy${k}`) * span - t * speed) % span + span) % span - 100;
        const x = random(`sx${k}`) * W + Math.sin(t * 0.12 + k) * 36;
        const rot = t * (random(`sr${k}`) - 0.5) * 6;
        return (
          <svg
            key={k}
            width={size}
            height={size}
            style={{ position: "absolute", left: x, top: y, rotate: `${rot}deg`, opacity: 0.6, overflow: "visible" }}
          >
            <Shape kind={k % 5} size={size} color={SHAPE_COLORS[k % SHAPE_COLORS.length]} />
          </svg>
        );
      })}

      {/* waving floor */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={wavePath(850, 16, t * 0.12)} fill={floorBack} />
        <path d={wavePath(925, 12, t * 0.09 + 2)} fill={floorFront} />
        {Array.from({ length: 16 }, (_, k) => (
          <circle key={k} cx={60 + k * 122 + random(`fd${k}`) * 40} cy={1000 + random(`fe${k}`) * 55} r={7} fill="rgba(255,255,255,0.65)" />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
