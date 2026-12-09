/* Dashboard tiến độ thi công DV02.3 – chuyển từ link "Dashboard tiến độ thi công DV02.3".
   Dữ liệu: window.TD_ROWS (stt, phan, hang_muc, bl_bat_dau, bl_ket_thuc, tt_bat_dau, tt_ket_thuc).
   Cung cấp window.dash (calc/data/draw/colors) tối giản để chạy lại các biểu đồ gốc. */
(function () {
  const calcs = {}, draws = {}; let memo = {};
  const dash = {
    colors: ['#2f6fd6', '#f08c1e', '#2aa198', '#8e5bd1', '#d6455d', '#6b8e23'],
    calc(id, o) { calcs[id] = o; },
    data(id) {
      if (memo[id]) return memo[id];
      let r;
      if (id === 'tien_do') r = { status: 'ok', data: (window.TD_ROWS || []).slice() };
      else if (calcs[id]) { try { r = { status: 'ok', data: calcs[id].fn(...calcs[id].inputs.map((i) => dash.data(i).data)) }; } catch (e) { console.error(id, e); r = { status: 'error', data: [] }; } }
      else r = { status: 'missing', data: [] };
      return (memo[id] = r);
    },
    draw(name, fn) {
      if (fn) draws[name] = fn;
      const f = draws[name]; if (!f) return;
      document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { f(el); } catch (e) { console.error(name, e); } });
    },
    redrawAll() { memo = {}; Object.keys(draws).forEach((n) => dash.draw(n)); }
  };
  window.dash = dash;
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => Object.keys(draws).forEach((n) => dash.draw(n)), 150); });
})();

const DAY = 864e5;
const P = (s) => (s ? Date.parse(String(s).trim().slice(0, 10) + 'T00:00:00Z') : null);
const ISO = (t) => new Date(t).toISOString().slice(0, 10);
const todayVN = () => Math.floor((Date.now() + 7 * 36e5) / DAY) * DAY;
const fD = (s) => { if (!s) return '—'; const [y, m, d] = String(s).slice(0, 10).split('-'); return d + '/' + m + '/' + y; };
const fP = (v) => v == null ? '—' : (+v).toFixed(1).replace('.', ',') + '%';
const fS = (v) => v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',') + '%';
const fN = (v, n = 1) => (v == null || !isFinite(v)) ? '—' : (Math.round(v * 10 ** n) / 10 ** n).toFixed(n).replace('.', ',');
const lechKT = (v) => v > 0 ? 'trễ ' + v + ' ngày so với baseline' : v < 0 ? 'sớm ' + (-v) + ' ngày so với baseline' : 'đúng mốc baseline';
const lechBD = (v) => v > 0 ? 'chậm ' + v + ' ngày so với baseline' : v < 0 ? 'sớm ' + (-v) + ' ngày so với baseline' : 'đúng ngày baseline';
const fmtTick = d3.utcFormat('%m/%y');
const PHANS = (rows) => [['Toàn bộ kết cấu', rows], ['Phần hầm', rows.filter((r) => r.phan === 'Phần hầm')], ['Phần thân', rows.filter((r) => r.phan === 'Phần thân')]];
const frac = (t, s, f) => (s == null || f == null) ? null : Math.max(0, Math.min(1, ((t - s) / DAY + 1) / ((f - s) / DAY + 1)));
const ST_COLOR = {
  'Hoàn thành': 'var(--color-ok)', 'Hoàn thành trễ': 'var(--color-ok)', 'Đúng tiến độ': 'var(--color-ok)',
  'Đang thi công – chậm': 'var(--color-warn)', 'Chậm khởi công': 'var(--color-bad)',
  'Chưa bắt đầu – dự báo trễ': 'var(--color-warn)', 'Chưa đến hạn': 'var(--cds-chart-muted)', 'Ngoài baseline': 'var(--color-fg-muted)'
};
const pill = (td, txt, col) => { const p = document.createElement('span'); p.className = 'td-pill'; p.textContent = txt; p.style.color = col; p.style.background = 'color-mix(in srgb, ' + col + ' 14%, transparent)'; td.appendChild(p); };
const newTip = (box) => { const t = document.createElement('div'); t.className = 'td-tip'; t.hidden = true; box.appendChild(t); return t; };
const tipAt = (box, tip, ev, lines) => {
  tip.replaceChildren(...lines.map((t, i) => { const e = document.createElement('div'); if (i) e.className = 'm'; e.textContent = t; return e; }));
  tip.hidden = false;
  const b = box.getBoundingClientRect(); let lx = ev.clientX - b.left + 12; if (lx + tip.offsetWidth > b.width) lx = ev.clientX - b.left - tip.offsetWidth - 12;
  tip.style.left = Math.max(0, lx) + 'px'; tip.style.top = (ev.clientY - b.top + 12) + 'px';
};
const axisStyle = (a) => { a.select('.domain').style('stroke', 'var(--cds-chart-axis)'); a.selectAll('line').style('stroke', 'var(--cds-chart-axis)'); a.selectAll('text').style('fill', 'var(--cds-text-secondary)').style('font-size', '11px'); };
const bad = (box, g, what) => { if (g.status === 'error') { box.textContent = 'Không tải được số liệu ' + what + '.'; return true; } if (g.status !== 'ok' || !Array.isArray(g.data) || !g.data.length) { box.textContent = '—'; return true; } return false; };
const nhomOf = (el) => (el.closest('[data-nhom]') || {}).dataset?.nhom;
const row = (ten) => { const g = dash.data('nhom'); return g.status === 'ok' ? g.data.find((r) => r.nhom === ten) : null; };

/* ================= calcs ================= */
dash.calc('hang_muc_tinh', { inputs: ['tien_do'], fn: (tienDo) => {
  const today = todayVN();
  return tienDo.map((r) => {
    const bs = P(r.bl_bat_dau), bf = P(r.bl_ket_thuc), as = P(r.tt_bat_dau), af = P(r.tt_ket_thuc);
    const ap = r.pct != null && r.pct !== '' && today >= (as ?? today) ? (+r.pct >= 100 ? 1 : Math.min(+r.pct / 100, 0.999)) : frac(today, as, af), bp = frac(today, bs, bf), lk = bf != null && af != null ? Math.round((af - bf) / DAY) : null;
    let st;
    if (bs == null) st = 'Ngoài baseline';
    else if (ap >= 1) st = lk > 0 ? 'Hoàn thành trễ' : 'Hoàn thành';
    else if (ap === 0 && bp === 0) st = lk > 0 ? 'Chưa bắt đầu – dự báo trễ' : 'Chưa đến hạn';
    else if (ap === 0) st = 'Chậm khởi công';
    else if (lk <= 0 && ap >= bp) st = 'Đúng tiến độ';
    else st = 'Đang thi công – chậm';
    return { stt: +r.stt, phan: r.phan, hang_muc: r.hang_muc, tinh_trang: st, bl_bat_dau: r.bl_bat_dau || null, bl_ket_thuc: r.bl_ket_thuc || null, tt_bat_dau: r.tt_bat_dau, tt_ket_thuc: r.tt_ket_thuc,
      tre_ngay: lk, pct_kh: bp == null ? null : Math.round(bp * 1000) / 10, pct_tt: ap == null ? null : Math.round(ap * 1000) / 10 };
  });
} });

dash.calc('nhom', { inputs: ['tien_do', 'hang_muc_tinh'], fn: (tienDo, hangMuc) => {
  const today = todayVN();
  return PHANS(tienDo).filter(([, rows]) => rows.length).map(([ten, rows]) => {
    const st = hangMuc.filter((h) => rows.some((r) => r.hang_muc === h.hang_muc));
    const b = rows.filter((r) => r.bl_bat_dau && r.bl_ket_thuc);
    const bs = Math.min(...b.map((r) => P(r.bl_bat_dau))), bf = Math.max(...b.map((r) => P(r.bl_ket_thuc)));
    const as = Math.min(...rows.map((r) => P(r.tt_bat_dau))), af = Math.max(...rows.map((r) => P(r.tt_ket_thuc)));
    let W = 0, k = 0, a = 0;
    b.forEach((r) => { const s = P(r.bl_bat_dau), f = P(r.bl_ket_thuc), w = (f - s) / DAY + 1; W += w; k += w * frac(today, s, f); const as0 = P(r.tt_bat_dau); a += w * (r.pct != null && r.pct !== '' && as0 != null && today >= as0 ? Math.min(1, +r.pct / 100) : frac(today, as0, P(r.tt_ket_thuc))); });
    const kh = W ? Math.round(k / W * 1000) / 10 : 0, tt = W ? Math.round(a / W * 1000) / 10 : 0;
    const tkt = Math.round((af - bf) / DAY), tbd = Math.round((as - bs) / DAY);
    return { nhom: ten, bl_bat_dau: ISO(bs), bl_ket_thuc: ISO(bf), tt_bat_dau: ISO(as), tt_ket_thuc: ISO(af), tre_kt: tkt, tre_bd: tbd,
      pct_kh: kh, pct_tt: tt, chenh: Math.round((tt - kh) * 10) / 10, so_hm: rows.length,
      so_xong: st.filter((h) => h.tinh_trang.startsWith('Hoàn thành')).length,
      so_cham: st.filter((h) => h.tinh_trang === 'Đang thi công – chậm' || h.tinh_trang === 'Chậm khởi công').length };
  });
} });

dash.calc('s_curve', { inputs: ['tien_do'], fn: (tienDo) => {
  const today = todayVN(), out = [];
  PHANS(tienDo).forEach(([ten, rows]) => {
    const it = rows.filter((r) => r.bl_bat_dau && r.bl_ket_thuc).map((r) => ({ bs: P(r.bl_bat_dau), bf: P(r.bl_ket_thuc), as: P(r.tt_bat_dau), af: P(r.tt_ket_thuc) })).map((o) => Object.assign(o, { w: (o.bf - o.bs) / DAY + 1 }));
    if (!it.length) return;
    const W = it.reduce((s, o) => s + o.w, 0);
    const lo = Math.min(...it.map((o) => Math.min(o.bs, o.as))) - DAY, hi = Math.max(...it.map((o) => Math.max(o.bf, o.af)));
    const days = []; for (let t = lo; t < hi; t += 7 * DAY) days.push(t); days.push(hi);
    if (today > lo && today < hi && !days.includes(today)) days.push(today);
    days.sort((x, y) => x - y).forEach((t) => {
      const kh = it.reduce((s, o) => s + o.w * frac(t, o.bs, o.bf), 0) / W, tt = it.reduce((s, o) => s + o.w * frac(t, o.as, o.af), 0) / W;
      out.push({ nhom: ten, ngay: ISO(t), ke_hoach: Math.round(kh * 1000) / 10, thuc_te: Math.round(tt * 1000) / 10, loai: t <= today ? 'Thực tế' : 'Dự báo' });
    });
  });
  return out;
} });

dash.calc('s_thang', { inputs: ['tien_do'], fn: (tienDo) => {
  const today = todayVN(), out = [];
  PHANS(tienDo).forEach(([ten, rows]) => {
    const it = rows.filter((r) => r.bl_bat_dau && r.bl_ket_thuc).map((r) => ({ bs: P(r.bl_bat_dau), bf: P(r.bl_ket_thuc), as: P(r.tt_bat_dau), af: P(r.tt_ket_thuc) })).map((o) => Object.assign(o, { w: (o.bf - o.bs) / DAY + 1 }));
    if (!it.length) return;
    const W = it.reduce((s, o) => s + o.w, 0);
    const kh = (t) => it.reduce((s, o) => s + o.w * frac(t, o.bs, o.bf), 0) / W * 100, tt = (t) => it.reduce((s, o) => s + o.w * frac(t, o.as, o.af), 0) / W * 100;
    const lo = new Date(Math.min(...it.map((o) => Math.min(o.bs, o.as)))), hi = Math.max(...it.map((o) => Math.max(o.bf, o.af)));
    let y = lo.getUTCFullYear(), m = lo.getUTCMonth(), pk = 0, pt = 0;
    while (Date.UTC(y, m, 1) <= hi) {
      const st = Date.UTC(y, m, 1), en = Date.UTC(y, m + 1, 0), k = kh(en), a = tt(en);
      out.push({ nhom: ten, thang: new Date(st).toISOString().slice(0, 7), ke_hoach: Math.round((k - pk) * 10) / 10, thuc_te: Math.round((a - pt) * 10) / 10, loai: en <= today ? 'Thực tế' : st > today ? 'Dự báo' : 'Thực tế + dự báo' });
      pk = k; pt = a; m++; if (m > 11) { m = 0; y++; }
    }
  });
  return out;
} });

dash.calc('moc_chinh', { inputs: ['nhom', 'hang_muc_tinh'], fn: (nhom, hangMuc) => {
  const today = todayVN(), g = (n) => nhom.find((r) => r.nhom === n) || {}, t = (re) => hangMuc.find((r) => re.test(r.hang_muc)) || {};
  return [
    ['Hoàn thành sàn tầng 1 khu tháp', t(/tầng 1\s*_?\s*khu vực tháp/i)],
    ['Hoàn thành phần hầm', { bl_ket_thuc: g('Phần hầm').bl_ket_thuc, tt_ket_thuc: g('Phần hầm').tt_ket_thuc }],
    ['Khởi công phần thân', { bl_ket_thuc: g('Phần thân').bl_bat_dau, tt_ket_thuc: g('Phần thân').tt_bat_dau }],
    ['Xong sàn tầng 10', t(/dầm sàn tầng 10$/i)], ['Xong sàn tầng 20', t(/dầm sàn tầng 20$/i)], ['Xong sàn tầng 30', t(/dầm sàn tầng 30$/i)],
    ['Cất nóc (sàn tầng mái)', t(/tầng mái/i)],
    ['Hoàn thành kết cấu', { bl_ket_thuc: g('Toàn bộ kết cấu').bl_ket_thuc, tt_ket_thuc: g('Toàn bộ kết cấu').tt_ket_thuc }]
  ].filter((m) => m[1].tt_ket_thuc).map(([moc, o]) => ({ moc, bl: o.bl_ket_thuc || null, du_bao: o.tt_ket_thuc,
    lech: o.bl_ket_thuc ? Math.round((P(o.tt_ket_thuc) - P(o.bl_ket_thuc)) / DAY) : null, con_ngay: Math.round((P(o.tt_ket_thuc) - today) / DAY) }));
} });

dash.calc('co_cau', { inputs: ['hang_muc_tinh'], fn: (hangMuc) => {
  const loai = (s) => s.startsWith('Hoàn thành') ? 'Hoàn thành' : s === 'Đúng tiến độ' ? 'Đang thi công' : (s === 'Đang thi công – chậm' || s === 'Chậm khởi công') ? 'Bị trễ' : s === 'Chưa bắt đầu – dự báo trễ' ? 'Chưa thi công – dự báo trễ' : 'Chưa bắt đầu';
  const out = [];
  PHANS(hangMuc).forEach(([ten, rows]) => ['Hoàn thành', 'Đang thi công', 'Bị trễ', 'Chưa thi công – dự báo trễ', 'Chưa bắt đầu'].forEach((l) => {
    const n = rows.filter((r) => loai(r.tinh_trang) === l).length;
    out.push({ nhom: ten, trang_thai: l, so_luong: n, ty_le: rows.length ? Math.round(n / rows.length * 1000) / 10 : 0 });
  }));
  return out;
} });

dash.calc('thong_ke', { inputs: ['hang_muc_tinh'], fn: (hangMuc) => PHANS(hangMuc).map(([ten, rows]) => {
  const b = rows.filter((r) => r.tre_ngay != null), tre = b.filter((r) => r.tre_ngay > 0), sum = tre.reduce((s, r) => s + r.tre_ngay, 0);
  return { nhom: ten, tong: rows.length, tre: tre.length, dung: b.filter((r) => r.tre_ngay === 0).length, vuot: b.filter((r) => r.tre_ngay < 0).length,
    ngoai: rows.length - b.length, dang_tre: tre.filter((r) => r.pct_tt < 100).length, tre_tb: tre.length ? Math.round(sum / tre.length * 10) / 10 : 0, tre_max: tre.length ? Math.max(...tre.map((r) => r.tre_ngay)) : 0 };
}) });

dash.calc('theo_thang', { inputs: ['hang_muc_tinh'], fn: (hangMuc) => {
  const m = new Map(), add = (s, k) => { if (!s) return; const t = String(s).slice(0, 7); if (!m.has(t)) m.set(t, { thang: t, ke_hoach: 0, du_bao: 0 }); m.get(t)[k]++; };
  hangMuc.forEach((r) => { add(r.bl_ket_thuc, 'ke_hoach'); add(r.tt_ket_thuc, 'du_bao'); });
  return [...m.values()].sort((a, b) => a.thang < b.thang ? -1 : 1);
} });

dash.calc('chenh_cv', { inputs: ['hang_muc_tinh'], fn: (hangMuc) => hangMuc.filter((r) => r.pct_kh != null && r.pct_tt != null && r.pct_kh !== r.pct_tt)
  .map((r) => ({ hang_muc: r.hang_muc, phan: r.phan, pct_kh: r.pct_kh, pct_tt: r.pct_tt, chenh_pct: Math.round((r.pct_tt - r.pct_kh) * 10) / 10 })).sort((a, b) => a.chenh_pct - b.chenh_pct) });

dash.calc('tai_tuan', { inputs: ['hang_muc_tinh'], fn: (hangMuc) => {
  const all = hangMuc.flatMap((r) => [r.bl_bat_dau, r.tt_bat_dau]).filter(Boolean).map(P);
  const end = Math.max(...hangMuc.flatMap((r) => [r.bl_ket_thuc, r.tt_ket_thuc]).filter(Boolean).map(P));
  let ws = Math.min(...all); ws -= ((new Date(ws).getUTCDay() + 6) % 7) * DAY;
  const out = [];
  for (; ws <= end; ws += 7 * DAY) {
    const we = ws + 6 * DAY, on = (s, f) => s != null && f != null && P(s) <= we && P(f) >= ws;
    const ham = hangMuc.filter((r) => r.phan === 'Phần hầm' && on(r.tt_bat_dau, r.tt_ket_thuc)).length;
    const than = hangMuc.filter((r) => r.phan === 'Phần thân' && on(r.tt_bat_dau, r.tt_ket_thuc)).length;
    out.push({ tuan: ISO(ws), ham, than, tong_du_bao: ham + than, ke_hoach: hangMuc.filter((r) => on(r.bl_bat_dau, r.bl_ket_thuc)).length });
  }
  return out;
} });

dash.calc('chu_ky_san', { inputs: ['tien_do'], fn: (tienDo) => tienDo.filter((r) => r.phan === 'Phần thân').map((r) => {
  const m = String(r.hang_muc).match(/tầng\s+(.+)$/i); let tang = m ? m[1].trim() : r.hang_muc; tang = tang.charAt(0).toUpperCase() + tang.slice(1);
  const bs = P(r.bl_bat_dau), bf = P(r.bl_ket_thuc), as = P(r.tt_bat_dau), af = P(r.tt_ket_thuc);
  return { tang, hang_muc: r.hang_muc, ck_bl: bs != null && bf != null ? Math.round((bf - bs) / DAY) + 1 : null, ck_db: as != null && af != null ? Math.round((af - as) / DAY) + 1 : null, lech: bf != null && af != null ? Math.round((af - bf) / DAY) : null };
}) });

dash.calc('muc_tieu_co_so', { inputs: ['nhom', 'hang_muc_tinh', 'chu_ky_san'], fn: (nhom, hangMuc, chuKySan) => {
  const today = todayVN(), conLai = new Set(hangMuc.filter((h) => h.pct_tt == null || h.pct_tt < 100).map((h) => h.hang_muc));
  return nhom.map((g) => {
    const hm = hangMuc.filter((h) => g.nhom === 'Toàn bộ kết cấu' || h.phan === g.nhom);
    const san = g.nhom === 'Phần hầm' ? [] : chuKySan.filter((s) => conLai.has(s.hang_muc));
    const deu = san.filter((s) => /^\d+$/.test(s.tang) && s.ck_db != null).map((s) => s.ck_db).sort((a, b) => a - b);
    const med = deu.length ? (deu.length % 2 ? deu[(deu.length - 1) / 2] : (deu[deu.length / 2 - 1] + deu[deu.length / 2]) / 2) : null;
    return { nhom: g.nhom, bl_ket_thuc: g.bl_ket_thuc, tt_ket_thuc: g.tt_ket_thuc, ngay_con_lai: Math.max(0, Math.round((P(g.tt_ket_thuc) - today) / DAY) + 1),
      so_cv_con_lai: hm.filter((h) => conLai.has(h.hang_muc)).length, so_san_con_lai: san.length, ck_db_tb: med };
  });
} });

/* ================= đầu trang + thẻ ================= */
const textDraw = (name, fn) => dash.draw(name, (el) => { const r = row(el.dataset.nhom || nhomOf(el)); el.classList.remove('dash-skeleton'); el.textContent = r ? fn(r) : '—'; });
dash.draw('today', (el) => { el.textContent = fD(ISO(todayVN())); });
textDraw('pct-tt', (r) => fP(r.pct_tt)); textDraw('pct-kh', (r) => fP(r.pct_kh)); textDraw('chenh', (r) => fS(r.chenh));
textDraw('bl-kt', (r) => fD(r.bl_ket_thuc)); textDraw('tt-kt', (r) => fD(r.tt_ket_thuc)); textDraw('bl-bd', (r) => fD(r.bl_bat_dau)); textDraw('tt-bd', (r) => fD(r.tt_bat_dau));
textDraw('lech-kt', (r) => lechKT(r.tre_kt)); textDraw('lech-bd', (r) => lechBD(r.tre_bd));
textDraw('so-xong', (r) => String(r.so_xong)); textDraw('so-hm', (r) => String(r.so_hm)); textDraw('so-cham', (r) => String(r.so_cham));
dash.draw('chip', (el) => {
  const r = row(nhomOf(el)); if (!r) { el.textContent = '—'; return; }
  const v = r.tre_kt; el.textContent = v > 0 ? 'Trễ ' + v + ' ngày' : v < 0 ? 'Sớm ' + (-v) + ' ngày' : 'Đúng mốc baseline';
  const c = v > 0 ? 'var(--color-bad)' : 'var(--color-ok)'; el.style.color = c; el.style.background = 'color-mix(in srgb, ' + c + ' 14%, transparent)';
});
dash.draw('bar', (el) => {
  const r = row(nhomOf(el)); el.replaceChildren(); if (!r) return;
  const f = document.createElement('i'); f.style.width = r.pct_tt + '%'; f.style.background = r.chenh < 0 ? 'var(--color-warn)' : 'var(--color-ok)';
  const k = document.createElement('s'); k.style.left = 'calc(' + r.pct_kh + '% - 1px)'; el.append(f, k);
});

/* ================= cơ cấu trạng thái ================= */
const CC_COLOR = { 'Hoàn thành': 'var(--color-ok)', 'Đang thi công': dash.colors[0], 'Bị trễ': 'var(--color-bad)', 'Chưa thi công – dự báo trễ': 'var(--color-warn)', 'Chưa bắt đầu': 'var(--cds-chart-muted)' };
let ccScope = 'Toàn bộ kết cấu';
document.querySelectorAll('[data-cc]').forEach((b) => b.addEventListener('click', () => { ccScope = b.dataset.cc; document.querySelectorAll('[data-cc]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); dash.draw('cc-donut'); dash.draw('cc-list'); }));
document.querySelectorAll('[data-ccl]').forEach((i) => { i.style.background = CC_COLOR[i.dataset.ccl]; });
const ccRows = (ten) => { const g = dash.data('co_cau'); return g.status === 'ok' ? g.data.filter((r) => r.nhom === ten) : []; };
dash.draw('cc-donut', (box) => {
  const g = dash.data('co_cau'); box.replaceChildren(); if (bad(box, g, 'cơ cấu trạng thái')) return;
  const rows = ccRows(ccScope).filter((r) => r.so_luong > 0), tong = d3.sum(rows, (r) => r.so_luong);
  const S = Math.min(box.clientWidth || 220, 220), R = S / 2;
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${S} ${S}`).attr('height', S).style('max-width', S + 'px').style('margin', '0 auto');
  const gg = svg.append('g').attr('transform', `translate(${R},${R})`), arc = d3.arc().innerRadius(R * 0.62).outerRadius(R - 2).padAngle(0.012).cornerRadius(2), tip = newTip(box);
  gg.selectAll('path').data(d3.pie().sort(null).value((r) => r.so_luong)(rows)).join('path').attr('d', arc).style('fill', (d) => CC_COLOR[d.data.trang_thai])
    .on('pointermove', (ev, d) => tipAt(box, tip, ev, [d.data.trang_thai, d.data.so_luong + ' hạng mục', fN(d.data.ty_le) + '% của ' + ccScope.toLowerCase()])).on('pointerleave', () => { tip.hidden = true; });
  gg.append('text').attr('text-anchor', 'middle').attr('y', 2).style('font-size', '28px').style('fill', 'var(--color-fg)').style('font-weight', 700).text(tong);
  gg.append('text').attr('text-anchor', 'middle').attr('y', 22).text('hạng mục');
});
dash.draw('cc-list', (el) => {
  el.replaceChildren();
  ccRows(ccScope).forEach((r) => {
    const d = document.createElement('div'), s = document.createElement('span'), i = document.createElement('i');
    i.style.cssText = 'display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;background:' + CC_COLOR[r.trang_thai];
    s.append(i, document.createTextNode(r.trang_thai));
    const b = document.createElement('b'); b.textContent = r.so_luong; const sm = document.createElement('small'); sm.textContent = fN(r.ty_le) + '%'; b.append(sm);
    if (r.trang_thai === 'Bị trễ' && r.so_luong) b.style.color = 'var(--color-bad)';
    d.append(s, b); el.appendChild(d);
  });
});
dash.draw('cc-stack', (box) => {
  const g = dash.data('co_cau'); box.replaceChildren(); if (bad(box, g, 'cơ cấu trạng thái')) return;
  const ten = ['Phần hầm', 'Phần thân', 'Toàn bộ kết cấu'], W = box.clientWidth || 400, rowH = 54, H = ten.length * rowH + 4;
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H), tip = newTip(box);
  ten.forEach((t, i) => {
    const rows = ccRows(t), tong = d3.sum(rows, (r) => r.so_luong), gg = svg.append('g').attr('transform', `translate(0,${4 + i * rowH})`);
    gg.append('text').attr('y', 12).style('fill', 'var(--color-fg)').style('font-size', '12px').text(t + ' – ' + tong + ' hạng mục');
    const x = d3.scaleLinear().domain([0, tong || 1]).range([0, W]); let acc = 0;
    rows.forEach((r) => {
      if (!r.so_luong) return; const x0 = x(acc), w = x(acc + r.so_luong) - x0; acc += r.so_luong;
      gg.append('rect').attr('x', x0).attr('y', 20).attr('width', Math.max(1, w - 1)).attr('height', 22).style('fill', CC_COLOR[r.trang_thai])
        .on('pointermove', (ev) => tipAt(box, tip, ev, [t, r.trang_thai + ': ' + r.so_luong + ' hạng mục', 'Tỷ lệ: ' + fN(r.ty_le) + '%'])).on('pointerleave', () => { tip.hidden = true; });
      if (w > 22) gg.append('text').attr('x', x0 + w / 2).attr('y', 35).attr('text-anchor', 'middle').style('pointer-events', 'none').style('fill', r.trang_thai === 'Chưa bắt đầu' ? 'var(--color-fg)' : '#fff').style('font-weight', 600).text(r.so_luong);
    });
  });
});

/* ================= đường cong S ================= */
let scope = 'Toàn bộ kết cấu';
document.querySelectorAll('[data-sw]').forEach((i) => { const k = i.dataset.sw; if (k === '0b') i.style.borderTopColor = dash.colors[0]; else i.style.background = dash.colors[+k]; });
document.querySelectorAll('[data-kt]').forEach((i) => { const k = i.dataset.kt; if (k === 'fc') { i.style.background = dash.colors[0]; i.style.opacity = '0.45'; } else if (k === 'ham') i.style.background = dash.colors[2]; else if (k === 'than') i.style.background = dash.colors[3]; else if (k === 'bl') i.style.borderTopColor = dash.colors[1]; });
document.querySelectorAll('[data-sc]').forEach((b) => b.addEventListener('click', () => { scope = b.dataset.sc; document.querySelectorAll('[data-sc]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); dash.draw('scurve'); dash.draw('sc-kpis'); dash.draw('sc-month'); }));
dash.draw('scurve', (box) => {
  const g = dash.data('s_curve'); box.replaceChildren(); if (bad(box, g, 'đường cong S')) return;
  const pts = g.data.filter((r) => r.nhom === scope).map((r) => Object.assign({}, r, { t: P(r.ngay) }));
  if (!pts.length) { box.textContent = 'Không có hạng mục nào có baseline.'; return; }
  const today = todayVN(), W = box.clientWidth || 700, H = 320, ml = 44, mr = 16, mt = 16, mb = 28;
  const x = d3.scaleUtc().domain(d3.extent(pts, (p) => p.t)).range([ml, W - mr]), y = d3.scaleLinear().domain([0, 100]).range([H - mb, mt]);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y).style('stroke', 'var(--cds-chart-grid)');
  svg.append('g').selectAll('text').data(y.ticks(5)).join('text').attr('x', ml - 6).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => d + '%');
  svg.append('g').attr('transform', `translate(0,${H - mb})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.min(10, Math.floor((W - ml - mr) / 70)))).tickFormat(fmtTick).tickSizeOuter(0)).call(axisStyle);
  const line = (k) => d3.line().x((p) => x(p.t)).y((p) => y(p[k]));
  svg.append('path').datum(pts).attr('d', line('ke_hoach')).style('fill', 'none').style('stroke', dash.colors[1]).style('stroke-width', 2.5);
  const past = pts.filter((p) => p.t <= today), fut = pts.filter((p) => p.t >= today || p === past[past.length - 1]);
  if (past.length > 1) svg.append('path').datum(past).attr('d', line('thuc_te')).style('fill', 'none').style('stroke', dash.colors[0]).style('stroke-width', 3);
  if (fut.length > 1) svg.append('path').datum(fut).attr('d', line('thuc_te')).style('fill', 'none').style('stroke', dash.colors[0]).style('stroke-width', 2.5).style('stroke-dasharray', '6 4');
  const dom = x.domain();
  if (today >= dom[0] && today <= dom[1]) {
    svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '4 3');
    const tp = pts.find((p) => p.t === today);
    if (tp) [['ke_hoach', 1], ['thuc_te', 0]].forEach(([k, c]) => svg.append('circle').attr('cx', x(today)).attr('cy', y(tp[k])).attr('r', 4.5).style('fill', dash.colors[c]).style('stroke', '#fff').style('stroke-width', 1.5));
    const lb = svg.append('text').attr('y', mt + 10).text('Hôm nay').style('fill', 'var(--color-bad)'), lw = lb.node().getComputedTextLength() || 50;
    lb.attr('x', x(today) + 6 + lw > W - mr ? x(today) - 6 - lw : x(today) + 6);
  }
  const cur = svg.append('line').attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--color-fg)').style('opacity', 0), tip = newTip(box), bis = d3.bisector((p) => p.t).center;
  svg.append('rect').attr('x', ml).attr('y', mt).attr('width', W - ml - mr).attr('height', H - mt - mb).style('fill', 'transparent')
    .on('pointermove', (ev) => { const [px] = d3.pointer(ev, svg.node()), p = pts[bis(pts, x.invert(px))]; if (!p) return; cur.attr('x1', x(p.t)).attr('x2', x(p.t)).style('opacity', .3);
      tipAt(box, tip, ev, [fD(p.ngay), 'Kế hoạch: ' + fP(p.ke_hoach), p.loai + ': ' + fP(p.thuc_te), 'Chênh lệch: ' + fS(Math.round((p.thuc_te - p.ke_hoach) * 10) / 10)]); })
    .on('pointerleave', () => { tip.hidden = true; cur.style('opacity', 0); });
});
const kpi = (el, lab, val, col) => { const d = document.createElement('div'), s = document.createElement('span'), b = document.createElement('b'); s.textContent = lab; b.textContent = val; if (col) b.style.color = col; d.append(s, b); el.appendChild(d); };
dash.draw('sc-kpis', (el) => {
  el.replaceChildren(); const r = row(scope); if (!r) return;
  kpi(el, 'Kế hoạch lũy kế đến hôm nay', fP(r.pct_kh)); kpi(el, 'Thực tế lũy kế đến hôm nay', fP(r.pct_tt));
  kpi(el, 'Chênh lệch', fS(r.chenh), r.chenh < 0 ? 'var(--color-bad)' : 'var(--color-ok)');
  kpi(el, 'Hoàn thành theo baseline', fD(r.bl_ket_thuc)); kpi(el, 'Dự báo hoàn thành', fD(r.tt_ket_thuc), r.tre_kt > 0 ? 'var(--color-bad)' : 'var(--color-ok)');
});
dash.draw('sc-month', (box) => {
  const g = dash.data('s_thang'); box.replaceChildren(); if (bad(box, g, '% theo tháng')) return;
  const d = g.data.filter((r) => r.nhom === scope); if (!d.length) { box.textContent = 'Không có số liệu cho phạm vi này.'; return; }
  const W = box.clientWidth || 600, H = 240, ml = 36, mr = 8, mt = 16, mb = 26;
  const x = d3.scaleBand().domain(d.map((r) => r.thang)).range([ml, W - mr]).padding(0.18), x2 = d3.scaleBand().domain(['ke_hoach', 'thuc_te']).range([0, x.bandwidth()]).padding(0.06);
  const y = d3.scaleLinear().domain([0, d3.max(d, (r) => Math.max(r.ke_hoach, r.thuc_te)) || 1]).nice().range([H - mb, mt]);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  y.ticks(4).forEach((t) => { svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--cds-chart-grid)'); svg.append('text').attr('x', ml - 4).attr('y', y(t) + 4).attr('text-anchor', 'end').text(t + '%'); });
  const lab = (t) => t.slice(5, 7) + '/' + t.slice(2, 4), step = Math.max(1, Math.ceil(d.length / Math.max(1, Math.floor((W - ml - mr) / 40))));
  d.forEach((r, i) => { if (i % step === 0) svg.append('text').attr('x', x(r.thang) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').text(lab(r.thang)); });
  const tip = newTip(box);
  d.forEach((r) => {
    if (r.ke_hoach > 0) svg.append('rect').attr('x', x(r.thang) + x2('ke_hoach')).attr('y', y(r.ke_hoach)).attr('width', x2.bandwidth()).attr('height', y(0) - y(r.ke_hoach)).style('fill', dash.colors[1]);
    if (r.thuc_te > 0) svg.append('rect').attr('x', x(r.thang) + x2('thuc_te')).attr('y', y(r.thuc_te)).attr('width', x2.bandwidth()).attr('height', y(0) - y(r.thuc_te)).style('fill', dash.colors[0]).style('opacity', r.loai === 'Dự báo' ? 0.45 : r.loai === 'Thực tế' ? 1 : 0.75);
    svg.append('rect').attr('x', x(r.thang)).attr('y', mt).attr('width', x.bandwidth()).attr('height', H - mt - mb).style('fill', 'transparent')
      .on('pointermove', (ev) => tipAt(box, tip, ev, ['Tháng ' + r.thang.slice(5, 7) + '/' + r.thang.slice(0, 4), 'Kế hoạch: ' + fN(r.ke_hoach) + '%', r.loai + ': ' + fN(r.thuc_te) + '%', 'Chênh: ' + (r.thuc_te - r.ke_hoach >= 0 ? '+' : '−') + fN(Math.abs(r.thuc_te - r.ke_hoach)) + '%'])).on('pointerleave', () => { tip.hidden = true; });
  });
});

/* ================= mốc chính ================= */
dash.draw('moc-tbody', (tb) => {
  tb.replaceChildren(); const g = dash.data('moc_chinh');
  if (g.status !== 'ok') return;
  g.data.forEach((r) => {
    const tr = tb.insertRow(), td = (t, cls) => { const c = tr.insertCell(); if (cls) c.className = cls; c.textContent = t; return c; };
    td(r.moc, 'l'); td(fD(r.bl)); td(fD(r.du_bao));
    const c = td(r.lech == null ? '—' : r.lech > 0 ? '+' + r.lech : String(r.lech)); if (r.lech) c.style.color = r.lech > 0 ? 'var(--color-bad)' : 'var(--color-ok)';
    const k = td(r.con_ngay < 0 ? 'Đã qua' : String(r.con_ngay)); if (r.con_ngay >= 0 && r.con_ngay <= 30) k.style.fontWeight = '600';
  });
});

/* ================= mục tiêu về đích ================= */
let mtScope = 'Toàn bộ kết cấu', mtDays = 10, laDays = 30;
try { const s = localStorage.getItem('dv023-muc-tieu-ngay'); if (s != null && s !== '' && isFinite(+s)) mtDays = Math.max(0, Math.min(365, Math.round(+s))); } catch (e) {}
document.querySelectorAll('#mt-ngay').forEach((inp) => { inp.value = String(mtDays); inp.addEventListener('input', () => { const v = Math.round(+inp.value); if (inp.value === '' || !isFinite(v) || v < 0) return; mtDays = Math.min(365, v); try { localStorage.setItem('dv023-muc-tieu-ngay', String(mtDays)); } catch (e) {} dash.draw('mt-verdict'); dash.draw('mt-kpis'); }); });
document.querySelectorAll('[data-mt]').forEach((b) => b.addEventListener('click', () => { mtScope = b.dataset.mt; document.querySelectorAll('[data-mt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); dash.draw('mt-verdict'); dash.draw('mt-kpis'); }));
document.querySelectorAll('[data-la]').forEach((b) => b.addEventListener('click', () => { laDays = +b.dataset.la; document.querySelectorAll('[data-la]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); dash.draw('la-kpis'); dash.draw('la-tbody'); dash.draw('la-gantt'); }));
const mtRow = (ten) => { const g = dash.data('muc_tieu_co_so'); return g.status === 'ok' ? g.data.find((r) => r.nhom === ten) : null; };
const mtNeed = (r, X) => {
  const today = todayVN(), target = P(r.bl_ket_thuc) - X * DAY, fc = P(r.tt_ket_thuc), gap = Math.round((fc - target) / DAY), avail = Math.round((target - today) / DAY) + 1, fcLeft = r.ngay_con_lai, ok = gap > 0 && avail > 0 && fcLeft > 0;
  return { target, gap, avail, speed: ok ? fcLeft / avail - 1 : null, ck: ok && r.ck_db_tb ? r.ck_db_tb * avail / fcLeft : null, perSan: gap > 0 && r.so_san_con_lai ? gap / r.so_san_con_lai : null };
};
dash.draw('mt-verdict', (el) => {
  const r = mtRow(mtScope); el.style.background = ''; el.style.borderLeft = ''; if (!r) { el.textContent = '—'; return; }
  const n = mtNeed(r, mtDays), tg = fD(ISO(n.target)); let c, t;
  if (n.gap <= 0) { c = 'var(--color-ok)'; t = mtScope + ': dự báo về đích ' + fD(r.tt_ket_thuc) + ', đã đạt mốc mục tiêu ' + tg + (n.gap < 0 ? ' và còn dư ' + (-n.gap) + ' ngày' : '') + '. Giữ nhịp hiện tại để vượt tiến độ.'; }
  else if (n.avail <= 0) { c = 'var(--color-bad)'; t = mtScope + ': mốc mục tiêu ' + tg + ' đã qua nên không còn đạt được. Hãy giảm số ngày về đích sớm.'; }
  else { c = n.speed > 0.25 ? 'var(--color-bad)' : 'var(--color-warn)'; t = mtScope + ': để về đích ngày ' + tg + ' (sớm ' + mtDays + ' ngày so với baseline) cần rút ngắn ' + n.gap + ' ngày so với dự báo hiện tại, tức tăng tốc khoảng ' + fN(n.speed * 100, 0) + '% cho phần việc còn lại' + (n.ck ? ', chu kỳ sàn điển hình giảm từ ' + fN(r.ck_db_tb) + ' xuống khoảng ' + fN(n.ck) + ' ngày/sàn' : '') + '.'; }
  el.textContent = t; el.style.background = 'color-mix(in srgb, ' + c + ' 12%, transparent)'; el.style.borderLeft = '3px solid ' + c;
});
dash.draw('mt-kpis', (el) => {
  el.replaceChildren(); const r = mtRow(mtScope); if (!r) return; const n = mtNeed(r, mtDays), B = 'var(--color-bad)', G = 'var(--color-ok)';
  kpi(el, 'Mốc baseline', fD(r.bl_ket_thuc)); kpi(el, 'Mốc mục tiêu', fD(ISO(n.target))); kpi(el, 'Dự báo hiện tại', fD(r.tt_ket_thuc), n.gap > 0 ? B : G);
  kpi(el, n.gap > 0 ? 'Cần rút ngắn (ngày)' : 'Dư so với mục tiêu (ngày)', String(Math.abs(n.gap)), n.gap > 0 ? B : G);
  kpi(el, 'Ngày còn lại theo dự báo', String(r.ngay_con_lai)); kpi(el, 'Ngày còn lại đến mục tiêu', n.avail > 0 ? String(n.avail) : 'Đã qua');
  kpi(el, 'Tăng tốc cần thiết', n.speed == null ? (n.gap <= 0 ? 'Không cần' : '—') : fN(n.speed * 100, 0) + '%', n.speed > 0 ? B : G);
  kpi(el, 'Công tác chưa xong', String(r.so_cv_con_lai));
  if (r.so_san_con_lai) { kpi(el, 'Sàn phần thân chưa xong', String(r.so_san_con_lai)); kpi(el, 'Chu kỳ sàn dự báo (ngày)', fN(r.ck_db_tb)); kpi(el, 'Chu kỳ sàn cần đạt (ngày)', n.ck == null ? (n.gap <= 0 ? 'Giữ nguyên' : '—') : fN(n.ck), n.ck != null ? B : G); if (n.perSan != null) kpi(el, 'Rút trung bình mỗi sàn (ngày)', fN(n.perSan), B); }
});

/* ================= nhìn trước ================= */
const laRows = () => { const g = dash.data('hang_muc_tinh'); if (g.status !== 'ok') return null; const end = todayVN() + laDays * DAY;
  return g.data.filter((r) => (r.pct_tt == null || r.pct_tt < 100) && Math.min(...[r.bl_bat_dau, r.tt_bat_dau].filter(Boolean).map(P)) <= end).sort((a, b) => P(a.tt_bat_dau) - P(b.tt_bat_dau)); };
const vMoc = (r, today) => {
  const bs = P(r.bl_bat_dau), bf = P(r.bl_ket_thuc);
  if (bs == null || bf == null) return { t: 'Hoàn thành trước ' + fD(r.tt_ket_thuc) + ' (dự báo)', c: null };
  if (!r.pct_tt) return bs > today ? { t: 'Khởi công trước ' + fD(r.bl_bat_dau), c: P(r.tt_bat_dau) > bs ? 'var(--color-warn)' : null } : { t: 'Khởi công ngay – đã quá mốc BL ' + fD(r.bl_bat_dau), c: 'var(--color-bad)' };
  return bf > today ? { t: 'Hoàn thành trước ' + fD(r.bl_ket_thuc), c: P(r.tt_ket_thuc) > bf ? 'var(--color-warn)' : null } : { t: 'Hoàn thành ngay – đã quá mốc BL ' + fD(r.bl_ket_thuc), c: 'var(--color-bad)' };
};
dash.draw('la-kpis', (el) => {
  el.replaceChildren(); const rows = laRows(); if (!rows) return; const end = todayVN() + laDays * DAY;
  const tre = rows.filter((r) => r.tre_ngay > 0).length, vuot = rows.filter((r) => r.tre_ngay < 0).length;
  kpi(el, 'Công tác trong ' + laDays + ' ngày tới', rows.length); kpi(el, 'Cần khởi công', rows.filter((r) => !r.pct_tt).length); kpi(el, 'Cần hoàn thành', rows.filter((r) => P(r.tt_ket_thuc) <= end).length);
  kpi(el, 'Dự báo trễ so với BL', tre, tre ? 'var(--color-bad)' : 'var(--color-ok)'); kpi(el, 'Dự báo vượt so với BL', vuot, vuot ? 'var(--color-ok)' : null);
});
dash.draw('la-tbody', (tb) => {
  tb.replaceChildren(); const rows = laRows(); if (!rows) return; const today = todayVN();
  if (!rows.length) { const c = tb.insertRow().insertCell(); c.colSpan = 9; c.className = 'l'; c.textContent = 'Không có công tác nào trong ' + laDays + ' ngày tới.'; return; }
  rows.forEach((r) => {
    const tr = tb.insertRow(), td = (t, cls) => { const c = tr.insertCell(); if (cls) c.className = cls; c.textContent = t; return c; };
    td(r.hang_muc, 'l'); td(r.phan);
    pill(tr.insertCell(), r.tinh_trang, /chậm|trễ/i.test(r.tinh_trang) ? 'var(--color-bad)' : /Hoàn thành|Đúng/.test(r.tinh_trang) ? 'var(--color-ok)' : 'var(--color-fg-muted)');
    td(fD(r.bl_bat_dau)); td(fD(r.tt_bat_dau)); td(fD(r.bl_ket_thuc)); td(fD(r.tt_ket_thuc));
    const c = td(r.tre_ngay == null ? '—' : (r.tre_ngay > 0 ? '+' : '') + r.tre_ngay); if (r.tre_ngay) c.style.color = r.tre_ngay > 0 ? 'var(--color-bad)' : 'var(--color-ok)';
    const m = vMoc(r, today), mc = td(m.t, 'l'); if (m.c) { mc.style.color = m.c; mc.style.fontWeight = '600'; }
  });
});
dash.draw('la-gantt', (box) => {
  box.replaceChildren(); const rows = laRows() || [];
  if (!rows.length) { box.textContent = 'Không có công tác nào trong ' + laDays + ' ngày tới.'; return; }
  const today = todayVN(), lo = today - 7 * DAY, hi = today + (laDays + 1) * DAY, W = box.clientWidth || 700, rowH = 30, mt = 22, mr = 8;
  const short = (s) => String(s).replace(/^Thi công\s+/i, '');
  const svg = d3.select(box).append('svg').attr('width', '100%');
  const meas = svg.append('text').style('font-size', '12px').style('opacity', 0);
  const lw = Math.min(W * 0.42, Math.max(...rows.map((r) => { meas.text(short(r.hang_muc)); return meas.node().getComputedTextLength() || 150; })) + 12); meas.remove();
  const H = mt + rows.length * rowH + 4; svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const x = d3.scaleUtc().domain([lo, hi]).range([lw, W - mr]);
  x.ticks(Math.max(2, Math.min(12, Math.floor((W - lw - mr) / 56)))).forEach((t) => { svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', mt - 4).attr('y2', H).style('stroke', 'var(--cds-chart-grid)'); svg.append('text').attr('x', Math.min(Math.max(x(t), lw + 14), W - 18)).attr('y', 12).attr('text-anchor', 'middle').text(d3.utcFormat('%d/%m')(t)); });
  const tip = newTip(box), clip = (s, e) => { const a = Math.max(lw, x(s)), b = Math.min(W - mr, x(e + DAY)); return b > a ? [a, b] : null; };
  rows.forEach((r, i) => {
    const y0 = mt + i * rowH;
    if (i % 2) svg.append('rect').attr('x', 0).attr('y', y0).attr('width', W).attr('height', rowH).style('fill', 'rgba(0,0,0,.025)');
    const lab = svg.append('text').attr('y', y0 + 19).style('fill', 'var(--color-fg)').style('font-size', '12px').text(short(r.hang_muc));
    if ((lab.node().getComputedTextLength() || 0) > lw - 8) { let s = short(r.hang_muc); while (s.length > 4 && lab.node().getComputedTextLength() > lw - 8) { s = s.slice(0, -2); lab.text(s + '…'); } }
    if (r.bl_bat_dau && r.bl_ket_thuc) { const c = clip(P(r.bl_bat_dau), P(r.bl_ket_thuc)); if (c) svg.append('rect').attr('x', c[0]).attr('y', y0 + 6).attr('width', c[1] - c[0]).attr('height', 5).attr('rx', 2.5).style('fill', 'var(--cds-chart-muted)'); }
    const col = r.tre_ngay == null ? 'var(--color-fg-muted)' : r.tre_ngay > 0 ? 'var(--color-bad)' : 'var(--color-ok)', c = clip(P(r.tt_bat_dau), P(r.tt_ket_thuc));
    if (c) svg.append('rect').attr('x', c[0]).attr('y', y0 + 13).attr('width', c[1] - c[0]).attr('height', 10).attr('rx', 4).style('fill', col);
    svg.append('rect').attr('x', 0).attr('y', y0).attr('width', W).attr('height', rowH).style('fill', 'transparent')
      .on('pointermove', (ev) => tipAt(box, tip, ev, [r.hang_muc, r.phan + ' · ' + r.tinh_trang, 'Baseline: ' + fD(r.bl_bat_dau) + ' → ' + fD(r.bl_ket_thuc), 'Dự báo: ' + fD(r.tt_bat_dau) + ' → ' + fD(r.tt_ket_thuc), r.tre_ngay == null ? 'Không có baseline' : r.tre_ngay > 0 ? 'Trễ ' + r.tre_ngay + ' ngày' : r.tre_ngay < 0 ? 'Vượt ' + (-r.tre_ngay) + ' ngày' : 'Đúng mốc baseline', vMoc(r, today).t])).on('pointerleave', () => { tip.hidden = true; });
  });
  svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', mt - 6).attr('y2', H).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '4 3');
});

/* ================= thống kê ================= */
dash.draw('tk-num', (el) => {
  const g = dash.data('thong_ke'); if (g.status !== 'ok') { el.textContent = '—'; return; }
  const r = g.data.find((x) => x.nhom === 'Toàn bộ kết cấu'), k = el.dataset.k, v = r ? r[k] : null;
  el.textContent = v == null ? '—' : String(v).replace('.', ',');
  el.style.color = (k === 'tre' || k === 'dang_tre') && v > 0 ? 'var(--color-bad)' : (k === 'dung' || k === 'vuot') && v > 0 ? 'var(--color-ok)' : '';
});
dash.draw('tk-month', (box) => {
  const g = dash.data('theo_thang'); box.replaceChildren(); if (bad(box, g, 'theo tháng')) return;
  const d = g.data, W = box.clientWidth || 400, H = 220, ml = 28, mr = 6, mt = 10, mb = 26;
  const x = d3.scaleBand().domain(d.map((r) => r.thang)).range([ml, W - mr]).padding(0.2), x2 = d3.scaleBand().domain(['ke_hoach', 'du_bao']).range([0, x.bandwidth()]).padding(0.08);
  const y = d3.scaleLinear().domain([0, d3.max(d, (r) => Math.max(r.ke_hoach, r.du_bao)) || 1]).nice().range([H - mb, mt]);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  y.ticks(4).forEach((t) => { svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--cds-chart-grid)'); svg.append('text').attr('x', ml - 4).attr('y', y(t) + 4).attr('text-anchor', 'end').text(t); });
  const lab = (t) => t.slice(5, 7) + '/' + t.slice(2, 4), step = Math.max(1, Math.ceil(d.length / Math.max(1, Math.floor((W - ml - mr) / 38))));
  d.forEach((r, i) => { if (i % step === 0) svg.append('text').attr('x', x(r.thang) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').text(lab(r.thang)); });
  const tip = newTip(box);
  d.forEach((r) => {
    [['ke_hoach', dash.colors[1]], ['du_bao', dash.colors[0]]].forEach(([k, c]) => { if (r[k]) svg.append('rect').attr('x', x(r.thang) + x2(k)).attr('y', y(r[k])).attr('width', x2.bandwidth()).attr('height', y(0) - y(r[k])).style('fill', c); });
    svg.append('rect').attr('x', x(r.thang)).attr('y', mt).attr('width', x.bandwidth()).attr('height', H - mt - mb).style('fill', 'transparent')
      .on('pointermove', (ev) => tipAt(box, tip, ev, ['Tháng ' + r.thang.slice(5, 7) + '/' + r.thang.slice(0, 4), 'Theo baseline: ' + r.ke_hoach + ' công tác', 'Theo thực tế/dự báo: ' + r.du_bao + ' công tác'])).on('pointerleave', () => { tip.hidden = true; });
  });
});
dash.draw('tk-delay', (box) => {
  const g = dash.data('hang_muc_tinh'); box.replaceChildren(); if (bad(box, g, 'công tác')) return;
  const list = g.data.filter((r) => r.tre_ngay).sort((a, b) => b.tre_ngay - a.tre_ngay);
  if (!list.length) { box.textContent = 'Không có công tác nào lệch so với baseline.'; return; }
  const W = box.clientWidth || 600, rowH = 20, mt = 4, H = mt + list.length * rowH + 4, short = (s) => s.replace(/^Thi công\s+/i, ''), nm = (r) => short(r.hang_muc) + ' (' + (r.phan === 'Phần hầm' ? 'H' : 'T') + ')';
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const meas = svg.append('text').attr('class', 'lab').style('opacity', 0);
  const lw = Math.min(W * 0.5, Math.max(...list.map((r) => { meas.text(nm(r)); return meas.node().getComputedTextLength() || 160; })) + 10); meas.remove();
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(list, (r) => r.tre_ngay)), Math.max(0, d3.max(list, (r) => r.tre_ngay))]).range([lw, W - 34]);
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', H).style('stroke', 'var(--cds-chart-axis)');
  const tip = newTip(box);
  list.forEach((r, i) => {
    const yy = mt + i * rowH, x0 = Math.min(x(0), x(r.tre_ngay)), w = Math.max(2, Math.abs(x(r.tre_ngay) - x(0)));
    svg.append('text').attr('class', 'lab').attr('x', lw - 8).attr('y', yy + 13).attr('text-anchor', 'end').text(nm(r));
    svg.append('rect').attr('x', x0).attr('y', yy + 3).attr('width', w).attr('height', rowH - 6).attr('rx', 2).style('fill', r.tre_ngay > 0 ? 'var(--color-bad)' : dash.colors[0]);
    svg.append('text').attr('x', r.tre_ngay > 0 ? x0 + w + 4 : x0 - 4).attr('y', yy + 13).attr('text-anchor', r.tre_ngay > 0 ? 'start' : 'end').text((r.tre_ngay > 0 ? '+' : '−') + Math.abs(r.tre_ngay));
    svg.append('rect').attr('y', yy).attr('width', W).attr('height', rowH).style('fill', 'transparent')
      .on('pointermove', (ev) => tipAt(box, tip, ev, [r.hang_muc, r.phan + ' · ' + r.tinh_trang, 'Baseline kết thúc: ' + fD(r.bl_ket_thuc), 'Dự báo kết thúc: ' + fD(r.tt_ket_thuc), (r.tre_ngay > 0 ? 'Trễ ' : 'Vượt ') + Math.abs(r.tre_ngay) + ' ngày'])).on('pointerleave', () => { tip.hidden = true; });
  });
});
dash.draw('var-pct', (box) => {
  const g = dash.data('chenh_cv'), gn = dash.data('nhom'); box.replaceChildren(); if (g.status !== 'ok') return;
  const grp = gn.status === 'ok' ? ['Toàn bộ kết cấu', 'Phần hầm', 'Phần thân'].map((n) => gn.data.find((r) => r.nhom === n)).filter(Boolean).map((r) => ({ ten: r.nhom, v: r.chenh, kh: r.pct_kh, tt: r.pct_tt, nhom: true })) : [];
  const list = grp.concat(g.data.map((r) => ({ ten: r.hang_muc.replace(/^Thi công\s+/i, '') + ' (' + (r.phan === 'Phần hầm' ? 'H' : 'T') + ')', full: r.hang_muc, v: r.chenh_pct, kh: r.pct_kh, tt: r.pct_tt })));
  if (!list.length) { box.textContent = 'Không có công tác nào lệch so với kế hoạch.'; return; }
  const W = box.clientWidth || 600, rowH = 22, gap = grp.length && g.data.length ? 10 : 0, mt = 4, H = mt + list.length * rowH + gap + 4;
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const meas = svg.append('text').style('font-size', '12px').style('opacity', 0);
  const lw = Math.min(W * 0.45, Math.max(...list.map((r) => { meas.text(r.ten); return meas.node().getComputedTextLength() || 150; })) + 10); meas.remove();
  const x = d3.scaleLinear().domain([Math.min(-10, d3.min(list, (r) => r.v)), Math.max(10, d3.max(list, (r) => r.v))]).range([lw, W - 44]), tip = newTip(box);
  list.forEach((r, i) => {
    const yy = mt + i * rowH + (i >= grp.length ? gap : 0), x0 = Math.min(x(0), x(r.v)), w = Math.max(2, Math.abs(x(r.v) - x(0))), c = r.v < 0 ? 'var(--color-bad)' : r.v > 0 ? 'var(--color-ok)' : 'var(--cds-chart-muted)';
    svg.append('text').attr('x', lw - 8).attr('y', yy + 14).attr('text-anchor', 'end').style('fill', 'var(--color-fg)').style('font-size', '12px').style('font-weight', r.nhom ? 600 : 400).text(r.ten);
    svg.append('rect').attr('x', x0).attr('y', yy + 4).attr('width', w).attr('height', rowH - 8).attr('rx', 2).style('fill', c).style('opacity', r.nhom ? 1 : 0.85);
    svg.append('text').attr('x', r.v < 0 ? x(0) + 4 : x0 + w + 4).attr('y', yy + 14).style('fill', c).text((r.v > 0 ? '+' : r.v < 0 ? '−' : '') + fN(Math.abs(r.v)) + '%');
    svg.append('rect').attr('y', yy).attr('width', W).attr('height', rowH).style('fill', 'transparent')
      .on('pointermove', (ev) => tipAt(box, tip, ev, [r.full || r.ten, 'Kế hoạch: ' + fN(r.kh) + '%', 'Thực tế: ' + fN(r.tt) + '%', 'Chênh: ' + (r.v > 0 ? '+' : r.v < 0 ? '−' : '') + fN(Math.abs(r.v)) + '%'])).on('pointerleave', () => { tip.hidden = true; });
  });
  if (gap) svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', mt + grp.length * rowH + gap / 2).attr('y2', mt + grp.length * rowH + gap / 2).style('stroke', 'var(--cds-chart-grid)');
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', H).style('stroke', 'var(--cds-chart-axis)');
});
dash.draw('tk-tbody', (tb) => {
  const g = dash.data('hang_muc_tinh'); tb.replaceChildren(); if (g.status !== 'ok') return;
  const list = g.data.filter((r) => r.tre_ngay > 0 && r.pct_tt < 100).sort((a, b) => b.tre_ngay - a.tre_ngay || (a.tt_ket_thuc < b.tt_ket_thuc ? -1 : 1));
  if (!list.length) { const c = tb.insertRow().insertCell(); c.colSpan = 8; c.className = 'l'; c.textContent = 'Không có công tác nào đang trễ.'; return; }
  list.forEach((r) => {
    const tr = tb.insertRow(), td = (t, cls) => { const c = tr.insertCell(); if (cls) c.className = cls; c.textContent = t; return c; };
    td(r.hang_muc, 'l'); td(r.phan); pill(tr.insertCell(), r.tinh_trang, ST_COLOR[r.tinh_trang] || 'var(--color-fg-muted)');
    td(fD(r.bl_ket_thuc)); td(fD(r.tt_ket_thuc)); td('+' + r.tre_ngay).style.color = 'var(--color-bad)'; td(fP(r.pct_kh)); td(fP(r.pct_tt));
  });
});

/* ================= phân bổ công việc theo tuần ================= */
dash.draw('tai-tuan', (box) => {
  const g = dash.data('tai_tuan'); box.replaceChildren(); if (bad(box, g, 'phân bổ công việc')) return;
  const d = g.data.map((r) => Object.assign({}, r, { t: P(r.tuan) })), today = todayVN(), W = box.clientWidth || 700, H = 260, ml = 30, mr = 10, mt = 14, mb = 28;
  const x = d3.scaleUtc().domain([d[0].t, d[d.length - 1].t + 7 * DAY]).range([ml, W - mr]), bw = Math.max(1, x(d[0].t + 7 * DAY) - x(d[0].t) - 1);
  const y = d3.scaleLinear().domain([0, d3.max(d, (r) => Math.max(r.tong_du_bao, r.ke_hoach)) || 1]).nice().range([H - mb, mt]);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  y.ticks(5).forEach((t) => { svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--cds-chart-grid)'); svg.append('text').attr('x', ml - 4).attr('y', y(t) + 4).attr('text-anchor', 'end').text(t); });
  svg.append('g').attr('transform', `translate(0,${H - mb})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.min(10, Math.floor((W - ml - mr) / 70)))).tickFormat(fmtTick).tickSizeOuter(0)).call(axisStyle);
  d.forEach((r) => {
    if (r.ham) svg.append('rect').attr('x', x(r.t)).attr('y', y(r.ham)).attr('width', bw).attr('height', y(0) - y(r.ham)).style('fill', dash.colors[2]);
    if (r.than) svg.append('rect').attr('x', x(r.t)).attr('y', y(r.ham + r.than)).attr('width', bw).attr('height', y(r.ham) - y(r.ham + r.than)).style('fill', dash.colors[3]);
  });
  svg.append('path').datum(d).attr('d', d3.line().curve(d3.curveStepAfter).x((r) => x(r.t)).y((r) => y(r.ke_hoach))).style('fill', 'none').style('stroke', dash.colors[1]).style('stroke-width', 2).style('stroke-dasharray', '5 3');
  const dom = x.domain();
  if (today >= dom[0] && today <= dom[1]) {
    svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '4 3');
    const lb = svg.append('text').attr('y', mt + 10).text('Hôm nay').style('fill', 'var(--color-bad)'), lw = lb.node().getComputedTextLength() || 50; lb.attr('x', x(today) + 6 + lw > W - mr ? x(today) - 6 - lw : x(today) + 6);
  }
  const tip = newTip(box), bis = d3.bisector((r) => r.t).left;
  svg.append('rect').attr('x', ml).attr('y', mt).attr('width', W - ml - mr).attr('height', H - mt - mb).style('fill', 'transparent')
    .on('pointermove', (ev) => { const [px] = d3.pointer(ev, svg.node()), i = Math.max(0, bis(d, +x.invert(px)) - 1), r = d[Math.min(i, d.length - 1)];
      tipAt(box, tip, ev, ['Tuần từ ' + fD(r.tuan), 'Phần hầm: ' + r.ham + ' công tác', 'Phần thân: ' + r.than + ' công tác', 'Tổng thực tế/dự báo: ' + r.tong_du_bao, 'Tổng theo baseline: ' + r.ke_hoach]); })
    .on('pointerleave', () => { tip.hidden = true; });
});

/* ================= Gantt + bảng từng phần ================= */
const STS = Object.keys(ST_COLOR);
dash.draw('legend-tt', (el) => {
  const g = dash.data('hang_muc_tinh'); el.replaceChildren(); if (g.status !== 'ok') return;
  const have = new Set(g.data.filter((r) => r.phan === nhomOf(el)).map((r) => r.tinh_trang));
  const mk = (lab, bg) => { const s = document.createElement('span'), i = document.createElement('i'); i.style.background = bg; s.append(i, document.createTextNode(lab)); el.appendChild(s); };
  mk('Baseline', 'var(--cds-chart-muted)'); STS.filter((s) => have.has(s)).forEach((s) => mk(s, ST_COLOR[s]));
});
dash.draw('gantt', (box) => {
  const g = dash.data('hang_muc_tinh'); box.replaceChildren(); if (bad(box, g, 'hạng mục')) return;
  const list = g.data.filter((r) => r.phan === nhomOf(box)); if (!list.length) { box.textContent = 'Không có hạng mục.'; return; }
  const today = todayVN(), all = list.flatMap((r) => [r.bl_bat_dau, r.bl_ket_thuc, r.tt_bat_dau, r.tt_ket_thuc]).filter(Boolean).map(P);
  const lo = Math.min(...all, today) - 3 * DAY, hi = Math.max(...all, today) + 4 * DAY, W = box.clientWidth || 700, rowH = 34, mt = 22, mr = 12, ml = 4, H = mt + list.length * rowH + 4;
  const x = d3.scaleUtc().domain([lo, hi]).range([ml, W - mr]), svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  x.ticks(Math.max(2, Math.min(12, Math.floor((W - ml - mr) / 64)))).forEach((t) => { svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', mt - 4).attr('y2', H).style('stroke', 'var(--cds-chart-grid)'); svg.append('text').attr('x', Math.min(Math.max(x(t), 18), W - 22)).attr('y', 12).attr('text-anchor', 'middle').text(fmtTick(t)); });
  const tip = newTip(box);
  list.forEach((r, i) => {
    const gg = svg.append('g').attr('transform', `translate(0,${mt + i * rowH})`);
    gg.append('text').attr('class', 'lab').attr('x', ml).attr('y', 11).text(r.hang_muc);
    if (r.bl_bat_dau && r.bl_ket_thuc) gg.append('rect').attr('x', x(P(r.bl_bat_dau))).attr('y', 16).attr('width', Math.max(2, x(P(r.bl_ket_thuc) + DAY) - x(P(r.bl_bat_dau)))).attr('height', 5).attr('rx', 2.5).style('fill', 'var(--cds-chart-muted)');
    const ax = x(P(r.tt_bat_dau)), aw = Math.max(2, x(P(r.tt_ket_thuc) + DAY) - ax);
    gg.append('rect').attr('x', ax).attr('y', 23).attr('width', aw).attr('height', 8).attr('rx', 4).style('fill', ST_COLOR[r.tinh_trang] || 'var(--color-fg-muted)');
    if (r.tre_ngay) { const t = gg.append('text').attr('y', 31).text((r.tre_ngay > 0 ? '+' : '−') + Math.abs(r.tre_ngay) + 'n').style('fill', r.tre_ngay > 0 ? 'var(--color-bad)' : 'var(--color-ok)'), tw = t.node().getComputedTextLength() || 24; t.attr('x', ax + aw + 4 + tw > W - mr ? ax - 4 - tw : ax + aw + 4); }
    gg.append('rect').attr('width', W).attr('height', rowH).style('fill', 'transparent')
      .on('pointermove', (ev) => tipAt(box, tip, ev, [r.hang_muc, r.tinh_trang, 'Baseline: ' + fD(r.bl_bat_dau) + ' → ' + fD(r.bl_ket_thuc), 'TT/dự báo: ' + fD(r.tt_bat_dau) + ' → ' + fD(r.tt_ket_thuc), r.tre_ngay == null ? 'Không có baseline' : r.tre_ngay > 0 ? 'Trễ ' + r.tre_ngay + ' ngày' : r.tre_ngay < 0 ? 'Sớm ' + (-r.tre_ngay) + ' ngày' : 'Đúng kế hoạch', '% KH ' + fP(r.pct_kh) + ' · % TT ' + fP(r.pct_tt)])).on('pointerleave', () => { tip.hidden = true; });
  });
  if (today >= lo && today <= hi) svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', mt - 6).attr('y2', H).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '4 3');
});
dash.draw('tbody', (tb) => {
  const g = dash.data('hang_muc_tinh'); tb.replaceChildren(); if (g.status !== 'ok') return;
  g.data.filter((r) => r.phan === nhomOf(tb)).forEach((r) => {
    const tr = tb.insertRow(), td = (t, cls) => { const c = tr.insertCell(); if (cls) c.className = cls; c.textContent = t; return c; };
    td(r.hang_muc, 'l'); pill(tr.insertCell(), r.tinh_trang, ST_COLOR[r.tinh_trang] || 'var(--color-fg-muted)');
    td(fD(r.bl_bat_dau)); td(fD(r.bl_ket_thuc)); td(fD(r.tt_bat_dau)); td(fD(r.tt_ket_thuc));
    const c = td(r.tre_ngay == null ? '—' : (r.tre_ngay > 0 ? '+' : '') + r.tre_ngay); if (r.tre_ngay) c.style.color = r.tre_ngay > 0 ? 'var(--color-bad)' : 'var(--color-ok)';
    td(fP(r.pct_kh)); td(fP(r.pct_tt));
  });
});
