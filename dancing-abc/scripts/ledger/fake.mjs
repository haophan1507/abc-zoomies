// A stand-in for Google on 127.0.0.1: Code.gs itself, run on a Sheet held in memory. For check.mjs, and for trying the
// app without a real Sheet:  node scripts/ledger/fake.mjs 4195   then, in a trial instance, connect http://127.0.0.1:4195/exec
import crypto from "node:crypto";
import http from "node:http";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import { codeFor } from "../lib/ledger.mjs";

class Sheet {
  constructor(name) {
    Object.assign(this, { name, cells: [], rows: 5, columns: 3, writes: 0 });
  }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  getLastRow() { return this.cells.reduce((m, r, i) => (r?.some((v) => v !== "" && v !== undefined) ? i + 1 : m), 0); }
  getLastColumn() { return this.cells.reduce((m, r) => Math.max(m, (r ?? []).reduce((k, v, i) => (v !== "" && v !== undefined ? i + 1 : k), 0)), 0); }
  getMaxRows() { return this.rows; }
  getMaxColumns() { return this.columns; }
  insertRowsAfter(_at, n) { this.rows += n; }
  insertColumnAfter() { this.columns++; }
  setFrozenRows() {}
  protect() { return { setDescription() { return this; }, setWarningOnly() { return this; } }; }
  getRange(r, c, h = 1, w = 1) {
    if (r < 1 || c < 1 || r + h - 1 > this.rows || c + w - 1 > this.columns) throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
    const put = (i, j, v) => {
      this.writes++;
      if (typeof v === "string" && v.startsWith("=")) throw new Error("a formula was written");
      (this.cells[i] ??= [])[j] = v;
    };
    const range = {
      getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => this.cells[r - 1 + i]?.[c - 1 + j] ?? "")),
      setValues: (vs) => { vs.forEach((l, i) => l.forEach((v, j) => put(r - 1 + i, c - 1 + j, v))); return range; },
      setValue: (v) => { put(r - 1, c - 1, v); return range; },
      insertCheckboxes: () => range, setNumberFormat: () => range, setFontWeight: () => range, setBackground: () => range,
      protect: () => this.protect(),
    };
    return range;
  }
}

export function fakeGoogle() {
  const book = {
    sheets: [new Sheet("Sheet1")],
    tz: "Etc/GMT",
    getSheetByName(n) { return this.sheets.find((s) => s.name === n) ?? null; },
    getSheets() { return this.sheets; },
    insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; },
    setSpreadsheetTimeZone(z) { this.tz = z; },
    getUrl: () => "https://docs.google.com/spreadsheets/d/fake/edit",
  };
  const state = { book, locked: false, down: null };
  const scope = vm.createContext({
    Date,
    SpreadsheetApp: { openById: () => book, flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => !state.locked, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => crypto.randomUUID() },
  });
  vm.runInContext(codeFor("fake"), scope);
  let answer = "";
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    if (state.down) return void res.writeHead(state.down, { "content-type": "text/html" }).end("<html>Google</html>");
    if (req.method === "POST") {
      scope.e = { postData: { contents: body } };
      answer = vm.runInContext("doPost(e)", scope).t;
      return void res.writeHead(302, { location: "/echo" }).end();
    }
    res.writeHead(200, { "content-type": "application/json" }).end(req.url === "/echo" ? answer : vm.runInContext("doGet()", scope).t);
  });
  return Object.assign(state, { server, listen: (port = 0) => new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}/exec`))) });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) console.log(await fakeGoogle().listen(Number(process.argv[2] ?? 0)));
