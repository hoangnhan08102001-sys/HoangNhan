/* Báo cáo ngày tự động từ trang "Theo dõi cấu kiện 3D" (collection sl3d + 3d/model.json) */
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }), n1 = (v) => nf.format(Math.round((+v || 0) * 10) / 10);
  const vn = (d) => d ? d.split('-').reverse().join('/') : '—';
  const todayISO = () => { const t = new Date(Date.now() + 7 * 36e5); return t.toISOString().slice(0, 10); };
  const ST = ['Chưa thi công', 'Đang thi công', 'Hoàn thành (đã đổ BT)', 'Đang làm cốt thép', 'Đang làm ván khuôn'];
  const STC = ['#b9b7b0', '#e8890c', '#2c9a5f', '#c4472b', '#e9a80f'];
  const CATS = { COC: 'Cọc khoan nhồi', DAI: 'Đài / móng', COT: 'Cột', VACH: 'Vách', DAM: 'Dầm', SAN: 'Sàn', RAM: 'Ram dốc' };
  const ZN = { HAM: 'Phần ngầm + đế', T1: 'Tháp 1', T2: 'Tháp 2', R01: 'Phần ngầm + đế' };
  let M = null, E = [], LV = [], byKey = new Map(), STATUS = {}, LOGS = {}, DAY = '', loaded = false, live = false;
  let lastSig = '', EALL = [], HID = {}, ZON = {}, ZK = {};
  let PLAN = null, PLAN_SRC = '', SC = 'Toàn bộ kết cấu', SCD = null;
  const PH = (lv) => lv >= 5 ? 'Phần thân' : 'Phần hầm'; /* từ tầng 2 trở lên là phần thân, như trang Tiến độ */

  /* trạng thái của cấu kiện tại cuối ngày D: lấy bản ghi nhật ký gần nhất ≤ D, không có thì dùng trạng thái hiện tại nếu ngày ≤ D */
  function stAt(k, D) {
    let best = null, bd = '';
    for (const d in LOGS) if (d <= D && d >= bd && LOGS[d][k]) { best = LOGS[d][k].st; bd = d; }
    if (best != null) return best;
    const v = STATUS[k]; if (!v || !v.st) return 0;
    return v.d && v.d <= D ? v.st : 0;
  }
  /* cấu kiện cập nhật trong ngày D */
  function updatedOn(D) {
    const m = new Map();
    for (const k in (LOGS[D] || {})) m.set(k, LOGS[D][k].st);
    for (const k in STATUS) if (!m.has(k) && STATUS[k].d === D && STATUS[k].st) m.set(k, STATUS[k].st);
    return [...m].map(([k, st]) => ({ e: byKey.get(k), st })).filter((x) => x.e && !HID[x.e.key]);
  }
  function days() {
    const s = new Set(Object.keys(LOGS).filter((d) => Object.keys(LOGS[d] || {}).length));
    for (const k in STATUS) if (STATUS[k].d && STATUS[k].st) s.add(STATUS[k].d);
    for (const id in ZON) if (ZON[id] && ZON[id].d) s.add(ZON[id].d);
    return [...s].sort();
  }
  /* vùng thi công sàn theo mạch ngừng (sl3d/zones) */
  function setZones(z) { ZON = z || {}; ZK = {}; for (const id in ZON) { const o = ZON[id]; if (!o || !o.fr) continue; for (const k in o.fr) (ZK[k] = ZK[k] || []).push(o); } }
  /* m³ của cấu kiện theo trạng thái tại cuối ngày D, có tính phần sàn đã khai báo theo vùng */
  function split(e, D) {
    const st = stAt(e.key, D), out = [0, 0, 0, 0, 0];
    const zs = ZK[e.key];
    if (st === 2 || !zs) { out[st] = e.vol; return out; }
    const sm = { 2: 0, 3: 0, 4: 0 }; for (const z of zs) if (z.d <= D && sm[z.st] != null) sm[z.st] += z.fr[e.key];
    const f2 = Math.min(1, sm[2]), f4 = Math.min(1 - f2, sm[4]), f3 = Math.min(1 - f2 - f4, sm[3]);
    out[2] = e.vol * f2; out[4] += e.vol * f4; out[3] += e.vol * f3; out[st] += e.vol * (1 - f2 - f4 - f3);
    return out;
  }
  const pourOf = (u) => { if (u.st !== 2) return ''; const v = STATUS[u.e.key]; return v && v.st === 2 && v.pn ? v.pn : ''; };
  /* trạng thái để đếm cấu kiện: nếu phần lớn (≥ 50%) nằm trong vùng mạch ngừng thì theo trạng thái của vùng */
  function effSt(e, D, sp) { const st = stAt(e.key, D); if (st === 2 || !ZK[e.key]) return st; sp = sp || split(e, D); const v = e.vol || 1; if (sp[2] / v >= 0.5) return 2; if (sp[4] / v >= 0.5) return 4; if (sp[3] / v >= 0.5) return 3; return st; }
  const doneV = (e, D) => split(e, D)[2];

  async function load() {
    if (loaded) return; loaded = true;
    $('#r3Body').innerHTML = '<p class="sub">Đang tải mô hình…</p>';
    try {
      M = await fetch('3d/model.json').then((r) => { if (!r.ok) throw new Error('3d/model.json ' + r.status); return r.json(); });
      LV = M.levels;
      E = M.els.map((a) => ({ key: a[0], cat: a[1], type: a[2], lv: a[3], rid: a[4], model: a[5], vol: +a[6] || 0 }));
      E.forEach((e) => byKey.set(e.key, e)); EALL = E;
    } catch (e) { $('#r3Body').innerHTML = '<p class="sub" style="color:#b42318">Không tải được mô hình: ' + esc(e.message || e) + '</p>'; return; }
    try {
      const db = window.claude && await window.claude.use('db');
      if (db) {
        live = true;
        db.collection('sl3d').onSnapshot((snap) => {
          let sig = ''; try { sig = JSON.stringify(snap.docs.map((d) => [d.id, d.data()])); } catch (e) {} if (sig && sig === lastSig) return; lastSig = sig;
          const s = {}, lg = {}; let nh = {}, zn = {};
          for (const d of snap.docs) {
            const b = d.data() || {};
            if (d.id === 'hidden') { nh = b.h || {}; continue; }
            if (d.id === 'zones') { zn = b.z || {}; continue; }
            if (d.id.startsWith('log-')) { lg[d.id.slice(4)] = b.e || {}; continue; }
            for (const k in (b.s || {})) { const v = b.s[k]; if (v && typeof v === 'object') s[k] = { st: +v.st || 0, d: v.d || '', by: v.by || '', pn: typeof v.pn === 'string' ? v.pn : '' }; }
          }
          { const RM = (M && M.remap) || {}; for (const n in RM) { const o = RM[n]; if (s[o] && !s[n]) s[n] = s[o]; if (nh[o] && !nh[n]) nh[n] = nh[o]; for (const d in lg) { const L = lg[d]; if (L[o] && !L[n]) L[n] = L[o]; } } for (const id in zn) { const z = zn[id]; if (!z || !z.fr) continue; for (const n in RM) { const o = RM[n]; if (z.fr[o] != null && z.fr[n] == null) z.fr[n] = z.fr[o]; } } }
          STATUS = s; LOGS = lg; HID = nh; setZones(zn); E = EALL.filter((e) => !HID[e.key]); render();
        }, () => {});
      }
    } catch (e) {}
    loadPlan();
    if (!live) { try { setZones(JSON.parse(localStorage.getItem('dv023-zones') || '{}') || {}); } catch (e) {} }
    if (!live) { try { STATUS = JSON.parse(localStorage.getItem('dv023-status') || '{}'); } catch (e) {} }
    render();
  }

  /* kế hoạch baseline từ trang Tiến độ thi công (tdplan/cur, không có thì dữ liệu gốc trong tien-do.html) */
  async function loadPlan() {
    let seed = null;
    const useSeed = async () => {
      if (!seed) try { const t = await fetch('tien-do.html').then((r) => r.text()); const m = t.match(/<script id="tdseed" type="application\/json">([\s\S]*?)<\/script>/); seed = m ? JSON.parse(m[1]) : []; } catch (e) { seed = []; }
      PLAN = seed; PLAN_SRC = 'dữ liệu gốc trang Tiến độ'; render();
    };
    try {
      const db = window.claude && await window.claude.use('db');
      if (!db) return useSeed();
      db.collection('tdplan').onSnapshot((snap) => {
        let cur = null; for (const d of snap.docs) if (d.id === 'cur') cur = d.data();
        if (cur && Array.isArray(cur.rows) && cur.rows.length) { PLAN = cur.rows; PLAN_SRC = 'file tiến độ ' + (cur.file || 'đã nhập'); render(); } else useSeed();
      }, () => useSeed());
    } catch (e) { useSeed(); }
  }
  const T = (d) => Date.parse(String(d).slice(0, 10) + 'T00:00:00Z');
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  /* % kế hoạch lũy kế tại ngày t: bình quân theo số ngày baseline, mỗi hạng mục làm đều theo ngày */
  function planFn(scope) {
    const rs = (PLAN || []).filter((r) => r.bl_bat_dau && r.bl_ket_thuc && (scope === 'Toàn bộ kết cấu' || r.phan === scope))
      .map((r) => { const a = T(r.bl_bat_dau), b = T(r.bl_ket_thuc) + 864e5; return { a, b, w: (b - a) / 864e5 }; }).filter((r) => r.b > r.a);
    const W = rs.reduce((s, r) => s + r.w, 0);
    if (!W) return null;
    const f = (t) => rs.reduce((s, r) => s + r.w * Math.max(0, Math.min(1, (t + 864e5 - r.a) / (r.b - r.a))), 0) / W * 100;
    f.a = Math.min(...rs.map((r) => r.a)); f.b = Math.max(...rs.map((r) => r.b)) - 864e5;
    return f;
  }
  /* % thực tế lũy kế (m³ bê tông đã hoàn thành / tổng m³ mô hình của phạm vi) theo từng ngày có cập nhật */
  function actualPts(scope) {
    const inS = (e) => scope === 'Toàn bộ kết cấu' || PH(e.lv) === scope;
    const tot = E.reduce((s, e) => s + (inS(e) ? e.vol : 0), 0);
    if (!tot) return { tot: 0, pts: [] };
    const ds = days(), pts = []; let done = 0, prev = '0000-00-00';
    for (const D of ds) {
      const tk = new Map(); updatedOn(D).forEach((u) => tk.set(u.e.key, u.e));
      for (const id in ZON) { const z = ZON[id]; if (z && z.d === D && z.fr) for (const k in z.fr) { const e = byKey.get(k); if (e && !HID[k]) tk.set(k, e); } }
      for (const e of tk.values()) { if (!inS(e)) continue; done += doneV(e, D) - doneV(e, prev); }
      pts.push({ t: T(D), d: D, v: done, p: done / tot * 100 }); prev = D;
    }
    return { tot, pts };
  }
  function scurve() {
    const f = planFn(SC), A = actualPts(SC);
    if (!f && !A.pts.length) return '<p class="sub">Chưa có dữ liệu kế hoạch hoặc thực tế.</p>';
    const tD = T(DAY);
    let a = f ? f.a : A.pts[0].t, b = f ? f.b : A.pts[A.pts.length - 1].t;
    if (A.pts.length) { a = Math.min(a, A.pts[0].t); b = Math.max(b, A.pts[A.pts.length - 1].t); }
    a = Math.min(a, tD); b = Math.max(b, tD);
    const Wd = 900, Hd = 300, ml = 44, mr = 14, mt = 14, mb = 30;
    const x = (t) => ml + (t - a) / Math.max(1, b - a) * (Wd - ml - mr), y = (p) => Hd - mb - p / 100 * (Hd - mt - mb);
    let g = '';
    for (let p = 0; p <= 100; p += 20) g += '<line x1="' + ml + '" x2="' + (Wd - mr) + '" y1="' + y(p) + '" y2="' + y(p) + '" class="g"/><text x="' + (ml - 6) + '" y="' + (y(p) + 4) + '" text-anchor="end">' + p + '%</text>';
    /* trục thời gian theo tháng */
    const d0 = new Date(a); let m = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1); const nM = Math.round((b - a) / (30.4 * 864e5)), stepM = Math.max(1, Math.ceil(nM / 12)); let i = 0;
    while (m <= b) { if (i++ % stepM === 0) { const dd = new Date(m); g += '<line x1="' + x(m) + '" x2="' + x(m) + '" y1="' + (Hd - mb) + '" y2="' + (Hd - mb + 4) + '" class="ax"/><text x="' + x(m) + '" y="' + (Hd - 10) + '" text-anchor="middle">' + String(dd.getUTCMonth() + 1).padStart(2, '0') + '/' + String(dd.getUTCFullYear()).slice(2) + '</text>'; } m = Date.UTC(new Date(m).getUTCFullYear(), new Date(m).getUTCMonth() + 1, 1); }
    g += '<line x1="' + ml + '" x2="' + (Wd - mr) + '" y1="' + (Hd - mb) + '" y2="' + (Hd - mb) + '" class="ax"/>';
    const PP = [];
    if (f) { for (let t = a; t <= b; t += 864e5 * Math.max(1, Math.round((b - a) / 864e5 / 300))) PP.push([t, f(t)]); PP.push([b, f(b)]); g += '<path d="M' + PP.map(([t, p]) => x(t).toFixed(1) + ',' + y(p).toFixed(1)).join('L') + '" class="pl"/>'; }
    const AP = A.pts.filter((p) => p.t <= tD);
    if (AP.length) {
      const pth = [[AP[0].t, 0]].concat(AP.map((p) => [p.t, p.p]));
      g += '<path d="M' + pth.map(([t, p]) => x(t).toFixed(1) + ',' + y(p).toFixed(1)).join('L') + '" class="ac"/>' + AP.map((p) => '<circle cx="' + x(p.t).toFixed(1) + '" cy="' + y(p.p).toFixed(1) + '" r="3" class="acd"/>').join('');
    }
    const pD = f ? f(tD) : null, last = AP.length ? AP[AP.length - 1] : null, aD = last ? last.p : 0;
    g += '<line x1="' + x(tD) + '" x2="' + x(tD) + '" y1="' + mt + '" y2="' + (Hd - mb) + '" class="td"/><text x="' + (x(tD) + (x(tD) > Wd - 140 ? -6 : 6)) + '" y="' + (mt + 10) + '" text-anchor="' + (x(tD) > Wd - 140 ? 'end' : 'start') + '" class="tdl">Ngày báo cáo ' + vn(DAY) + '</text>';
    if (pD != null) g += '<circle cx="' + x(tD) + '" cy="' + y(pD) + '" r="4.5" class="pld"/>';
    if (last) g += '<circle cx="' + x(tD) + '" cy="' + y(aD) + '" r="4.5" class="acd2"/>';
    g += '<line class="cur" x1="0" x2="0" y1="' + mt + '" y2="' + (Hd - mb) + '" style="opacity:0"/><rect class="hov" x="' + ml + '" y="' + mt + '" width="' + (Wd - ml - mr) + '" height="' + (Hd - mt - mb) + '"/>';
    SCD = { a, b, ml, mr, Wd, f, AP, tot: A.tot };
    const ch = pD == null ? null : aD - pD;
    const k = '<div class="r3sk"><div><span>Kế hoạch lũy kế đến ' + vn(DAY) + '</span><b>' + (pD == null ? '—' : n1(pD) + '%') + '</b></div><div><span>Thực tế lũy kế (m³ đã đổ BT)</span><b>' + n1(aD) + '%</b><small>' + n1(last ? last.v : 0) + ' / ' + n1(A.tot) + ' m³</small></div><div><span>Chênh lệch</span><b style="color:' + (ch == null ? 'inherit' : ch < 0 ? '#b42318' : '#2c9a5f') + '">' + (ch == null ? '—' : (ch >= 0 ? '+' : '−') + n1(Math.abs(ch)) + '%') + '</b></div>' + (f ? '<div><span>Kết thúc baseline</span><b>' + vn(iso(f.b)) + '</b></div>' : '') + '</div>';
    return k + '<div class="r3sc"><svg viewBox="0 0 ' + Wd + ' ' + Hd + '" role="img" aria-label="Đường cong S">' + g + '</svg><div class="r3tip" hidden></div></div>';
  }

  /* tình trạng thi công cột vách / dầm sàn tại các tầng đang thực hiện */
  const GR = [
    { n: 'Cột, vách', cats: ['COT', 'VACH'], steps: [['Lắp đặt cốt thép', [3, 4, 2]], ['Lắp ghép cốp pha', [4, 2]], ['Đổ bê tông', [2]]], ord: [2, 4, 3, 1, 0] },
    { n: 'Dầm, sàn', cats: ['DAM', 'SAN', 'RAM'], steps: [['Cốp pha dầm sàn', [4, 3, 2]], ['Cốt thép dầm sàn', [3, 2]], ['Đổ bê tông', [2]]], ord: [2, 3, 4, 1, 0] }
  ];
  function donut(v, ord, tot) {
    let a = 0, h = '';
    const R = 42, C = 2 * Math.PI * R;
    for (const s of ord) { if (!v[s]) continue; const l = v[s] / tot * C; h += '<circle r="' + R + '" cx="55" cy="55" fill="none" stroke="' + STC[s] + '" stroke-width="16" stroke-dasharray="' + l.toFixed(2) + ' ' + (C - l).toFixed(2) + '" stroke-dashoffset="' + (-a).toFixed(2) + '" transform="rotate(-90 55 55)"/>'; a += l; }
    return '<svg viewBox="0 0 110 110" class="r3dn"><circle r="42" cx="55" cy="55" fill="none" stroke="#eceae4" stroke-width="16"/>' + h + '<text x="55" y="55" text-anchor="middle" class="p">' + Math.round(v[2] / tot * 100) + '%</text><text x="55" y="70" text-anchor="middle" class="s">số CK đã đổ BT</text></svg>';
  }
  function grpHtml(lvEls, G) {
    const els = lvEls.filter((e) => G.cats.includes(e.cat));
    if (!els.length) return '<div class="r3pg"><h4>' + G.n + '</h4><p class="sub">Không có cấu kiện trong mô hình.</p></div>';
    const n = [0, 0, 0, 0, 0], v = [0, 0, 0, 0, 0]; let tv = 0;
    const byT = new Map();
    for (const e of els) {
      const st = e._st; n[st]++; split(e, DAY).forEach((x, i) => { v[i] += x; }); tv += e.vol;
      const t = G.cats.length > 2 && e.cat !== 'COT' && e.cat !== 'VACH' ? (CATS[e.cat] || e.cat) : (G.n === 'Cột, vách' ? String(e.type || CATS[e.cat]) : (CATS[e.cat] || e.cat));
      if (!byT.has(t)) byT.set(t, [0, 0, 0, 0, 0]); byT.get(t)[st]++;
    }
    let h = '<div class="r3pg"><h4>Trạng thái thi công ' + G.n.toLowerCase() + '</h4><div class="r3pgt">' + donut(n, G.ord, els.length || 1) + '<table class="r3pl">' +
      /* lũy kế theo bước: đã đổ BT thì cũng đã xong cốt thép, ván khuôn; cột vách: cốt thép → ván khuôn → đổ BT; dầm sàn: ván khuôn → cốt thép → đổ BT */
      '<tr class="h"><td colspan="3">Lũy kế theo bước thi công</td></tr>' +
      (G.n === 'Cột, vách' ? [['Đã đổ bê tông', 2, [2]], ['Đã lắp ván khuôn', 4, [4, 2]], ['Đã lắp cốt thép', 3, [3, 4, 2]], ['Đã bắt đầu thi công', 1, [1, 3, 4, 2]], ['Chưa thi công', 0, [0]]]
        : [['Đã đổ bê tông', 2, [2]], ['Đã lắp cốt thép', 3, [3, 2]], ['Đã lắp ván khuôn', 4, [4, 3, 2]], ['Đã bắt đầu thi công', 1, [1, 3, 4, 2]], ['Chưa thi công', 0, [0]]])
        .map(([l, c, ss]) => { const cn = ss.reduce((a, k) => a + n[k], 0), cv = ss.reduce((a, k) => a + v[k], 0); return '<tr><td><i style="background:' + STC[c] + '"></i>' + l + '</td><td><b>' + cn + '</b> CK <span class="pc">(' + Math.round(cn / els.length * 100) + '%)</span></td><td>' + n1(cv) + ' m³</td></tr>'; }).join('') +
      '<tr class="t"><td>Tổng cấu kiện</td><td><b>' + els.length + '</b></td><td>' + n1(tv) + ' m³</td></tr></table></div>';
    return h + '</div>';
  }
  const TW = [['HAM', 'Phần ngầm + đế'], ['T1', 'Tháp 1'], ['T2', 'Tháp 2']];
  const twOf = (e) => (e.model === 'R01' ? 'HAM' : e.model);
  const CORD = ['COC', 'DAI', 'COT', 'VACH', 'DAM', 'SAN', 'RAM'];
  /* báo cáo tổng thể theo tháp */
  function towerHtml() {
    const prev = prevDay(DAY);
    let h = '<div class="card r3tw"><h3>Tổng thể theo tháp – đến hết ngày ' + vn(DAY) + '</h3><div class="r3tww">';
    for (const [tk, tn] of TW) {
      const els = E.filter((e) => twOf(e) === tk); if (!els.length) continue;
      const v = [0, 0, 0, 0, 0]; let tot = 0, day = 0; const lv = new Map();
      const cn = [0, 0, 0, 0, 0];
      for (const e of els) { const sp = split(e, DAY), es = effSt(e, DAY, sp); cn[es]++; sp.forEach((x, i) => { v[i] += x; }); tot += e.vol; day += sp[2] - doneV(e, prev); if (!lv.has(e.lv)) lv.set(e.lv, [0, 0, 0, 0, 0, 0]); const o = lv.get(e.lv); o[0] += e.vol; o[1] += sp[2]; o[2] += sp[1] + sp[3] + sp[4]; o[3]++; if (es === 2) o[4]++; else if (es) o[5]++; }
      const p = els.length ? cn[2] / els.length * 100 : 0, L = [...lv].sort((a, b) => b[0] - a[0]);
      const act = L.filter(([, o]) => o[2] > 0.01 || (o[1] > 0.01 && o[1] < o[0] - 0.01)).map(([l]) => LV[l]);
      const full = L.filter(([, o]) => o[1] >= o[0] - 0.01).map(([l]) => l); const top = full.length ? LV[Math.max(...full)] : '—';
      h += '<div class="r3twc"><div class="r3twh"><b>' + esc(tn) + '</b><span>' + n1(p) + '%</span></div>' +
        '<div class="r3bar">' + [2, 4, 3, 1].map((s2) => cn[s2] ? '<i style="width:' + (cn[s2] / els.length * 100) + '%;background:' + STC[s2] + '" title="' + ST[s2] + ': ' + cn[s2] + ' CK · ' + n1(v[s2]) + ' m³"></i>' : '').join('') + '</div>' +
        '<dl class="r3twd"><dt>Tổng cấu kiện / khối lượng</dt><dd>' + els.length + ' CK · ' + n1(tot) + ' m³</dd><dt>Đã đổ bê tông</dt><dd><b>' + cn[2] + ' CK</b> · ' + n1(v[2]) + ' m³</dd><dt>Đổ trong ngày</dt><dd>' + n1(day) + ' m³</dd><dt>Đang CT / VK / cốt thép</dt><dd>' + n1(v[1] + v[3] + v[4]) + ' m³</dd><dt>Còn lại</dt><dd>' + n1(v[0]) + ' m³</dd><dt>Tầng đang thi công</dt><dd>' + (act.length ? esc(act.reverse().join(', ')) : '—') + '</dd><dt>Tầng xong cao nhất</dt><dd>' + esc(top) + '</dd></dl>' +
        '<div class="r3lad">' + L.map(([l, o]) => { const q = o[3] ? o[4] / o[3] * 100 : 0, w = o[3] ? o[5] / o[3] * 100 : 0; return '<div class="r3ld' + (o[5] > 0 || (q > 0 && q < 99.9) ? ' on' : '') + '" title="' + esc(LV[l]) + ': ' + o[4] + '/' + o[3] + ' CK đã đổ · ' + n1(o[1]) + '/' + n1(o[0]) + ' m³"><span>' + esc(LV[l].replace('TẦNG ', 'T').replace('HẦM ', '')) + '</span><span class="tr"><i style="width:' + q + '%;background:' + STC[2] + '"></i><i style="width:' + w + '%;background:' + STC[4] + '"></i></span><span>' + Math.round(q) + '%</span></div>'; }).join('') + '</div></div>';
    }
    return h + '</div></div>';
  }
  /* chi tiết từng sàn (tầng × tháp) đang thi công */
  function progHtml() {
    const W = new Map();
    for (const e of E) { e._sp = split(e, DAY); e._st = effSt(e, DAY, e._sp); const k = e.lv + '|' + twOf(e); if (!W.has(k)) W.set(k, []); W.get(k).push(e); }
    const act = [...W].filter(([, a]) => a.some((e) => e._sp[2] + e._sp[1] + e._sp[3] + e._sp[4] > 0.001) && a.some((e) => e._sp[2] < e.vol - 0.001 && ['COT', 'VACH', 'DAM', 'SAN', 'RAM'].includes(e.cat)) && a.some((e) => e._sp[1] + e._sp[3] + e._sp[4] > 0.001 || (e._sp[2] > 0.001)))
      .map(([k, a]) => ({ k, lv: +k.split('|')[0], tw: k.split('|')[1], a })).filter((o) => o.a.some((e) => e._sp[0] < e.vol - 0.001)).sort((x, y) => y.lv - x.lv || x.tw.localeCompare(y.tw));
    let h = '<div class="card r3prog"><h3>Chi tiết từng sàn đang thi công (đến hết ngày ' + vn(DAY) + ')</h3>';
    if (!act.length) return h + '<p class="sub">Chưa có sàn nào đang thi công dở dang. Cập nhật trạng thái ở tab “Theo dõi cấu kiện 3D”.</p></div>';
    const prev = prevDay(DAY);
    for (const o of act) {
      const tn = (TW.find((t) => t[0] === o.tw) || [, o.tw])[1];
      const cats = CORD.filter((c) => o.a.some((e) => e.cat === c));
      let tot = 0, dn = 0, dd = 0; o.a.forEach((e) => { tot += e.vol; dn += e._sp[2]; dd += e._sp[2] - doneV(e, prev); });
      const zs = Object.values(ZON).filter((z) => z && z.lv === o.lv && z.d <= DAY && z.fr && Object.keys(z.fr).some((k) => { const e = byKey.get(k); return e && twOf(e) === o.tw; }));
      h += '<div class="r3pl2"><div class="r3lvh">' + esc(LV[o.lv]) + ' – ' + esc(tn) + ' <small>' + n1(o.a.length ? o.a.filter((e) => e._st === 2).length / o.a.length * 100 : 0) + '% số CK (' + o.a.filter((e) => e._st === 2).length + '/' + o.a.length + ') · đã đổ ' + n1(dn) + '/' + n1(tot) + ' m³' + (dd > 0.05 ? ' · trong ngày ' + n1(dd) + ' m³' : '') + '</small></div>' +
        '<div class="r3pgw">' + GR.map((G) => grpHtml(o.a, G)).join('') + '</div>' +
        '<div class="scroll"><table class="r3t r3ct"><thead><tr><th style="text-align:left">Loại cấu kiện</th><th>Số CK</th><th>Đã đổ BT</th><th>Đã lắp VK*</th><th>Đã lắp CT*</th><th>Đã bắt đầu*</th><th>Chưa TC</th><th>Tổng m³</th><th>Đã đổ m³</th><th>%</th></tr></thead><tbody>' +
        cats.map((c) => { const L = o.a.filter((e) => e.cat === c), n = [0, 0, 0, 0, 0], v = [0, 0, 0, 0, 0]; let t = 0; L.forEach((e) => { n[e._st]++; e._sp.forEach((x, i) => { v[i] += x; }); t += e.vol; }); const q = t ? v[2] / t * 100 : 0;
          return '<tr><td class="l">' + esc(CATS[c] || c) + '</td><td>' + L.length + '</td><td>' + n[2] + '</td><td>' + (['DAM', 'SAN', 'RAM'].includes(c) ? n[4] + n[3] + n[2] : n[4] + n[2]) + '</td><td>' + (['DAM', 'SAN', 'RAM'].includes(c) ? n[3] + n[2] : n[3] + n[4] + n[2]) + '</td><td>' + (n[1] + n[3] + n[4] + n[2]) + '</td><td>' + n[0] + '</td><td>' + n1(t) + '</td><td>' + n1(v[2]) + '</td><td><span class="pb"><i style="width:' + q + '%"></i></span>' + n1(q) + '%</td></tr>'; }).join('') + '</tbody></table></div>' +
        (zs.length ? '<p class="sub" style="margin:4px 0 0">Vùng sàn theo mạch ngừng: ' + zs.map((z) => esc(z.name || 'Vùng') + ' (' + (z.st === 2 ? 'đổ BT' : ST[z.st].replace('Đang làm ', '')) + ' ' + vn(z.d) + ', ' + n1(z.area) + ' m², ' + n1(z.vol) + ' m³)').join(' · ') + '</p>' : '') + '</div>';
    }
    return h + '<p class="sub" style="margin:6px 0 0">Mỗi sàn = một tầng của một tháp (phần ngầm + đế, tháp 1, tháp 2) có cấu kiện đang thi công hoặc đã đổ một phần. Cột (*) tính lũy kế theo bước: đã đổ BT thì cũng đã xong cốt thép và ván khuôn (cột, vách: cốt thép → ván khuôn → đổ BT; dầm, sàn: ván khuôn → cốt thép → đổ BT). m³ có tính phần sàn khai báo theo vùng mạch ngừng.</p></div>';
  }

  /* phạm vi đổ bê tông sàn trong ngày: mặt bằng 2D từng tầng (khung riêng, chỉ dựng lại khi đổi tầng/ngày) */
  function planCard() {
    let box = document.getElementById('r3Plan');
    if (!box) { box = document.createElement('div'); box.id = 'r3Plan'; box.className = 'card'; $('#r3Body').after(box); }
    const DS = ['DAM', 'SAN', 'RAM'], g = new Map();
    updatedOn(DAY).forEach((u) => { if (u.st === 2 && DS.includes(u.e.cat) && stAt(u.e.key, prevDay(DAY)) !== 2) { if (!g.has(u.e.lv)) g.set(u.e.lv, { n: 0, v: 0, s: 0, d: 0 }); const o = g.get(u.e.lv); o.n++; o.v += u.e.vol; if (u.e.cat === 'DAM') o.d += u.e.vol; else o.s += u.e.vol; } });
    const zd = Object.entries(ZON).filter(([, z]) => z && z.d === DAY && z.st === 2 && !HID[z.key]).map(([id, z]) => Object.assign({ id }, z));
    zd.forEach((z) => { if (!g.has(z.lv)) g.set(z.lv, { n: 0, v: 0, s: 0, d: 0 }); const o = g.get(z.lv); o.zv = (o.zv || 0) + z.vol; o.za = (o.za || 0) + z.area; o.zn = (o.zn || 0) + 1; o.v += z.vol; o.s += z.vol; });
    let lvs = [...g.keys()].sort((a, b) => a - b), none = !lvs.length;
    if (none) { const act = new Set(); for (const e of E) if (DS.includes(e.cat)) { const st = stAt(e.key, DAY); if (st === 1 || st === 3 || st === 4) act.add(e.lv); } lvs = [...act].sort((a, b) => a - b).slice(-2); }
    const key = DAY + '|' + lvs.join(',') + '|' + JSON.stringify([...g]) + '|' + zd.map((z) => z.id).join(',');
    if (box.dataset.k === key) return; box.dataset.k = key;
    let h = '<div class="r3sh"><h3>Phạm vi đổ bê tông dầm sàn ngày ' + vn(DAY) + '</h3><button type="button" class="btn noprint" id="r3PlSnap">📷 Lưu ảnh mặt bằng</button></div>';
    if (none) h += '<p class="sub">Không có dầm, sàn nào đổ bê tông trong ngày ' + vn(DAY) + '.' + (lvs.length ? ' Dưới đây là mặt bằng tầng đang thi công dầm sàn.' : '') + '</p>';
    else h += '<table class="r3t" style="margin:6px 0 10px"><thead><tr><th>Tầng</th><th>Số CK đổ BT</th><th>Vùng sàn theo mạch ngừng</th><th>Dầm (m³)</th><th>Sàn, ram (m³)</th><th>Tổng (m³)</th></tr></thead><tbody>' + lvs.map((l) => { const o = g.get(l); return '<tr><td>' + esc(LV[l]) + '</td><td>' + o.n + '</td><td>' + (o.zn ? o.zn + ' vùng · ' + n1(o.za) + ' m²' : '—') + '</td><td>' + n1(o.d) + '</td><td>' + n1(o.s) + '</td><td><b>' + n1(o.v) + '</b></td></tr>'; }).join('') + '</tbody></table>' +
      (zd.length ? '<table class="r3t" style="margin:0 0 10px"><thead><tr><th>Tầng</th><th style="text-align:left">Vùng</th><th>Diện tích sàn (m²)</th><th>Bê tông (m³)</th><th>Số tấm sàn</th><th style="text-align:left">Đợt đổ</th></tr></thead><tbody>' + zd.sort((a, b) => a.lv - b.lv).map((z) => '<tr><td>' + esc(LV[z.lv]) + '</td><td class="l">' + esc(z.name || 'Vùng') + '</td><td>' + n1(z.area) + '</td><td>' + n1(z.vol) + '</td><td>' + Object.keys(z.fr || {}).length + '</td><td class="l">' + esc(z.pn || '') + '</td></tr>').join('') + '</tbody></table>' : '');
    h += lvs.map((l) => '<iframe class="r3plf" data-lv="' + l + '" title="Mặt bằng ' + esc(LV[l]) + '" src="sl-3d.html?embed=1&d=' + DAY + '&plan=' + l + '" loading="lazy"></iframe>').join('');
    h += '<p class="sub" style="margin:6px 0 0">Mặt bằng lấy từ mô hình 3D: xanh dương = dầm, sàn đổ bê tông trong ngày (nhãn ghi số cấu kiện, m³ và diện tích sàn ước tính từ mô hình), xanh lá = đã đổ trước đó. Sàn đổ từng phần: bấm “✂ Chia mạch ngừng sàn” trên mặt bằng, vẽ đa giác theo mạch ngừng (tự bắt điểm vào giao trục, mép sàn, dầm) rồi lưu – app tính diện tích, m³ và cộng vào sản lượng. Bấm vào cấu kiện để bỏ khỏi đổ BT hoặc xóa nếu mô hình sai; bấm vào vùng để xóa vùng. Kéo để di chuyển, cuộn chuột để phóng to.</p>';
    box.innerHTML = h;
  }
  const prevDay = (D) => new Date(Date.parse(D + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);

  function render() {
    if (!E.length) return;
    const ds = days();
    if (!DAY) DAY = ds.length ? ds[ds.length - 1] : todayISO();
    const sel = $('#r3Date');
    const opts = [...new Set(ds.concat([DAY, todayISO()]))].sort().reverse();
    sel.innerHTML = opts.map((d) => '<option value="' + d + '"' + (d === DAY ? ' selected' : '') + '>' + vn(d) + (ds.includes(d) ? '' : ' (chưa có cập nhật)') + '</option>').join('');
    const U = updatedOn(DAY);
    const tot = E.reduce((s, e) => s + e.vol, 0);
    const cum = [0, 0, 0, 0, 0], cumN = [0, 0, 0, 0, 0];
    const byLv = LV.map(() => ({ tot: 0, st: [0, 0, 0, 0, 0], n: 0, nd: 0 }));
    for (const e of E) { const sp = split(e, DAY), st = effSt(e, DAY, sp); cumN[st]++; byLv[e.lv].n++; if (st === 2) byLv[e.lv].nd++; byLv[e.lv].tot += e.vol; sp.forEach((v, i) => { cum[i] += v; byLv[e.lv].st[i] += v; }); }
    const dayVol = [0, 0, 0, 0, 0]; U.forEach((u) => { dayVol[u.st] += u.e.vol; });
    const prev = new Date(Date.parse(DAY + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    let donePrev = 0; for (const e of E) donePrev += doneV(e, prev);
    const k = [
      ['Cấu kiện cập nhật trong ngày', U.length, 'Ngày ' + vn(DAY)],
      ['Bê tông hoàn thành trong ngày', n1(cum[2] - donePrev) + ' m³', U.filter((u) => u.st === 2).length + ' cấu kiện đổ bê tông'],
      ['Lũy kế hoàn thành', n1(E.length ? cumN[2] / E.length * 100 : 0) + '% số CK', cumN[2] + '/' + E.length + ' CK · ' + n1(cum[2]) + '/' + n1(tot) + ' m³'],
      ['Đang làm cốt thép', n1(cum[3]) + ' m³', cumN[3] + ' cấu kiện'],
      ['Đang làm ván khuôn', n1(cum[4]) + ' m³', cumN[4] + ' cấu kiện'],
      ['Đang thi công (khác)', n1(cum[1]) + ' m³', cumN[1] + ' cấu kiện']
    ];
    let h = '<div class="r3k">' + k.map(([l, v, s]) => '<div><span>' + esc(l) + '</span><b>' + esc(v) + '</b><small>' + esc(s) + '</small></div>').join('') + '</div>';
    h += '<div class="r3bar" title="Lũy kế theo số cấu kiện">' + [2, 4, 3, 1].map((s) => cumN[s] ? '<i style="width:' + (cumN[s] / E.length * 100) + '%;background:' + STC[s] + '" title="' + ST[s] + ': ' + cumN[s] + ' CK · ' + n1(cum[s]) + ' m³"></i>' : '').join('') + '</div>';
    h += '<div class="r3leg">' + [2, 4, 3, 1, 0].map((s) => '<span><i style="background:' + STC[s] + '"></i>' + ST[s] + '</span>').join('') + '</div>';
    h += '<div class="card r3scc"><div class="r3sh"><h3>Đường cong S – % lũy kế kế hoạch so với thực tế</h3><div class="r3seg">' + ['Toàn bộ kết cấu', 'Phần hầm', 'Phần thân'].map((n) => '<button type="button" data-r3sc="' + n + '" aria-pressed="' + (n === SC) + '">' + n + '</button>').join('') + '</div></div>' +
      '<div class="r3leg"><span><i style="background:#8a8f98"></i>Kế hoạch (baseline tiến độ)</span><span><i style="background:#2c9a5f"></i>Thực tế (m³ bê tông hoàn thành trên mô hình 3D)</span><span><i style="background:#b42318"></i>Ngày báo cáo</span></div>' +
      scurve() + '<p class="sub" style="margin:6px 0 0">Kế hoạch lấy từ ' + esc(PLAN ? PLAN_SRC : 'trang Tiến độ (đang tải…)') + ': mỗi hạng mục có baseline được tính tỷ trọng theo số ngày, làm đều theo ngày – cùng cách tính với trang Tiến độ. Thực tế = m³ cấu kiện đã đổ bê tông / tổng m³ mô hình của phạm vi; phần hầm gồm hầm B3 đến tầng 1, phần thân từ tầng 2 trở lên.</p></div>';
    h += towerHtml() + progHtml();
    /* tổng hợp m³ trong ngày theo tầng × loại */
    const g = new Map();
    U.forEach((u) => { const key = u.e.lv + '|' + u.e.cat; if (!g.has(key)) g.set(key, { lv: u.e.lv, cat: u.e.cat, n: 0, v: [0, 0, 0, 0, 0] }); const o = g.get(key); o.n++; o.v[u.st] += u.e.vol; });
    const rows = [...g.values()].sort((a, b) => a.lv - b.lv || a.cat.localeCompare(b.cat));
    h += '<div class="r3two"><div class="card"><h3>Khối lượng cập nhật trong ngày theo tầng và loại cấu kiện (m³)</h3>';
    if (!rows.length) h += '<p class="sub">Không có cấu kiện nào được cập nhật trên mô hình 3D trong ngày ' + vn(DAY) + '. Cập nhật trạng thái ở tab “Theo dõi cấu kiện 3D”.</p>';
    else {
      const sum = [0, 0, 0, 0, 0]; let sn = 0;
      h += '<div class="scroll"><table class="r3t"><thead><tr><th>Tầng</th><th style="text-align:left">Loại</th><th>Số CK</th><th>Hoàn thành</th><th>Ván khuôn</th><th>Cốt thép</th><th>Đang TC</th></tr></thead><tbody>' +
        rows.map((o) => { sn += o.n; o.v.forEach((v, i) => sum[i] += v); return '<tr><td>' + esc(LV[o.lv] || '') + '</td><td class="l">' + esc(CATS[o.cat] || o.cat) + '</td><td>' + o.n + '</td><td>' + n1(o.v[2]) + '</td><td>' + n1(o.v[4]) + '</td><td>' + n1(o.v[3]) + '</td><td>' + n1(o.v[1]) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td colspan="2">Tổng</td><td>' + sn + '</td><td>' + n1(sum[2]) + '</td><td>' + n1(sum[4]) + '</td><td>' + n1(sum[3]) + '</td><td>' + n1(sum[1]) + '</td></tr></tfoot></table></div>';
    }
    h += '</div><div class="card"><h3>Lũy kế theo tầng đến hết ngày ' + vn(DAY) + '</h3><div class="scroll" style="max-height:420px"><table class="r3t"><thead><tr><th>Tầng</th><th>Tổng m³</th><th>Hoàn thành m³</th><th>Số CK đã đổ</th><th>% số CK</th><th>Đang thi công m³</th></tr></thead><tbody>' +
      byLv.map((o, i) => ({ o, i })).filter(({ o }) => o.tot > 0).filter(({ o }) => o.st[2] + o.st[1] + o.st[3] + o.st[4] > 0 || true).map(({ o, i }) => { const p = o.n ? o.nd / o.n * 100 : 0, dg = o.st[1] + o.st[3] + o.st[4]; return '<tr' + (p === 0 && !dg ? ' class="z"' : '') + '><td>' + esc(LV[i]) + '</td><td>' + n1(o.tot) + '</td><td>' + n1(o.st[2]) + '</td><td>' + o.nd + '/' + o.n + '</td><td><span class="pb"><i style="width:' + p + '%"></i></span>' + n1(p) + '%</td><td>' + n1(dg) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div></div>';
    /* danh sách cấu kiện */
    h += '<div class="card"><h3>Cấu kiện cập nhật trong ngày ' + vn(DAY) + ' (' + U.length + ')</h3>';
    if (U.length) h += '<div class="scroll" style="max-height:420px"><table class="r3t"><thead><tr><th>Tầng</th><th style="text-align:left">Khu vực</th><th style="text-align:left">Loại</th><th style="text-align:left">Tiết diện / kiểu</th><th>Revit ID</th><th style="text-align:left">Trạng thái</th><th style="text-align:left">Đợt đổ</th><th>m³</th></tr></thead><tbody>' +
      U.slice().sort((a, b) => a.e.lv - b.e.lv || a.e.cat.localeCompare(b.e.cat) || String(a.e.type).localeCompare(String(b.e.type))).map((u) => '<tr><td>' + esc(LV[u.e.lv]) + '</td><td class="l">' + esc(ZN[u.e.model] || u.e.model) + '</td><td class="l">' + esc(CATS[u.e.cat] || u.e.cat) + '</td><td class="l">' + esc(u.e.type) + '</td><td>' + esc(u.e.rid) + '</td><td class="l"><span class="stp" style="background:' + STC[u.st] + '">' + esc(ST[u.st]) + '</span></td><td class="l">' + esc(pourOf(u)) + '</td><td>' + n1(u.e.vol) + '</td></tr>').join('') + '</tbody></table></div>';
    else h += '<p class="sub">Chưa có.</p>';
    h += '</div>';
    $('#r3Body').innerHTML = h;
    if (!$('#p-r3').hidden && $('#hdDate')) $('#hdDate').textContent = vn(DAY);
    lvCard();
    planCard();
    window.R3 = { day: DAY, U, cum, byLv, LV, ST, CATS, ZN, sc: () => { const f = planFn(SC), A = actualPts(SC); return { f, A }; } };
  }

  /* mặt bằng + 3D của tầng đang thi công: tầng có cấu kiện đang làm dở (đã bắt đầu nhưng chưa đổ xong) đến hết ngày báo cáo */
  let LVPICK = null;
  function activeLvs() {
    const m = new Map();
    for (const e of E) { const sp = e._sp || split(e, DAY); const o = m.get(e.lv) || { s: 0, d: 0, n: 0 }; o.n += e.vol; o.d += sp[2]; o.s += sp[1] + sp[3] + sp[4]; m.set(e.lv, o); }
    const act = [...m].filter(([, o]) => o.s > 0.01 || (o.d > 0.01 && o.d < o.n - 0.01)).map(([l]) => l).sort((a, b) => b - a);
    return act;
  }
  function lvCard() {
    const sel = $('#r3Lv'); if (!sel) return;
    const act = activeLvs(), set = new Set(act);
    const ups = new Set(updatedOn(DAY).map((u) => u.e.lv));
    if (LVPICK == null || LVPICK.day !== DAY || (!LVPICK.man && !set.has(LVPICK.lv))) LVPICK = { day: DAY, lv: act.find((l) => ups.has(l)) ?? act[0] ?? 0 };
    const opts = act.map((l) => '<option value="' + l + '"' + (l === LVPICK.lv ? ' selected' : '') + '>' + esc(LV[l]) + (ups.has(l) ? ' – cập nhật trong ngày' : ' – đang thi công') + '</option>').join('') +
      '<optgroup label="Các tầng khác">' + LV.map((n, l) => set.has(l) ? '' : '<option value="' + l + '"' + (l === LVPICK.lv ? ' selected' : '') + '>' + esc(n) + '</option>').reverse().join('') + '</optgroup>';
    if (sel.dataset.k !== DAY + '|' + act.join(',') + '|' + LVPICK.lv) { sel.innerHTML = opts; sel.dataset.k = DAY + '|' + act.join(',') + '|' + LVPICK.lv; }
    const lv = LVPICK.lv, p = $('#r3LvPlan'), f = $('#r3Frame');
    const wp = 'sl-3d.html?embed=1&d=' + DAY + '&plan=' + lv, w3 = 'sl-3d.html?embed=1&d=' + DAY + '&lv3=' + lv;
    if (p && !p.src.endsWith(wp)) p.src = wp;
    if (f && !f.src.endsWith(w3)) f.src = w3;
    const sf = $('#r3SlrF'), ws = 'sl-3d.html?embed=1&d=' + DAY + '&slr=' + lv;
    if (sf && !sf.src.endsWith(ws)) sf.src = ws;
  }
  addEventListener('message', (e) => { const f = $('#r3SlrF'); if (f && e.source === f.contentWindow && e.data && e.data.slrH > 50) f.style.height = Math.ceil(e.data.slrH) + 'px'; });
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'r3Lv') { LVPICK = { day: DAY, lv: +e.target.value, man: true }; lvCard(); } });
  window.r3Load = load;
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'r3Date') { DAY = e.target.value; render(); } });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-r3sc]'); if (b) { SC = b.dataset.r3sc; render(); } });
  document.addEventListener('pointermove', (e) => {
    const r = e.target.closest && e.target.closest('.r3sc .hov'); const box = document.querySelector('.r3sc');
    if (!box) return; const tip = box.querySelector('.r3tip'), cur = box.querySelector('.cur');
    if (!r || !SCD) { if (tip) tip.hidden = true; if (cur) cur.style.opacity = 0; return; }
    const svg = box.querySelector('svg'), bb = svg.getBoundingClientRect(), vx = (e.clientX - bb.left) / bb.width * SCD.Wd;
    let t = SCD.a + (vx - SCD.ml) / (SCD.Wd - SCD.ml - SCD.mr) * (SCD.b - SCD.a); t = Math.round(t / 864e5) * 864e5;
    let ap = null; for (const p of SCD.AP) if (p.t <= t) ap = p;
    cur.setAttribute('x1', vx); cur.setAttribute('x2', vx); cur.style.opacity = .35;
    tip.innerHTML = '<b>' + vn(iso(t)) + '</b><br>Kế hoạch: ' + (SCD.f ? n1(SCD.f(t)) + '%' : '—') + '<br>Thực tế: ' + (ap && t <= T(DAY) ? n1(ap.p) + '% (' + n1(ap.v) + ' m³)' : '—');
    tip.hidden = false; const bx = box.getBoundingClientRect(); let lx = e.clientX - bx.left + 12; if (lx > bx.width - 190) lx -= 205; tip.style.left = lx + 'px'; tip.style.top = (e.clientY - bx.top - 10) + 'px';
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('#r3Snap,#r3Xl,#r3Open,#r3PlSnap,#r3SlrSnap');
    if (!b) return;
    if (b.id === 'r3Open') { location.href = 'sl-3d.html'; return; }
    if (b.id === 'r3SlrSnap') { const f = $('#r3SlrF'), u = f && f.contentWindow && f.contentWindow.slrPNG && f.contentWindow.slrPNG(); if (!u) { alert('Báo cáo chưa tải xong.'); return; } const a = document.createElement('a'); a.href = u; a.download = 'San_luong_mat_bang_' + (LV[LVPICK && LVPICK.lv] || '').replace(/\s+/g, '_') + '_' + DAY + '.png'; document.body.appendChild(a); a.click(); a.remove(); return; }
    if (b.id === 'r3PlSnap') {
      const fs = [...document.querySelectorAll('.r3plf')]; if (!fs.length) return;
      for (const f of fs) { const u = f.contentWindow && f.contentWindow.snap3d && f.contentWindow.snap3d(); if (!u) { alert('Mặt bằng chưa tải xong.'); return; } const a = document.createElement('a'); a.href = u; a.download = 'Pham_vi_do_BT_' + (LV[+f.dataset.lv] || '').replace(/\s+/g, '_') + '_' + DAY + '.png'; document.body.appendChild(a); a.click(); a.remove(); }
      return;
    }
    if (b.id === 'r3Snap') {
      const nm = (LV[LVPICK && LVPICK.lv] || '').replace(/\s+/g, '_');
      for (const [id, pre] of [['#r3LvPlan', 'Mat_bang_'], ['#r3Frame', 'Mo_hinh_3D_']]) {
        const f = $(id), u = f && f.contentWindow && f.contentWindow.snap3d && f.contentWindow.snap3d();
        if (!u) { alert('Mặt bằng / mô hình chưa tải xong.'); return; }
        const a = document.createElement('a'); a.href = u; a.download = pre + nm + '_' + DAY + '.png'; document.body.appendChild(a); a.click(); a.remove();
      }
      return;
    }
    if (b.id === 'r3Xl') {
      try {
        if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'xlsx-style.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
        const X = window.XLSX, R = window.R3, wb = X.utils.book_new();
        const a1 = [['BÁO CÁO SẢN LƯỢNG NGÀY ' + vn(R.day) + ' – DV02.3 (theo mô hình 3D)'], [], ['Tầng', 'Khu vực', 'Loại', 'Tiết diện / kiểu', 'Revit ID', 'Trạng thái', 'Đợt đổ', 'Thể tích (m³)']].concat(R.U.map((u) => [R.LV[u.e.lv], R.ZN[u.e.model] || u.e.model, R.CATS[u.e.cat] || u.e.cat, u.e.type, u.e.rid, R.ST[u.st], pourOf(u), Math.round(u.e.vol * 100) / 100]));
        const a2 = [['LŨY KẾ THEO TẦNG ĐẾN HẾT NGÀY ' + vn(R.day)], [], ['Tầng', 'Tổng (m³)', 'Hoàn thành (m³)', '% hoàn thành', 'Đang cốt thép', 'Đang ván khuôn', 'Đang thi công khác']].concat(R.byLv.map((o, i) => [R.LV[i], o.tot, o.st[2], o.tot ? Math.round(o.st[2] / o.tot * 1000) / 10 : 0, o.st[3], o.st[4], o.st[1]]).filter((r) => r[1] > 0).map((r) => r.map((x) => typeof x === 'number' ? Math.round(x * 10) / 10 : x)));
        const s1 = X.utils.aoa_to_sheet(a1); s1['!cols'] = [12, 16, 14, 34, 12, 22, 12].map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, s1, 'Cap nhat trong ngay');
        const s2 = X.utils.aoa_to_sheet(a2); s2['!cols'] = [12, 12, 14, 12, 14, 14, 16].map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, s2, 'Luy ke theo tang');
        const S = R.sc(), dd = {}; S.A.pts.filter((p) => p.d <= R.day).forEach((p) => { dd[p.d] = p; });
        const a3 = [['ĐƯỜNG CONG S – ' + SC.toUpperCase() + ' (đến ngày ' + vn(R.day) + ')'], [], ['Ngày', 'Kế hoạch lũy kế (%)', 'Thực tế lũy kế (%)', 'Thực tế lũy kế (m³)']];
        if (S.f) { let lastA = null; for (let t = Math.min(S.f.a, T(R.day)); t <= Math.max(S.f.b, T(R.day)); t += 864e5) { const d = iso(t); if (dd[d]) lastA = dd[d]; const w = new Date(t).getUTCDay() === 0 || d === R.day || dd[d] || t === S.f.b; if (w) a3.push([vn(d), Math.round(S.f(t) * 10) / 10, d <= R.day && lastA ? Math.round(lastA.p * 100) / 100 : '', d <= R.day && lastA ? Math.round(lastA.v * 10) / 10 : '']); } }
        else Object.values(dd).forEach((p) => a3.push([vn(p.d), '', Math.round(p.p * 100) / 100, Math.round(p.v * 10) / 10]));
        const s3 = X.utils.aoa_to_sheet(a3); s3['!cols'] = [12, 20, 20, 20].map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, s3, 'Duong cong S');
        X.writeFile(wb, 'Bao_cao_san_luong_3D_' + R.day + '.xlsx');
      } catch (err) { alert('Xuất Excel lỗi: ' + (err.message || err)); }
    }
  });
  /* in / xuất PDF: thay khung 3D bằng ảnh chụp */
  addEventListener('beforeprint', () => {
    { const f = $('#r3SlrF'), u = f && f.contentWindow && f.contentWindow.slrPNG && f.contentWindow.slrPNG(); if (u && !$('#r3SlrShot')) { const i = document.createElement('img'); i.id = 'r3SlrShot'; i.src = u; i.style.cssText = 'width:100%'; f.after(i); f.style.display = 'none'; } }
    document.querySelectorAll('.r3plf').forEach((f) => { const u = f.contentWindow && f.contentWindow.snap3d && f.contentWindow.snap3d(); if (u) { const i = document.createElement('img'); i.className = 'r3plShot'; i.src = u; i.style.cssText = 'width:100%;border-radius:8px;margin-bottom:8px'; f.after(i); f.style.display = 'none'; } });
    const f = $('#r3Frame'); if (!f || $('#r3Shot')) return;
    const u = f.contentWindow && f.contentWindow.snap3d && f.contentWindow.snap3d();
    if (u) { const i = document.createElement('img'); i.id = 'r3Shot'; i.src = u; i.alt = 'Mô hình 3D'; i.style.cssText = 'width:100%;border-radius:8px'; f.after(i); f.style.display = 'none'; }
  });
  addEventListener('afterprint', () => { { const i = $('#r3SlrShot'); if (i) i.remove(); const f = $('#r3SlrF'); if (f) f.style.display = ''; } document.querySelectorAll('.r3plShot').forEach((i) => i.remove()); document.querySelectorAll('.r3plf').forEach((f) => { f.style.display = ''; }); const i = $('#r3Shot'); if (i) i.remove(); const f = $('#r3Frame'); if (f) f.style.display = ''; });
})();
(function () { const p = document.getElementById('p-r3'); if (p && !p.hidden && window.r3Load) window.r3Load(); })();
