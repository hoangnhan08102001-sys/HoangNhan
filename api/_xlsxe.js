// Sửa file Excel có sẵn (mẫu SharePoint) mà GIỮ NGUYÊN định dạng, công thức, ảnh, các sheet khác.
// Chỉ đụng vào: giá trị các ô được ghi, và chèn thêm dòng (dời các dòng bên dưới, công thức, vùng gộp ô,
// bảng (Table), định dạng có điều kiện, ảnh… theo đúng cách Excel làm khi "Insert row").
// Dùng chung được cho Node (zlib) và trình duyệt (truyền hàm nén vào).
'use strict';

/* ---------------- ZIP ---------------- */
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const u16 = (b, o) => b[o] | (b[o + 1] << 8), u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const enc = new TextEncoder(), dec = new TextDecoder('utf-8');

function unzip(buf, Z) {
  let e = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (u32(buf, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Không phải file Excel (.xlsx)');
  const n = u16(buf, e + 10); let p = u32(buf, e + 16); const files = new Map();
  for (let k = 0; k < n; k++) {
    if (u32(buf, p) !== 0x02014b50) break;
    const method = u16(buf, p + 10), crc = u32(buf, p + 16), csize = u32(buf, p + 20), usize = u32(buf, p + 24), nl = u16(buf, p + 28), xl = u16(buf, p + 30), cl = u16(buf, p + 32), lo = u32(buf, p + 42);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl));
    const ln = u16(buf, lo + 26), lx = u16(buf, lo + 28), s = lo + 30 + ln + lx;
    files.set(name, { method, crc, csize, usize, raw: buf.subarray(s, s + csize) });
    p += 46 + nl + xl + cl;
  }
  return {
    names: () => [...files.keys()],
    has: (nm) => files.has(nm),
    bytes(nm) { const f = files.get(nm); if (!f) return null; if (f.data) return f.data; return f.method === 8 ? Z.inflate(f.raw) : f.raw; },
    text(nm) { const b = this.bytes(nm); return b == null ? null : dec.decode(b); },
    put(nm, str) { const data = typeof str === 'string' ? enc.encode(str) : str; files.set(nm, { data, changed: true }); },
    del(nm) { files.delete(nm); },
    build() {
      const parts = [], cen = []; let off = 0;
      for (const [name, f] of files) {
        const nm = enc.encode(name); let method, crc, csize, usize, raw;
        if (f.changed) { const d = f.data; raw = Z.deflate(d); method = 8; crc = crc32(d); csize = raw.length; usize = d.length; }
        else ({ method, crc, csize, usize, raw } = f);
        const h = new Uint8Array(30), hv = new DataView(h.buffer);
        hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(6, 0x0800, true); hv.setUint16(8, method, true);
        hv.setUint32(14, crc, true); hv.setUint32(18, csize, true); hv.setUint32(22, usize, true); hv.setUint16(26, nm.length, true);
        parts.push(h, nm, raw);
        const c = new Uint8Array(46), cv = new DataView(c.buffer);
        cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, method, true);
        cv.setUint32(16, crc, true); cv.setUint32(20, csize, true); cv.setUint32(24, usize, true); cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true);
        cen.push(c, nm); off += 30 + nm.length + raw.length;
      }
      const cdl = cen.reduce((a, x) => a + x.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
      ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.size, true); ev.setUint16(10, files.size, true); ev.setUint32(12, cdl, true); ev.setUint32(16, off, true);
      const all = [...parts, ...cen, end], out = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let q = 0;
      for (const x of all) { out.set(x, q); q += x.length; }
      return out;
    }
  };
}

/* ---------------- tham chiếu ô ---------------- */
const colNum = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const colName = (n) => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const xesc = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xun = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, c) => c[0] === '#' ? String.fromCodePoint(c[1] === 'x' || c[1] === 'X' ? parseInt(c.slice(2), 16) : +c.slice(1)) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[c.toLowerCase()]);
const attr = (s, k) => { const m = new RegExp('(?:^|\\s)' + k + '="([^"]*)"').exec(s); return m ? m[1] : null; };
const setAttr = (s, k, v) => { const re = new RegExp('(\\s' + k + '=")[^"]*(")'); if (v == null) return s.replace(new RegExp('\\s' + k + '="[^"]*"'), ''); return re.test(s) ? s.replace(re, '$1' + v + '$2') : s + ' ' + k + '="' + v + '"'; };

// dời một ô / vùng: dòng (1-based) >= at thì + n ; tail: đầu cuối vùng đúng bằng at-1 cũng nới ra (chèn ngay dưới vùng)
function shiftRange(ref, at, n, tail) {
  return ref.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)(?::(\$?)([A-Z]{1,3})(\$?)(\d+))?/g, (m, a1, c1, b1, r1, a2, c2, b2, r2) => {
    let x = +r1; if (x >= at) x += n;
    if (r2 === undefined) return a1 + c1 + b1 + x;
    let y = +r2; if (y >= at || (tail && y === at - 1 && +r1 < at - 1)) y += n;
    return a1 + c1 + b1 + x + ':' + a2 + c2 + b2 + y;
  });
}
// duyệt các tham chiếu ô trong công thức (bỏ qua chuỗi "…"), gọi fn(sheetPrefixOrNull, refText) → refText mới
const REF = /((?:'(?:[^']|'')+'|[A-Za-z_\u00C0-\u1EF9][\w.\u00C0-\u1EF9]*)!)?(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)(?![\w(])/g;
function mapRefs(f, fn) {
  let out = '', i = 0;
  const parts = String(f).split('"');
  return parts.map((seg, k) => k % 2 ? seg : seg.replace(REF, (m, pre, ref, off, all) => {
    const prev = off > 0 ? all[off - 1] : '';
    if (/[\w.]/.test(prev) && !pre) return m;
    const sh = pre ? pre.slice(0, -1).replace(/^'(.*)'$/, '$1').replace(/''/g, "'") : null;
    const r = fn(sh, ref); return r == null ? m : (pre || '') + r;
  })).join('"');
}
function translate(f, dr, dc) { // chép công thức sang ô khác: dời tham chiếu tương đối
  return mapRefs(f, (sh, ref) => ref.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)/g, (m, a, c, b, r) => (a ? a + c : colName(colNum(c) + dc)) + (b ? b + r : String(+r + dr))));
}

/* ---------------- kiểu số / ngày ---------------- */
const DATE_IDS = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 57, 58]);
function parseStyles(x) {
  const fm = {}; (x.match(/<numFmt\b[^>]*\/?>/g) || []).forEach((t) => { fm[+attr(t, 'numFmtId')] = xun(attr(t, 'formatCode') || ''); });
  const cx = (/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(x) || [])[1] || '';
  const xfs = (cx.match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || []).map((t) => +attr(t, 'numFmtId') || 0);
  const kind = (s) => {
    const id = xfs[s || 0] || 0; if (DATE_IDS.has(id)) return 'date'; if (id === 9 || id === 10) return 'pct';
    const code = fm[id]; if (!code) return id === 49 ? 'text' : 'num';
    const c = code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '');
    if (/%/.test(c)) return 'pct'; if (/[dy]/i.test(c) || /m{3,}/i.test(c) || (/m/i.test(c) && !/[hs]/i.test(c) && /[d/.-]/.test(c))) return 'date'; if (c === '@') return 'text'; return 'num';
  };
  return { kind };
}
const isoToSerial = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d); return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5) : null; };
const serialToIso = (n) => new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 10);

/* ---------------- sổ làm việc ---------------- */
function open(buf, Z) {
  const zp = unzip(buf, Z);
  const wbx = zp.text('xl/workbook.xml'), rels = zp.text('xl/_rels/workbook.xml.rels') || '';
  const relT = {}; (rels.match(/<Relationship\b[^>]*>/g) || []).forEach((t) => { relT[attr(t, 'Id')] = attr(t, 'Target'); });
  const path = (base, t) => { if (t.startsWith('/')) return t.slice(1); const p = base.split('/'); p.pop(); for (const s of t.split('/')) { if (s === '..') p.pop(); else if (s !== '.') p.push(s); } return p.join('/'); };
  const sheets = (wbx.match(/<sheet\b[^>]*\/?>/g) || []).map((t) => ({ name: xun(attr(t, 'name')), file: path('xl/workbook.xml', relT[attr(t, 'r:id')] || ''), state: attr(t, 'state') || '' }));
  const sst = []; const sx = zp.text('xl/sharedStrings.xml');
  if (sx) (sx.match(/<si>[\s\S]*?<\/si>|<si\/>/g) || []).forEach((si) => { let o = ''; si.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (m, t) => { o += t; return m; }); sst.push(xun(o)); });
  const st = parseStyles(zp.text('xl/styles.xml') || '');
  const loaded = new Map(); let touched = false, wbText = wbx;

  function load(sh) {
    if (loaded.has(sh.file)) return loaded.get(sh.file);
    const x = zp.text(sh.file); const m = /<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>|<sheetData\s*\/>/.exec(x);
    const rows = new Map();
    if (m && m[1]) {
      const re = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g; let r;
      while ((r = re.exec(m[1]))) {
        const at = r[1], rn = +attr(at, 'r'), cells = new Map();
        if (r[2]) { const rc = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let c; while ((c = rc.exec(r[2]))) { const ref = attr(c[1], 'r'); const cm = /^([A-Z]+)(\d+)$/.exec(ref); if (!cm) continue; cells.set(colNum(cm[1]), { a: c[1].replace(/\s*\br="[^"]*"/, ''), in: c[2] || '' }); } }
        rows.set(rn, { a: at.replace(/\s*\br="[^"]*"/, '').replace(/\s*\bspans="[^"]*"/, ''), cells });
      }
    }
    const o = { sh, x, rows, pre: x.slice(0, m.index), post: x.slice(m.index + m[0].length), open: m[0].startsWith('<sheetData/') || /^<sheetData\s*\/>$/.test(m[0]) ? '<sheetData>' : m[0].slice(0, m[0].indexOf('>') + 1), dirty: false };
    loaded.set(sh.file, o); return o;
  }
  const cellVal = (c) => {
    if (!c) return null; const t = attr(c.a, 't'), v = (/<v>([\s\S]*?)<\/v>/.exec(c.in) || [])[1];
    if (t === 's') return v == null ? null : sst[+v] ?? null;
    if (t === 'inlineStr') { let o = ''; c.in.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (m, x) => { o += x; return m; }); return xun(o); }
    if (t === 'str' || t === 'e') return v == null ? null : xun(v);
    if (t === 'b') return v === '1';
    if (v == null || v === '') return null; const n = +v; if (!isFinite(n)) return xun(v);
    return st.kind(+attr(c.a, 's') || 0) === 'date' ? serialToIso(n) : n;
  };
  const fText = (c) => { const m = /<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(c.in); return m ? { a: m[1], t: xun(m[2] || '') } : null; };

  // công thức dùng chung (shared) → công thức riêng từng ô, để dời / chép dòng cho đúng
  function unshare(o) {
    const masters = {};
    for (const [r, row] of o.rows) for (const [c, cell] of row.cells) { const f = fText(cell); if (f && attr(f.a, 't') === 'shared' && f.t) masters[attr(f.a, 'si')] = { r, c, t: f.t }; }
    if (!Object.keys(masters).length) return;
    for (const [r, row] of o.rows) for (const [c, cell] of row.cells) {
      const f = fText(cell); if (!f || attr(f.a, 't') !== 'shared') continue; const m = masters[attr(f.a, 'si')]; if (!m) continue;
      const txt = f.t ? f.t : translate(m.t, r - m.r, c - m.c);
      cell.in = cell.in.replace(/<f\b[^>]*?(?:\/>|>[\s\S]*?<\/f>)/, '<f>' + xesc(txt) + '</f>');
    }
    o.dirty = true;
  }
  const allSheetsLoaded = () => sheets.map(load);

  function insertRows(o, at, n, styleRow) { // chèn n dòng trống trước dòng 'at' (1-based), kiểu ô lấy theo dòng styleRow
    touched = true; const name = o.sh.name;
    for (const so of allSheetsLoaded()) if (so === o || so.x.includes(name)) unshare(so);
    // 1) dời dòng trong sheet
    const nr = new Map();
    for (const [r, row] of [...o.rows].sort((a, b) => a[0] - b[0])) nr.set(r >= at ? r + n : r, row);
    o.rows = nr;
    // 2) công thức mọi sheet
    for (const so of allSheetsLoaded()) {
      const same = so === o; let ch = false;
      for (const [, row] of so.rows) for (const [, cell] of row.cells) {
        if (!/<f\b/.test(cell.in)) continue;
        cell.in = cell.in.replace(/(<f\b[^>]*?)(\/>|>([\s\S]*?)<\/f>)/, (mm, h, tail, body) => {
          let h2 = h; const rf = attr(h, 'ref'); if (same && rf) h2 = setAttr(h, 'ref', shiftRange(rf, at, n, true));
          if (body == null) return h2 + tail;
          const nb = mapRefs(xun(body), (sh, ref) => ((sh == null && same) || sh === name) ? shiftRange(ref, at, n, true) : null);
          if (nb !== xun(body)) ch = true; return h2 + '>' + xesc(nb) + '</f>';
        });
      }
      if (ch) so.dirty = true;
      if (!same && so.post.includes(name)) so.post = so.post.replace(/(<formula\d?>)([\s\S]*?)(<\/formula\d?>)/g, (m, a, b, c) => a + xesc(mapRefs(xun(b), (sh, ref) => sh === name ? shiftRange(ref, at, n, true) : null)) + c);
    }
    // 3) phần còn lại của sheet: vùng gộp, định dạng điều kiện, kiểm tra dữ liệu, liên kết, lọc, ngắt trang…
    const fix = (s) => s.replace(/\b(ref|sqref|activeCell|topLeftCell)="([^"]*)"/g, (m, k, v) => k + '="' + shiftRange(v, at, n, k !== 'activeCell' && k !== 'topLeftCell') + '"')
      .replace(/(<formula\d?>)([\s\S]*?)(<\/formula\d?>)/g, (m, a, b, c) => a + xesc(mapRefs(xun(b), (sh, ref) => (sh == null || sh === name) ? shiftRange(ref, at, n, true) : null)) + c)
      .replace(/<rowBreaks\b[\s\S]*?<\/rowBreaks>/, (blk) => blk.replace(/(<brk\b[^>]*\bid=")(\d+)/g, (m, a, v) => a + (+v >= at ? +v + n : +v)));
    o.pre = fix(o.pre); o.post = fix(o.post); o.dirty = true;
    // 4) bảng (Table), ảnh, ghi chú gắn với sheet
    const rp = o.sh.file.replace(/([^/]+)$/, '_rels/$1.rels'), rx = zp.text(rp) || '';
    (rx.match(/<Relationship\b[^>]*>/g) || []).forEach((t) => {
      const tg = path(o.sh.file, attr(t, 'Target') || ''), ty = attr(t, 'Type') || '';
      if (/\/table$/.test(ty)) { const tx = zp.text(tg); if (tx) zp.put(tg, tx.replace(/\bref="([^"]*)"/g, (m, v) => 'ref="' + shiftRange(v, at, n, true) + '"')); }
      else if (/\/drawing$/.test(ty)) { const dx = zp.text(tg); if (dx) zp.put(tg, dx.replace(/<xdr:row>(\d+)<\/xdr:row>/g, (m, v) => '<xdr:row>' + (+v + 1 >= at ? +v + n : +v) + '</xdr:row>')); }
      else if (/\/comments$/.test(ty)) { const cx = zp.text(tg); if (cx) zp.put(tg, cx.replace(/\bref="([^"]*)"/g, (m, v) => 'ref="' + shiftRange(v, at, n, false) + '"')); }
    });
    // 5) tên vùng (print area…) trong workbook
    wbText = wbText.replace(/(<definedName\b[^>]*>)([\s\S]*?)(<\/definedName>)/g, (m, a, b, c) => a + xesc(mapRefs(xun(b), (sh, ref) => sh === name ? shiftRange(ref, at, n, true) : null)) + c);
    // 6) dòng mới: chép kiểu ô + công thức của dòng mẫu
    const src = o.rows.get(styleRow >= at ? styleRow + n : styleRow);
    for (let k = 0; k < n; k++) {
      const r = at + k, cells = new Map();
      if (src) for (const [c, cell] of src.cells) {
        const s = attr(cell.a, 's'), f = fText(cell), base = s != null ? ' s="' + s + '"' : '';
        if (f && !attr(f.a, 't')) cells.set(c, { a: base, in: '<f>' + xesc(translate(f.t, r - (styleRow >= at ? styleRow + n : styleRow), 0)) + '</f>' });
        else if (s != null) cells.set(c, { a: base, in: '' });
      }
      o.rows.set(r, { a: src ? src.a.replace(/\s*\bhidden="1"/, '') : '', cells });
    }
  }

  function setCell(o, r, c, v) { // r 1-based, c 0-based
    let row = o.rows.get(r); if (!row) { row = { a: '', cells: new Map() }; o.rows.set(r, row); }
    let cell = row.cells.get(c);
    if (!cell) { // kiểu ô: theo ô cùng cột ở dòng trên gần nhất
      let s = null; for (let rr = r - 1; rr > 0 && rr > r - 50; rr--) { const x = o.rows.get(rr); const y = x && x.cells.get(c); if (y) { s = attr(y.a, 's'); break; } }
      cell = { a: s != null ? ' s="' + s + '"' : '', in: '' }; row.cells.set(c, cell);
    }
    const s = +attr(cell.a, 's') || 0, kind = st.kind(s); let a = setAttr(cell.a, 't', null), inn;
    if (v == null || v === '') inn = '';
    else if (typeof v === 'number') inn = kind === 'pct' && Math.abs(v) > 1.5 ? '<v>' + (v / 100) + '</v>' : '<v>' + v + '</v>';
    else if (typeof v === 'boolean') { a += ' t="b"'; inn = '<v>' + (v ? 1 : 0) + '</v>'; }
    else if (typeof v === 'object' && v.d) { // ngày
      const n = isoToSerial(v.d);
      if (kind === 'date' && n != null) inn = '<v>' + n + '</v>';
      else { const t = v.text || (v.d.slice(8, 10) + '/' + v.d.slice(5, 7) + '/' + v.d.slice(0, 4)); a += ' t="inlineStr"'; inn = '<is><t xml:space="preserve">' + xesc(t) + '</t></is>'; }
    } else { a += ' t="inlineStr"'; inn = '<is><t xml:space="preserve">' + xesc(String(v)) + '</t></is>'; }
    cell.a = a; cell.in = inn; o.dirty = true; touched = true;
  }

  function serialize(o) {
    let sd = o.open;
    for (const [r, row] of [...o.rows].sort((a, b) => a[0] - b[0])) {
      const cells = [...row.cells].sort((a, b) => a[0] - b[0]).filter(([, c]) => c.in || attr(c.a, 's') != null);
      sd += '<row r="' + r + '"' + row.a + (cells.length ? '>' + cells.map(([c, cell]) => '<c r="' + colName(c) + r + '"' + cell.a + (cell.in ? '>' + cell.in + '</c>' : '/>')).join('') + '</row>' : '/>');
    }
    sd += '</sheetData>';
    let maxR = 1, maxC = 0; for (const [r, row] of o.rows) { maxR = Math.max(maxR, r); for (const [c] of row.cells) maxC = Math.max(maxC, c); }
    const pre = o.pre.replace(/<dimension ref="[^"]*"\s*\/>/, '<dimension ref="A1:' + colName(maxC) + maxR + '"/>');
    return pre + sd + o.post;
  }

  const api = {
    sheetNames: () => sheets.map((s) => s.name),
    hidden: (name) => { const s = sheets.find((x) => x.name === name); return !!(s && s.state && s.state !== 'visible'); },
    sheet(name) {
      const sh = sheets.find((s) => s.name === name) || sheets.find((s) => s.name.trim().toLowerCase() === String(name).trim().toLowerCase()); if (!sh) return null;
      const o = load(sh);
      return {
        name: sh.name,
        maxRow: () => { let m = 0; for (const [r, row] of o.rows) for (const [, c] of row.cells) if (cellVal(c) != null && cellVal(c) !== '') { m = Math.max(m, r); break; } return m; },
        aoa(limit) { const out = []; for (const [r, row] of o.rows) { if (limit && r > limit) continue; const mc = Math.max(-1, ...row.cells.keys()); const a = (out[r - 1] = new Array(mc + 1).fill(null)); for (const [c, cell] of row.cells) a[c] = cellVal(cell); } for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = []; return out; },
        get: (r, c) => { const row = o.rows.get(r + 1); return row ? cellVal(row.cells.get(c)) : null; },
        hasFormula: (r, c) => { const row = o.rows.get(r + 1); const cl = row && row.cells.get(c); return !!(cl && /<f\b/.test(cl.in)); },
        kind: (r, c) => { const row = o.rows.get(r + 1); const cl = row && row.cells.get(c); return st.kind(cl ? +attr(cl.a, 's') || 0 : 0); },
        set: (r, c, v) => setCell(o, r + 1, c, v),
        insertAfter: (r, n, styleFrom) => { insertRows(o, r + 2, n, (styleFrom == null ? r : styleFrom) + 1); return r + 1; },
        origin: () => { const m = /<dimension ref="([A-Z]+)(\d+)/.exec(o.pre); return m ? { r: +m[2] - 1, c: colNum(m[1]) } : { r: 0, c: 0 }; },
        merges: () => ((o.pre + o.post).match(/<mergeCell ref="([^"]+)"/g) || []).map((m) => m.slice(16, -1))
      };
    },
    build() {
      if (!touched) return null;
      for (const o of loaded.values()) if (o.dirty) zp.put(o.sh.file, serialize(o));
      // tính lại công thức khi mở file
      if (zp.has('xl/calcChain.xml')) {
        zp.del('xl/calcChain.xml');
        const r = zp.text('xl/_rels/workbook.xml.rels'); if (r) zp.put('xl/_rels/workbook.xml.rels', r.replace(/<Relationship\b[^>]*calcChain[^>]*\/>/g, ''));
        const ct = zp.text('[Content_Types].xml'); if (ct) zp.put('[Content_Types].xml', ct.replace(/<Override\b[^>]*calcChain[^>]*\/>/g, ''));
      }
      let w = wbText;
      w = /<calcPr\b/.test(w) ? w.replace(/<calcPr\b([^>]*?)\/?>/, (m, a) => '<calcPr' + setAttr(a, 'fullCalcOnLoad', '1') + '/>') : w.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
      zp.put('xl/workbook.xml', w);
      return zp.build();
    }
  };
  return api;
}

const nodeZ = () => { const z = require('zlib'); return { inflate: (b) => new Uint8Array(z.inflateRawSync(b)), deflate: (b) => new Uint8Array(z.deflateRawSync(b, { level: 6 })) }; };
module.exports = { open, nodeZ, colName, colNum, translate, shiftRange, mapRefs, serialToIso, isoToSerial };
