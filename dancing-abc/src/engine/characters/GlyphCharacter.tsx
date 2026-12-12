// A code-drawn letter character: the glyph as its body, with a face, thin arms with mitten hands and
// little legs with shoes. Pose changes blend the limb rig instead of cross-fading two images.
import React, { useId } from "react";
import { useSet } from "../SetContext";
import type { GlyphStyle } from "../types";
import type { CharacterProps } from "./Character";
import { BASELINE, GLYPH_TOP, GlyphBody, faceAt, glyphBox } from "./glyphBodies";
import { lerpRig, rigFor, type Rig } from "./glyphPoses";

// SVG space: character 100 tall, feet at y=100, centered on x=0; room around for raised arms.
const VB = { x: -90, y: -50, w: 180, h: 155 };
const ARM = 24;
const LEG = 14;
const HIP_Y = BASELINE - 2;
const FACE_Y = GLYPH_TOP + 33; // middle of the face, the point face nudges scale around

/** Unit vector of a limb hanging down, swung outward by deg on the given side (-1 left, 1 right). */
const dir = (deg: number, side: number): [number, number] => {
  const r = (deg * Math.PI) / 180;
  return [-side * Math.sin(r), Math.cos(r)];
};

const Face: React.FC<{ style: GlyphStyle; hw: number; rig: Rig; ink: string }> = ({ style, hw, rig, ink }) => {
  const { eye, blush, mouth } = style.face;
  const cy = GLYPH_TOP + 30;
  const ex = Math.max(5.5, Math.min(11, hw * 0.33));
  const big = eye === "sparkle" ? 1.25 : 1;
  const eyeAt = (x: number) => {
    if (rig.eyesClosed)
      return <path key={x} d={`M${x - 3.4} ${cy + 0.5} q 3.4 -4 6.8 0`} fill="none" stroke={ink} strokeWidth={1.6} strokeLinecap="round" />;
    if (eye === "pixel") return <rect key={x} x={x - 2.6} y={cy - 3.4} width={5.2} height={6.8} fill={ink} />;
    return (
      <g key={x}>
        <ellipse cx={x} cy={cy} rx={3.3 * big} ry={3.9 * big} fill={ink} />
        <circle cx={x + 1.1 * big} cy={cy - 1.4 * big} r={1.25 * big} fill="#FFFFFF" />
        {eye === "sparkle" ? <circle cx={x - 1.3} cy={cy + 1.8} r={0.7} fill="#FFFFFF" /> : null}
      </g>
    );
  };
  const my = cy + 6;
  const open = rig.mouthOpen || mouth === "open";
  return (
    <g>
      {blush ? [-1, 1].map((s) => <ellipse key={s} cx={s * (ex + 4.2)} cy={cy + 5} rx={3.2} ry={1.9} fill={blush} opacity={0.85} />) : null}
      {eyeAt(-ex)}
      {eyeAt(ex)}
      {open ? (
        <g>
          <path d={`M-3.4 ${my - 0.6} h6.8 q0 5.2 -3.4 5.2 q-3.4 0 -3.4 -5.2 z`} fill={ink} />
          <ellipse cx={0} cy={my + 3} rx={1.9} ry={1.2} fill="#FF7E95" />
        </g>
      ) : (
        <path d={`M-3 ${my} q 3 3.6 6 0`} fill="none" stroke={ink} strokeWidth={1.5} strokeLinecap="round" />
      )}
    </g>
  );
};

const Limbs: React.FC<{ limbs: NonNullable<GlyphStyle["limbs"]>; outline: string; hw: number; rig: Rig; part: "legs" | "arms" }> = ({ limbs, outline, hw, rig, part }) => {
  const w = limbs.width * 100;
  if (part === "arms")
    return (
      <g>
        {([[-1, rig.armL], [1, rig.armR]] as const).map(([side, a]) => {
          const [dx, dy] = dir(a, side);
          const sx = side * hw * 0.78;
          const sy = GLYPH_TOP + 44;
          const hx = sx + dx * ARM;
          const hy = sy + dy * ARM;
          // a soft elbow: bend the middle slightly toward the body's outside/down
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
  const hx = Math.max(4.5, Math.min(13, hw * 0.45));
  return (
    <g>
      {([[-1, rig.legL], [1, rig.legR]] as const).map(([side, a]) => {
        const r = (a * Math.PI) / 180;
        const x0 = side * hx;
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
  const { ink } = useSet().set.palette;
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const rig = look.prev === look.pose ? rigFor(look.pose) : lerpRig(rigFor(look.prev), rigFor(look.pose), look.fade);
  const box = glyphBox(upper, style);
  const s = height / 100;
  const [fdx, fdy, fk] = faceAt(upper, style);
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
        {style.limbs ? <Limbs limbs={style.limbs} outline={style.outline} hw={box.hw} rig={rig} part="legs" /> : null}
        {style.limbs ? <Limbs limbs={style.limbs} outline={style.outline} hw={box.hw} rig={rig} part="arms" /> : null}
        <GlyphBody upper={upper} style={style} color={color} box={box} id={id} />
        <g transform={`translate(${fdx} ${fdy + FACE_Y}) scale(${fk}) translate(0 ${-FACE_Y})`}>
          <Face style={style} hw={box.hw} rig={rig} ink={ink} />
        </g>
      </g>
    </svg>
  );
};
