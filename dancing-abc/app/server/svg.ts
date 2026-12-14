// The check every word picture passes before it is written (one Claude drew or one the user chose): an SVG is
// parsed and kept only if all of it is on the allow-list of plain drawing (shapes, paths, gradients, clipping),
// then written out again from what was parsed, so nothing the list does not know reaches the file. A PNG is
// only checked to be a whole one (its first chunk and its end). Plain TypeScript with only node's own modules: the
// server and a node one-liner can load it.
import zlib from "node:zlib";

export const MAX_SVG = 200 * 1024;
export const MAX_PNG = 2 * 1024 * 1024;

const ELEMENTS = new Set(["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "linearGradient", "radialGradient", "stop", "clipPath"]);

// presentation and geometry attributes; anything else (on*, style sheets, links out, foreign namespaces) is refused
const ATTRIBUTES = new Set([
  "id",
  "x",
  "y",
  "width",
  "height",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x1",
  "y1",
  "x2",
  "y2",
  "fx",
  "fy",
  "fr",
  "d",
  "points",
  "pathLength",
  "viewBox",
  "preserveAspectRatio",
  "transform",
  "offset",
  "gradientUnits",
  "gradientTransform",
  "spreadMethod",
  "clipPathUnits",
  "clip-path",
  "clip-rule",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-opacity",
  "stop-color",
  "stop-opacity",
  "opacity",
  "color",
  "display",
  "visibility",
  "paint-order",
  "vector-effect",
  "shape-rendering",
  "style",
  "version",
  "href",
  "xlink:href",
  "xmlns",
  "xmlns:xlink",
]);
const NAMESPACES: Record<string, string> = { xmlns: "http://www.w3.org/2000/svg", "xmlns:xlink": "http://www.w3.org/1999/xlink" };
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const MAX_DEPTH = 64;
const MAX_ELEMENTS = 5000;

type Node = { name: string; attrs: [string, string][]; children: Node[] };
export type Checked = { ok: true; data: Buffer; ext: ".svg" | ".png" } | { ok: false; why: string };

class Refused extends Error {}
const refuse = (why: string): never => {
  throw new Refused(why);
};

// "&amp;", "&#106;", "&#x6A;" → their characters; any other entity (a DTD's) is refused
function decode(text: string): string {
  return text.replace(/&([^;&]*);?/g, (all, name: string) => {
    if (!all.endsWith(";")) refuse("dấu & lẻ");
    const num = /^#(?:x([0-9a-fA-F]{1,6})|([0-9]{1,7}))$/.exec(name);
    if (num) {
      const code = num[1] ? parseInt(num[1], 16) : Number(num[2]);
      if (code === 0 || code > 0x10ffff) refuse("mã ký tự sai");
      return String.fromCodePoint(code);
    }
    if (!Object.hasOwn(ENTITIES, name)) refuse(`thực thể &${name};`);
    return ENTITIES[name];
  });
}

const ID_REF = /^#[A-Za-z_][\w.-]*$/;

// a value may point only inside the picture: url(#id), and nothing a style sheet could read as more
function checkValue(name: string, value: string): void {
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/.test(value)) refuse(`ký tự lạ trong ${name}`);
  if ((name === "href" || name === "xlink:href") && !ID_REF.test(value)) refuse(`${name} trỏ ra ngoài hình`);
  for (const m of value.matchAll(/url\s*\(([^)]*)\)?/gi)) {
    if (!/^url\(#[A-Za-z_][\w.-]*\)$/.test(m[0])) refuse(`${name} có url(...) trỏ ra ngoài hình`);
  }
  if (/\burl\b|\\|@|expression|javascript:|data:/i.test(value.replace(/url\(#[A-Za-z_][\w.-]*\)/g, ""))) refuse(`${name} có nội dung lạ`);
  if (Object.hasOwn(NAMESPACES, name) && value !== NAMESPACES[name]) refuse(`${name} lạ`);
}

const NAME = /^[A-Za-z_][\w.:-]*/;
const SPACE = /^[ \t\r\n]*/;

/** parses `text` as an SVG of the allowed elements only; throws Refused otherwise */
function parse(text: string): Node {
  let at = 0;
  let count = 0;
  const skipSpace = () => {
    at += SPACE.exec(text.slice(at))![0].length;
  };
  // what may stand between elements: spaces and plain comments (dropped)
  const skipMisc = () => {
    for (;;) {
      skipSpace();
      if (text.startsWith("<!--", at)) {
        const end = text.indexOf("-->", at + 4);
        if (end < 0) refuse("ghi chú không đóng");
        const body = text.slice(at + 4, end);
        if (body.includes("--") || /[<>]/.test(body)) refuse("ghi chú lạ");
        at = end + 3;
        continue;
      }
      return;
    }
  };

  const element = (depth: number): Node => {
    if (depth > MAX_DEPTH) refuse("lồng quá sâu");
    if (++count > MAX_ELEMENTS) refuse("quá nhiều phần tử");
    if (text[at] !== "<") refuse("thiếu thẻ");
    at++;
    const name = NAME.exec(text.slice(at))?.[0];
    if (!name) refuse(text.startsWith("<!", at - 1) || text.startsWith("<?", at - 1) ? "khai báo hoặc lệnh xử lý" : "thẻ sai");
    if (!ELEMENTS.has(name!)) refuse(`phần tử <${name}>`);
    at += name!.length;
    const node: Node = { name: name!, attrs: [], children: [] };
    const seen = new Set<string>();
    for (;;) {
      const before = at;
      skipSpace();
      if (text.startsWith("/>", at)) {
        at += 2;
        return node;
      }
      if (text[at] === ">") {
        at++;
        break;
      }
      if (at === before) refuse("thuộc tính dính nhau");
      const attr = NAME.exec(text.slice(at))?.[0];
      if (!attr) refuse("thuộc tính sai");
      if (!ATTRIBUTES.has(attr!)) refuse(`thuộc tính ${attr}`);
      if (seen.has(attr!)) refuse(`thuộc tính ${attr} hai lần`);
      seen.add(attr!);
      at += attr!.length;
      skipSpace();
      if (text[at] !== "=") refuse(`thuộc tính ${attr} không có giá trị`);
      at++;
      skipSpace();
      const quote = text[at];
      if (quote !== '"' && quote !== "'") refuse(`giá trị ${attr} không có ngoặc`);
      const end = text.indexOf(quote, at + 1);
      if (end < 0) refuse(`giá trị ${attr} không đóng`);
      const value = decode(text.slice(at + 1, end));
      at = end + 1;
      checkValue(attr!, value);
      node.attrs.push([attr!, value]);
    }
    // children: elements, spaces and comments only (a picture has no text)
    for (;;) {
      skipMisc();
      if (text.startsWith("</", at)) {
        at += 2;
        if (!text.startsWith(node.name, at)) refuse(`</${node.name}> sai chỗ`);
        at += node.name.length;
        skipSpace();
        if (text[at] !== ">") refuse("thẻ đóng sai");
        at++;
        return node;
      }
      if (at >= text.length) refuse(`<${node.name}> không đóng`);
      if (text[at] !== "<") refuse("có chữ trong hình");
      node.children.push(element(depth + 1));
    }
  };

  // only an XML declaration may come first; any other <? or <! (DOCTYPE, ENTITY, CDATA) is refused
  const decl = /^\uFEFF?<\?xml(?:[ \t\r\n]+[a-z]+[ \t\r\n]*=[ \t\r\n]*("[\w.-]*"|'[\w.-]*'))*[ \t\r\n]*\?>/.exec(text);
  if (decl) at = decl[0].length;
  else if (text.startsWith("\uFEFF")) at = 1;
  skipMisc();
  const root = element(0);
  skipMisc();
  if (at !== text.length) refuse("còn thứ khác sau hình");
  if (root.name !== "svg") refuse("không bắt đầu bằng <svg>");
  const box = root.attrs.find(([n]) => n === "viewBox")?.[1] ?? "";
  const nums = box.trim().split(/[\s,]+/).map(Number);
  if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) refuse("<svg> không có viewBox đúng");
  return root;
}

const escape = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function write(node: Node, depth: number): string {
  let attrs = node.attrs;
  // the root always names the SVG namespace, or an <img> does not draw it
  if (depth === 0) attrs = [["xmlns", NAMESPACES.xmlns], ...attrs.filter(([n]) => n !== "xmlns")];
  const open = `<${node.name}${attrs.map(([n, v]) => ` ${n}="${escape(v)}"`).join("")}`;
  if (!node.children.length) return `${open}/>`;
  return `${open}>\n${node.children.map((c) => write(c, depth + 1)).join("\n")}\n</${node.name}>`;
}

/** an SVG text, checked and written out again; why = what was refused (for the log, not for the user) */
export function cleanSvg(text: string): { ok: true; svg: string } | { ok: false; why: string } {
  if (Buffer.byteLength(text, "utf8") > MAX_SVG) return { ok: false, why: "lớn hơn 200 KB" };
  try {
    return { ok: true, svg: write(parse(text), 0) + "\n" };
  } catch (err) {
    if (err instanceof Refused) return { ok: false, why: err.message };
    throw err;
  }
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// the last chunk of every PNG: length 0, "IEND", its CRC
const PNG_END = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

/** why a file that starts like a PNG is not a whole one: its first chunk (IHDR, the size and kind) or its end is wrong */
function pngProblem(data: Buffer): string | null {
  if (data.length < 8 + 25 + PNG_END.length) return "PNG ngắn quá";
  // IHDR: length 13, then width, height, bit depth, colour type, compression, filter, interlace, then its CRC
  if (data.readUInt32BE(8) !== 13 || data.toString("latin1", 12, 16) !== "IHDR") return "PNG không bắt đầu bằng IHDR";
  if (zlib.crc32(data.subarray(12, 29)) !== data.readUInt32BE(29)) return "IHDR của PNG hỏng";
  const [w, h, depth, colour] = [data.readUInt32BE(16), data.readUInt32BE(20), data[24], data[25]];
  const depths: Record<number, number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
  if (!w || !h || !depths[colour]?.includes(depth) || data[26] !== 0 || data[27] !== 0 || data[28] > 1) return "IHDR của PNG sai";
  if (!data.subarray(data.length - PNG_END.length).equals(PNG_END)) return "PNG không có IEND ở cuối (file bị cắt?)";
  return null;
}

/** a file the user chose: a PNG (checked to be a whole one, kept as it is) or an SVG (cleanSvg) */
export function checkPicture(data: Buffer): Checked {
  if (data.subarray(0, 8).equals(PNG_MAGIC)) {
    if (data.length > MAX_PNG) return { ok: false, why: "PNG lớn hơn 2 MB" };
    const bad = pngProblem(data);
    return bad ? { ok: false, why: bad } : { ok: true, data, ext: ".png" };
  }
  if (data.length > MAX_SVG) return { ok: false, why: "lớn hơn 200 KB" };
  const text = new TextDecoder("utf-8", { fatal: false }).decode(data);
  const r = cleanSvg(text);
  return r.ok ? { ok: true, data: Buffer.from(r.svg, "utf8"), ext: ".svg" } : r;
}

/** the SVG in Claude's answer: whatever stands around it (a sentence, a code fence) is left out */
export function svgOfReply(reply: string): string | null {
  const start = reply.indexOf("<svg");
  const end = reply.lastIndexOf("</svg>");
  return start >= 0 && end > start ? reply.slice(start, end + "</svg>".length) : null;
}
