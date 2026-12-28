// Ghi file .xlsx đơn giản (không cần thư viện) – dùng cho bản sao lưu Excel gửi về NAS.
// book([{name, rows:[[ô,…],…]}]) → Buffer. Dòng đầu in đậm, cố định dòng đầu, có lọc.
const zlib = require('zlib');

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }

function zip(files) { // [{name, data:Buffer}]
  const parts = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = Buffer.from(f.name, 'utf8'), raw = f.data, cmp = zlib.deflateRawSync(raw), crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(cmp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    parts.push(h, nm, cmp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(cmp.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    cen.push(c, nm); off += 30 + nm.length + cmp.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}

const esc = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = (n) => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const sheetName = (s, used) => { let b = String(s || 'Sheet').replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Sheet', n = b, i = 2; while (used.has(n.toLowerCase())) n = b.slice(0, 28) + ' ' + i++; used.add(n.toLowerCase()); return n; };

function sheetXml(rows) {
  const w = []; const nc = rows.reduce((a, r) => Math.max(a, r.length), 0);
  for (let c = 0; c < nc; c++) { let m = 6; for (let r = 0; r < Math.min(rows.length, 300); r++) { const v = rows[r][c]; if (v != null) m = Math.max(m, Math.min(60, String(v).length + 2)); } w.push(m); }
  let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  x += '<sheetViews><sheetView workbookViewId="0">' + (rows.length > 1 ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '') + '</sheetView></sheetViews>';
  if (nc) x += '<cols>' + w.map((v, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + v + '" customWidth="1"/>').join('') + '</cols>';
  x += '<sheetData>';
  rows.forEach((r, ri) => {
    x += '<row r="' + (ri + 1) + '">';
    r.forEach((v, ci) => {
      if (v == null || v === '') return;
      const ref = col(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : '';
      if (typeof v === 'number' && isFinite(v)) x += '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
      else if (typeof v === 'boolean') x += '<c r="' + ref + '" t="b"' + st + '><v>' + (v ? 1 : 0) + '</v></c>';
      else { let s = String(v); if (s.length > 32000) s = s.slice(0, 32000) + '…'; x += '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + esc(s) + '</t></is></c>'; }
    });
    x += '</row>';
  });
  x += '</sheetData>';
  if (rows.length > 1 && nc) x += '<autoFilter ref="A1:' + col(nc - 1) + rows.length + '"/>';
  return x + '</worksheet>';
}

function book(sheets) {
  const used = new Set(), S = (sheets.length ? sheets : [{ name: 'Trống', rows: [['(không có dữ liệu)']] }]).map((s) => ({ name: sheetName(s.name, used), rows: s.rows }));
  const f = [];
  f.push({ name: '[Content_Types].xml', data: Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + S.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>') });
  f.push({ name: '_rels/.rels', data: Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
  f.push({ name: 'xl/workbook.xml', data: Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + S.map((s, i) => '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets>' + (S.some((s) => s.rows.length > 1) ? '<definedNames>' + S.map((s, i) => s.rows.length > 1 ? '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">\'' + esc(s.name).replace(/'/g, "''") + '\'!$A$1:$' + col(Math.max(0, s.rows.reduce((a, r) => Math.max(a, r.length), 1) - 1)) + '$' + s.rows.length + '</definedName>' : '').join('') + '</definedNames>' : '') + '</workbook>') });
  f.push({ name: 'xl/_rels/workbook.xml.rels', data: Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + S.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (S.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') });
  f.push({ name: 'xl/styles.xml', data: Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>') });
  S.forEach((s, i) => f.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: Buffer.from(sheetXml(s.rows)) }));
  return zip(f);
}

// Biến danh sách bản ghi (object / mảng / giá trị) thành bảng: dòng đầu là tên cột.
// Object lồng nhau → cột "a.b"; mảng giá trị đơn → nối bằng "; "; mảng object → chuỗi JSON.
function flat(o, pre, out, depth) {
  for (const k of Object.keys(o)) {
    const v = o[k], key = pre ? pre + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && depth < 2) flat(v, key, out, depth + 1);
    else out[key] = cell(v);
  }
  return out;
}
function cell(v) {
  if (v == null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && v.every((x) => x == null || typeof x !== 'object')) return v.join('; ');
  return JSON.stringify(v);
}
function table(items, idName) { // items: [[id, value]] hoặc [value]
  const recs = items.map((it) => {
    const [id, v] = Array.isArray(it) && it.length === 2 && idName ? it : [null, it];
    let r;
    if (v && typeof v === 'object' && !Array.isArray(v)) r = flat(v, '', {}, 0);
    else if (Array.isArray(v)) { r = {}; v.forEach((x, i) => { r['Cột ' + (i + 1)] = cell(x); }); }
    else r = { 'Giá trị': cell(v) };
    return idName ? Object.assign({ [idName]: id }, r) : r;
  });
  const cnt = new Map(); recs.forEach((r) => Object.keys(r).forEach((k) => cnt.set(k, (cnt.get(k) || 0) + 1)));
  const cols = [...cnt.keys()];
  if (idName) { cols.splice(cols.indexOf(idName), 1); cols.unshift(idName); }
  return [cols, ...recs.map((r) => cols.map((c) => (r[c] === undefined ? '' : r[c])))];
}
module.exports = { book, table };
