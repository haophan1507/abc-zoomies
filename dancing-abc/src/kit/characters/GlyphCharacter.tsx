// A code-drawn letter character: the glyph as its body, with a face, thin arms with mitten hands and
// little legs with shoes. Pose changes blend the limb rig instead of cross-fading two images.
import React, { useId } from "react";
import { useSet } from "../SetContext";
import type { GlyphStyle } from "../types";
import type { CharacterProps } from "./Character";
import { anchorsFor, type Anchors } from "./glyphAnchors";
import { BASELINE, GlyphBody, glyphBox } from "./glyphBodies";
import { lerpRig, rigFor, type Rig } from "./glyphPoses";
import { Topper } from "./glyphToppers";

// SVG space: character 100 tall, feet at y=100, centered on x=0; room around for raised arms.
const VB = { x: -90, y: -50, w: 180, h: 155 };
const ARM = 24;
const LEG = 14;
const HIP_Y = BASELINE - 2;

/** Unit vector of a limb hanging down, swung outward by deg on the given side (-1 left, 1 right). */
const dir = (deg: number, side: number): [number, number] => {
  const r = (deg * Math.PI) / 180;
  return [-side * Math.sin(r), Math.cos(r)];
};

/** Face drawn around its eye line at (0, 0); the caller places and scales it. Sized for toddlers (big eyes). */
const Face: React.FC<{ style: GlyphStyle; rig: Rig; ink: string }> = ({ style, rig, ink }) => {
  const { eye, blush, mouth } = style.face;
  const ex = eye === "bright" ? 10.5 : eye === "googly" ? 10 : 9.5;
  const big = eye === "sparkle" ? 1.2 : 1;
  const eyeAt = (x: number) => {
    if (rig.eyesClosed) return <path key={x} d={`M${x - 4.8} 0.8 q 4.8 -5.6 9.6 0`} fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />;
    if (eye === "pixel") return <rect key={x} x={x - 3.6} y={-4.8} width={7.2} height={9.6} fill={ink} />;
    if (eye === "googly") {
      // big round toy eyes whose pupils look a little apart
      const k = x < 0 ? -1 : 1;
      return (
        <g key={x}>
          <circle cx={x} cy={-0.5} r={7.4} fill="#FFFFFF" stroke={ink} strokeWidth={1.3} />
          <circle cx={x + k * 1.4} cy={1} r={3.6} fill={ink} />
          <circle cx={x + k * 1.4 + 1.2} cy={-0.4} r={1.2} fill="#FFFFFF" />
        </g>
      );
    }
    if (eye === "button")
      // sewn-on buttons: a rim and two thread holes
      return (
        <g key={x}>
          <circle cx={x} cy={0} r={5.4} fill={ink} />
          <circle cx={x} cy={0} r={3.9} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={0.8} />
          <circle cx={x - 1.5} cy={0} r={0.95} fill="#FFFFFF" fillOpacity={0.85} />
          <circle cx={x + 1.5} cy={0} r={0.95} fill="#FFFFFF" fillOpacity={0.85} />
        </g>
      );
    if (eye === "bright")
      // white eye with a dark pupil: reads on dark bodies
      return (
        <g key={x}>
          <ellipse cx={x} cy={0} rx={6} ry={7} fill="#FFFFFF" />
          <ellipse cx={x} cy={0.6} rx={3.9} ry={4.8} fill="#1A1038" />
          <circle cx={x + 1.4} cy={-1.6} r={1.5} fill="#FFFFFF" />
        </g>
      );
    return (
      <g key={x}>
        <ellipse cx={x} cy={0} rx={4.6 * big} ry={5.5 * big} fill={ink} />
        <circle cx={x + 1.6 * big} cy={-2 * big} r={1.8 * big} fill="#FFFFFF" />
        {eye === "sparkle" ? <circle cx={x - 1.8} cy={2.5} r={1} fill="#FFFFFF" /> : null}
      </g>
    );
  };
  const my = 8.4;
  const open = rig.mouthOpen || mouth === "open";
  return (
    <g>
      {blush ? [-1, 1].map((k) => <ellipse key={k} cx={k * (ex + 6)} cy={7} rx={4.4} ry={2.6} fill={blush} opacity={0.85} />) : null}
      {eyeAt(-ex)}
      {eyeAt(ex)}
      {open ? (
        <g>
          <path d={`M-4.8 ${my - 0.8} h9.6 q0 7.2 -4.8 7.2 q-4.8 0 -4.8 -7.2 z`} fill={ink} />
          <ellipse cx={0} cy={my + 4.2} rx={2.6} ry={1.6} fill="#FF7E95" />
        </g>
      ) : (
        <path d={`M-4.2 ${my} q 4.2 5 8.4 0`} fill="none" stroke={ink} strokeWidth={2.1} strokeLinecap="round" />
      )}
    </g>
  );
};

type LimbsProps = { limbs: NonNullable<GlyphStyle["limbs"]>; outline: string; anchors: Anchors; rig: Rig };

/** Arms start on a stroke of the letter (behind it) and end in mitten hands. */
const Arms: React.FC<Omit<LimbsProps, "outline">> = ({ limbs, anchors, rig }) => {
  const w = limbs.width * 100;
  const [lx, ly, rx, ry] = anchors.arms;
  return (
    <g>
      {(
        [
          [-1, rig.armL, lx, ly],
          [1, rig.armR, rx, ry],
        ] as const
      ).map(([side, a, sx, sy]) => {
        const [dx, dy] = dir(a, side);
        const hx = sx + dx * ARM;
        const hy = sy + dy * ARM;
        // a soft elbow: bend the middle slightly outward and down
        const mx = (sx + hx) / 2 + side * 2.5;
        const my = (sy + hy) / 2 + 2.5;
        return (
          <g key={side}>
            <path d={`M${sx} ${sy} Q${mx} ${my} ${hx} ${hy}`} fill="none" stroke={limbs.color} strokeWidth={w} strokeLinecap="round" />
            <circle cx={hx} cy={hy} r={w * 1.45} fill={limbs.color} />
          </g>
        );
      })}
    </g>
  );
};

/** Legs hang from the bottom strokes and end in shoes. */
const Legs: React.FC<LimbsProps> = ({ limbs, outline, anchors, rig }) => {
  const w = limbs.width * 100;
  return (
    <g>
      {(
        [
          [-1, rig.legL, anchors.hips[0]],
          [1, rig.legR, anchors.hips[1]],
        ] as const
      ).map(([side, a, x0]) => {
        const r = (a * Math.PI) / 180;
        const fx = x0 + side * Math.sin(r) * LEG;
        const fy = HIP_Y + Math.cos(r) * LEG;
        return (
          <g key={side}>
            <path d={`M${x0} ${HIP_Y} L${fx} ${fy}`} stroke={limbs.color} strokeWidth={w} strokeLinecap="round" />
            <ellipse cx={fx + side * 1.6} cy={fy + 0.4} rx={5.4} ry={3.2} fill={limbs.shoe} stroke={outline} strokeWidth={Math.max(0.8, w * 0.45)} transform={`rotate(${side * a * 0.6} ${fx} ${fy})`} />
          </g>
        );
      })}
    </g>
  );
};

export const GlyphCharacter: React.FC<CharacterProps & { style: GlyphStyle; color: string }> = ({ style, color, upper, look, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 }) => {
  const { ink: textInk, faceInk } = useSet().set.palette;
  const ink = faceInk ?? textInk;
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const rig = look.prev === look.pose ? rigFor(look.pose) : lerpRig(rigFor(look.prev), rigFor(look.pose), look.fade);
  const box = glyphBox(upper, style);
  const s = height / 100;
  const anchors = anchorsFor(upper, style, box.hw);
  const [fx, fy, fk] = anchors.face;
  return (
    <svg
      viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
      width={VB.w * s}
      height={VB.h * s}
      style={{
        position: "absolute",
        left: x + VB.x * s,
        top: footY - (100 - VB.y) * s,
        overflow: "visible",
        transformOrigin: `${-VB.x * s}px ${(100 - VB.y) * s}px`,
        transform: `rotate(${rot}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    >
      <g transform={`rotate(${rig.tilt} 0 100)`}>
        {style.limbs ? <Legs limbs={style.limbs} outline={style.outline} anchors={anchors} rig={rig} /> : null}
        {style.limbs ? <Arms limbs={style.limbs} anchors={anchors} rig={rig} /> : null}
        {style.topper ? <Topper upper={upper} topper={style.topper} hw={box.hw} outline={style.outline} /> : null}
        <GlyphBody upper={upper} style={style} color={color} box={box} id={id} face={anchors.face} />
        <g transform={`translate(${fx} ${fy}) scale(${fk})`}>
          <Face style={style} rig={rig} ink={ink} />
        </g>
      </g>
    </svg>
  );
};
