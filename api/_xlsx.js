// Đọc giá trị ô từ file .xlsx (không cần thư viện): mở ZIP, đọc sharedStrings + từng sheet.
// Chỉ giải nén phần XML cần thiết (bỏ qua ảnh) nên đọc được cả file lớn nhiều ảnh.
// Trả về [{name, state, rows:[[...]], merges:['F6:F20',…]}]; ô ngày đổi thành chuỗi 'YYYY-MM-DD'.
const zlib = require('zlib');

function unzip(buf) {
  let e = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Không phải file Excel (.xlsx)');
  const n = buf.readUInt16LE(e + 10), off = buf.readUInt32LE(e + 16), map = new Map();
  let p = off;
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    map.set(name, { method, csize, lo });
    p += 46 + nl + xl + cl;
  }
  return (name) => {
    const f = map.get(name); if (!f) return null;
    const ln = buf.readUInt16LE(f.lo + 26), lx = buf.readUInt16LE(f.lo + 28), s = f.lo + 30 + ln + lx;
    const raw = buf.subarray(s, s + f.csize);
    return (f.method === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8');
  };
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const dec = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => c[0] === '#' ? String.fromCodePoint(c[1] === 'x' || c[1] === 'X' ? parseInt(c.slice(2), 16) : +c.slice(1)) : (ENT[c] != null ? ENT[c] : m));
const attr = (s, k) => { const m = new RegExp('\\b' + k + '="([^"]*)"').exec(s); return m ? dec(m[1]) : null; };
const texts = (x) => { let o = ''; x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (m, t) => { o += t; return m; }); return dec(o); };
const colIdx = (ref) => { let n = 0; for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };

function dateStyles(xml) {
  const set = new Set(); if (!xml) return set;
  const custom = {};
  xml.replace(/<numFmt\b([^>]*)\/?>/g, (m, a) => { custom[attr(a, 'numFmtId')] = attr(a, 'formatCode') || ''; return m; });
  const isDate = (id) => { id = +id; if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47)) return true; const f = custom[id]; if (!f) return false; const g = f.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return /[dy]/i.test(g) && !/[#0]/.test(g); };
  const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml);
  if (xfs) { let i = 0; xfs[1].replace(/<xf\b([^>]*)\/?>/g, (m, a) => { if (isDate(attr(a, 'numFmtId'))) set.add(i); i++; return m; }); }
  return set;
}
const serialToIso = (v) => { const d = new Date(Math.round((v - 25569) * 86400000)); return isNaN(d) ? v : d.toISOString().slice(0, 10); };

function parse(buf, opt) {
  opt = opt || {}; const MAXR = opt.maxRows || 5000, MAXC = opt.maxCols || 80;
  const get = unzip(buf);
  const wb = get('xl/workbook.xml'); if (!wb) throw new Error('Thiếu xl/workbook.xml');
  const rels = {}; (get('xl/_rels/workbook.xml.rels') || '').replace(/<Relationship\b([^>]*)\/?>/g, (m, a) => { rels[attr(a, 'Id')] = attr(a, 'Target'); return m; });
  const ss = []; (get('xl/sharedStrings.xml') || '').replace(/<si>([\s\S]*?)<\/si>/g, (m, x) => { ss.push(texts(x)); return m; });
  const ds = dateStyles(get('xl/styles.xml'));
  const out = [];
  wb.replace(/<sheet\b([^>]*)\/?>/g, (m, a) => {
    const name = attr(a, 'name'), state = attr(a, 'state') || 'visible', rid = attr(a, 'r:id');
    let t = rels[rid] || ''; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    const xml = get(t); if (xml == null) return m;
    const rows = [], merges = [];
    xml.replace(/<mergeCell\b[^>]*ref="([^"]+)"/g, (mm, r) => { merges.push(r); return mm; });
    const body = (/<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(xml) || [])[1] || '';
    let ri = -1;
    body.replace(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g, (rm, ra, rc) => {
      const r = attr(ra, 'r'); ri = r ? +r - 1 : ri + 1; if (ri >= MAXR || !rc) return rm;
      const row = []; let ci = -1;
      rc.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (cm, ca, cc) => {
        const ref = attr(ca, 'r'); ci = ref ? colIdx(ref) : ci + 1; if (ci >= MAXC || !cc) return cm;
        const ty = attr(ca, 't'), st = +(attr(ca, 's') || 0), vm = /<v>([\s\S]*?)<\/v>/.exec(cc);
        let v = null;
        if (ty === 's') v = vm ? (ss[+vm[1]] != null ? ss[+vm[1]] : null) : null;
        else if (ty === 'inlineStr') v = texts(cc);
        else if (ty === 'str') v = vm ? dec(vm[1]) : null;
        else if (ty === 'b') v = vm ? vm[1] === '1' : null;
        else if (ty === 'e') v = vm ? dec(vm[1]) : null;
        else if (vm) { v = +vm[1]; if (ds.has(st) && v > 0 && v < 2958466) v = serialToIso(v); }
        if (v === '' ) v = null;
        if (v != null) row[ci] = v;
        return cm;
      });
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = null;
      if (row.length) rows[ri] = row;
      return rm;
    });
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    out.push({ name, state, rows, merges });
    return m;
  });
  return out;
}

module.exports = { parse };
