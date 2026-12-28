// Điền dữ liệu đang có trên app vào đúng file mẫu SharePoint của từng mục (giữ nguyên định dạng của file).
// Mỗi mục: tìm bảng trong file như cách trang đó đọc file khi nhập, ghép dòng theo khoá, ghi ô khác nhau,
// dòng mới trên app thì chèn vào đúng nhóm. Không xoá dòng nào của file.
'use strict';
const E = require('./_xlsxe');
const nk = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase().normalize('NFC');
const ISO = /^\d{4}-\d{2}-\d{2}/;
const blank = (v) => v == null || (typeof v === 'string' && v.trim() === '');
const num = (v) => { if (typeof v === 'number') return v; const t = String(v ?? '').replace(/,/g, '').trim(); const n = +t; return t !== '' && isFinite(n) ? n : null; };
const dmyIso = (v) => { if (typeof v !== 'string') return null; if (ISO.test(v)) return v.slice(0, 10); const m = /^\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})\s*$/.exec(v); return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : null; };
function eq(a, b, tol) {
  if (blank(a) && blank(b)) return true; if (blank(a) || blank(b)) return false;
  if (b && typeof b === 'object' && b.d) { const x = dmyIso(a); if (!x) return false; const d = Math.abs(Date.parse(x) - Date.parse(b.d.slice(0, 10))) / 864e5; return d <= (tol || 0); }
  if (typeof a === 'string' && ISO.test(a) && typeof b === 'string' && ISO.test(b)) return a.slice(0, 10) === b.slice(0, 10);
  const x = num(a), y = num(b); if (x != null && y != null) return Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(x));
  return nk(a) === nk(b);
}
// ghi ô nếu khác (không ghi đè ô công thức, không xoá ô khi app để trống)
function put(sh, st, r, c, v, opt) {
  if (c == null || c < 0 || v === undefined || blank(v)) return;
  if (st.mg && st.mg.has(r + ',' + c)) return;
  if (!(opt && opt.force) && sh.hasFormula(r, c)) return;
  if (eq(sh.get(r, c), v, opt && opt.tol)) return;
  if (st.log && st.log.length < 25) st.log.push(E.colName(c) + (r + 1) + ': ' + JSON.stringify(sh.get(r, c)) + ' → ' + JSON.stringify(v && v.d ? v.d : v));
  sh.set(r, c, v); st.cells++;
}
const D = (iso) => (iso && ISO.test(String(iso)) ? { d: String(iso).slice(0, 10) } : undefined);
function mergedSet(sh) { // ô nằm trong vùng gộp (trừ ô đầu) → không ghi
  const s = new Set();
  for (const m of sh.merges()) { const x = /([A-Z]+)(\d+):([A-Z]+)(\d+)/.exec(m); if (!x) continue; const c1 = E.colNum(x[1]), r1 = +x[2] - 1, c2 = E.colNum(x[3]), r2 = +x[4] - 1; for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) s.add(r + ',' + c); }
  return s;
}
// chèn các nhóm dòng mới: ops = [{after, rows:[fn(sh,r)], style}] – làm từ dưới lên để không lệch dòng
function applyInserts(sh, st, ops) {
  ops.sort((a, b) => b.after - a.after);
  for (const op of ops) { if (!op.rows.length) continue; const r0 = sh.insertAfter(op.after, op.rows.length, op.style == null ? op.after : op.style); st.mg = mergedSet(sh); op.rows.forEach((fn, i) => fn(r0 + i)); st.rows += op.rows.length; }
}
const hdrFind = (A, test, max) => { for (let r = 0; r < Math.min(A.length, max || 20); r++) if (test((A[r] || []).map(nk), r)) return r; return -1; };
const vals = (h) => (h && typeof h === 'object' ? Object.entries(h).map(([id, v]) => Object.assign({ _id: id }, v || {})) : []);

/* ================= Tiến độ thi công ================= */
function makeSl(SLP, SLM) { const SLON = true;
const flo=t=>{t=String(t||'');let m=t.match(/\b(B[1-3])\b/i);if(m)return m[1].toUpperCase();m=t.match(/tầng\s*(\d+)/i);return m?'T'+(+m[1]):''};
function slGroup(ten){const t=String(ten||'').toLowerCase();if(/tháo|shoring|đào|capping|cọc|đắp|chống thấm|xây|hoàn thiện/.test(t))return'';const f=flo(ten);if(!f)return'';
 if(/cột|vách/.test(t))return'cot:'+f;if(/sàn/.test(t))return'san:'+f;return''}
const GN={san:f=>['Cốp pha dầm sàn '+f,'Thép dầm sàn '+f,'Bê tông sàn '+f],cot:f=>['Thép cột '+f,'Bê tông cột '+f]};
const gLabel=g=>{const[k,f]=g.split(':');return(k==='san'?'Dầm sàn ':'Cột, vách ')+f};
function slAll(){if(!SLP)return[];const s=new Set();SLP.items.forEach(x=>{const m=x.n.match(/^(Cốp pha dầm sàn|Thép dầm sàn|Bê tông sàn|Thép cột|Bê tông cột) (.+)$/);if(m)s.add((/cột/.test(m[1])?'cot:':'san:')+m[2])});return[...s].sort()}
function slMapFor(rows){const auto={},used={};rows.forEach(r=>{const g=slGroup(r.hang_muc);if(g&&!used[g]){used[g]=1;auto[r.hang_muc]=g}});const out={};rows.forEach(r=>{const m=SLM[r.hang_muc];out[r.hang_muc]=m==='none'?'':m&&m!=='auto'?m:(auto[r.hang_muc]||'')});return out}
function slCalc(g){if(!SLP||!g)return null;const[k,f]=g.split(':'),L=GN[k](f).map(n=>SLP.items.find(x=>x.n===n)).filter(Boolean);if(!L.length)return null;
 const pct=Math.round(L.reduce((a,x)=>a+x.pct,0)/L.length*10)/10,first=SLP.first||'';const st=L.map(x=>x.s).filter(Boolean).sort()[0]||null;const done=L.every(x=>x.f);const fin=done?L.map(x=>x.f).sort().pop():null;
 const td=new Date(Date.now()+7*36e5).toISOString().slice(0,10);let fc=null;if(!done&&st){const rem=Math.max(...L.map(x=>x.f?0:x.rate>0?(x.tot-x.lk)/x.rate:Infinity));if(isFinite(rem))fc=new Date(Date.parse(td+'T00:00:00Z')+Math.ceil(rem)*864e5).toISOString().slice(0,10)}
 return{pct:done?100:pct,st:st&&st>first?st:null,stRaw:st,fin,fc,L}}
function slOverlay(rows){if(!SLON||!SLP)return rows;const mp=slMapFor(rows);return rows.map(r=>{const g=mp[r.hang_muc];if(!g)return r;if(r.pct!=null&&+r.pct>=100)return r;const c=slCalc(g);if(!c)return r;
 const o=Object.assign({},r,{pct:c.pct,_sl:g});if(c.st)o.tt_bat_dau=c.st;if(c.fin)o.tt_ket_thuc=c.fin;else if(c.fc)o.tt_ket_thuc=c.fc;else if(c.pct>0){const td=new Date(Date.now()+7*36e5).toISOString().slice(0,10);if(o.tt_ket_thuc<td)o.tt_ket_thuc=td}
 if(o.tt_ket_thuc<o.tt_bat_dau)o.tt_ket_thuc=o.tt_bat_dau;return o})}
 return slOverlay; }
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const mspText = (iso) => { const d = new Date(iso + 'T00:00:00Z'); return WD[d.getUTCDay()] + ' ' + iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4); };
function tienDo(b, A) {
  const cur = A.tdplan && A.tdplan.cur; if (!cur || !Array.isArray(cur.rows) || !cur.rows.length) return 'chưa có dữ liệu tiến độ trên app';
  const SLP = A.cfg && A.cfg.slprog && Array.isArray(A.cfg.slprog.items) ? A.cfg.slprog : null, SLM = (A.tdplan['cfg-sl'] && A.tdplan['cfg-sl'].map) || {};
  let rows = cur.rows; try { rows = makeSl(SLP, SLM)(cur.rows); } catch (e) {}
  for (const name of b.sheetNames()) {
    const sh = b.sheet(name), aoa = sh.aoa(); const f = (H, ...k) => H.findIndex((h) => k.includes(h));
    const hi = hdrFind(aoa, (H) => f(H, 'task name', 'tên công việc', 'hạng mục', 'công việc') >= 0 && f(H, 'start', 'bắt đầu', 'actual start') >= 0 && f(H, 'finish', 'kết thúc', 'actual finish') >= 0, 15); if (hi < 0) continue;
    const H = (aoa[hi] || []).map(nk), cN = f(H, 'task name', 'tên công việc', 'hạng mục', 'công việc'), cS = f(H, 'start', 'bắt đầu', 'actual start'), cF = f(H, 'finish', 'kết thúc', 'actual finish');
    const cP = H.findIndex((h) => /^%|% khối lượng|% hoàn thành|percent complete|% complete/.test(h) && !/baseline|kế hoạch/.test(h));
    const st = { cells: 0, rows: 0, mg: mergedSet(sh), log: [] }, occ = {}, app = {};
    for (const r of rows) { const k = nk(r.hang_muc); occ[k] = (occ[k] || 0) + 1; app[k + '|' + occ[k]] = r; }
    const seen = {};
    for (let r = hi + 1; r < aoa.length; r++) {
      const nm = (aoa[r] || [])[cN]; if (blank(nm)) continue; const k = nk(nm); seen[k] = (seen[k] || 0) + 1; const a = app[k + '|' + seen[k]]; if (!a) continue;
      const pc = a.pct == null ? null : +a.pct;
      for (const [c, iso, need] of [[cS, a.tt_bat_dau, 0], [cF, a.tt_ket_thuc, 100]]) { if (!iso) continue; const cv = sh.get(r, c); if (blank(cv) && !(pc != null && (need ? pc >= 100 : pc > 0))) continue; const txt = typeof cv === 'string' && !ISO.test(cv) ? mspText(iso) : null; if (txt) { if (nk(cv) !== nk(txt)) { sh.set(r, c, txt); st.cells++; } } else if (blank(cv) && sh.kind(r, c) !== 'date') { const bc = typeof sh.get(r, c + 3) === 'string' || typeof sh.get(r, c + 4) === 'string'; if (bc) { sh.set(r, c, mspText(iso)); st.cells++; } else put(sh, st, r, c, D(iso)); } else put(sh, st, r, c, D(iso)); }
      if (cP >= 0 && a.pct != null && !(+a.pct === 0 && blank(sh.get(r, cP)))) { const k2 = sh.kind(r, cP); put(sh, st, r, cP, k2 === 'pct' ? a.pct / 100 : a.pct); }
    }
    return st;
  }
  return 'không thấy bảng Task Name / Start / Finish trong file';
}

/* ================= Hồ sơ IPC ================= */
const isDone = (t) => /hoàn\s*thành/i.test(String(t || '')) && !/chưa\s*hoàn\s*thành/i.test(String(t || ''));
function hoSoIpc(b, A) {
  const docs = Object.entries(A.hsipc || {}).filter(([k, v]) => k !== 'cfg-sp' && v && Array.isArray(v.rows)); if (!docs.length) return 'chưa có dữ liệu hồ sơ IPC trên app';
  for (const name of b.sheetNames()) {
    if (b.hidden(name)) continue; const sh = b.sheet(name), aoa = sh.aoa(400);
    const hi = hdrFind(aoa, (H) => H.some((c) => c === 'hạng mục' || c.startsWith('hạng mục')) && H.some((c) => c.startsWith('ngày trình tvgs')), 30); if (hi < 0) continue;
    const H = (aoa[hi] || []).map(nk), cN = H.findIndex((c) => c === 'hạng mục' || c.startsWith('hạng mục')), cNote = H.findIndex((c) => c.startsWith('ghi chú'));
    let ipc = null; for (let q = 0; q <= hi; q++) { const m = (aoa[q] || []).map((x) => String(x ?? '')).join(' ').match(/\b(IPC\s*\d+)\b/i); if (m) ipc = m[1].replace(/\s+/g, '').toUpperCase(); }
    if (!ipc) { const m = name.match(/IPC\s*\d+/i); if (m) ipc = m[0].replace(/\s+/g, '').toUpperCase(); }
    const pick = docs.find(([k]) => k === ipc) || docs.sort((x, y) => (+String(y[0]).replace(/\D/g, '') || 0) - (+String(x[0]).replace(/\D/g, '') || 0))[0];
    const doc = pick[1], st = { cells: 0, rows: 0, mg: mergedSet(sh), ipc: pick[0], log: [] }, off = sh.origin().c;
    const vcols = H.map((h, i) => (i !== cN && h ? i : -1)).filter((i) => i >= 0);
    const ent = [], blk = {}; let khu = null, lastRow = hi;
    for (let r = hi + 1; r < aoa.length; r++) {
      const row = aoa[r] || [], n = String(row[cN] ?? '').trim(); if (!n) continue; lastRow = r;
      if (vcols.every((c) => blank(row[c])) && /^(dv|occ|khối|khu)/i.test(n)) { khu = n; blk[nk(khu)] = { head: r, last: r }; continue; }
      ent.push({ r, khu, n }); if (khu) blk[nk(khu)].last = r;
    }
    const cnt = {}, map = {}; for (const e of ent) { const k = nk(e.khu) + '|' + nk(e.n); cnt[k] = (cnt[k] || 0) + 1; map[k + '|' + cnt[k]] = e; }
    const fill = (r, a) => {
      for (const [ck, v] of Object.entries(a.d || {})) { const c = +ck.slice(1) + off; if (!isFinite(c)) continue; if (v === 'done') { if (!isDone(sh.get(r, c))) put(sh, st, r, c, 'Đã hoàn thành'); } else put(sh, st, r, c, D(v)); }
      if (cNote >= 0 && !(/^Trình TVGS đợt \d+$/.test(String(a.note || '')) && blank(sh.get(r, cNote)))) put(sh, st, r, cNote, a.note);
    };
    const used = {}, ins = {};
    for (const a of doc.rows) {
      const k = nk(a.khu) + '|' + nk(a.name); used[k] = (used[k] || 0) + 1; const e = map[k + '|' + used[k]];
      if (e) fill(e.r, a); else (ins[nk(a.khu)] = ins[nk(a.khu)] || { khu: a.khu, list: [] }).list.push(a);
    }
    const ops = [], tail = [];
    for (const [kk, g] of Object.entries(ins)) {
      const bl = blk[kk], rowsFn = g.list.map((a) => (r) => { sh.set(r, cN, a.name); fill(r, a); });
      if (bl) ops.push({ after: bl.last, style: bl.last === bl.head ? null : bl.last, rows: rowsFn });
      else { const anyH = Object.values(blk)[0]; tail.push({ style: anyH ? anyH.head : lastRow, rows: [(r) => sh.set(r, cN, g.khu || '')] }, { style: lastRow, rows: rowsFn }); }
    }
    applyInserts(sh, st, ops);
    let at = lastRow + ops.reduce((s, o) => s + o.rows.length, 0);
    for (const o of tail) { applyInserts(sh, st, [{ after: at, style: o.style, rows: o.rows }]); at += o.rows.length; }
    return st;
  }
  return 'không thấy bảng Hạng mục / Ngày trình TVGS trong file';
}

/* ================= Theo dõi IPC & Phát sinh ================= */
const SP_IPC = { 'PLHĐ': ['pl', 't'], 'Nội dung': ['nd', 't'], 'Tình trạng duyệt': ['tt', 't'], 'Ngày trình TVGS': ['tv_tr', 'd'], 'Giá trị trình TVGS (trước VAT)': ['tv_gt', 'n'], 'Ngày TVGS duyệt': ['tv_d', 'd'], 'Giá trị TVGS duyệt (trước VAT)': ['tv_gd', 'n'], 'Ngày trình PMU': ['pm_tr', 'd'], 'Giá trị trình PMU (trước VAT)': ['pm_gt', 'n'], 'Ngày PMU duyệt': ['pm_d', 'd'], 'Giá trị PMU duyệt (trước VAT)': ['pm_gd', 'n'], 'Giá trị PMU duyệt (gồm VAT)': ['pm_vat', 'n'], 'Thực nhận (gồm VAT)': ['pm_tn', 'n'], 'Ngày đủ hồ sơ (ngày xuất HĐ)': ['du_hs', 'd'], 'Hạn TT nhập tay': ['han_tt', 'd'], 'Ngày TT thực tế': ['ngay_tt', 'd'], 'Đã thanh toán': ['da_tt', 'n'] };
const SP_PS = { 'Hợp đồng': ['grp', 't'], 'STT': ['stt', 't'], 'Danh mục phát sinh': ['ten', 't'], 'Chủ trương phát sinh': ['ct', 't'], 'BOQ hợp đồng': ['boq', 't'], 'Thực tế thi công': ['tc', 't'], 'Ngày trình (KH nếu chưa trình)': ['ngtr', 'd'], 'Giá trị trình (trước VAT)': ['gttr', 'n'], 'TVGS duyệt': ['tvgs', 'd'], 'BQL duyệt': ['bql', 'd'], 'Phòng QLCP duyệt': ['qlcp', 'd'], 'Phòng giá duyệt': ['pgia', 'd'], 'Giá trị duyệt (trước VAT)': ['gtd', 'n'], 'Số HĐ/PLHĐ': ['pl', 't'], 'Ngày ký': ['ngky', 'd'], 'Bản cứng/scan': ['hs', 't'], 'Ghi chú': ['gc', 't'], 'Giá trị dự trù (chưa trình, trước VAT)': ['gtdt', 'n'] };
function tableSync(sh, st, map, recs, keyOf, opt) { // bảng có dòng tiêu đề ở dòng 1 (hoặc dòng tìm được)
  const aoa = sh.aoa(), hi = opt && opt.hi != null ? opt.hi : 0, H = (aoa[hi] || []).map(nk), idx = {};
  for (const [lab, [k, t]] of Object.entries(map)) { const i = H.findIndex((x) => x === nk(lab)); if (i >= 0) idx[k] = [i, t]; }
  const conv = (t, v) => (t === 'd' ? D(v) : t === 'n' ? (v == null || v === '' ? undefined : num(v) ?? undefined) : v == null ? undefined : String(v));
  const tpl = {}, cnt = {}; let last = hi;
  for (let r = hi + 1; r < aoa.length; r++) { const row = aoa[r] || []; if (!row.some((v) => !blank(v))) continue; last = r; const o = {}; for (const [k, [i]] of Object.entries(idx)) o[k] = row[i]; const k = keyOf(o); if (!k) continue; cnt[k] = (cnt[k] || 0) + 1; tpl[k + '|' + cnt[k]] = r; }
  const used = {}, add = [];
  const fill = (r, rec) => { for (const [k, [i, t]] of Object.entries(idx)) put(sh, st, r, i, conv(t, rec[k])); };
  for (const rec of recs) { const k = keyOf(rec); if (!k) continue; used[k] = (used[k] || 0) + 1; const r = tpl[k + '|' + used[k]]; if (r != null) fill(r, rec); else add.push(rec); }
  if (add.length) applyInserts(sh, st, [{ after: last, rows: add.map((rec) => (r) => fill(r, rec)) }]);
  return idx;
}
function ipcForm(b, A) {
  const S = A.ipc && A.ipc.state; if (!S || !Array.isArray(S.rows)) return 'chưa có dữ liệu IPC trên app';
  const st = { cells: 0, rows: 0, log: [] }; let any = 0;
  const one = (nm, fn) => { const sh = b.sheet(nm); if (!sh) return; st.mg = mergedSet(sh); fn(sh); any++; };
  one('IPC', (sh) => tableSync(sh, st, SP_IPC, S.rows, (o) => (blank(o.pl) ? null : nk(o.pl))));
  one('PLHĐ', (sh) => tableSync(sh, st, SP_PS, S.ps || [], (o) => (blank(o.stt) && blank(o.ten) ? null : nk(o.grp) + '|' + nk(o.stt) + '|' + (blank(o.stt) ? nk(o.ten) : ''))));
  one('Hóa đơn', (sh) => { const L = ['STT', 'Số hóa đơn', 'Ký hiệu', 'Nội dung', 'Ngày hóa đơn', 'Tiền trước VAT', 'Tiền VAT', 'Tổng cộng', 'Đợt', 'IPC'], T = ['t', 't', 't', 't', 'd', 'n', 'n', 'n', 't', 't'];
    const H = (sh.aoa(1)[0] || []).map(nk), map = {}; L.forEach((l, i) => { if (H[i] != null) map[(sh.aoa(1)[0] || [])[i] || l] = ['c' + i, T[i]]; });
    const recs = (S.inv || []).map((x) => (Array.isArray(x) ? Object.fromEntries(x.map((v, i) => ['c' + i, v])) : x));
    tableSync(sh, st, map, recs, (o) => (blank(o.c1) && blank(o.c3) ? null : nk(o.c1) + '|' + nk(o.c2))); });
  one('Ngày lễ', (sh) => { const hol = (S.params && S.params.hol) || []; const aoa = sh.aoa(); const have = new Set(aoa.slice(1).map((r) => (r && r[0] != null ? (typeof r[0] === 'string' && ISO.test(r[0]) ? r[0].slice(0, 10) : String(r[0])) : '')));
    const add = hol.filter((h) => !have.has(h)); let last = 0; aoa.forEach((r, i) => { if (r && !blank(r[0])) last = i; });
    if (add.length) applyInserts(sh, st, [{ after: last, rows: add.map((h) => (r) => put(sh, st, r, 0, D(h))) }]); });
  return any ? st : 'không thấy sheet IPC / PLHĐ trong file';
}

/* ================= Hao hụt bê tông ================= */
const ALIAS = { id: ['stt'], date: ['ngày đổ bê tông', 'ngày đổ', 'ngày'], zone: ['khu vực', 'khu'], tang: ['tầng'], h1: ['hạng mục'], group: ['cấu kiện', 'nhóm cấu kiện'], item: ['vị trí / ghi chú', 'ghi chú', 'vị trí', 'cấu kiện / vị trí'], grade: ['mác', 'mác bê tông'], r: ['r7/r28', 'r7/r28…'], supplier: ['nhà cung cấp bê tông', 'nhà cung cấp', 'ncc'], supervisor: ['nhân sự phụ trách', 'giám sát', 'cán bộ giám sát'], theory: ['kl lý thuyết (m3)', 'kl lý thuyết', 'kl lt', 'kl lt (m3)', 'kl báo cáo ngoài site', 'kl báo cáo'], actual: ['kl thực tế (m3)', 'kl thực tế', 'kl tt', 'kl tt (m3)'], dot: ['thanh toán'], note: ['khấu trừ / ghi chú thêm', 'khấu trừ'] };
const ZMAP = (z) => { const k = nk(z).replace(/[^a-z0-9.]/g, ''); return k === 'occ1' ? 'OCC1' : /^dv0?2\.?1$/.test(k) ? 'DV02.1' : /^dv0?2\.?3$/.test(k) ? 'DV02.3' : String(z || '').trim(); };
function haoHut(b, A) {
  const M = A.haohut && A.haohut.main; const pours = M && Array.isArray(M.pours) ? M.pours : null; if (!pours || !pours.length) return 'chưa có dữ liệu đợt đổ trên app';
  const st = { cells: 0, rows: 0, log: [] }; let any = 0;
  for (const name of b.sheetNames()) {
    if (/tổng hợp|giải trình|khảo sát|bảng ks|theo giám sát|theo công tác/i.test(name)) continue;
    const zone = ZMAP(name); if (!['OCC1', 'DV02.1', 'DV02.3'].includes(zone)) continue;
    const sh = b.sheet(name), aoa = sh.aoa(); let hi = -1, ix = {};
    for (let r = 0; r < Math.min(aoa.length, 15); r++) { const h = (aoa[r] || []).map(nk), h2 = (aoa[r + 1] || []).map(nk); const x = {};
      for (const [k, al] of Object.entries(ALIAS)) { const i = h.findIndex((c) => al.includes(c)); if (i >= 0) x[k] = i; }
      if (x.grade == null) { const g = h2.findIndex((c) => c === 'mác'); if (g >= 0) x.grade = g; } if (x.r == null) { const g = h2.findIndex((c) => c.startsWith('r7/r28')); if (g >= 0) x.r = g; }
      if (x.theory == null || x.actual == null || (x.item == null && x.group == null)) continue; hi = r; ix = x; break; }
    if (hi < 0) continue; any++; st.mg = mergedSet(sh);
    const mine = pours.filter((p) => p.zone === zone), byStt = {}, rowsT = []; let last = hi, maxStt = 0;
    const dOf = (v) => (typeof v === 'string' ? dmyIso(v) : null);
    for (let r = hi + 1; r < aoa.length; r++) { const row = aoa[r] || [], s = num(row[ix.id]); if (s != null && s > 0 && Number.isInteger(s)) { if (byStt[s] == null) byStt[s] = r; last = r; maxStt = Math.max(maxStt, s); rowsT.push({ r, s, d: dOf(row[ix.date]), th: num(row[ix.theory]), h1: nk(row[ix.h1]), empty: blank(row[ix.date]) && blank(row[ix.theory]) && blank(row[ix.h1]) }); } }
    const near = (a, b) => a && b && Math.abs(Date.parse(a) - Date.parse(b)) <= 864e5;
    const same = (t, p) => !t.empty && ((near(t.d, p.date) && (t.th == null || Math.abs(t.th - (+p.theory || 0)) < 1e-6)) || (t.h1 === nk(p.h1) && t.th != null && Math.abs(t.th - (+p.theory || 0)) < 1e-6 && near(t.d, p.date)));
    const used = new Set(), F = ['date', 'tang', 'h1', 'group', 'item', 'grade', 'r', 'supplier', 'supervisor', 'theory', 'actual', 'dot', 'note'];
    const fill = (r, p) => { for (const k of F) if (ix[k] != null) put(sh, st, r, ix[k], k === 'date' ? D(p.date) : (k === 'theory' || k === 'actual') ? (p[k] == null ? undefined : +p[k]) : p[k], k === 'date' ? { tol: 1 } : undefined); };
    const add = [];
    for (const p of mine) {
      const m = /^(?:OCC1|DV02\.[13])-(\d+)$/.exec(String(p.id || '')), t0 = m ? rowsT.find((t) => t.s === +m[1] && !used.has(t.r)) : null;
      let t = t0 && same(t0, p) ? t0 : rowsT.find((x) => !used.has(x.r) && same(x, p));
      if (t) { used.add(t.r); fill(t.r, p); } else add.push(p);
    }
    for (const p of add.slice()) { const t = rowsT.find((x) => x.empty && !used.has(x.r)); if (!t) break; used.add(t.r); fill(t.r, p); add.splice(add.indexOf(p), 1); }
    if (add.length) applyInserts(sh, st, [{ after: last, rows: add.map((p, i) => (r) => { put(sh, st, r, ix.id, maxStt + i + 1, { force: true }); fill(r, p); }) }]);
  }
  return any ? st : 'không thấy sheet theo khu (OCC1 / DV2.1 / DV2.3) trong file';
}

/* ================= Danh mục hồ sơ chất lượng (06.HSCL) ================= */
const LOR = { 'nghiệm thu công việc': 'cv', 'nghiệm thu vật liệu đầu vào': 'vl', 'bản vẽ hoàn công': 'hc' }, LOR_T = { cv: 'NGHIỆM THU CÔNG VIỆC', vl: 'NGHIỆM THU VẬT LIỆU ĐẦU VÀO', hc: 'BẢN VẼ HOÀN CÔNG' };
function hoSoCL(b, A) {
  const docs = vals(A.hscl).filter((x) => x.name && !x.del && !x.deleted).sort((x, y) => (x.order || 0) - (y.order || 0)); if (!docs.length) return 'chưa có hồ sơ trên app';
  const names = b.sheetNames().sort((x, y) => (/hscl/i.test(y) ? 1 : 0) - (/hscl/i.test(x) ? 1 : 0));
  for (const name of names) {
    const sh = b.sheet(name), aoa = sh.aoa(); const hr = hdrFind(aoa, (H) => H.some((v) => v === 'đối tượng nghiệm thu'), 15); if (hr < 0) continue;
    const H = (aoa[hr] || []).map(nk), find = (p) => H.findIndex((v) => v && v.includes(p));
    const C = { stt: find('stt'), name: find('đối tượng nghiệm thu'), vt: find('vị trí'), note: find('ghi chú') }, v0 = find('vật tư'), y0 = find('phiếu yêu cầu'), b0 = find('biên bản nghiệm thu'), t0 = find('kết quả thí nghiệm');
    if (C.name < 0 || y0 < 0 || b0 < 0) continue;
    Object.assign(C, { dv: v0, kl: v0 < 0 ? -1 : v0 + 1, ycD: y0, ycM: y0 + 1, bbD: b0, bbM: b0 + 1, tnS: t0, tnK: t0 < 0 ? -1 : t0 + 1, kq: t0 < 0 ? -1 : t0 + 2 });
    const st = { cells: 0, rows: 0, mg: mergedSet(sh), log: [] };
    const ent = [], blocks = {}, heads = {}, cnt = {}; let ipc = null, loai = 'cv', toa = '', last = hr + 1;
    const bk = (i, l, t) => i + '|' + l + '|' + (t || '');
    for (let r = hr + 2; r < aoa.length; r++) {
      const row = aoa[r] || [], g = (k) => (C[k] >= 0 ? row[C[k]] : null), nm = String(g('name') ?? '').replace(/\s+/g, ' ').trim();
      const others = Object.keys(C).some((k) => k !== 'name' && k !== 'stt' && !blank(g(k)));
      if (!nm && !others) continue; last = r;
      if (nm && !others && blank(g('stt'))) {
        if (/^IPC/i.test(nm)) { cnt[nm] = (cnt[nm] || 0) + 1; ipc = cnt[nm] === 1 ? nm : nm + ' (' + cnt[nm] + ')'; loai = 'cv'; toa = ''; heads.ipc = heads.ipc || r; blocks[bk(ipc, loai, toa)] = blocks[bk(ipc, loai, toa)] || { last: r, ipcEnd: r }; continue; }
        const lo = LOR[nk(nm)]; if (lo) { loai = lo; toa = ''; heads.loai = heads.loai || r; blocks[bk(ipc, loai, toa)] = { last: r }; continue; }
        const m = /^TÒA\s+(DV02\.\d)/i.exec(nm); if (m) { toa = m[1].toUpperCase(); heads.toa = heads.toa || r; blocks[bk(ipc, loai, toa)] = { last: r }; continue; }
      }
      if (!nm || !ipc) continue;
      let tz = toa; if (!tz) { const m2 = /DV02\.(\d)/.exec([g('ycM'), g('bbM'), g('vt'), nm].map((x) => String(x ?? '')).join(' ')); if (m2) tz = 'DV02.' + m2[1]; }
      ent.push({ r, k: bk(ipc, loai, tz) + '|' + nk(nm) }); blocks[bk(ipc, loai, toa)] = blocks[bk(ipc, loai, toa)] || {}; blocks[bk(ipc, loai, toa)].last = r; heads.item = heads.item || r;
      for (const key of Object.keys(blocks)) if (key.startsWith(ipc + '|')) blocks[key].ipcLast = r;
    }
    const occ = {}, map = {}; for (const e of ent) { occ[e.k] = (occ[e.k] || 0) + 1; map[e.k + '|' + occ[e.k]] = e.r; }
    const fill = (r, o) => { const sw = new Set(o.sw || []); for (const k of ['vt', 'dv', 'ycM', 'bbM', 'note']) put(sh, st, r, C[k], o[k]); put(sh, st, r, C.kl, o.kl == null ? undefined : o.kl); for (const k of ['ycD', 'bbD', 'tnS', 'tnK']) if (!sw.has(k)) put(sh, st, r, C[k], D(o[k])); if (o.kq && C.kq >= 0) put(sh, st, r, C.kq, 'Có'); };
    const used = {}, newB = {}, order = [];
    for (const o of docs) { const k0 = bk(o.ipc, o.loai || 'cv', o.toa || ''), k = k0 + '|' + nk(o.name); used[k] = (used[k] || 0) + 1; const r = map[k + '|' + used[k]];
      if (r != null) fill(r, o); else { if (!newB[k0]) { newB[k0] = { ipc: o.ipc, loai: o.loai || 'cv', toa: o.toa || '', list: [] }; order.push(k0); } newB[k0].list.push(o); } }
    const item = (o) => (r) => { sh.set(r, C.name, o.name); fill(r, o); if (!blank(o.stt) && C.stt >= 0 && !sh.hasFormula(r, C.stt)) put(sh, st, r, C.stt, o.stt); };
    const ops = [], tailRows = [];
    for (const k0 of order) { const g = newB[k0], bl = blocks[k0] || blocks[bk(g.ipc, g.loai, '')];
      if (bl && bl.last != null) { ops.push({ after: bl.last, style: heads.item != null && bl.last === (heads.loai || -1) ? heads.item : bl.last, rows: g.list.map(item) }); continue; }
      const head = (txt, sty) => ({ f: (r) => sh.set(r, C.name, txt), s: sty });
      if (!Object.keys(blocks).some((x) => x.startsWith(g.ipc + '|'))) tailRows.push(head(g.ipc, heads.ipc));
      tailRows.push(head(LOR_T[g.loai] || g.loai, heads.loai)); if (g.toa) tailRows.push(head('TÒA ' + g.toa, heads.toa));
      g.list.forEach((o) => tailRows.push({ f: item(o), s: heads.item }));
    }
    applyInserts(sh, st, ops);
    let at = last + ops.filter((o) => o.after <= last).reduce((s, o) => s + o.rows.length, 0);
    for (const t of tailRows) { applyInserts(sh, st, [{ after: at, style: t.s == null ? at : t.s + (t.s > last ? 0 : 0), rows: [t.f] }]); at++; }
    return st;
  }
  return 'không thấy sheet có cột Đối tượng nghiệm thu';
}

/* ================= Hồ sơ vật liệu đầu vào (Lũy kế DM NTVL) ================= */
function vatLieu(b, A) {
  const docs = vals(A.vl).filter((x) => x.bb && x.name && !x.del && !x.deleted).sort((x, y) => (x.order || 0) - (y.order || 0)); if (!docs.length) return 'chưa có dữ liệu vật liệu trên app';
  const names = b.sheetNames().sort((x, y) => (/ntvl|vật liệu|vat lieu/i.test(y) ? 1 : 0) - (/ntvl|vật liệu|vat lieu/i.test(x) ? 1 : 0));
  for (const name of names) {
    const sh = b.sheet(name); if (!sh) continue; const aoa = sh.aoa();
    const hr = hdrFind(aoa, (H) => H.includes('số nghiệm thu') && H.some((v) => v && v.startsWith('ngày nghiệm thu')), 15); if (hr < 0) continue;
    const mg = mergedSet(sh); // điền ô gộp như khi app đọc file
    for (const m of sh.merges()) { const x = /([A-Z]+)(\d+):([A-Z]+)(\d+)/.exec(m); if (!x) continue; const c1 = E.colNum(x[1]), r1 = +x[2] - 1, c2 = E.colNum(x[3]), r2 = +x[4] - 1; const v = (aoa[r1] || [])[c1]; if (blank(v)) continue; for (let r = r1; r <= r2; r++) { aoa[r] = aoa[r] || []; for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) aoa[r][c] = v; } }
    const H = (aoa[hr] || []).map(nk), H2 = (aoa[hr + 1] || []).map(nk), f = (p, X = H) => X.findIndex((v) => v && v.startsWith(p));
    const C = { stt: f('stt'), bb: f('số nghiệm thu'), ycD: f('ngày yêu cầu'), ntD: f('ngày nghiệm thu'), dv: f('đơn vị'), kl: f('khối lượng'), brand: f('nhãn hiệu', H2), spec: f('quy cách', H2), lot: f('mã/số lô', H2), tnD: f('ngày lấy mẫu'), kqD: f('ngày xuất kqtn'), kq: f('số kết quả'), note: f('ghi chú') };
    if (C.lot < 0) C.lot = f('coc'); if (C.bb < 0 || C.ntD < 0) continue;
    const st = { cells: 0, rows: 0, mg, log: [] }, S = (v) => (v == null ? '' : String(v).replace(/^="(.*)"$/, '$1').replace(/[ \t]+/g, ' ').trim());
    const bbRow = {}, bbLast = {}, bbCnt = {}, ent = [], kn = (s) => nk(s).replace(/\s+/g, ''); let bb = null, last = hr + 1, hdrStyle = null, matStyle = null;
    for (let r = hr + 2; r < aoa.length; r++) { const row = aoa[r] || [], g = (k) => (C[k] >= 0 ? row[C[k]] : null), bv = S(g('bb')), a = g('stt');
      if (!blank(a) && bv) { bb = bv; bbCnt[nk(bb)] = (bbCnt[nk(bb)] || 0) + 1; bbRow[nk(bb)] = r; bbLast[nk(bb)] = r; hdrStyle = hdrStyle == null ? r : hdrStyle; last = r; continue; }
      if (!bv || !bb) continue; ent.push({ r, k: nk(bb) + '|' + kn(bv) }); bbLast[nk(bb)] = r; matStyle = matStyle == null ? r : matStyle; last = r; }
    const occ = {}, map = {}; for (const e of ent) { occ[e.k] = (occ[e.k] || 0) + 1; map[e.k + '|' + occ[e.k]] = e.r; }
    const fillM = (r, o) => { for (const k of ['dv', 'brand', 'spec', 'lot', 'kq']) put(sh, st, r, C[k], o[k]); put(sh, st, r, C.kl, o.kl == null ? undefined : o.kl); put(sh, st, r, C.tnD, D(o.tnD)); put(sh, st, r, C.kqD, D(o.kqD)); if (o.note && !/^đợt/i.test(o.note)) put(sh, st, r, C.note, o.note); };
    const used = {}, addTo = {}, newBB = [], seenBB = {};
    for (const o of docs) { const kb = nk(o.bb), k = kb + '|' + kn(o.name); used[k] = (used[k] || 0) + 1; const r = map[k + '|' + used[k]];
      if (bbRow[kb] != null && !seenBB[kb] && bbCnt[kb] === 1 && docs.filter((x) => nk(x.bb) === kb).every((x) => x.ycD === o.ycD && x.ntD === o.ntD)) { seenBB[kb] = 1; put(sh, st, bbRow[kb], C.ycD, D(o.ycD)); put(sh, st, bbRow[kb], C.ntD, D(o.ntD)); }
      if (r != null) fillM(r, o); else if (bbRow[kb] != null) (addTo[kb] = addTo[kb] || []).push(o); else { let g = newBB.find((x) => x.kb === kb); if (!g) { g = { kb, o, list: [] }; newBB.push(g); } g.list.push(o); } }
    const mat = (o) => (r) => { sh.set(r, C.bb, o.name); fillM(r, o); };
    applyInserts(sh, st, Object.entries(addTo).map(([kb, list]) => ({ after: bbLast[kb], style: matStyle != null ? (bbLast[kb] === bbRow[kb] ? matStyle : bbLast[kb]) : bbLast[kb], rows: list.map(mat) })));
    let at = last + Object.values(addTo).reduce((s, l) => s + l.length, 0); let stt = Object.keys(bbRow).length;
    for (const g of newBB) {
      applyInserts(sh, st, [{ after: at, style: hdrStyle == null ? at : hdrStyle, rows: [(r) => { put(sh, st, r, C.stt, ++stt, { force: true }); sh.set(r, C.bb, g.o.bb); put(sh, st, r, C.ycD, D(g.o.ycD)); put(sh, st, r, C.ntD, D(g.o.ntD)); if (g.o.dot) put(sh, st, r, C.note, g.o.dot); }] }]); at++;
      applyInserts(sh, st, [{ after: at, style: matStyle == null ? at : matStyle, rows: g.list.map(mat) }]); at += g.list.length;
    }
    return st;
  }
  return 'không thấy sheet Lũy kế DM NTVL (cột Số nghiệm thu / Ngày nghiệm thu)';
}

/* ================= Quân số nhà thầu phụ ================= */
const QKEY = (t) => { t = nk(t).replace(/\s*-\s*/g, ' - '); return /^giờ hành chính/.test(t) ? 'hc' : t === 'thép' ? 'thep' : t === 'cốp pha' ? 'cp' : t === 'công nhật' ? 'cn' : t === 'tăng ca' ? 'tc' : t === 'tăng ca - thép' ? 'tc_thep' : t === 'tăng ca - cốp pha' ? 'tc_cp' : t === 'tăng ca - công nhật' ? 'tc_cn' : null; };
function quanSo(b, A) {
  const ED = A.quanso && A.quanso.edit, E2 = ED && ED.e; if (!E2 || !Object.keys(E2).length) return { cells: 0, rows: 0, note: 'không có số liệu sửa trên app – giữ nguyên file' };
  const cand = b.sheetNames().filter((n) => /bcc/i.test(n)).concat(b.sheetNames().filter((n) => !/bcc/i.test(n)));
  for (const name of cand) {
    const sh = b.sheet(name), aoa = sh.aoa(1200); const hi = hdrFind(aoa, (H) => H.includes('ntp') && H.some((v) => v.startsWith('công việc')), 400); if (hi < 0) continue;
    const H = (aoa[hi] || []).map(nk), c0 = H.indexOf('ntp'), c1 = H.findIndex((v) => v.startsWith('công việc')), dr = aoa[hi + 1] || [], col = {};
    for (let c = c1 + 1; c < dr.length; c++) { const v = dr[c]; if (typeof v === 'string' && ISO.test(v)) col[v.slice(0, 10)] = c; }
    if (!Object.keys(col).length) continue;
    const rowOf = {}; let cur = null;
    for (let r = hi + 2; r < aoa.length; r++) { const row = aoa[r] || [], a = String(row[c0] ?? '').trim(); if (/không\s*xo[áa]|data cho biểu đồ/i.test(nk(a))) break; const k = QKEY(row[c1]); if (!k) continue; if (a) cur = nk(a); if (cur) rowOf[cur + '|' + k] = r; }
    const ren = (ED.ren) || {}, back = {}; for (const [o, n] of Object.entries(ren)) back[nk(n)] = nk(o);
    const st = { cells: 0, rows: 0, mg: mergedSet(sh), log: [] }; let skip = 0;
    for (const [d, byN] of Object.entries(E2)) for (const [n, ks] of Object.entries(byN || {})) for (const [k, v] of Object.entries(ks || {})) {
      const c = col[d], r = rowOf[nk(n) + '|' + k] ?? rowOf[(back[nk(n)] || '') + '|' + k]; if (c == null || r == null) { skip++; continue; }
      if (sh.hasFormula(r, c)) continue; if (v == null) { if (!blank(sh.get(r, c))) { sh.set(r, c, null); st.cells++; } } else put(sh, st, r, c, +v);
    }
    if (skip) st.note = skip + ' ô sửa trên app không có chỗ trong file (ngày / nhà thầu mới)';
    return st;
  }
  return 'không thấy bảng quân số (NTP | Công việc | ngày) trong file';
}

// danh sách mục: link lấy từ cấu hình của mục, run(book, dữLiệu)
const FORMS = [
  { id: 'tdplan', name: 'Tiến độ thi công', link: (A) => A.tdplan && A.tdplan['cfg-sp'] && A.tdplan['cfg-sp'].sp, run: tienDo, need: ['tdplan', 'cfg'] },
  { id: 'hsipc', name: 'Hồ sơ IPC', link: (A) => A.hsipc && A.hsipc['cfg-sp'] && A.hsipc['cfg-sp'].sp, run: hoSoIpc, need: ['hsipc'] },
  { id: 'ipc', name: 'Theo dõi IPC và Phát sinh', link: (A) => A.ipc && A.ipc.sp && A.ipc.sp.sp, run: ipcForm, need: ['ipc'] },
  { id: 'haohut', name: 'Hao hụt bê tông', link: (A) => A.haohut && A.haohut.sp && A.haohut.sp.sp, run: haoHut, need: ['haohut'] },
  { id: 'hscl', name: 'Đổ bê tông - Hồ sơ công việc', link: (A) => A.cfg && A.cfg.sphs && A.cfg.sphs.sp, run: hoSoCL, need: ['hscl', 'cfg'] },
  { id: 'vl', name: 'Vật liệu', link: (A) => A.cfg && A.cfg.spvl && A.cfg.spvl.sp, run: vatLieu, need: ['vl', 'cfg'] },
  { id: 'quanso', name: 'Quân số nhà thầu phụ', link: (A) => A.quanso && A.quanso.cfg && A.quanso.cfg.sp, run: quanSo, need: ['quanso'] }
];
// điền 1 mục: buf = file mẫu tải từ SharePoint; A = {col: {docId: object}}; Z = hàm nén
function fill(id, buf, A, Z) {
  const F = FORMS.find((x) => x.id === id); if (!F) throw new Error('mục không hỗ trợ');
  const b = E.open(buf instanceof Uint8Array ? buf : new Uint8Array(buf), Z || E.nodeZ());
  const r = F.run(b, A); if (typeof r === 'string') return { note: r, buf: null };
  const out = b.build(); const nt = (r.note ? r.note + '; ' : '') + (out ? r.cells + ' ô cập nhật, ' + r.rows + ' dòng thêm' : 'file trên SharePoint đã khớp với app'); return { note: nt, buf: out || (buf instanceof Uint8Array ? buf : new Uint8Array(buf)), st: r };
}
module.exports = { FORMS, fill };
