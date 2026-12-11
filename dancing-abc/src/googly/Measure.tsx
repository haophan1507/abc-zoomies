// Debug still: measures DynaPuff glyphs (bbox + largest inscribed circles) and prints them.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { loadFont } from "@remotion/google-fonts/DynaPuff";

const { fontFamily, waitUntilDone } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });

type M = { box: number[]; circles: number[][] };
const measure = (L: string): M => {
  const F = 400, W = 700, H = 700, BASE = 520;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.font = `700 ${F}px ${fontFamily}`; g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillText(L, W / 2, BASE);
  const d = g.getImageData(0, 0, W, H).data;
  const ink = new Uint8Array(W * H);
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 127) { ink[y * W + x] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const dist = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) dist[k] = ink[k] ? 1e9 : 0;
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (ink[k]) dist[k] = Math.min(dist[k], dist[k - 1] + 1, dist[k - W] + 1, dist[k - W - 1] + 1.414, dist[k - W + 1] + 1.414); }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x > 0; x--) { const k = y * W + x; if (ink[k]) dist[k] = Math.min(dist[k], dist[k + 1] + 1, dist[k + W] + 1, dist[k + W + 1] + 1.414, dist[k + W - 1] + 1.414); }
  const pts: number[] = [];
  for (let k = 0; k < W * H; k++) if (dist[k] > 15) pts.push(k);
  pts.sort((a, b) => dist[b] - dist[a]);
  const picks: number[][] = [];
  for (const k of pts) { const x = k % W, y = (k / W) | 0; if (picks.every((p) => Math.hypot(p[0] - x, p[1] - y) > 80)) picks.push([x, y, dist[k]]); if (picks.length >= 3) break; }
  const n = (v: number) => Math.round((v / F) * 100);
  return { box: [n(x0 - W / 2), n(y0 - BASE), n(x1 - W / 2), n(y1 - BASE)], circles: picks.map(([x, y, r]) => [n(x - W / 2), n(y - BASE), n(r)]) };
};

export const Measure: React.FC<{ from: number }> = ({ from }) => {
  const [h] = useState(() => delayRender("measure"));
  const [data, setData] = useState<Record<string, M> | null>(null);
  useEffect(() => {
    waitUntilDone().then(() => {
      const o: Record<string, M> = {};
      for (let i = from; i < Math.min(26, from + 13); i++) { const L = String.fromCharCode(65 + i); o[L] = measure(L); }
      setData(o);
      continueRender(h);
    });
  }, [from, h]);
  if (!data) return null;
  const S = 200;
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <svg width={1920} height={1080}>
        {Object.entries(data).map(([L, m], i) => {
          const cx = 140 + (i % 7) * 270, by = 330 + Math.floor(i / 7) * 520;
          return (
            <g key={L}>
              {[-100, -80, -60, -40, -20, 0, 20, 40].map((v) => <line key={"h" + v} x1={cx - 130} x2={cx + 130} y1={by + (v * S) / 100} y2={by + (v * S) / 100} stroke={v === 0 ? "#f00" : "#ddd"} />)}
              {[-60, -40, -20, 0, 20, 40, 60].map((v) => <line key={"v" + v} y1={by - 210} y2={by + 30} x1={cx + (v * S) / 100} x2={cx + (v * S) / 100} stroke={v === 0 ? "#f00" : "#ddd"} />)}
              <text x={cx} y={by} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={S} fill="rgba(80,140,255,0.5)">{L}</text>
              {m.circles.map(([x, y, r], k) => <circle key={k} cx={cx + (x * S) / 100} cy={by + (y * S) / 100} r={(r * S) / 100} fill="none" stroke={["#e00", "#0a0", "#a0a"][k]} strokeWidth={2} />)}
              <text x={cx - 130} y={by + 70} fontSize={19} fontFamily="monospace">box {m.box.join(",")}</text>
              {m.circles.map(([x, y, r], k) => <text key={k} x={cx - 130} y={by + 95 + k * 24} fontSize={19} fontFamily="monospace" fill={["#e00", "#0a0", "#a0a"][k]}>{`c ${x},${y} r${r}`}</text>)}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
