(function(){

const TASKS = [{"stt": 1, "cap": 0, "cong_viec": "1. KẾT CẤU", "bl_bat_dau": "2026-05-17", "bl_ket_thuc": "2027-10-20", "tt_bat_dau": "2026-05-17", "tt_ket_thuc": "2027-10-23"}, {"stt": 2, "cap": 1, "cong_viec": "1.1 PHẦN HẦM", "bl_bat_dau": "2026-05-17", "bl_ket_thuc": "2026-12-30", "tt_bat_dau": "2026-05-17", "tt_ket_thuc": "2027-01-27"}, {"stt": 3, "cap": 2, "cong_viec": "Thi công capping beam", "bl_bat_dau": "2026-05-17", "bl_ket_thuc": "2026-06-15", "tt_bat_dau": "2026-05-17", "tt_ket_thuc": "2026-06-15"}, {"stt": 4, "cap": 2, "cong_viec": "Đào đất đợt 1", "bl_bat_dau": "2026-06-10", "bl_ket_thuc": "2026-06-30", "tt_bat_dau": "2026-06-10", "tt_ket_thuc": "2026-06-30"}, {"stt": 5, "cap": 2, "cong_viec": "Thi công hệ shoring lớp 1", "bl_bat_dau": "2026-06-17", "bl_ket_thuc": "2026-07-07", "tt_bat_dau": "2026-06-17", "tt_ket_thuc": "2026-07-07"}, {"stt": 6, "cap": 2, "cong_viec": "Đào đất đợt 2", "bl_bat_dau": "2026-06-27", "bl_ket_thuc": "2026-07-17", "tt_bat_dau": "2026-06-27", "tt_ket_thuc": "2026-07-17"}, {"stt": 7, "cap": 2, "cong_viec": "Thi công hệ shoring lớp 2", "bl_bat_dau": "2026-07-04", "bl_ket_thuc": "2026-07-24", "tt_bat_dau": "2026-07-04", "tt_ket_thuc": "2026-07-24"}, {"stt": 8, "cap": 2, "cong_viec": "Đào đất đợt 3", "bl_bat_dau": "2026-07-25", "bl_ket_thuc": "2026-08-14", "tt_bat_dau": "2026-07-25", "tt_ket_thuc": "2026-08-14"}, {"stt": 9, "cap": 2, "cong_viec": "Thi công shoring lớp 3", "bl_bat_dau": "2026-08-15", "bl_ket_thuc": "2026-09-04", "tt_bat_dau": "2026-08-15", "tt_ket_thuc": "2026-09-04"}, {"stt": 10, "cap": 2, "cong_viec": "Thi công đào đất lớp 4", "bl_bat_dau": "2026-09-05", "bl_ket_thuc": "2026-09-25", "tt_bat_dau": "2026-09-05", "tt_ket_thuc": "2026-09-25"}, {"stt": 11, "cap": 2, "cong_viec": "Đào đất và thi công đài móng, hố pit", "bl_bat_dau": "2026-08-15", "bl_ket_thuc": "2026-09-18", "tt_bat_dau": "2026-08-15", "tt_ket_thuc": "2026-09-18"}, {"stt": 12, "cap": 2, "cong_viec": "Thi công sàn B3", "bl_bat_dau": "2026-09-19", "bl_ket_thuc": "2026-10-20", "tt_bat_dau": "2026-09-19", "tt_ket_thuc": "2026-10-20"}, {"stt": 13, "cap": 2, "cong_viec": "Thi công tháo Shoring lớp 3", "bl_bat_dau": "2026-09-26", "bl_ket_thuc": "2026-10-15", "tt_bat_dau": "2026-09-26", "tt_ket_thuc": "2026-10-15"}, {"stt": 14, "cap": 2, "cong_viec": "Thi công cột vách hầm B3-B2", "bl_bat_dau": "2026-10-11", "bl_ket_thuc": "2026-10-30", "tt_bat_dau": "2026-10-11", "tt_ket_thuc": "2026-10-30"}, {"stt": 15, "cap": 2, "cong_viec": "Thi công sàn B2", "bl_bat_dau": "2026-10-15", "bl_ket_thuc": "2026-11-13", "tt_bat_dau": "2026-10-15", "tt_ket_thuc": "2026-11-13"}, {"stt": 16, "cap": 2, "cong_viec": "Thi công tháo Shoring lớp 2", "bl_bat_dau": "2026-10-30", "bl_ket_thuc": "2026-11-12", "tt_bat_dau": "2026-10-30", "tt_ket_thuc": "2026-11-12"}, {"stt": 17, "cap": 2, "cong_viec": "Thi công cột, vách hầm B2-B1", "bl_bat_dau": "2026-11-03", "bl_ket_thuc": "2026-12-02", "tt_bat_dau": "2026-11-06", "tt_ket_thuc": "2026-12-05"}, {"stt": 18, "cap": 2, "cong_viec": "Thi công dầm sàn B1", "bl_bat_dau": "2026-11-08", "bl_ket_thuc": "2026-12-07", "tt_bat_dau": "2026-11-19", "tt_ket_thuc": "2026-12-18"}, {"stt": 19, "cap": 2, "cong_viec": "Thi công tháo Shoring lớp 1", "bl_bat_dau": "2026-11-23", "bl_ket_thuc": "2026-12-06", "tt_bat_dau": "2026-12-09", "tt_ket_thuc": "2026-12-23"}, {"stt": 20, "cap": 2, "cong_viec": "Thi công cột, vách hầm B1-T1", "bl_bat_dau": "2026-11-28", "bl_ket_thuc": "2026-12-17", "tt_bat_dau": "2026-12-09", "tt_ket_thuc": "2026-12-23"}, {"stt": 21, "cap": 2, "cong_viec": "Thi công dầm sàn tầng 1 _Khu vực tháp", "bl_bat_dau": "2026-12-07", "bl_ket_thuc": "2026-12-30", "tt_bat_dau": "2026-12-09", "tt_ket_thuc": "2027-01-07"}, {"stt": 22, "cap": 2, "cong_viec": "Thi công dầm sàn tầng 1 _Khu vực bể", "bl_bat_dau": null, "bl_ket_thuc": null, "tt_bat_dau": "2027-01-08", "tt_ket_thuc": "2027-01-27"}];
const KEY = 'dv02r.tiendo';
const DAY = 864e5;
const toD = (s) => s ? Date.parse(s + 'T00:00:00Z') : null;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const homNay = () => iso(Math.floor((Date.now() + 7 * 3600e3) / DAY) * DAY);
const vn = (s) => { if (!s) return ''; const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y; };
const vnShort = (t) => { const s = iso(t); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(2, 4); };
const parseVN = (t) => {
  const m = String(t || '').trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3], dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1 || y < 2020 || y > 2035) return null;
  return iso(dt);
};
const pct = (v) => v == null ? '—' : (v * 100).toFixed(1).replace('.', ',') + '%';
const pct0 = (v) => v == null ? '—' : Math.round(v * 100) + '%';
const sg = (v) => v == null ? '—' : (v > 0 ? '+' : '') + v;
const lechNgay = (v, cap) => { if (v == null) return '—'; const t = v > 0 ? 'Trễ ' + v + ' ngày' : v < 0 ? 'Vượt tiến độ ' + (-v) + ' ngày' : 'Đúng kế hoạch'; return cap === false ? t.toLowerCase() : t; };
const lechPct = (v) => { if (v == null) return '—'; const a = Math.abs(v * 100).toFixed(1).replace('.', ','); return v < 0 ? 'Trễ ' + a + '%' : v > 0 ? 'Vượt tiến độ ' + a + '%' : 'Đúng kế hoạch'; };
const lechColor = (v) => v > 0 ? 'var(--bad)' : v < 0 ? 'var(--ok)' : 'var(--fg)';
function setBig(id, v) { const e = $(id); if (!e) return; e.textContent = v == null ? '—' : v > 0 ? 'Trễ ' + v : v < 0 ? 'Vượt ' + (-v) : 'Đúng hạn'; const box = e.closest('.big'); if (box) { box.style.color = lechColor(v); const sm = box.querySelector('small'); if (sm) sm.hidden = !v; } }
const $ = (id) => document.getElementById('td-' + id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const color = (t) => ({'Hoàn thành':'var(--ok)','Hoàn thành trễ':'var(--ok)','Đúng tiến độ':'var(--ok)','Đang thi công – chậm':'var(--warn)','Chậm khởi công':'var(--bad)'}[t] || 'var(--muted)');

let state = {tt: {}, hm: {}, kl: {}, goc: {}};
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) state = Object.assign(state, s); } catch (e) {}
if (!state.goc) state.goc = {};
const BASE = () => (state.goc.file && Array.isArray(state.goc.file.tasks) && state.goc.file.tasks.length) ? state.goc.file.tasks : TASKS;
const crew = {};
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
let DB = null;
function syncChip(cls, txt) { const c = $('sync'); if (!c) return; c.querySelector('.dot').style.background = cls === 'on' ? 'var(--ok)' : cls === 'warn' ? 'var(--warn)' : ''; c.querySelector('span:last-child').textContent = txt; }
function put(kind, stt, value) {
  if (value == null) delete state[kind][stt]; else state[kind][stt] = value;
  save(); render();
  if (!DB) return;
  const data = value == null ? {_del: true, ts: Date.now()} : {v: value, ts: Date.now()};
  Promise.resolve().then(() => DB.doc('tiendo/' + kind + '-' + stt).set(data)).catch(() => { err(true); syncChip('warn', 'Chưa lưu lên máy chủ'); });
}
function attach(db) {
  if (!db || DB) return; DB = db;
  syncChip('', 'Đang đồng bộ…');
  try {
    db.collection('tiendo').onSnapshot((s) => {
      const st = {tt: {}, hm: {}, kl: {}, goc: {}};
      s.docs.forEach((d) => { const x = d.data(); if (!x || x._del) return; const i = d.id.indexOf('-'); const k = d.id.slice(0, i), stt = d.id.slice(i + 1); if (st[k]) st[k][stt] = x.v; });
      if (!s.docs.length && (Object.keys(state.tt).length || Object.keys(state.hm).length || Object.keys(state.kl).length)) {
        const local = state; ['tt', 'hm', 'kl'].forEach((k) => Object.keys(local[k]).forEach((stt) => DB.doc('tiendo/' + k + '-' + stt).set({v: local[k][stt], ts: Date.now()}).catch(() => {})));
      } else { state = st; save(); }
      syncChip('on', 'Đồng bộ trực tuyến'); if (last) { render(); info(); }
    }, () => syncChip('warn', 'Mất kết nối đồng bộ'));
  } catch (e) { DB = null; syncChip('warn', 'Lưu trên máy này'); }
}
function err(show) { $('err').hidden = !show; }

function compute() {
  const S = toD(homNay());
  const has = (h, k) => !!h && Object.prototype.hasOwnProperty.call(h, k);
  const pctAt = (s, f) => { if (s == null || f == null) return null; const n = (f - s) / DAY + 1, d = (S - s) / DAY + 1; return Math.round(Math.max(0, Math.min(1, d / n)) * 1e4) / 1e4; };
  const TK = BASE();
  const fileStt = new Set(TK.map((t) => t.stt));
  const tuFile = TK.map((t) => {
    const h = t.cap === 2 ? state.hm[t.stt] : null;
    return Object.assign({}, t, {
      cong_viec: (h && h.cong_viec) || t.cong_viec,
      bl_bat_dau: has(h, 'bl_bat_dau') ? (h.bl_bat_dau || null) : t.bl_bat_dau,
      bl_ket_thuc: has(h, 'bl_ket_thuc') ? (h.bl_ket_thuc || null) : t.bl_ket_thuc,
      xoa: !!(h && h.xoa), moi: false,
      bl_dc: !!(h && ((h.cong_viec && h.cong_viec !== t.cong_viec) || has(h, 'bl_bat_dau') || has(h, 'bl_ket_thuc')))
    });
  });
  const moi = Object.values(state.hm).filter((h) => !fileStt.has(+h.stt) && h.cong_viec && h.tt_bat_dau && h.tt_ket_thuc)
    .map((h) => ({stt: +h.stt, cap: 2, cong_viec: h.cong_viec, bl_bat_dau: h.bl_bat_dau || null, bl_ket_thuc: h.bl_ket_thuc || null, tt_bat_dau: h.tt_bat_dau, tt_ket_thuc: h.tt_ket_thuc, xoa: !!h.xoa, moi: true, bl_dc: false}))
    .sort((a, b) => a.stt - b.stt);
  const rows = tuFile.concat(moi).map((t) => {
    const a = t.cap === 2 ? state.tt[t.stt] : null;
    return Object.assign(t, {tt_bat_dau: (a && a.tt_bat_dau) || t.tt_bat_dau, tt_ket_thuc: (a && a.tt_ket_thuc) || t.tt_ket_thuc, tt_dc: !!a});
  });
  const leaf = rows.filter((r) => r.cap === 2 && !r.xoa);
  const ham = rows.find((r) => r.cap === 1), kc = rows.find((r) => r.cap === 0);
  const hamG = TK.find((t) => t.cap === 1), kcG = TK.find((t) => t.cap === 0);
  const mn = (a) => iso(Math.min(...a)), mx = (a) => iso(Math.max(...a));
  if (ham && leaf.length) {
    ham.tt_bat_dau = mn(leaf.map((r) => toD(r.tt_bat_dau))); ham.tt_ket_thuc = mx(leaf.map((r) => toD(r.tt_ket_thuc)));
    const b = leaf.filter((r) => r.bl_bat_dau && r.bl_ket_thuc);
    if (b.length) { ham.bl_bat_dau = mn(b.map((r) => toD(r.bl_bat_dau))); ham.bl_ket_thuc = mx(b.map((r) => toD(r.bl_ket_thuc))); }
  }
  if (kc && ham && hamG && kcG && hamG.bl_ket_thuc && kcG.bl_ket_thuc) {
    kc.tt_bat_dau = iso(Math.min(toD(kcG.tt_bat_dau), toD(ham.tt_bat_dau)));
    kc.tt_ket_thuc = iso(toD(kcG.tt_ket_thuc) + (toD(ham.tt_ket_thuc) - toD(hamG.tt_ket_thuc)));
    kc.bl_bat_dau = iso(Math.min(toD(kcG.bl_bat_dau), toD(ham.bl_bat_dau)));
    kc.bl_ket_thuc = iso(toD(kcG.bl_ket_thuc) + (toD(ham.bl_ket_thuc) - toD(hamG.bl_ket_thuc)));
  }
  rows.forEach((r) => {
    const as = toD(r.tt_bat_dau), af = toD(r.tt_ket_thuc);
    let bs = toD(r.bl_bat_dau), bf = toD(r.bl_ket_thuc);
    if (bs == null || bf == null) { bs = null; bf = null; }
    const dur = (af - as) / DAY + 1, ap = pctAt(as, af), bp = pctAt(bs, bf);
    const lk = bf != null ? (af - bf) / DAY : null, lp = bp != null ? Math.round((ap - bp) * 1e4) / 1e4 : null;
    let tt;
    if (bs == null) tt = 'Ngoài baseline';
    else if (ap >= 1 && lk <= 0) tt = 'Hoàn thành';
    else if (ap >= 1) tt = 'Hoàn thành trễ';
    else if (ap === 0 && bp === 0 && lk <= 0) tt = 'Chưa đến hạn';
    else if (lk <= 0 && lp >= 0) tt = 'Đúng tiến độ';
    else if (ap === 0) tt = 'Chậm khởi công';
    else tt = 'Đang thi công – chậm';
    const con = Math.round((1 - ap) * dur * 10) / 10;
    let hs = null;
    if (bf != null && con > 0 && lk > 0) { const av = (bf - Math.max(S + DAY, as)) / DAY + 1; hs = av > 0 ? Math.round(con / av * 100) / 100 : null; }
    else if (bf != null && con > 0) hs = 1;
    Object.assign(r, {pct_tt: ap, pct_kh: bp, lech_kt: lk, lech_pct: lp, tinh_trang: tt, he_so: hs});
  });
  const s = toD(homNay());
  const thap = leaf.find((r) => /tầng 1\s*_?\s*khu vực tháp/i.test(String(r.cong_viec))) || (BASE() === TASKS ? leaf.find((r) => r.stt === 21) : null);
  const fc = thap && thap.bl_ket_thuc ? (toD(thap.tt_ket_thuc) - s) / DAY : null, bl = thap && thap.bl_ket_thuc ? (toD(thap.bl_ket_thuc) - s) / DAY : null;
  const sum = {
    ngay: homNay(), tong: leaf.length,
    ht: leaf.filter((r) => r.tinh_trang.startsWith('Hoàn thành')).length,
    cham: leaf.filter((r) => r.tinh_trang === 'Đang thi công – chậm' || r.tinh_trang === 'Chậm khởi công').length,
    nbl: leaf.filter((r) => r.tinh_trang === 'Ngoài baseline').length,
    ham, kc, fc, bl,
    gang: fc != null && bl > 0 ? Math.max(0, fc / bl - 1) : null,
    gang_lech: fc != null ? Math.max(0, fc - bl) : null
  };
  return {rows, sum};
}

function setText(id, t) { const e = $(id); if (e) e.textContent = t; }

function renderSummary(sum) {
  const h = sum.ham || {}, k = sum.kc || {};
  setText('v-ngay', vn(sum.ngay)); setText('v-ham-tt', pct(h.pct_tt)); setText('v-ham-kh', pct(h.pct_kh));
  setText('v-ham-tre', lechNgay(h.lech_kt, false)); $('v-ham-tre').style.color = lechColor(h.lech_kt); setText('v-cham', String(sum.cham)); setText('v-gang', pct0(sum.gang));
  setText('k-ham-tt', pct(h.pct_tt)); setText('k-ham-kh', pct(h.pct_kh));
  setText('k-ham-lech', lechPct(h.lech_pct).toLowerCase()); $('k-ham-lech').style.color = h.lech_pct < 0 ? 'var(--bad)' : 'var(--ok)';
  setBig('k-ham-tre', h.lech_kt); setText('k-ham-bl', vn(h.bl_ket_thuc)); setText('k-ham-db', vn(h.tt_ket_thuc));
  setBig('k-kc-tre', k.lech_kt); setText('k-kc-bl', vn(k.bl_ket_thuc)); setText('k-kc-db', vn(k.tt_ket_thuc));
  setText('k-ht', String(sum.ht)); setText('k-tong', String(sum.tong)); setText('k-cham', String(sum.cham)); setText('k-nbl', String(sum.nbl));
  setText('r-gang', pct0(sum.gang)); setText('r-fc', sum.fc == null ? '—' : String(sum.fc)); setText('r-bl', sum.bl == null ? '—' : String(sum.bl)); setText('r-lech', sum.gang_lech == null ? '—' : String(sum.gang_lech));
  const bar = $('k-bar'); bar.replaceChildren();
  if (h.pct_tt != null) { const f = el('span', 'f'); f.style.width = h.pct_tt * 100 + '%'; const kk = el('span', 'k'); kk.style.left = 'calc(' + h.pct_kh * 100 + '% - 1px)'; kk.title = 'Kế hoạch'; bar.append(f, kk); }
}

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
function tipFor(box, r) {
  const tip = box.querySelector('.tip'); tip.replaceChildren();
  tip.appendChild(el('b', null, r.cong_viec));
  tip.appendChild(el('div', null, r.tinh_trang + (r.tt_dc || r.bl_dc ? ' · đã điều chỉnh' : '')));
  tip.appendChild(el('div', 'm', 'Baseline: ' + (vn(r.bl_bat_dau) || '—') + ' → ' + (vn(r.bl_ket_thuc) || '—')));
  tip.appendChild(el('div', 'm', 'Thực tế: ' + vn(r.tt_bat_dau) + ' → ' + vn(r.tt_ket_thuc)));
  if (r.lech_kt != null) tip.appendChild(el('div', 'm', 'Hoàn thành: ' + lechNgay(r.lech_kt, false) + ' so với baseline'));
  if (r.pct_kh != null) tip.appendChild(el('div', 'm', '% KH ' + pct(r.pct_kh) + ' · % TT ' + pct(r.pct_tt)));
  return tip;
}
function hover(g, box, r, W) {
  const hit = sv('rect', {x: 0, y: 0, width: W, height: g.getBBox ? 1 : 1, fill: 'transparent'}, g);
  return hit;
}
function bindTip(target, box, r) {
  target.addEventListener('pointermove', (ev) => {
    const tip = tipFor(box, r); tip.hidden = false;
    const b = box.getBoundingClientRect();
    let x = ev.clientX - b.left + 12, y = ev.clientY - b.top + 12;
    if (x + tip.offsetWidth > b.width) x = Math.max(0, ev.clientX - b.left - tip.offsetWidth - 12);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });
  target.addEventListener('pointerleave', () => { box.querySelector('.tip').hidden = true; });
}

function renderGantt(rows, sum) {
  const box = $('gantt'); box.replaceChildren();
  let list = rows.filter((r) => r.cap === 2 && !r.xoa);
  if ($('g-only').checked) { const done = list.filter((r) => r.pct_tt >= 1); list = done.slice(-3).concat(list.filter((r) => r.pct_tt < 1)); }
  const W = box.clientWidth || 600, rowH = 38, mt = 22, mr = 10, ml = 6, mb = 6, H = mt + list.length * rowH + mb;
  const today = toD(sum.ngay);
  const all = list.flatMap((r) => [r.bl_bat_dau, r.bl_ket_thuc, r.tt_bat_dau, r.tt_ket_thuc]).filter(Boolean).map(toD).concat([today]);
  const lo = Math.min(...all) - 3 * DAY, hi = Math.max(...all) + 4 * DAY;
  const x = (t) => ml + (t - lo) / (hi - lo) * (W - ml - mr);
  const svg = sv('svg', {viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Biểu đồ Gantt tiến độ thực tế so với baseline'}, box);
  const nt = Math.max(2, Math.floor(W / 110)), step = (hi - lo) / nt;
  for (let i = 0; i <= nt; i++) {
    const t = lo + step * i, xx = x(t);
    sv('line', {x1: xx, x2: xx, y1: mt, y2: H - mb, stroke: 'var(--grid)'}, svg);
    const tx = sv('text', {x: Math.min(Math.max(xx, 24), W - 28), y: 12, 'text-anchor': 'middle'}, svg); tx.textContent = vnShort(t);
  }
  list.forEach((r, i) => {
    const g = sv('g', {transform: `translate(0,${mt + i * rowH})`}, svg);
    const t = sv('text', {x: ml, y: 12}, g); t.textContent = r.cong_viec + (r.tt_dc || r.bl_dc ? ' •' : ''); t.style.fill = 'var(--fg)'; t.style.fontSize = '11.5px';
    if (r.bl_bat_dau && r.bl_ket_thuc) sv('rect', {x: x(toD(r.bl_bat_dau)), y: 17, width: Math.max(2, x(toD(r.bl_ket_thuc) + DAY) - x(toD(r.bl_bat_dau))), height: 5, rx: 2.5, fill: 'var(--base)'}, g);
    sv('rect', {x: x(toD(r.tt_bat_dau)), y: 24, width: Math.max(2, x(toD(r.tt_ket_thuc) + DAY) - x(toD(r.tt_bat_dau))), height: 9, rx: 4.5, fill: color(r.tinh_trang)}, g);
    if (r.lech_kt) { const lt = sv('text', {x: Math.min(W - mr - 64, x(toD(r.tt_ket_thuc) + DAY) + 4), y: 32}, g); lt.textContent = (r.lech_kt > 0 ? 'Trễ ' : 'Vượt ') + Math.abs(r.lech_kt) + 'n'; lt.style.fill = lechColor(r.lech_kt); }
    const hit = sv('rect', {x: 0, y: 0, width: W, height: rowH, fill: 'transparent'}, g);
    bindTip(hit, box, r);
  });
  sv('line', {x1: x(today), x2: x(today), y1: mt - 4, y2: H - mb, stroke: 'var(--bad)', 'stroke-dasharray': '4 3', opacity: .7}, svg);
  const tl = sv('text', {x: Math.min(W - mr - 40, x(today) + 4), y: H - mb - 2}, svg); tl.textContent = 'Hôm nay'; tl.style.fill = 'var(--bad)';
  box.appendChild(Object.assign(el('div', 'tip'), {hidden: true}));
}

function renderPct(rows) {
  const box = $('pct'); box.replaceChildren();
  const list = rows.filter((r) => r.cap === 2 && !r.xoa && r.pct_tt < 1 && r.pct_kh != null);
  if (!list.length) { box.textContent = 'Không còn hạng mục nào đang dở dang có baseline.'; return; }
  const W = box.clientWidth || 600, rowH = 56, mt = 6, mr = 48, ml = 6, mb = 22, H = mt + list.length * rowH + mb;
  const x = (v) => ml + v * (W - ml - mr);
  const svg = sv('svg', {viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Phần trăm kế hoạch và thực tế của các hạng mục chưa hoàn thành'}, box);
  for (let i = 0; i <= 5; i++) { const v = i / 5; sv('line', {x1: x(v), x2: x(v), y1: mt, y2: H - mb, stroke: 'var(--grid)'}, svg); const t = sv('text', {x: x(v), y: H - 4, 'text-anchor': 'middle'}, svg); t.textContent = Math.round(v * 100) + '%'; }
  list.forEach((r, i) => {
    const g = sv('g', {transform: `translate(0,${mt + i * rowH})`}, svg);
    const t = sv('text', {x: ml, y: 11}, g); t.textContent = r.cong_viec; t.style.fill = 'var(--fg)'; t.style.fontSize = '11.5px';
    sv('rect', {x: x(0), y: 18, height: 10, width: Math.max(1, x(r.pct_kh) - x(0)), rx: 5, fill: 'var(--base)'}, g);
    sv('rect', {x: x(0), y: 34, height: 10, width: Math.max(1, x(r.pct_tt) - x(0)), rx: 5, fill: 'var(--warn)'}, g);
    const a = sv('text', {x: x(r.pct_kh) + 4, y: 27}, g); a.textContent = pct(r.pct_kh);
    const b = sv('text', {x: x(r.pct_tt) + 4, y: 43}, g); b.textContent = pct(r.pct_tt); b.style.fill = 'var(--fg)';
    bindTip(sv('rect', {x: 0, y: 0, width: W, height: rowH, fill: 'transparent'}, g), box, r);
  });
  box.appendChild(Object.assign(el('div', 'tip'), {hidden: true}));
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
function pick(rows) {
  const q = norm($('tf-q').value).trim(), st = $('tf-st').value, late = $('tf-late').checked, open = $('tf-open').checked, adj = $('tf-adj').checked, del = $('tf-del').checked;
  const on = q || st || late || open || adj;
  const hit = rows.filter((r) => r.cap === 2 && (del || !r.xoa) && (!q || norm(r.cong_viec).includes(q)) && (!st || r.tinh_trang === st) && (!late || r.lech_kt > 0) && (!open || r.pct_tt < 1) && (!adj || r.tt_dc || r.bl_dc || r.moi));
  return {list: on ? hit : rows.filter((r) => r.cap < 2 || del || !r.xoa), n: hit.length, tot: rows.filter((r) => r.cap === 2 && !r.xoa).length};
}

function setHM(stt, patch) { put('hm', stt, Object.assign({}, state.hm[stt] || {}, patch, {stt})); }

function renderTable(rows) {
  const tb = $('tbody'); tb.replaceChildren();
  const p = pick(rows); setText('tf-n', String(p.n)); setText('tf-tot', String(p.tot));
  if (!p.list.length) { const tr = tb.insertRow(), c = tr.insertCell(); c.colSpan = 18; c.className = 'l'; c.textContent = 'Không có hạng mục nào khớp bộ lọc.'; return; }
  p.list.forEach((r) => {
    const tr = tb.insertRow(); if (r.cap < 2) tr.className = 'g'; if (r.xoa) tr.classList.add('xoa');
    const td = (t, cls) => { const c = tr.insertCell(); if (cls) c.className = cls; c.textContent = t; return c; };
    const edit = r.cap === 2 && !r.xoa;
    // tên
    if (r.cap === 2) {
      const c = tr.insertCell(); c.className = 'l'; const w = el('div', 'nmc');
      if (r.xoa) {
        w.appendChild(el('span', null, r.cong_viec));
        const b = el('button', 'mini-btn', '↺ Khôi phục'); b.onclick = () => setHM(r.stt, {xoa: false}); w.appendChild(b);
      } else {
        const i = el('input', 'nm' + (r.bl_dc ? ' adj' : '')); i.value = r.cong_viec; i.setAttribute('aria-label', 'Tên hạng mục');
        i.addEventListener('change', () => { const t = i.value.trim(); if (t && t !== r.cong_viec) setHM(r.stt, {cong_viec: t}); else i.value = r.cong_viec; });
        w.appendChild(i);
        if (r.moi) w.appendChild(el('span', 'new', 'Mới'));
        const x = el('button', 'mini-btn x', '✕'); x.title = 'Xóa hạng mục (khôi phục được)'; x.onclick = () => setHM(r.stt, {xoa: true}); w.appendChild(x);
      }
      c.appendChild(w);
    } else td(r.cong_viec, 'l');
    const pill = el('span', 'pill', r.tinh_trang); pill.style.color = color(r.tinh_trang); tr.insertCell().appendChild(pill);
    const dateIn = (cell, v, adj) => { const i = el('input', 'dt' + (adj ? ' adj' : '')); i.placeholder = 'dd/mm/yyyy'; i.inputMode = 'numeric'; i.value = vn(v); cell.appendChild(i); return i; };
    if (edit) {
      const cB = tr.insertCell(), cE = tr.insertCell();
      const bS = dateIn(cB, r.bl_bat_dau, r.bl_dc), bE = dateIn(cE, r.bl_ket_thuc, r.bl_dc);
      const cb = () => {
        const s1 = bS.value.trim() ? parseVN(bS.value) : '', e1 = bE.value.trim() ? parseVN(bE.value) : '';
        if (s1 === null || e1 === null || (s1 && e1 && e1 < s1)) { err(true); return; }
        if (!!s1 !== !!e1) return;
        if (s1 === (r.bl_bat_dau || '') && e1 === (r.bl_ket_thuc || '')) return;
        err(false); setHM(r.stt, {bl_bat_dau: s1 || null, bl_ket_thuc: e1 || null});
      };
      bS.addEventListener('change', cb); bE.addEventListener('change', cb);
      if (r.bl_dc && !r.moi) { const u = el('button', 'mini-btn', '↺'); u.title = 'Trả tên và baseline về gốc'; u.onclick = () => { const h = Object.assign({}, state.hm[r.stt] || {}); delete h.cong_viec; delete h.bl_bat_dau; delete h.bl_ket_thuc; put('hm', r.stt, Object.keys(h).some((k) => k !== 'stt' && h[k]) ? h : null); }; cE.appendChild(u); }
      const cS = tr.insertCell(), cF = tr.insertCell();
      const tS = dateIn(cS, r.tt_bat_dau, r.tt_dc), tF = dateIn(cF, r.tt_ket_thuc, r.tt_dc);
      const ct = () => {
        const s1 = parseVN(tS.value), e1 = parseVN(tF.value);
        if (!s1 || !e1 || e1 < s1) { err(true); return; }
        if (s1 === r.tt_bat_dau && e1 === r.tt_ket_thuc) return;
        err(false); put('tt', r.stt, {tt_bat_dau: s1, tt_ket_thuc: e1});
      };
      tS.addEventListener('change', ct); tF.addEventListener('change', ct);
      if (r.tt_dc) { const u = el('button', 'mini-btn', '↺'); u.title = 'Trả ngày thực tế về gốc'; u.onclick = () => put('tt', r.stt, null); cF.appendChild(u); }
    } else { td(vn(r.bl_bat_dau) || '—'); td(vn(r.bl_ket_thuc) || '—'); td(vn(r.tt_bat_dau)); td(vn(r.tt_ket_thuc)); }
    const tag = (t, cls) => { const c = tr.insertCell(); c.appendChild(el('span', 'tag ' + cls, t)); };
    if (r.lech_kt == null) td('—'); else tag(lechNgay(r.lech_kt), r.lech_kt > 0 ? 'bad' : 'ok');
    td(pct(r.pct_kh));
    const mc = tr.insertCell(), mini = el('span', 'mini'), bb = el('span', 'b'), bi = el('i'); bi.style.width = r.pct_tt * 100 + '%'; bi.style.background = color(r.tinh_trang); bb.appendChild(bi); mini.append(bb, el('span', null, pct(r.pct_tt))); mc.appendChild(mini);
    if (r.lech_pct == null) td('—'); else tag(lechPct(r.lech_pct), r.lech_pct < 0 ? 'bad' : 'ok');
    if (edit) {
      const k = state.kl[r.stt] || {};
      const mk = (f, num, w, ph) => {
        const c = tr.insertCell(); c.className = 'kl'; const i = el('input'); i.style.width = w; i.placeholder = ph; if (num) { i.type = 'number'; i.min = '0'; i.step = 'any'; }
        i.value = k[f] == null ? '' : k[f];
        i.addEventListener('change', () => { const v = i.value.trim(); put('kl', r.stt, Object.assign({}, state.kl[r.stt] || {}, {[f]: num ? (v === '' ? null : Number(v)) : v})); });
        c.appendChild(i);
      };
      mk('don_vi', false, '56px', 'm³, tấn…'); mk('kl_tk', true, '84px', 'KL TK'); mk('kl_tc', true, '84px', 'KL đã TC');
      const pk = Number(k.kl_tk) > 0 ? Number(k.kl_tc || 0) / Number(k.kl_tk) : null;
      const pc = td(pct(pk), 'kl'); if (pk != null && r.pct_kh != null) pc.style.color = pk + 1e-9 < r.pct_kh ? 'var(--bad)' : 'var(--ok)';
    } else { td('—', 'kl'); td('—', 'kl'); td('—', 'kl'); td('—', 'kl'); }
    const late = edit && r.pct_tt < 1 && r.lech_kt > 0;
    const hs = td(!late ? '—' : r.he_so == null ? 'không thể bù' : r.he_so.toFixed(2).replace('.', ',') + '×', 'nl');
    if (late) hs.style.color = r.he_so == null || r.he_so > 1.5 ? 'var(--bad)' : 'var(--warn)';
    const ic = tr.insertCell(); ic.className = 'nl'; const need = td('—', 'nl'), add = td('—', 'nl');
    if (late && r.he_so != null) {
      const i = el('input'); i.type = 'number'; i.min = '0'; i.placeholder = 'số CN'; if (crew[r.stt] != null) i.value = crew[r.stt];
      const calc = () => { const n = parseFloat(i.value); if (!(n > 0)) { crew[r.stt] = null; need.textContent = '—'; add.textContent = '—'; return; } crew[r.stt] = n; const q = Math.ceil(n * r.he_so); need.textContent = q; add.textContent = '+' + (q - n); add.style.color = 'var(--bad)'; };
      i.addEventListener('input', calc); calc(); ic.appendChild(i);
    } else ic.textContent = '—';
  });
}

let last = null;
function renderOverview(rows, sum) {
  const g = (id) => document.getElementById(id); if (!g('tdov')) return;
  const st = (id, t, cls) => { const e = g(id); if (!e) return; e.textContent = t; e.className = cls || ''; };
  const h = sum.ham || {}, k = sum.kc || {};
  const cl = (v) => v > 0 ? 'c-late' : v < 0 ? 'c-done' : '';
  const big = (v) => v == null ? '—' : v > 0 ? 'Trễ ' + v + ' ngày' : v < 0 ? 'Vượt ' + (-v) + ' ngày' : 'Đúng kế hoạch';
  st('tdov-ngay', 'Tính đến ' + vn(sum.ngay) + ' · ' + (state.goc.file ? 'dữ liệu từ “' + state.goc.file.ten_file + '”' : 'dữ liệu gốc ngày 30/11/2026'));
  st('tdov-ham', pct(h.pct_tt)); st('tdov-ham-kh', 'Kế hoạch ' + pct(h.pct_kh));
  st('tdov-ham-tre', big(h.lech_kt), cl(h.lech_kt)); st('tdov-ham-dt', 'Dự báo xong ' + vn(h.tt_ket_thuc) + ' (KH ' + vn(h.bl_ket_thuc) + ')');
  st('tdov-kc-tre', big(k.lech_kt), cl(k.lech_kt)); st('tdov-kc-dt', 'Dự báo xong ' + vn(k.tt_ket_thuc) + ' (KH ' + vn(k.bl_ket_thuc) + ')');
  st('tdov-cham', String(sum.cham), sum.cham ? 'c-late' : 'c-done'); st('tdov-ht', sum.ht + '/' + sum.tong + ' hạng mục đã xong');
  st('tdov-gang', sum.gang == null ? '—' : '+' + pct0(sum.gang));
  const tb = g('tdov-tb'); tb.replaceChildren();
  const list = rows.filter((r) => r.cap === 2 && !r.xoa && r.pct_tt < 1 && r.lech_kt > 0).sort((a, b) => b.lech_kt - a.lech_kt);
  if (!list.length) { const tr = tb.insertRow(), c = tr.insertCell(); c.colSpan = 6; c.textContent = 'Không có hạng mục nào trễ tiến độ.'; return; }
  list.forEach((r) => {
    const tr = tb.insertRow();
    const td = (t, cls) => { const c = tr.insertCell(); c.textContent = t; if (cls) c.className = cls; return c; };
    td(r.cong_viec); const sc = td(r.tinh_trang); sc.style.color = color(r.tinh_trang);
    td(pct(r.pct_kh), 'num'); td(pct(r.pct_tt), 'num'); td(lechNgay(r.lech_kt), 'num c-late'); td(vn(r.tt_ket_thuc), 'dt');
  });
}
function renderStats(rows) {
  const box = $('st-kpis'); if (!box) return;
  const leaf = rows.filter((r) => r.cap === 2 && !r.xoa), n = leaf.length || 1;
  const late = leaf.filter((r) => r.lech_kt > 0), early = leaf.filter((r) => r.lech_kt < 0);
  const dang = leaf.filter((r) => r.pct_tt > 0 && r.pct_tt < 1), chua = leaf.filter((r) => r.pct_tt === 0), xong = leaf.filter((r) => r.pct_tt >= 1);
  const bl = leaf.filter((r) => r.pct_kh != null);
  const avg = (a, f) => a.length ? a.reduce((s, r) => s + f(r), 0) / a.length : null;
  const maxLate = late.reduce((m, r) => r.lech_kt > (m ? m.lech_kt : 0) ? r : m, null);
  const k = [
    ['Tổng hạng mục', String(leaf.length)],
    ['Đã hoàn thành', xong.length + ' (' + pct0(xong.length / n) + ')'],
    ['Đang thi công', String(dang.length)],
    ['Chưa bắt đầu', String(chua.length)],
    ['Trễ tiến độ', String(late.length), 'var(--bad)'],
    ['Vượt tiến độ', String(early.length), 'var(--ok)'],
    ['% KH bình quân', pct(avg(bl, (r) => r.pct_kh))],
    ['% TT bình quân', pct(avg(bl, (r) => r.pct_tt))],
    ['Trễ lớn nhất', maxLate ? maxLate.lech_kt + ' ngày' : '—', 'var(--bad)']
  ];
  box.replaceChildren(...k.map(([l, v, c]) => { const d = el('div'); d.append(el('span', null, l)); const b = el('b', null, v); if (c) b.style.color = c; d.append(b); if (l === 'Trễ lớn nhất' && maxLate) d.title = maxLate.cong_viec; return d; }));
  // theo tình trạng
  const order = ['Hoàn thành', 'Hoàn thành trễ', 'Đúng tiến độ', 'Chưa đến hạn', 'Đang thi công – chậm', 'Chậm khởi công', 'Ngoài baseline'];
  const tb = $('st-tt'); tb.replaceChildren();
  let tot = 0, totLate = 0;
  order.forEach((t) => {
    const g = leaf.filter((r) => r.tinh_trang === t); if (!g.length) return;
    const lt = g.filter((r) => r.lech_kt > 0).reduce((s, r) => s + r.lech_kt, 0);
    tot += g.length; totLate += lt;
    const tr = tb.insertRow(); tr.className = 'clk'; tr.title = 'Lọc bảng chi tiết theo "' + t + '"';
    const c0 = tr.insertCell(); c0.className = 'l0'; const p = el('span', 'pill', t); p.style.color = color(t); c0.appendChild(p);
    tr.insertCell().textContent = g.length; tr.insertCell().textContent = pct(g.length / n);
    const c3 = tr.insertCell(); c3.textContent = lt ? lt : '—'; if (lt) c3.style.color = 'var(--bad)';
    tr.insertCell().textContent = lt ? (lt / g.length).toFixed(1).replace('.', ',') : '—';
    tr.onclick = () => { const sel = $('tf-st'); if ([...sel.options].some((o) => o.value === t)) { sel.value = t; renderTable(last.rows); $('tbody').closest('.sec').scrollIntoView({behavior: 'smooth'}); } };
  });
  const ft = tb.insertRow(); ft.className = 'tot';
  [['Tổng', 'l0'], [String(tot)], ['100%'], [totLate ? String(totLate) : '—'], [late.length ? (late.reduce((s, r) => s + r.lech_kt, 0) / late.length).toFixed(1).replace('.', ',') + ' (TB hạng mục trễ)' : '—']].forEach(([t, c]) => { const x = ft.insertCell(); x.textContent = t; if (c) x.className = c; x.style.fontWeight = '700'; });
  // mức độ trễ
  const groups = [['Trễ trên 14 ngày', (r) => r.lech_kt > 14, 'var(--bad)'], ['Trễ 8–14 ngày', (r) => r.lech_kt > 7 && r.lech_kt <= 14, 'var(--bad)'], ['Trễ 1–7 ngày', (r) => r.lech_kt > 0 && r.lech_kt <= 7, 'var(--warn)'], ['Đúng kế hoạch', (r) => r.lech_kt === 0, 'var(--fg)'], ['Vượt tiến độ', (r) => r.lech_kt < 0, 'var(--ok)'], ['Ngoài baseline', (r) => r.lech_kt == null, 'var(--muted)']];
  const tm = $('st-muc'); tm.replaceChildren();
  groups.forEach(([l, f, c]) => {
    const g = leaf.filter(f); const tr = tm.insertRow();
    const a = tr.insertCell(); a.className = 'l0'; a.textContent = l; a.style.color = c; a.style.fontWeight = '600';
    tr.insertCell().textContent = g.length;
    const z = tr.insertCell(); z.className = 'st-names'; z.textContent = g.length ? g.map((r) => r.cong_viec + (r.lech_kt ? ' (' + Math.abs(r.lech_kt) + 'n)' : '')).join(' · ') : '—';
  });
  // theo tháng
  const cb = $('st-thang'); cb.replaceChildren();
  const mk = (s) => s ? s.slice(0, 7) : null;
  const months = [...new Set(leaf.flatMap((r) => [mk(r.bl_ket_thuc), mk(r.tt_ket_thuc)]).filter(Boolean))].sort();
  if (!months.length) { cb.textContent = '—'; return; }
  const data = months.map((m) => ({m, kh: leaf.filter((r) => mk(r.bl_ket_thuc) === m).length, db: leaf.filter((r) => mk(r.tt_ket_thuc) === m).length}));
  const W = cb.clientWidth || 520, H = 180, ml = 26, mr = 6, mt = 14, mb = 26, mx = Math.max(1, ...data.map((d) => Math.max(d.kh, d.db)));
  const bw = (W - ml - mr) / data.length, y = (v) => H - mb - v / mx * (H - mt - mb);
  const svg = sv('svg', {viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Số hạng mục kết thúc theo tháng: kế hoạch và dự báo'}, cb);
  for (let i = 0; i <= mx; i += Math.max(1, Math.ceil(mx / 4))) { sv('line', {x1: ml, x2: W - mr, y1: y(i), y2: y(i), stroke: 'var(--grid)'}, svg); const t = sv('text', {x: ml - 6, y: y(i) + 4, 'text-anchor': 'end'}, svg); t.textContent = i; }
  data.forEach((d, i) => {
    const x0 = ml + i * bw, w = Math.max(3, bw * 0.34);
    const r1 = sv('rect', {x: x0 + bw * 0.14, y: y(d.kh), width: w, height: H - mb - y(d.kh), rx: 2, fill: 'var(--base)'}, svg);
    const r2 = sv('rect', {x: x0 + bw * 0.14 + w + 2, y: y(d.db), width: w, height: H - mb - y(d.db), rx: 2, fill: 'var(--warn)'}, svg);
    const tl = sv('title', {}, r1); tl.textContent = 'Tháng ' + d.m.slice(5) + '/' + d.m.slice(0, 4) + ': ' + d.kh + ' hạng mục xong theo kế hoạch';
    const t2 = sv('title', {}, r2); t2.textContent = 'Tháng ' + d.m.slice(5) + '/' + d.m.slice(0, 4) + ': ' + d.db + ' hạng mục xong theo dự báo';
    if (d.kh) { const a = sv('text', {x: x0 + bw * 0.14 + w / 2, y: y(d.kh) - 3, 'text-anchor': 'middle'}, svg); a.textContent = d.kh; }
    if (d.db) { const b = sv('text', {x: x0 + bw * 0.14 + w * 1.5 + 2, y: y(d.db) - 3, 'text-anchor': 'middle'}, svg); b.textContent = d.db; b.style.fill = 'var(--fg)'; }
    const lb = sv('text', {x: x0 + bw / 2, y: H - 8, 'text-anchor': 'middle'}, svg); lb.textContent = d.m.slice(5) + '/' + d.m.slice(2, 4);
  });
}
function render() { last = compute(); renderStats(last.rows); renderSummary(last.sum); renderGantt(last.rows, last.sum); renderPct(last.rows); renderTable(last.rows); renderOverview(last.rows, last.sum); }

['tf-q', 'tf-st', 'tf-late', 'tf-open', 'tf-adj', 'tf-del'].forEach((id) => $(id).addEventListener('input', () => renderTable(last.rows)));
$('tf-reset').onclick = () => { $('tf-q').value = ''; $('tf-st').value = ''; ['tf-late', 'tf-open', 'tf-adj', 'tf-del'].forEach((id) => $(id).checked = false); renderTable(last.rows); };
$('g-only').onchange = () => renderGantt(last.rows, last.sum);
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!$('tf-q').closest('.hidden')) { renderGantt(last.rows, last.sum); renderPct(last.rows); } }, 150); });

$('a-btn').onclick = () => {
  const v = (id) => $(id).value.trim(), dv = (id) => v(id) ? parseVN(v(id)) : '';
  const ten = v('a-ten'), bs = dv('a-bs'), bf = dv('a-bf'), ts = dv('a-ts'), tf = dv('a-tf');
  if ([bs, bf, ts, tf].includes(null) || !ten || !ts || !tf || tf < ts || (!!bs !== !!bf) || (bs && bf < bs)) { err(true); return; }
  err(false);
  const used = BASE().map((t) => t.stt).concat(Object.keys(state.hm).map(Number));
  const stt = Math.max(999, ...used) + 1;
  ['a-ten', 'a-bs', 'a-bf', 'a-ts', 'a-tf'].forEach((id) => $(id).value = '');
  put('hm', stt, {stt, cong_viec: ten, bl_bat_dau: bs || null, bl_ket_thuc: bf || null, tt_bat_dau: ts, tt_ket_thuc: tf});
};

function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
$('b-csv').onclick = () => {
  const head = ['Hạng mục', 'Tình trạng', 'BL bắt đầu', 'BL kết thúc', 'TT bắt đầu', 'TT kết thúc', 'Trễ hoặc sớm hơn kế hoạch (ngày)', '% KH', '% TT', 'Đơn vị', 'KL thiết kế', 'KL đã thi công', 'Hệ số NL'];
  const q = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
  const lines = [head.map(q).join(';')].concat(last.rows.filter((r) => !r.xoa).map((r) => { const k = state.kl[r.stt] || {}; return [r.cong_viec, r.tinh_trang, vn(r.bl_bat_dau), vn(r.bl_ket_thuc), vn(r.tt_bat_dau), vn(r.tt_ket_thuc), lechNgay(r.lech_kt), pct(r.pct_kh), pct(r.pct_tt), k.don_vi, k.kl_tk, k.kl_tc, r.he_so].map(q).join(';'); }));
  download('DV02.3_tien_do_' + homNay() + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
};

let resetArm = 0;
$('b-reset').onclick = () => {
  const b = $('b-reset');
  if (Date.now() - resetArm > 4000) { resetArm = Date.now(); b.textContent = 'Bấm lần nữa để xác nhận xóa'; setTimeout(() => { b.textContent = 'Xóa mọi chỉnh sửa'; }, 4000); return; }
  resetArm = 0; b.textContent = 'Xóa mọi chỉnh sửa';
  ['tt', 'hm', 'kl', 'goc'].forEach((k) => Object.keys(state[k]).forEach((stt) => put(k, stt, null))); info();
};

/* ---------- Nhập file Excel tiến độ ---------- */
let XLP = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (XLP) return XLP;
  XLP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.onload = () => res(window.XLSX); sc.onerror = () => { XLP = null; rej(new Error('Không tải được thư viện đọc Excel – kiểm tra kết nối mạng')); }; document.head.appendChild(sc); });
  return XLP;
}
const nrm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
function cellDate(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return iso(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()));
  if (typeof v === 'number') return v > 30000 && v < 80000 ? iso(Math.round((v - 25569) * DAY)) : null;
  const m = String(v).match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (!m) return null;
  let y = +m[3]; if (y < 100) y += 2000;
  const t = Date.UTC(y, +m[2] - 1, +m[1]); const x = new Date(t);
  return x.getUTCDate() === +m[1] && x.getUTCMonth() === +m[2] - 1 ? iso(t) : null;
}
function parseTienDo(wb, X) {
  for (const name of wb.SheetNames) {
    const rows = X.utils.sheet_to_json(wb.Sheets[name], {header: 1, raw: true, defval: null});
    for (let hi = 0; hi < Math.min(rows.length, 15); hi++) {
      const H = (rows[hi] || []).map(nrm);
      const find = (...keys) => H.findIndex((h) => keys.some((k) => h === k));
      const cName = find('task name', 'tên công việc', 'hạng mục', 'công việc', 'nội dung công việc');
      const cBS = find('baseline start', 'bắt đầu kế hoạch', 'bl bắt đầu', 'baseline bắt đầu');
      const cBF = find('baseline finish', 'kết thúc kế hoạch', 'bl kết thúc', 'baseline kết thúc');
      let cS = find('start', 'bắt đầu', 'bắt đầu thực tế', 'tt bắt đầu', 'actual start');
      let cF = find('finish', 'kết thúc', 'kết thúc thực tế', 'tt kết thúc', 'actual finish');
      if (cName < 0 || cBS < 0 || cBF < 0 || cS < 0 || cF < 0) continue;
      const out = [];
      for (let r = hi + 1; r < rows.length; r++) {
        const row = rows[r] || []; const raw = row[cName];
        if (raw == null || String(raw).trim() === '') continue;
        const ts = cellDate(row[cS]), tf = cellDate(row[cF]);
        if (!ts || !tf) continue;
        let bs = cellDate(row[cBS]), bf = cellDate(row[cBF]); if (!bs || !bf) { bs = null; bf = null; }
        const str = String(raw), lead = str.length - str.replace(/^[\s ]+/, '').length;
        out.push({ten: str.trim(), lead, bl_bat_dau: bs, bl_ket_thuc: bf, tt_bat_dau: ts, tt_ket_thuc: tf});
      }
      if (!out.length) continue;
      const leads = [...new Set(out.map((o) => o.lead))].sort((a, b) => a - b);
      const lvl = (o) => {
        if (leads.length > 1) return Math.min(2, leads.indexOf(o.lead));
        if (/^\d+\.\d+/.test(o.ten)) return 1; if (/^\d+\./.test(o.ten)) return 0; return 2;
      };
      return {sheet: name, tasks: out.map((o, i) => ({stt: i + 1, cap: lvl(o), cong_viec: o.ten, bl_bat_dau: o.bl_bat_dau, bl_ket_thuc: o.bl_ket_thuc, tt_bat_dau: o.tt_bat_dau, tt_ket_thuc: o.tt_ket_thuc}))};
    }
  }
  return null;
}
function info() {
  const f = state.goc.file, e = $('src');
  if (e) e.textContent = f ? `Dữ liệu gốc: “${f.ten_file}” (${f.tasks.length} dòng), nhập lúc ${new Date(f.luc).toLocaleString('vi-VN')}.` : 'Dữ liệu gốc: file DV02.3 tiến độ cập nhật ngày 30/11/2026.';
}
$('b-xlsx').onclick = () => $('f-xlsx').click();
$('f-xlsx').onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  const msg = $('imp'); msg.hidden = false; msg.className = 'imp'; msg.textContent = 'Đang đọc ' + file.name + '…';
  try {
    const X = await loadXLSX();
    const wb = X.read(await file.arrayBuffer(), {type: 'array', cellDates: true});
    const p = parseTienDo(wb, X);
    if (!p) throw new Error('Không tìm thấy bảng có các cột Task Name, Start, Finish, Baseline Start, Baseline Finish.');
    // Ghép dữ liệu đã nhập trên trang theo tên hạng mục
    const old = BASE(), byName = new Map();
    p.tasks.forEach((t) => { if (!byName.has(nrm(t.cong_viec))) byName.set(nrm(t.cong_viec), t.stt); });
    const map = (oldStt) => { const o = old.find((t) => t.stt === +oldStt); return o ? byName.get(nrm((state.hm[oldStt] && state.hm[oldStt].cong_viec) || o.cong_viec)) || byName.get(nrm(o.cong_viec)) : null; };
    const cp = (o) => JSON.parse(JSON.stringify(o || {}));
    const oldKL = cp(state.kl), oldHM = cp(state.hm), oldTT = cp(state.tt);
    let kept = 0, dropped = 0;
    Object.keys(oldKL).forEach((k) => { put('kl', k, null); const n = map(k); if (n) { put('kl', n, oldKL[k]); kept++; } });
    Object.keys(oldHM).forEach((k) => {
      const h = oldHM[k]; put('hm', k, null);
      if (+k >= 100 && !old.some((t) => t.stt === +k)) { put('hm', k, h); kept++; return; }   // hạng mục thêm trên trang: giữ nguyên
      if (h && h.xoa) { const n = map(k); if (n) { put('hm', n, {stt: n, xoa: true}); kept++; } }
      else dropped++;
    });
    Object.keys(oldTT).forEach((k) => { put('tt', k, null); dropped++; });
    put('goc', 'file', {ten_file: file.name, sheet: p.sheet, luc: Date.now(), tasks: p.tasks});
    info();
    msg.textContent = `Đã cập nhật từ “${file.name}” (sheet ${p.sheet}): ${p.tasks.length} dòng. Ngày baseline/thực tế lấy theo file mới` + (dropped ? `; ${dropped} chỉnh sửa ngày/tên trên trang được thay bằng số liệu file` : '') + (kept ? `; giữ lại ${kept} mục khối lượng/hạng mục đã xóa/hạng mục thêm` : '') + '.';
  } catch (x) { msg.className = 'imp bad'; msg.textContent = 'Không nhập được: ' + (x && x.message || x); }
};
$('b-goc').onclick = () => {
  if (!state.goc.file) return;
  put('goc', 'file', null); info();
  const msg = $('imp'); msg.hidden = false; msg.className = 'imp'; msg.textContent = 'Đã quay về dữ liệu gốc ngày 30/11/2026.';
};
info();

render();
window.tdRender = render;
if (window.__regDb !== undefined) attach(window.__regDb);
window.addEventListener('regdb', () => attach(window.__regDb));

})();
