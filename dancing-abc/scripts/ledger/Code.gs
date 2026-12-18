// "Sổ video ABC": cửa nhận dữ liệu từ các máy làm video vào một Google Sheet.
// Dán toàn bộ đoạn này vào một dự án mới ở https://script.new (dự án đứng riêng, KHÔNG mở từ Tiện ích mở rộng của
// Sheet: ai sửa được Sheet thì cũng sửa được mã nằm trong nó), rồi Triển khai → Ứng dụng web.
// Đường dẫn nhận được là chìa khoá để ghi vào sổ: chỉ dán vào ứng dụng, đừng gửi lên mạng.

var SHEET_ID = "__SHEET_ID__";
var VERSION = 1;
var KEEP_RENDERS = 1000;

// [field, header, kind]; kind: text, date, check. Columns are found by their header, so they can be moved around.
var VIDEO = {
  name: "Video",
  id: "key",
  mine: ["posted", "link", "note", "hidden"],
  cols: [
    ["title", "Bài", "text"],
    ["set", "Bộ chữ", "text"],
    ["format", "Dạng", "text"],
    ["machines", "Bản đẹp ở máy", "text"],
    ["renderedAt", "Render lần cuối", "date"],
    ["length", "Độ dài", "text"],
    ["yt", "YouTube", "text"],
    ["ytAt", "Ngày đăng / giờ hẹn", "date"],
    ["posted", "Đã đăng", "check"],
    ["link", "Link", "text"],
    ["note", "Ghi chú", "text"],
    ["hidden", "Ẩn", "check"],
    ["key", "Mã", "text"],
  ],
};
var RENDER = {
  name: "Lịch sử render",
  id: "id",
  mine: [],
  cols: [
    ["at", "Lúc", "date"],
    ["kind", "Loại", "text"],
    ["title", "Bài", "text"],
    ["set", "Bộ chữ", "text"],
    ["options", "Lựa chọn", "text"],
    ["length", "Độ dài", "text"],
    ["file", "File", "text"],
    ["size", "Dung lượng", "text"],
    ["took", "Render mất", "text"],
    ["machine", "Máy", "text"],
    ["id", "Mã", "text"],
  ],
};

function doGet() {
  return out({ ok: true, app: "abc-ledger", version: VERSION });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return out({ ok: false, error: "busy" });
  try {
    var answer = sync(JSON.parse(e.postData.contents));
    SpreadsheetApp.flush();
    return out(answer);
  } catch (err) {
    return out({ ok: false, error: String((err && err.message) || err) });
  } finally {
    lock.releaseLock();
  }
}

function out(v) {
  return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);
}

function sync(req) {
  var book = SpreadsheetApp.openById(SHEET_ID);
  var videos = open(book, VIDEO, req.tz);
  var renders = open(book, RENDER, req.tz);
  var me = String((req.machine && req.machine.name) || "");
  var was = String((req.machine && req.machine.was) || "");

  videos.rows.forEach(function (r) {
    // a row written by hand: it gets a code of its own
    if (!r.v.key && r.v.title) set(videos, r, "key", "tay/" + Utilities.getUuid().slice(0, 8));
    if (was && me && was !== me) {
      var names = listOf(r.v.machines);
      if (names.indexOf(was) >= 0) set(videos, r, "machines", joined(names.filter(function (n) { return n !== was && n !== me; }).concat(me)));
    }
  });
  var byKey = {};
  videos.rows.forEach(function (r) {
    if (r.v.key && !byKey[r.v.key]) byKey[r.v.key] = r;
  });

  var fresh = [];
  (req.videos || []).forEach(function (p) {
    var r = byKey[p.key];
    if (!r) {
      r = { n: 0, v: { key: p.key } };
      byKey[p.key] = r;
      fresh.push(r);
    }
    Object.keys(p.values || {}).forEach(function (f) { set(videos, r, f, p.values[f]); });
    // only into a cell the person left empty
    Object.keys(p.fill || {}).forEach(function (f) { if (!r.v[f]) set(videos, r, f, p.fill[f]); });
    if (me && (p.have === true || p.have === false)) {
      var names = listOf(r.v.machines).filter(function (n) { return n !== me; });
      set(videos, r, "machines", joined(p.have ? names.concat(me) : names));
    }
  });
  (req.edits || []).forEach(function (p) {
    var r = byKey[p.key];
    if (r) VIDEO.mine.forEach(function (f) { if (p.values[f] !== undefined) set(videos, r, f, p.values[f]); });
  });
  append(videos, fresh);

  var had = {};
  renders.rows.forEach(function (r) { had[r.v.id] = true; });
  append(renders, (req.renders || []).filter(function (v) {
    if (!v.id || had[v.id]) return false;
    had[v.id] = true;
    return true;
  }).map(function (v) { return { n: 0, v: v }; }));

  return {
    ok: true,
    version: VERSION,
    sheetUrl: book.getUrl(),
    videos: videos.rows.map(plain).filter(function (v) { return v.key; }),
    renders: renders.rows.slice(-KEEP_RENDERS).map(plain),
  };
}

function listOf(s) {
  return String(s || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
}
function joined(names) {
  return names.slice().sort().join(", ");
}

// A row's values for the answer: dates as milliseconds.
function plain(r) {
  var o = {};
  Object.keys(r.v).forEach(function (f) {
    var x = r.v[f];
    o[f] = x instanceof Date ? x.getTime() : typeof x === "string" ? x.trim() : x;
  });
  return o;
}

// A value as the cell holds it. A text that would be a formula gets a space before it.
function cell(kind, v) {
  if (kind === "check") return v === true;
  if (v === null || v === undefined || v === "") return "";
  if (kind === "date") return new Date(Number(v));
  var s = String(v).slice(0, 5000);
  return /^[=+]/.test(s) ? " " + s : s;
}

// One cell of a row that is in the sheet already; a new row is written whole (append).
function set(t, r, f, v) {
  var c = t.at[f];
  if (!c) return;
  var now = cell(c.kind, v);
  r.v[f] = now;
  if (r.n) t.sheet.getRange(r.n, c.n).setValue(now);
}

function append(t, rows) {
  if (!rows.length) return;
  var from = t.sheet.getLastRow() + 1;
  var short = from + rows.length - 1 - t.sheet.getMaxRows();
  if (short > 0) t.sheet.insertRowsAfter(t.sheet.getMaxRows(), short + 100);
  var fields = Object.keys(t.at);
  fields.forEach(function (f) {
    var c = t.at[f];
    var range = t.sheet.getRange(from, c.n, rows.length, 1);
    if (c.kind === "check") range.insertCheckboxes();
    else range.setNumberFormat(c.kind === "date" ? "dd/mm/yyyy hh:mm" : "@");
    range.setValues(rows.map(function (r) {
      r.v[f] = cell(c.kind, r.v[f]);
      return [r.v[f]];
    }));
  });
  rows.forEach(function (r, i) {
    r.n = from + i;
    t.rows.push(r);
  });
}

// The tab, made the first time, and its rows by field. A column whose header is gone comes back at the end.
function open(book, def, tz) {
  var sheet = book.getSheetByName(def.name);
  var isNew = !sheet;
  if (isNew) {
    var all = book.getSheets();
    // the empty "Sheet1" of a new file is taken
    sheet = all.length === 1 && all[0].getLastRow() === 0 ? all[0].setName(def.name) : book.insertSheet(def.name, all.length);
    if (tz && def === VIDEO) book.setSpreadsheetTimeZone(tz);
  }
  var width = sheet.getLastColumn();
  var heads = width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
  var at = {};
  def.cols.forEach(function (c) {
    var n = heads.indexOf(c[1]) + 1;
    if (!n) {
      heads.push(c[1]);
      n = heads.length;
      if (n > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
      var head = sheet.getRange(1, n);
      head.setValue(c[1]);
      head.setFontWeight("bold");
      head.setBackground(def.mine.indexOf(c[0]) >= 0 ? "#ffe0b2" : "#e0e0e0");
    }
    at[c[0]] = { n: n, kind: c[2] };
  });
  if (isNew) {
    sheet.setFrozenRows(1);
    // a warning only: whoever has the link can still go on
    if (!def.mine.length) sheet.protect().setDescription("Máy tự ghi").setWarningOnly(true);
    else def.cols.forEach(function (c) {
      if (def.mine.indexOf(c[0]) < 0) sheet.getRange(1, at[c[0]].n, sheet.getMaxRows(), 1).protect().setDescription("Máy tự ghi").setWarningOnly(true);
    });
  }
  var last = sheet.getLastRow();
  var rows = [];
  if (last > 1) {
    sheet.getRange(2, 1, last - 1, heads.length).getValues().forEach(function (line, i) {
      var v = {};
      Object.keys(at).forEach(function (f) {
        var x = line[at[f].n - 1];
        v[f] = at[f].kind === "check" ? x === true : x instanceof Date ? x : String(x).trim();
      });
      rows.push({ n: i + 2, v: v });
    });
  }
  return { sheet: sheet, at: at, rows: rows };
}
