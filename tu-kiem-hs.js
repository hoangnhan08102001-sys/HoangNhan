/* Tự kiểm tra hồ sơ trước khi gửi Chủ đầu tư – bộ quy tắc lấy từ các lỗi CĐT/PMU đã trả ở báo cáo thẩm định
   HSTT đợt 9 (HĐ 411/2025/HĐ/OCC-SOL). Đọc dữ liệu: Hồ sơ công việc (hscl), Theo dõi đổ bê tông (pours),
   Hồ sơ vật liệu đầu vào (vl). Không ghi gì vào các bộ đó. */
(function (G) {
  const MUC = { 3: 'Nghiêm trọng', 2: 'Trung bình', 1: 'Nhẹ', 0: 'Lưu ý' };
  const CODE = /\/(THEP|VK|DBT)\/(\d+[A-Z]?)\s*$/i;
  const TOA = /DV0?2\.?0?([13])/i;
  const ipcNo = (s) => { const m = /(\d+)/.exec(s || ''); return m ? +m[1] : 0; };
  const addD = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const fd = (d) => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—');
  const kindOfName = (n) => { n = (n || '').toLowerCase(); if (/đổ\s*bê\s*tông|đổ\s*bt\b/.test(n)) return 'DBT'; if (/cốt\s*thép|\bthép\b/.test(n)) return 'THEP'; if (/ván\s*khuôn|cốp\s*pha|coffa/.test(n)) return 'VK'; return ''; };
  const toaOfCode = (m) => { const t = TOA.exec(m || ''); return t ? 'DV02.' + t[1] : ''; };
  const parse = (m) => { const c = CODE.exec((m || '').trim()); return c ? { k: c[1].toUpperCase(), n: c[2] } : null; };
  const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const toks = (s) => new Set(norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').split(/[^a-z0-9]+/).filter((w) => w.length > 1));
  const same = (a, b) => { const A = toks(a), B = toks(b); if (!A.size || !B.size) return true; let i = 0; A.forEach((w) => { if (B.has(w)) i++; }); return i / (A.size + B.size - i) >= 0.6; };
  const groups = (names) => { const g = []; for (const n of names) { if (!g.some((x) => same(x, n))) g.push(n); } return g; };

  /* opt: {ipcs:[...], toa:'', from:'YYYY-MM-DD', to, hd (ngày ký HĐ), dn (ngày đề nghị TT)} */
  function run(D, opt) {
    const F = [], add = (r, lv, x, txt, fix, extra) => F.push(Object.assign({ r, lv, muc: MUC[lv], id: x && x.id, txt, fix, hs: x || null }, extra || {}));
    const all = (D.hscl || []).filter((x) => x.loai !== 'hc');
    const inT = (x) => !opt.toa || x.toa === opt.toa || (!x.toa && x.loai === 'vl');
    const S = all.filter((x) => opt.ipcs.includes(x.ipc) && inT(x));
    const CV = S.filter((x) => x.loai === 'cv');
    const early = [];
    const yrs = new Set([+(opt.from || '').slice(0, 4), +(opt.to || '').slice(0, 4)].filter(Boolean));

    /* ---- 1. từng biên bản ---- */
    for (const x of CV) {
      const c = parse(x.bbM), cy = parse(x.ycM), kn = kindOfName(x.name);
      if (!x.bbM) add('R01', 3, x, 'Chưa có mã BBNT', 'Ghi số BBNT; không có BBNT thì không đưa khối lượng vào bảng thanh toán');
      if (!x.bbD) add('R01', 3, x, 'Chưa có ngày BBNT', 'Ghi ngày nghiệm thu đúng ngày trên biên bản đã ký');
      if (!x.ycM || !x.ycD) add('R01', 2, x, 'Thiếu ' + [!x.ycM && 'mã', !x.ycD && 'ngày'].filter(Boolean).join(' và ') + ' phiếu yêu cầu nghiệm thu', 'Bổ sung phiếu YCNT (BM-SG/QTN1009) gửi trước giờ nghiệm thu');
      if (x.bbM && /YCNT/i.test(x.bbM)) add('R01', 2, x, 'Ô mã BBNT đang ghi mã phiếu yêu cầu', 'Sửa thành số BBNT');
      if (x.ycD && x.bbD && x.ycD > x.bbD) add('R08', 3, x, 'Phiếu YC ngày ' + fd(x.ycD) + ' sau ngày BBNT ' + fd(x.bbD), 'Phiếu YCNT phải lập trước buổi nghiệm thu – kiểm tra lại ngày');
      if (c && cy && (c.k !== cy.k || c.n !== cy.n)) add('R02', 2, x, 'Mã phiếu YC (' + cy.k + '/' + cy.n + ') khác mã BBNT (' + c.k + '/' + c.n + ')', 'Thống nhất một số hiệu cho cả bộ YC – BBKT – BBLM – BBNT');
      if (c && kn && c.k !== kn) add('R03', 2, x, 'Nội dung là công tác ' + ({ THEP: 'cốt thép', VK: 'ván khuôn', DBT: 'đổ bê tông' })[kn] + ' nhưng mã BBNT là ' + c.k + '/' + c.n, 'Sửa mã BBNT hoặc nội dung cho đúng loại công tác');
      const tc = toaOfCode(x.bbM);
      if (tc && x.toa && tc !== x.toa) add('R04', 2, x, 'Mã BBNT thuộc ' + tc + ' nhưng hồ sơ đang xếp vào ' + x.toa, 'Đưa về đúng bộ hồ sơ của tòa');
      if (x.toa === 'DV02.1' && /\bB3\b/i.test(x.name || '')) add('R13', 1, x, 'Hồ sơ DV02.1 ghi tầng B3 (DV02.1 không có hầm B3)', 'Kiểm tra có kẹp nhầm hồ sơ/KQ thí nghiệm của DV02.3 không');
      if (x.bbD) {
        const y = +x.bbD.slice(0, 4);
        if (opt.hd && x.bbD < opt.hd) add('R06', 3, x, 'Ngày BBNT ' + fd(x.bbD) + ' trước ngày ký hợp đồng ' + fd(opt.hd), 'Thường do gõ sai năm – đính chính ngày trên biên bản');
        else if (yrs.size && !yrs.has(y)) add('R06', 2, x, 'Ngày BBNT ' + fd(x.bbD) + ' sai năm so với kỳ thanh toán', 'Đính chính ngày trên biên bản (CĐT soi ngày trước ngày HĐ)');
        if (opt.hd && x.bbD < opt.hd) {} else if (opt.dn && x.bbD > opt.dn) add('R07', 3, x, 'Ngày BBNT ' + fd(x.bbD) + ' sau ngày đề nghị thanh toán ' + fd(opt.dn), 'Chuyển sang đợt sau');
        else if (opt.to && x.bbD > opt.to) add('R07', 2, x, 'Ngày BBNT ' + fd(x.bbD) + ' sau ngày cuối kỳ ' + fd(opt.to), 'Kiểm tra lại kỳ thanh toán của biên bản');
        else if (opt.from && x.bbD < addD(opt.from, -15)) early.push(x); else if (0) add('R07', 0, x, 'Ngày BBNT ' + fd(x.bbD) + ' trước đầu kỳ ' + fd(opt.from) + ' hơn 15 ngày', 'Kiểm tra đã thanh toán ở đợt trước chưa (tránh thanh toán trùng)');
      }
      if (x.tnS && !x.tnK) add('R15', 0, x, 'Đang chờ kết quả thí nghiệm', 'Có kết quả mới đưa vào bộ hồ sơ');
    }

    if (early.length > 5) add('R07', 0, null, early.length + ' BBNT ngày nghiệm thu trước đầu kỳ ' + fd(opt.from) + ' hơn 15 ngày (sớm nhất ' + fd(early.map((x) => x.bbD).sort()[0]) + ')', 'Kiểm tra các biên bản này chưa được thanh toán ở đợt trước');
    else early.forEach((x) => add('R07', 0, x, 'Ngày BBNT ' + fd(x.bbD) + ' trước đầu kỳ ' + fd(opt.from) + ' hơn 15 ngày', 'Kiểm tra đã thanh toán ở đợt trước chưa (tránh thanh toán trùng)'));
    /* ---- 2. trùng số hiệu (so với mọi đợt) ---- */
    const byCode = {};
    for (const x of all) if (x.loai === 'cv' && x.bbM) { const k = (x.toa || toaOfCode(x.bbM)) + '|' + x.bbM.trim().toUpperCase(); (byCode[k] = byCode[k] || []).push(x); }
    const seen = new Set(), cross = [];
    for (const x of CV) {
      if (!x.bbM) continue; const k = (x.toa || toaOfCode(x.bbM)) + '|' + x.bbM.trim().toUpperCase(), L = byCode[k] || [];
      if (L.length < 2 || seen.has(k)) continue; seen.add(k);
      const names = groups(L.map((y) => y.name)), ipcs = [...new Set(L.map((y) => y.ipc))];
      if (names.length > 1) add('R05', 3, x, 'Số BBNT ' + x.bbM + ' dùng cho ' + names.length + ' nội dung khác nhau' + (ipcs.length > 1 ? ' (ở ' + ipcs.join(', ') + ')' : ''), 'Mỗi bộ nghiệm thu một số riêng – đính chính số hiệu, hủy bản sai', { dup: L });
      else if (ipcs.some((i) => !opt.ipcs.includes(i))) cross.push([x, ipcs.filter((i) => !opt.ipcs.includes(i))]);
      else if (L.filter((y) => opt.ipcs.includes(y.ipc)).length > 1) add('R05', 1, x, 'BBNT ' + x.bbM + ' nhập ' + L.length + ' dòng giống nhau', 'Xoá dòng trùng trong danh mục', { dup: L });
    }

    if (cross.length > 5) { const by = {}; cross.forEach(([, l]) => l.forEach((i) => { by[i] = (by[i] || 0) + 1; }));
      add('R05', 1, null, cross.length + ' BBNT của đợt này đã có trong danh mục đợt trước (' + Object.entries(by).map(([i, n]) => i + ': ' + n).join(', ') + '), VD: ' + cross.slice(0, 4).map(([x]) => x.bbM.split('/').slice(-3).join('/')).join(', '), 'Lọc theo đợt trong danh mục, bỏ các biên bản đã thanh toán ở đợt trước khỏi bảng KL đợt này (tránh thanh toán trùng)'); }
    else cross.forEach(([x, l]) => add('R05', 1, x, 'BBNT ' + x.bbM + ' đã có trong danh mục ' + l.join(', '), 'Nếu khối lượng đã thanh toán ở đợt trước thì không đưa vào bảng KL đợt này (tránh thanh toán trùng)'));
    /* ---- 3. trình tự bộ nghiệm thu THEP → VK → DBT ---- */
    const sets = {};
    for (const x of all) { const c = x.loai === 'cv' && parse(x.bbM); if (!c) continue; const t = x.toa || toaOfCode(x.bbM), k = t + '|' + c.n; (sets[k] = sets[k] || {})[c.k] = (sets[k][c.k] || []).concat(x); }
    const seen9 = new Set();
    for (const x of CV) {
      const c = parse(x.bbM); if (!c || c.k !== 'DBT' || !x.bbD) continue;
      const k9 = (x.toa || toaOfCode(x.bbM)) + '|' + c.n + '|' + x.bbD; if (seen9.has(k9)) continue; seen9.add(k9);
      const st = sets[(x.toa || toaOfCode(x.bbM)) + '|' + c.n] || {};
      for (const k of ['THEP', 'VK']) {
        const L = (st[k] || []).filter((y) => y.bbD);
        if (!L.length) { if (!/lót|lot/i.test(x.name || '')) add('R09', 2, x, 'Bộ ' + c.n + ': có BBNT đổ bê tông nhưng không có BBNT ' + (k === 'THEP' ? 'cốt thép' : 'ván khuôn') + ' số ' + c.n, 'Bổ sung biên bản ' + k + '/' + c.n + ' hoặc ghi đúng số bộ'); continue; }
        const late = L.filter((y) => y.bbD > x.bbD);
        if (late.length) add('R09', 3, x, 'Đổ bê tông ' + fd(x.bbD) + ' trước ngày NT ' + (k === 'THEP' ? 'cốt thép' : 'ván khuôn') + ' ' + fd(late[0].bbD) + ' (bộ ' + c.n + ')', 'Ngày nghiệm thu phải theo đúng trình tự thi công – kiểm tra lại ngày');
      }
    }

    /* ---- 4. đối chiếu sổ theo dõi đổ bê tông ---- */
    const P = (D.pours || []).filter((p) => /^DV02\.[13]$/.test(p.zone || '') && p.date && (!opt.toa || p.zone === opt.toa) && (p.grp || 'Bê tông') !== 'BT CT Tạm');
    const dbt = CV.filter((x) => { const c = parse(x.bbM); return c && c.k === 'DBT' && x.bbD; });
    const used = new Set();
    for (const x of dbt) {
      const c = parse(x.bbM);
      let m = P.filter((p) => p.zone === x.toa && p.mahs && p.mahs.toUpperCase().includes(c.k + '/' + c.n));
      if (!m.length) m = P.filter((p) => p.zone === x.toa && (p.date === x.bbD || p.date === addD(x.bbD, -1)));
      if (!m.length && !P.some((p) => p.zone === x.toa && p.date >= addD(x.bbD, -20) && p.date <= addD(x.bbD, 20))) continue; /* sổ đổ BT chưa cập nhật giai đoạn này */
      if (!m.length) { add('R10', 3, x, 'Không có đợt đổ bê tông nào của ' + x.toa + ' ngày ' + fd(addD(x.bbD, -1)) + '–' + fd(x.bbD) + ' trong sổ theo dõi đổ BT', 'Ngày NT phải khớp nhật ký và phiếu giao bê tông (CĐT coi là dấu hiệu hợp thức hóa)'); continue; }
      m.forEach((p) => used.add(p.id));
    }
    for (const x of dbt) {
      const p = (D.pours || []).find((q) => q.zone === x.toa && (q.date === x.bbD || q.date === addD(x.bbD, -1)));
      const has = x.kq || x.tnK || (p && (p.r7 != null || p.kq7));
      if (opt.dn && addD(x.bbD, 6) <= opt.dn && !has) add('R12', 2, x, 'Chưa ghi kết quả nén R7 cho bộ đổ bê tông này (danh mục chưa có ngày/kết quả thí nghiệm)', 'Kèm KQ nén R7 vào bộ (PL02 mục 5: R7 01 viên đại diện, R28 bổ sung đợt sau); thiếu là CĐT tạm giữ khối lượng', { pour: p });
    }
    const from = opt.from || '0000', to = opt.to || opt.dn || '9999';
    for (const p of P) if (p.date >= from && p.date <= to && !used.has(p.id) && dbt.length && !/hao\s*hụt|đít\s*bơm|bù/i.test(p.name || ''))
      add('R11', 0, null, 'Đổ bê tông ' + fd(p.date) + ' – ' + (p.name || '') + ' (' + p.zone + ', ' + (p.vol || p.vlt || '?') + ' m³) chưa có BBNT đổ bê tông trong kỳ', 'Không đưa khối lượng này vào thanh toán đợt này khi chưa có BBNT (để đợt sau)', { pour: p });

    /* ---- 5. vật liệu đầu vào ---- */
    const vlHs = S.filter((x) => x.loai === 'vl');
    const VL = (D.vl || []).filter((v) => /^DV02/.test(v.zone || '') && (!opt.toa || v.zone === opt.toa));
    const vlIn = VL.filter((v) => { const d = v.ntD || v.ycD; return d && d <= to && d >= addD(from, -60); });
    const need = (re, lbl, kk) => { if (!CV.some((x) => { const c = parse(x.bbM); return c && kk.includes(c.k); })) return;
      const has = vlHs.some((x) => re.test((x.name || '') + ' ' + (x.bbM || ''))) || vlIn.some((v) => re.test(v.name + ' ' + v.bb));
      if (!has) add('R14', 3, null, 'Kỳ này có nghiệm thu ' + lbl + ' nhưng danh mục chưa có hồ sơ vật liệu đầu vào ' + lbl, 'Nộp đủ bộ VLĐV: phê duyệt vật liệu/cấp phối, CO/CQ có PMU ký, phiếu giao hàng, BBLM, KQ thí nghiệm, BBNT VLĐV + bảng cân đối VL nhập ↔ VL thanh toán'); };
    need(/thép|THEP/i, 'cốt thép', ['THEP']); need(/bê\s*tông|BETONG|BE ?TONG|\/BT\//i, 'bê tông', ['DBT']);
    for (const x of vlHs) {
      if (!x.bbM || !x.bbD) add('R16', 3, x, 'Hồ sơ vật liệu chưa có số/ngày BBNT vật liệu đầu vào', 'Lập BBNT VLĐV trước khi đưa vật liệu vào sử dụng');
      if (!x.kq && !x.tnK) add('R16', 3, x, 'Vật liệu ' + (x.name || '') + ' (' + (x.bbM || '') + ') chưa có kết quả thí nghiệm', 'Kèm CO/CQ, BBLM niêm phong, KQ thí nghiệm (kéo, uốn) của PTN độc lập');
    }
    for (const v of vlIn) if (!v.kqD && !v.kq) add('R16', 2, null, 'VLĐV ' + (v.name || '') + ' (' + (v.bb || 'chưa số BB') + ', NT ' + fd(v.ntD) + ') chưa có kết quả thí nghiệm', 'Bổ sung KQTN (đơn vị thí nghiệm độc lập)', { vl: v });

    F.sort((a, b) => b.lv - a.lv || a.r.localeCompare(b.r));
    return F;
  }

  /* Danh sách tự đánh dấu – các thành phần CĐT đã yêu cầu mà app không tự kiểm được */
  const CHECK = [
    ['Pháp lý (Quyển 3 – PL02)', [
      ['pl1', 'HĐ + đủ các PLHĐ đã ký (bản sao) – ghi rõ ngày ký PLHĐ mới nhất', 3],
      ['pl2', 'Công văn đề nghị thanh toán ghi đúng số tiền đề nghị', 2],
      ['pl3', 'BPTC, kế hoạch phân giai đoạn được duyệt; sơ đồ & QĐ thành lập BCH, mẫu chữ ký cán bộ', 2],
      ['pl4', 'Thông báo khởi công, BB bàn giao mặt bằng/mốc (để kiểm prelim)', 1],
      ['pl5', 'Bảo lãnh tạm ứng còn hiệu lực đến ngày giải ngân; HĐ bảo hiểm', 2],
      ['pl6', 'Hồ sơ ATLĐ (QĐ ban ATVSLĐ, danh sách CN huấn luyện), kiểm định thiết bị (cẩu, vận thăng, bơm)', 1],
      ['pl7', 'CCHN thành viên BCH; hồ sơ năng lực PTN + QĐ công nhận (LAS-XD)', 1]]],
    ['Biên bản nghiệm thu công việc', [
      ['bb1', 'Mỗi BBNT đủ chữ ký: TVGS (CB có CCHN) + Tổng thầu OCC (Trưởng BĐH) + CHT/KTTC nhà thầu', 3],
      ['bb2', 'Mỗi bộ có đủ YC – BBKT (checklist) – BBLM – BBNT cùng một số hiệu; ảnh nghiệm thu che khuất (cốt thép)', 2],
      ['bb3', 'Bảng theo dõi YCNT (BM1011) và bảng kê cấu kiện theo trục ↔ số BBNT', 2],
      ['bb4', 'BBNT giai đoạn khi đã xong phần (móng, hầm) – BM1018', 1]]],
    ['Nhật ký thi công', [
      ['nk1', 'Nhật ký liên tục đủ ngày trong kỳ; tổng thầu OCC ký', 3],
      ['nk2', 'Ghi nội dung nghiệm thu, đổ bê tông từng ngày – khớp ngày trên BBNT', 3]]],
    ['Vật liệu đầu vào – thí nghiệm', [
      ['vl1', 'Phê duyệt mẫu/vật liệu (thép, BT B40/B50 bền sunfat, chống thấm), cấp phối BT duyệt', 3],
      ['vl2', 'CO/CQ có Trưởng PMU ký; phiếu giao bê tông', 3],
      ['vl3', 'KQ thí nghiệm VL (kéo, uốn thép); KQ nén R7 đủ cho các bộ đổ BT, R28 của đợt trước', 3],
      ['vl4', 'KQ nén mỗi phiếu chỉ 1 cấu kiện, đúng tòa (không kẹp phiếu DV02.3 vào DV02.1)', 2],
      ['vl5', 'Bảng cân đối VL nhập ↔ VL thanh toán (tấn thép, m³ BT)', 2]]],
    ['Bản vẽ – khối lượng', [
      ['kl1', 'Bản vẽ hoàn công phần KL kỳ này có dấu, chữ ký TVGS + tổng thầu; kèm file CAD (PL02 mục 7)', 3],
      ['kl2', 'Shopdrawing đã duyệt (số, ngày) cho các cấu kiện thanh toán', 2],
      ['kl3', 'Chỉ thanh toán phần đã có BBNT (tách theo zone/trục đã nghiệm thu)', 3],
      ['kl4', 'Cột "số BBNT" trong bảng KL ghi đúng biên bản của đúng cấu kiện, đúng tầng', 2],
      ['kl5', 'KL lũy kế vượt >120% HĐ đã có PLHĐ; dòng trừ mang dấu âm', 2]]],
    ['File Excel thanh toán', [
      ['xl1', 'Không còn cột/ô số liệu đợt cũ; công thức không cộng/trừ tay (+1, −1)', 1],
      ['xl2', 'Thu hồi tạm ứng, giữ lại, prelim, VAT đúng HĐ và thời kỳ thuế', 2],
      ['xl3', 'QĐ phạt, hóa đơn điện nước kèm bản sao cho các khoản khấu trừ', 1]]]
  ];

  /* Kiểm file Excel thanh toán: dẫn chiếu số BBNT + công thức cộng tay + dòng trừ mang dấu dương */
  function checkXlsx(wb, X, hscl, opt) {
    const out = [], have = {};
    for (const x of hscl) { const c = x.loai === 'cv' && parse(x.bbM); if (c) { const t = x.toa || toaOfCode(x.bbM); have[t + '|' + c.k + '/' + c.n] = x; have['*|' + c.k + '/' + c.n] = (have['*|' + c.k + '/' + c.n] || 0) + 1; } }
    const refRe = /\b(THEP|VK|DBT)\s*\/\s*(\d+[A-Z]?)\b/gi;
    let nRef = 0;
    for (const sn of wb.SheetNames) {
      if (opt && opt.skip && opt.skip.includes(sn)) continue;
      const ws = wb.Sheets[sn], t = TOA.exec(sn.replace(/DV2\.?0?1/i, 'DV02.1')); const toa = t ? 'DV02.' + t[1] : '';
      for (const a in ws) {
        if (a[0] === '!') continue; const c = ws[a];
        if (c.f && /[+\-]\s*1\s*$/.test(c.f) && !/ROW|COLUMN|MONTH|DAY|YEAR|EDATE|MATCH|INDEX|OFFSET/i.test(c.f)) out.push({ lv: 1, sh: sn, a, txt: 'Công thức cộng/trừ tay 1: =' + c.f.slice(0, 80), fix: 'Bỏ phần +1/−1, sửa đúng công thức gốc' });
        if (typeof c.v === 'string') {
          if (/^\s*trừ(\s|$)/i.test(c.v)) { const r = X.utils.decode_cell(a); for (let k = 1; k <= 12; k++) { const q = ws[X.utils.encode_cell({ r: r.r, c: r.c + k })]; if (q && typeof q.v === 'number' && q.v > 0 && q.f === undefined) { out.push({ lv: 1, sh: sn, a: X.utils.encode_cell({ r: r.r, c: r.c + k }), txt: 'Dòng "' + c.v.slice(0, 50) + '" có giá trị dương ' + q.v, fix: 'Dòng trừ phải mang dấu âm' }); break; } } }
          let m; refRe.lastIndex = 0;
          while ((m = refRe.exec(c.v))) {
            nRef++; const key = m[1].toUpperCase() + '/' + m[2];
            if (toa ? !have[toa + '|' + key] : !have['*|' + key]) out.push({ lv: 2, sh: sn, a, txt: 'Dẫn chiếu ' + key + (toa ? ' (' + toa + ')' : '') + ' không có trong danh mục hồ sơ công việc', fix: 'Sửa số BBNT trong bảng KL hoặc nhập biên bản vào danh mục' });
          }
        }
      }
    }
    return { out, nRef };
  }
  G.TKHS = { run, CHECK, MUC, checkXlsx, parse, fd };
})(window);
