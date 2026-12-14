// One WebGL renderer for every solid 3D letter character on the page (browser only).
// A page may hold only a handful of WebGL contexts, and a video shows up to 26 letters at once, so characters do
// not own a context: each one asks this renderer to draw it and gets the picture copied into its own 2D canvas.
// Drawing is synchronous and depends only on its arguments: the same frame always gives the same picture.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { parse, type Font } from "opentype.js";
import { staticFile } from "remotion";
import type { Rig } from "../characters/glyphPoses";
import type { SolidStyle } from "../types";
import { outlineOf, SOLID_BASE_Y } from "./glyphOutline";
import { EYE_X, faceSpot, MOUTH_Y } from "./faceSpot";
import { buildPuffMesh, heightAt, type PuffMesh } from "./puffMesh";

/** The part of the character space a canvas shows (y up, feet at 0): room for raised arms and for the shoes. */
export const SOLID_BOX = { x: -90, y: -8, w: 180, h: 160 };

const PUFF = { cell: 0.5, R: 10, T: 10 };
const FOV = 18;
const ARM = 21;
const LEG = 14;
const HIP_Y = SOLID_BASE_Y + 2;
const LIMB_R = 2.7;

// ---- fonts -------------------------------------------------------------------------------------------------------

const fonts = new Map<string, Font>();
const loading = new Map<string, Promise<void>>();

export const solidFontReady = (file: string): boolean => fonts.has(file);

export const loadSolidFont = (file: string): Promise<void> => {
  let p = loading.get(file);
  if (!p) {
    p = fetch(staticFile(file))
      .then((r) => {
        if (!r.ok) throw new Error(`solid font ${file}: HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((buf) => {
        fonts.set(file, parse(buf));
      });
    loading.set(file, p);
  }
  return p;
};

// ---- the stage: renderer, camera, lights, and one set of face and limb parts reused for every letter -------------

type Body = { geo: THREE.BufferGeometry; shine: THREE.BufferGeometry | null; mesh: PuffMesh; /** x, y of the eye line (y up) and scale */ face: [number, number, number]; /** extra outward swing (degrees) per arm so a hanging hand does not rest on the letter */ armOut: [number, number] };

type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Group;
  body: THREE.Mesh;
  shine: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
  inkMat: THREE.MeshPhysicalMaterial;
  limbMat: THREE.MeshPhysicalMaterial;
  shoeMat: THREE.MeshPhysicalMaterial;
  blushMat: THREE.MeshBasicMaterial;
  eyes: { open: THREE.Group; closed: THREE.Mesh }[];
  blush: THREE.Mesh[];
  smile: THREE.Mesh;
  mouth: THREE.Group;
  arms: { upper: THREE.Mesh; fore: THREE.Mesh; shoulder: THREE.Mesh; elbow: THREE.Mesh; hand: THREE.Mesh }[];
  legs: { leg: THREE.Mesh; shoe: THREE.Mesh }[];
  bodies: Map<string, Body>;
};

let stage: Stage | null = null;

const arc = (ax: number, ay: number, mx: number, my: number, bx: number, by: number, r: number): THREE.BufferGeometry => {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax, ay, 0), new THREE.Vector3(mx, my, 0), new THREE.Vector3(bx, by, 0));
  return new THREE.TubeGeometry(curve, 20, r, 10, false);
};

const makeStage = (): Stage => {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(256, 256, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  pmrem.dispose();
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffe4d0, 0.45));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(-250, 600, 500);
  scene.add(key);
  // level camera: the z=0 plane of SOLID_BOX fills the picture exactly, so feet land where the engine puts them
  const camera = new THREE.PerspectiveCamera(FOV, SOLID_BOX.w / SOLID_BOX.h, 100, 2000);
  const cy = SOLID_BOX.y + SOLID_BOX.h / 2;
  camera.position.set(SOLID_BOX.x + SOLID_BOX.w / 2, cy, SOLID_BOX.h / 2 / Math.tan((FOV * Math.PI) / 360));
  camera.updateMatrixWorld();

  const bodyMat = new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.55, clearcoatRoughness: 0.1, emissiveIntensity: 0.16 });
  const inkMat = new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  const limbMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, emissiveIntensity: 0.12 });
  const shoeMat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15, emissiveIntensity: 0.1 });
  const blushMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tongue = new THREE.MeshStandardMaterial({ color: 0xff7e95, roughness: 0.5 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });

  const root = new THREE.Group();
  scene.add(root);
  const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
  const shine = new THREE.Mesh(new THREE.BufferGeometry(), shineMat);
  root.add(body, shine);

  const ball = new THREE.SphereGeometry(1, 32, 24);
  const rod = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = root) => {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  };

  const closedGeo = arc(-5, -1, 0, 5.2, 5, -1, 1.15);
  const eyes = [-1, 1].map(() => {
    const open = new THREE.Group();
    root.add(open);
    part(ball, inkMat, open).scale.set(5.6, 6.6, 3.2);
    const h1 = part(ball, white, open);
    h1.position.set(1.9, 2.5, 2.7);
    h1.scale.setScalar(1.9);
    const h2 = part(ball, white, open);
    h2.position.set(-1.7, -2.4, 2.5);
    h2.scale.setScalar(0.8);
    return { open, closed: part(closedGeo, inkMat) };
  });
  const blush = [-1, 1].map(() => part(ball, blushMat));
  const smile = part(arc(-5.2, 2.6, 0, -3.6, 5.2, 2.6, 1.45), inkMat);
  const mouth = new THREE.Group();
  root.add(mouth);
  const hole = new THREE.Shape();
  hole.moveTo(-5, 3.6);
  hole.lineTo(5, 3.6);
  hole.quadraticCurveTo(5, -3.8, 0, -3.8);
  hole.quadraticCurveTo(-5, -3.8, -5, 3.6);
  part(new THREE.ExtrudeGeometry(hole, { depth: 1.6, bevelEnabled: false, curveSegments: 16 }), inkMat, mouth).position.z = -0.8;
  const tng = part(ball, tongue, mouth);
  tng.position.set(0, -1.6, 0.9);
  tng.scale.set(2.9, 1.8, 0.5);

  const arms = [-1, 1].map(() => ({ upper: part(rod, limbMat), fore: part(rod, limbMat), shoulder: part(ball, limbMat), elbow: part(ball, limbMat), hand: part(ball, limbMat) }));
  const legs = [-1, 1].map(() => ({ leg: part(rod, limbMat), shoe: part(ball, shoeMat) }));

  return { renderer, scene, camera, root, body, shine, bodyMat, inkMat, limbMat, shoeMat, blushMat, eyes, blush, smile, mouth, arms, legs, bodies: new Map() };
};

/** A cartoon highlight: a small white patch lying on the curved surface, on the thickest part up and to the left. */
const shineGeometry = (m: PuffMesh): THREE.BufferGeometry | null => {
  const { x0, y0, cell, nx, ny, d } = m.field;
  const want = Math.min(m.maxD, PUFF.R) * 0.8;
  let best = -Infinity;
  let cx = 0;
  let cy = 0;
  for (let j = 0; j < ny; j += 2)
    for (let i = 0; i < nx; i += 2) {
      if (d[j * nx + i] < want) continue;
      const x = x0 + i * cell;
      const y = y0 + j * cell;
      const score = y - x * 0.8;
      if (score > best) {
        best = score;
        cx = x;
        cy = y;
      }
    }
  if (best === -Infinity) return null;
  const rx = Math.min(6, want * 0.75);
  const ry = rx * 0.45;
  const rot = 0.5;
  const rings = 5;
  const segs = 28;
  const pos: number[] = [];
  const idx: number[] = [];
  const at = (u: number, v: number) => {
    const x = cx + u * Math.cos(rot) - v * Math.sin(rot);
    const y = cy + u * Math.sin(rot) + v * Math.cos(rot);
    pos.push(x, y, heightAt(m, PUFF, x, y) + 0.2);
  };
  at(0, 0);
  for (let r = 1; r <= rings; r++)
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      at((Math.cos(a) * rx * r) / rings, (Math.sin(a) * ry * r) / rings);
    }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + ((s + 1) % segs));
  for (let r = 1; r < rings; r++)
    for (let s = 0; s < segs; s++) {
      const a = 1 + (r - 1) * segs + s;
      const b = 1 + (r - 1) * segs + ((s + 1) % segs);
      idx.push(a, a + segs, b + segs, a, b + segs, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
};

/** x of the arm root: just inside the outer edge of the stroke the shoulder anchor is on. */
const armRoot = (m: PuffMesh, ax: number, ay: number, side: number): number => {
  let ex = ax;
  if (heightAt(m, PUFF, ax, ay) > 0) while (heightAt(m, PUFF, ex + side * 0.5, ay) > 0 && Math.abs(ex - ax) < 40) ex += side * 0.5;
  return ex - side * 3;
};

const REST_ARM = -22; // the hanging arm of the stand pose, degrees

/** How much further out the resting arm must swing for the hand to clear the letter. */
const armOutFor = (m: PuffMesh, ax: number, ay: number, side: number): number => {
  const sx = armRoot(m, ax, ay, side);
  for (let out = 0; out <= 60; out += 5) {
    const r = ((REST_ARM - out) * Math.PI) / 180;
    if (heightAt(m, PUFF, sx - side * Math.sin(r) * ARM, ay - Math.cos(r) * ARM) === 0) return out;
  }
  return 60;
};

const bodyFor = (s: Stage, style: SolidStyle, upper: string): Body => {
  const key = `${style.fontFile}|${upper}`;
  let b = s.bodies.get(key);
  if (!b) {
    const font = fonts.get(style.fontFile);
    if (!font) throw new Error(`solid font ${style.fontFile} is not loaded; await loadSolidFont() first`);
    const mesh = buildPuffMesh(outlineOf(font, upper, style.metrics).contours, PUFF);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    geo.computeVertexNormals();
    b = { geo, shine: shineGeometry(mesh), mesh, face: faceSpot(mesh), armOut: [0, 0] };
    const an = style.metrics.letters[upper]?.anchors;
    if (an) b.armOut = [armOutFor(mesh, an.arms[0], 100 - an.arms[1], -1), armOutFor(mesh, an.arms[2], 100 - an.arms[3], 1)];
    s.bodies.set(key, b);
  }
  return b;
};

// ---- posing -------------------------------------------------------------------------------------------------------

const UP = new THREE.Vector3(0, 1, 0);
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();
const vd = new THREE.Vector3();

/** Stretch a unit rod from a to b. */
const span = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number) => {
  vd.subVectors(b, a);
  const len = Math.max(1e-4, vd.length());
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(r, len, r);
  m.quaternion.setFromUnitVectors(UP, vd.divideScalar(len));
};

const fallbackAnchors = (hw: number) => ({ face: [0, 34, 1] as [number, number, number], arms: [-hw * 0.78, 48, hw * 0.78, 48] as [number, number, number, number], hips: [-8, 8] as [number, number] });

const pose = (s: Stage, b: Body, style: SolidStyle, upper: string, rig: Rig, turn: number) => {
  const h = (x: number, y: number) => heightAt(b.mesh, PUFF, x, y);
  const an = style.metrics.letters[upper]?.anchors ?? fallbackAnchors(30);
  s.root.rotation.set(0, turn, (-rig.tilt * Math.PI) / 180);

  // face: every feature sits on the surface where it is
  const [fx, fy, fk] = b.face;
  // The face is one flat sticker on top of the letter: eyes and mouth share the highest point of the surface under
  // them, so nothing sinks into a curved stroke. Each cheek rides on the highest point under its own footprint.
  const top = (ox: number, oy: number, rx: number, ry: number) => {
    let z = 0;
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) z = Math.max(z, h(fx + (ox + u * rx) * fk, fy + (oy + v * ry) * fk));
    return z;
  };
  const faceZ = Math.max(top(-EYE_X, 0, 5.6, 6.6), top(EYE_X, 0, 5.6, 6.6), top(0, MOUTH_Y, 5, 4));
  const put = (o: THREE.Object3D, ox: number, oy: number, z: number) => o.position.set(fx + ox * fk, fy + oy * fk, z);
  [-1, 1].forEach((side, i) => {
    const e = s.eyes[i];
    e.open.visible = !rig.eyesClosed;
    e.closed.visible = rig.eyesClosed;
    put(e.open, side * EYE_X, 0, faceZ + 0.4 * fk);
    e.open.scale.setScalar(fk);
    put(e.closed, side * EYE_X, 0, faceZ + 0.9 * fk);
    e.closed.scale.setScalar(fk);
    put(s.blush[i], side * 17, -7, Math.min(faceZ, top(side * 17, -7, 4.6, 2.9)) + 0.5 * fk);
    s.blush[i].scale.set(4.6 * fk, 2.9 * fk, 0.5 * fk);
  });
  s.smile.visible = !rig.mouthOpen;
  s.mouth.visible = rig.mouthOpen;
  put(s.smile, 0, MOUTH_Y + 1, faceZ + 0.9 * fk);
  s.smile.scale.setScalar(fk);
  put(s.mouth, 0, MOUTH_Y, faceZ + 0.9 * fk);
  s.mouth.scale.setScalar(fk);

  // arms: from the outer edge of the stroke the shoulder is on, a little in front of the body
  [-1, 1].forEach((side, i) => {
    const ax = an.arms[i * 2];
    const ay = 100 - an.arms[i * 2 + 1];
    const sx = armRoot(b.mesh, ax, ay, side);
    const deg = i === 0 ? rig.armL : rig.armR;
    // the outward correction applies in full to a hanging arm and fades out as the arm is raised
    const r = ((deg - b.armOut[i] * Math.max(0, Math.min(1, (deg + 90) / (90 + REST_ARM)))) * Math.PI) / 180;
    const dx = -side * Math.sin(r);
    const dy = -Math.cos(r);
    va.set(sx, ay, 2);
    vc.set(sx + dx * ARM, ay + dy * ARM, 7);
    vb.set((va.x + vc.x) / 2 + side * 1.2, (va.y + vc.y) / 2 - 1.2, 5);
    const a = s.arms[i];
    span(a.upper, va, vb, LIMB_R);
    span(a.fore, vb, vc, LIMB_R);
    a.shoulder.position.copy(va);
    a.shoulder.scale.setScalar(LIMB_R);
    a.elbow.position.copy(vb);
    a.elbow.scale.setScalar(LIMB_R);
    a.hand.position.copy(vc);
    a.hand.scale.setScalar(5.2);
  });

  // legs hang from the bottom strokes and end in round shoes
  [-1, 1].forEach((side, i) => {
    const x0 = an.hips[i];
    const r = ((i === 0 ? rig.legL : rig.legR) * Math.PI) / 180;
    va.set(x0, HIP_Y, 0);
    vb.set(x0 + side * Math.sin(r) * LEG, HIP_Y - Math.cos(r) * LEG, 0);
    const l = s.legs[i];
    span(l.leg, va, vb, LIMB_R);
    l.shoe.position.set(vb.x + side * 1.4, vb.y - 0.2, 3.2);
    l.shoe.rotation.set(0, 0, -side * r * 0.6);
    l.shoe.scale.set(5.6, 3.8, 8);
  });
};

export type SolidDraw = { upper: string; color: string; style: SolidStyle; rig: Rig; /** radians around the vertical axis */ turn: number; pxW: number; pxH: number };

/** Draw one character into the whole of `target` (a canvas of pxW × pxH showing SOLID_BOX). The font must be loaded. */
export const drawSolid = (target: CanvasRenderingContext2D, d: SolidDraw): void => {
  const s = (stage ??= makeStage());
  const { renderer } = s;
  const w = Math.max(1, Math.round(d.pxW));
  const hgt = Math.max(1, Math.round(d.pxH));
  const cv = renderer.domElement;
  if (cv.width < w || cv.height < hgt) renderer.setSize(Math.max(cv.width, Math.ceil(w / 256) * 256), Math.max(cv.height, Math.ceil(hgt / 256) * 256), false);

  const b = bodyFor(s, d.style, d.upper);
  s.body.geometry = b.geo;
  s.shine.visible = b.shine !== null;
  if (b.shine) s.shine.geometry = b.shine;
  s.bodyMat.color.set(d.color);
  s.bodyMat.emissive.set(d.color);
  s.inkMat.color.set(d.style.ink);
  s.limbMat.color.set(d.style.limb);
  s.limbMat.emissive.set(d.style.limb);
  s.shoeMat.color.set(d.style.shoe);
  s.shoeMat.emissive.set(d.style.shoe);
  s.blushMat.color.set(d.style.blush);
  pose(s, b, d.style, d.upper, d.rig, d.turn);

  renderer.setViewport(0, 0, w, hgt);
  renderer.setScissor(0, 0, w, hgt);
  renderer.setScissorTest(true);
  renderer.clear();
  renderer.render(s.scene, s.camera);
  target.clearRect(0, 0, w, hgt);
  target.drawImage(cv, 0, cv.height - hgt, w, hgt, 0, 0, w, hgt);
};
