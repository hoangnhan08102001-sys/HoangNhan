/* Báo cáo hình ảnh Flycam – đọc ảnh trực tiếp từ SharePoint bằng tài khoản Microsoft đang đăng nhập app
   (Microsoft Graph, quyền Delegated Files.Read.All). Ảnh KHÔNG lưu vào máy chủ app → không tốn dung lượng/băng thông Upstash.
   Cấu trúc thư mục: 03--FLYCAM / <năm> / tháng <n> / <khu> / <dd.mm.yyyy> / ảnh
   Tự cập nhật: quét lại mỗi 10 phút khi trang đang mở (và khi quay lại tab); đợt/ảnh mới có nhãn "Mới". */
(function () {
  const DEF = 'https://smartvietnam-my.sharepoint.com/:f:/g/personal/sunvt_solenc_vn/cgqFFOk6ydlMQo0tUdXL9DQXEgUDqNdMQPjJSlBGloutibVKKQ';
  const ROOTNAME = /^03--FLYCAM$/i, IMG = /\.(jpe?g|png|webp|heic|tiff?)$/i, VID = /\.(mp4|mov|avi|mkv)$/i;
  const SCOPES = ['User.Read', 'Files.Read.All'];
  const $ = (s) => document.querySelector(s), esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = { get: (k, d) => { try { const v = localStorage.getItem('fc.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('fc.' + k, JSON.stringify(v)); } catch (e) {} } };

  let LINK = DEF, CAN = false, DB = null, ALB = LS.get('alb', []), SEEN = LS.get('seen', {}), KHU = LS.get('khu', ''), CUR = null, PH = [], busy = false, lastScan = 0, FCACHE = LS.get('fcache', {});

  /* ---------- đăng nhập Microsoft (giống trang Báo cáo HST) ---------- */
  let msA = null;
  const canMe = () => !!(window.appAuth && appAuth.cfg && appAuth.cfg.client);
  async function msApp() {
    if (msA) return msA;
    if (!window.msal) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'msal-browser.min.js'; s.onload = ok; s.onerror = () => no(new Error('Không tải được thư viện đăng nhập Microsoft')); document.head.appendChild(s); });
    const c = appAuth.cfg, a = new msal.PublicClientApplication({ auth: { clientId: c.client, authority: 'https://login.microsoftonline.com/' + (c.tenant || 'organizations'), redirectUri: location.origin + '/auth.html' }, cache: { cacheLocation: 'localStorage' } });
    await a.initialize(); return (msA = a);
  }
  const clrIx = () => { for (const st of [sessionStorage, localStorage]) { try { for (const k of Object.keys(st)) if (/interaction\.status/.test(k)) st.removeItem(k); } catch (e) {} } };
  async function tok(interactive) {
    const a = await msApp(), acc = a.getAllAccounts()[0];
    if (acc) { try { return (await a.acquireTokenSilent({ scopes: SCOPES, account: acc })).accessToken; } catch (e) { if (!interactive) throw e; } }
    if (!interactive) throw new Error('need-click');
    clrIx(); return (await a.acquireTokenPopup({ scopes: SCOPES, account: acc || undefined })).accessToken;
  }
  const msErr = (e) => { const c = (e && e.errorCode) || '', m = String((e && e.message) || e); return c === 'popup_window_error' || c === 'empty_window_error' ? 'trình duyệt chặn cửa sổ đăng nhập – cho phép popup rồi bấm lại' : c === 'user_cancelled' ? 'bạn đã đóng cửa sổ xác nhận' : /AADSTS65001|AADSTS90094|consent/i.test(m) ? 'tổ chức chưa cho phép app đọc file (cần admin đồng ý quyền Files.Read.All)' : m.slice(0, 220); };
  const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
  async function g(t, path) {
    const r = await fetch(/^https:/.test(path) ? path : 'https://graph.microsoft.com/v1.0' + path, { headers: { Authorization: 'Bearer ' + t } });
    if (!r.ok) { let m = 'Graph ' + r.status; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) {} const er = new Error(r.status === 403 || r.status === 401 ? 'tài khoản của bạn không có quyền mở thư mục này (' + m + ')' : r.status === 404 ? 'không tìm thấy thư mục (link sai hoặc đã đổi tên/di chuyển)' : m); er.status = r.status; throw er; }
    return r.json();
  }
  async function kids(t, d, id, thumbs) {
    let u = '/drives/' + encodeURIComponent(d) + '/items/' + id + '/children?$top=999&$select=id,name,folder,file,size,lastModifiedDateTime,createdDateTime,webUrl,photo' + (thumbs ? '&$expand=thumbnails' : ''), out = [];
    while (u) { const j = await g(t, u); out.push(...(j.value || [])); u = j['@odata.nextLink'] || null; }
    return out;
  }

  /* ---------- tên thư mục → ngày ---------- */
  function dateOf(name, yr) {   // "17.12.2026", "17-12-26"; thư mục chỉ ghi "13.6" thì lấy năm từ thư mục năm bên trên
    let m = String(name).match(/(\d{1,2})[.\-_/](\d{1,2})[.\-_/](\d{2,4})/);
    if (!m && yr) { const k = String(name).trim().match(/^(?:ngày\s*)?(\d{1,2})[.\-_/](\d{1,2})$/i); if (k) m = [0, k[1], k[2], String(yr)]; }
    if (!m) return '';
    let y = +m[3]; if (y < 100) y += 2000; const d = +m[1], mo = +m[2]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  const dmy = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const MB = (b) => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : (b / 1e6).toFixed(0) + ' MB';
  const ONLY = /^\s*(khu\s*)?DV\s*-?\s*0?2[.,_-]?3\b/i, isKhu = (n) => /^\s*(khu\s*)?(DV|OCC|TH|HT|CT)\s*-?\s*\d/i.test(n);
  const khuOf = (segs) => { for (let i = segs.length - 1; i >= 0; i--) if (/^(DV|OCC|TH|HT|CT|ZONE|KHU)/i.test(segs[i]) || /\d\.\d/.test(segs[i]) && !dateOf(segs[i])) return segs[i].replace(/^khu\s*/i, '').toUpperCase().replace(/\s+/g, ''); return 'Chung'; };

  /* ---------- quét thư mục (chỉ đọc lại thư mục có thay đổi) ---------- */
  async function scan(interactive) {
    if (busy) return; busy = true; setSync('run', 'Đang quét ảnh trên SharePoint…'); $('#bScan').disabled = true;
    try {
      if (!canMe()) throw new Error('App chưa bật đăng nhập Microsoft – không đọc được SharePoint');
      const t = await tok(interactive);
      const sel = '?$select=id,name,folder,webUrl,parentReference,lastModifiedDateTime';
      let it = await g(t, '/shares/u!' + b64u(LINK) + '/driveItem' + sel), drive = it.parentReference.driveId;
      /* link trỏ vào thư mục con của 03--FLYCAM (vd tháng 12/DV2.3) → thử đi lên thư mục gốc để tự thấy cả tháng/khu mới */
      let base = [], isRoot = ROOTNAME.test(it.name);
      const pp = decodeURIComponent((it.parentReference.path || '').replace(/^\/drive(s\/[^/]+)?\/root:/, ''));
      const segs = pp.split('/').filter(Boolean), ri = segs.findIndex((s) => ROOTNAME.test(s));
      if (!isRoot && ri >= 0) {   // link trỏ vào thư mục con (vd 2026/tháng 12/DV2.3) → thử đọc cả thư mục gốc 03--FLYCAM để tự thấy tháng/khu mới
        try { it = await g(t, '/drives/' + encodeURIComponent(drive) + '/root:/' + segs.slice(0, ri + 1).map(encodeURIComponent).join('/') + sel); isRoot = true; }
        catch (e) { base = segs.slice(ri + 1); }
      }
      const albums = [], seenF = {};
      const walk = async (item, anc, root, depth) => {
        if (depth > 6) return;
        const c = FCACHE[item.id];
        /* OneDrive không luôn đổi 'ngày sửa' của thư mục khi thêm thư mục/ảnh con → so thêm số mục con + dung lượng; thư mục rỗng luôn đọc lại */
        const key = item.lastModifiedDateTime + '|' + (item.cc == null ? '?' : item.cc) + '|' + (item.sz == null ? '?' : item.sz);
        const ch = c && c.leaf && c.key === key && item.cc != null && c.k.some((x) => x.i) ? c.k   // thư mục ảnh không đổi → khỏi đọc lại
          : (await kids(t, drive, item.id)).map((x) => ({ id: x.id, n: x.name, f: !!x.folder, cc: x.folder ? x.folder.childCount : null, s: x.size || 0, m: x.lastModifiedDateTime, w: x.webUrl, i: x.file ? (IMG.test(x.name) ? 1 : VID.test(x.name) ? 2 : 0) : 0, t: (x.photo && x.photo.takenDateTime) || x.createdDateTime || '' }));
        const files = ch.filter((x) => !x.f && x.i), dirs = ch.filter((x) => x.f);
        seenF[item.id] = { m: item.lastModifiedDateTime, key, k: ch, leaf: !dirs.length };
        if (files.length) {
          const yr = (anc.find((x) => /^20\d\d$/.test(x)) || ''), d = dateOf(item.name, yr) || (files.map((x) => x.t).sort().pop() || '').slice(0, 10);
          albums.push({ id: item.id, d, name: item.name, path: anc.concat(item.name).join(' / '), khu: 'DV2.3', n: files.filter((x) => x.i === 1).length, v: files.filter((x) => x.i === 2).length, size: files.reduce((a, x) => a + x.s, 0), w: item.webUrl, m: item.lastModifiedDateTime, drive });
        }
        const next = root ? [] : anc.concat(item.name);
        /* chỉ lấy khu DV02.3: bỏ qua thư mục của khu khác (DV2.1, OCC1…) để quét nhanh */
        const dirs2 = dirs.filter((x) => !(isKhu(x.n) && !ONLY.test(x.n)));
        await Promise.all(dirs2.map((x) => walk({ id: x.id, name: x.n, lastModifiedDateTime: x.m, webUrl: x.w, cc: x.cc, sz: x.s }, next, false, depth + 1)));
      };
      await walk(it, base, isRoot, 0);
      FCACHE = seenF; LS.set('fcache', FCACHE);
      const old = new Set(ALB.map((a) => a.id + '|' + a.n));
      ALB = albums.filter((a) => a.path.split(' / ').some((x) => ONLY.test(x))).sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.m.localeCompare(a.m));
      LS.set('alb', ALB); lastScan = Date.now(); LS.set('at', lastScan);
      const nNew = ALB.filter((a) => !old.has(a.id + '|' + a.n)).length;
      setSync('ok', 'Đã cập nhật lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' · tự quét lại mỗi 10 phút' + (old.size && nNew ? ' · ' + nNew + ' đợt có ảnh mới' : ''));
      msg('');
      render();
    } catch (e) {
      const need = String(e.message) === 'need-click' || (e && /interaction_required|consent_required|login_required/i.test(e.errorCode || ''));
      setSync('err', need ? 'Cần xác nhận quyền đọc SharePoint' : 'Lỗi khi quét ảnh');
      msg(need ? 'Bấm <b>“⟳ Cập nhật ảnh mới”</b> để xác nhận quyền đọc thư mục ảnh trên SharePoint bằng tài khoản Microsoft của bạn (chỉ cần 1 lần).' : 'Không đọc được thư mục ảnh: ' + esc(msErr(e)) + '. Bạn vẫn mở được ảnh trực tiếp bằng link thư mục ở trên.', !need);
      render();
    } finally { busy = false; $('#bScan').disabled = false; }
  }

  /* ---------- hiển thị ---------- */
  function setSync(c, t) { const s = $('#sync'); s.className = 'sync ' + c; s.textContent = t; }
  function msg(h, bad) { $('#msg').innerHTML = h ? '<div class="msg' + (bad ? ' bad' : '') + '">' + h + '</div>' : ''; }
  const isNew = (a) => !SEEN[a.id] || SEEN[a.id] < a.n + a.v;
  function render() {
    ALB = ALB.filter((a) => String(a.path || '').split(' / ').some((x) => ONLY.test(x)));
    const ks = ['DV2.3']; KHU = 'DV2.3'; ALB.forEach((a) => { a.khu = 'DV2.3'; }); void [...new Set(ALB.map((a) => a.khu))].sort((a, b) => (a === 'DV2.3' ? -1 : b === 'DV2.3' ? 1 : a.localeCompare(b)));
    if (!ks.includes(KHU)) KHU = ks.includes('DV2.3') ? 'DV2.3' : ks[0] || '';
    $('#tabs').innerHTML = false && ks.length > 1 ? ks.map((k) => `<button type="button" data-k="${esc(k)}" class="${k === KHU ? 'on' : ''}">Khu ${esc(k)}<span class="n">${ALB.filter((a) => a.khu === k).length}</span></button>`).join('') : '';
    const L = ALB.filter((a) => a.khu === KHU), last = L[0];
    const nImg = L.reduce((s, a) => s + a.n, 0), sz = L.reduce((s, a) => s + a.size, 0);
    const mon = last && last.d ? L.filter((a) => (a.d || '').slice(0, 7) === last.d.slice(0, 7)).length : 0;
    $('#tiles').innerHTML = [['Số đợt bay', L.length, KHU ? 'Khu ' + KHU : ''], ['Đợt mới nhất', last ? dmy(last.d) || '—' : '—', last ? last.n + ' ảnh' : ''], ['Đợt bay trong tháng', mon, last && last.d ? 'tháng ' + last.d.slice(5, 7) + '/' + last.d.slice(0, 4) : ''], ['Tổng số ảnh', nImg.toLocaleString('vi-VN'), MB(sz)]]
      .map(([b, v, s]) => `<div class="tile"><b>${b}</b><div class="v">${v}</div><small>${esc(s)}</small></div>`).join('');
    let h = '', m = '';
    for (const a of L) { const mm = a.d ? 'Tháng ' + a.d.slice(5, 7) + '/' + a.d.slice(0, 4) : 'Khác'; if (mm !== m) { h += `<div class="m">${mm}</div>`; m = mm; }
      h += `<button type="button" data-a="${esc(a.id)}" class="${CUR && CUR.id === a.id ? 'on' : ''}"><span>${esc(a.d ? dmy(a.d) : a.name)}${isNew(a) ? '<span class="new">Mới</span>' : ''}</span><small>${a.n} ảnh${a.v ? ' · ' + a.v + ' video' : ''}</small></button>`; }
    $('#dates').innerHTML = h || `<div class="empty">${ALB.length ? 'Không có đợt bay' : 'Chưa có dữ liệu – bấm “Cập nhật ảnh mới”'}</div>`;
    if (!CUR && L.length) open(L[0].id);
    else if (CUR && !L.some((a) => a.id === CUR.id)) { CUR = null; $('#grid').innerHTML = ''; $('#ttl').textContent = 'Chọn một đợt bay'; }
  }
  async function open(id) {
    const a = ALB.find((x) => x.id === id); if (!a) return; CUR = a;
    $('#ttl').textContent = 'Đợt bay ' + (a.d ? dmy(a.d) : a.name) + ' – khu ' + a.khu + ' · ' + a.n + ' ảnh';
    $('#bOpen').href = a.w; $('#bOpen').hidden = false; $('#bPrint').hidden = false;
    document.querySelectorAll('#dates button').forEach((b) => b.classList.toggle('on', b.dataset.a === id));
    const prevSeen = SEEN[a.id] ? new Set(LS.get('seenIds.' + a.id, [])) : null;
    $('#grid').innerHTML = '<div class="empty">Đang tải ảnh…</div>';
    try {
      const t = await tok(false);
      const ch = (await kids(t, a.drive, a.id, true)).filter((x) => x.file && (IMG.test(x.name) || VID.test(x.name)));
      PH = ch.map((x) => { const th = (x.thumbnails && x.thumbnails[0]) || {}; return { id: x.id, n: x.name, w: x.webUrl, s: (th.large || th.medium || {}).url || '', m: (th.medium || th.large || {}).url || '', v: VID.test(x.name), t: (x.photo && x.photo.takenDateTime) || x.createdDateTime || '' }; })
        .sort((p, q) => (p.t || '').localeCompare(q.t || '') || p.n.localeCompare(q.n, 'vi', { numeric: true }));
      if (CUR !== a) return;
      $('#grid').innerHTML = PH.length ? PH.map((p, i) => `<figure class="ph" data-i="${i}">${prevSeen && !prevSeen.has(p.id) ? '<span class="new">Mới</span>' : ''}<img loading="lazy" src="${esc(p.m)}" alt="${esc(p.n)}"><figcaption>${p.v ? '🎞 ' : ''}${esc(p.n)}</figcaption></figure>`).join('') : '<div class="empty">Thư mục không có ảnh</div>';
      SEEN[a.id] = a.n + a.v; LS.set('seen', SEEN); LS.set('seenIds.' + a.id, PH.map((p) => p.id));
      const b = document.querySelector(`#dates button[data-a="${CSS.escape(a.id)}"] .new`); if (b) b.remove();
    } catch (e) { if (CUR === a) $('#grid').innerHTML = `<div class="empty">Không tải được ảnh: ${esc(msErr(e))}. <a href="${esc(a.w)}" target="_blank" rel="noopener">Mở thư mục trên SharePoint ↗</a></div>`; }
  }
  /* ---------- xem ảnh: toàn màn hình, ảnh nét (tải bản lớn từ SharePoint), phóng to/thu nhỏ, kéo để di chuyển ---------- */
  let LI = 0, Z = { k: 1, x: 0, y: 0 }, HI = {}, lbTok = 0;
  const img = () => $('#lbI');
  function zApply() { img().style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.k})`; $('#lbZ').textContent = Math.round(Z.k * 100) + '%'; $('#lb').classList.toggle('zoomed', Z.k > 1.01); }
  function zReset() { Z = { k: 1, x: 0, y: 0 }; zApply(); }
  function zAt(k, cx, cy) {   // phóng quanh điểm (cx,cy) của khung xem
    const st = $('#lbS').getBoundingClientRect(); k = Math.min(8, Math.max(1, k));
    const px = cx - st.left - st.width / 2, py = cy - st.top - st.height / 2;
    Z.x = px - (px - Z.x) * (k / Z.k); Z.y = py - (py - Z.y) * (k / Z.k); Z.k = k; if (k === 1) { Z.x = 0; Z.y = 0; } zApply();
  }
  async function hiRes(p) {   // ảnh nét: thumbnail cỡ lớn 3200px (nhẹ hơn ảnh gốc), lỗi thì lấy ảnh gốc
    if (HI[p.id]) return HI[p.id];
    const t = await tok(false), d = encodeURIComponent(CUR.drive);
    for (const u of ['/drives/' + d + '/items/' + p.id + '/thumbnails/0/c3200x3200/content', '/drives/' + d + '/items/' + p.id + '/content']) {
      try { const r = await fetch('https://graph.microsoft.com/v1.0' + u, { headers: { Authorization: 'Bearer ' + t } }); if (r.ok) { const b = await r.blob(); if (b.size > 2000 && /^image\//.test(b.type || 'image/')) return (HI[p.id] = URL.createObjectURL(b)); } } catch (e) {}
    }
    return null;
  }
  async function lb(i) {
    LI = (i + PH.length) % PH.length; const p = PH[LI], my = ++lbTok; zReset();
    img().src = p.s || p.m; $('#lbT').textContent = (LI + 1) + '/' + PH.length + ' · ' + p.n; $('#lbO').href = p.w; $('#lbQ').textContent = 'đang tải ảnh nét…';
    if (!$('#lb').open) $('#lb').showModal();
    const u = await hiRes(p); if (my !== lbTok) return;
    if (u) { img().src = u; $('#lbQ').textContent = 'ảnh nét'; } else $('#lbQ').textContent = 'ảnh xem trước';
    const nx = PH[(LI + 1) % PH.length]; if (nx && nx !== p) hiRes(nx).catch(() => {});   // tải trước ảnh kế tiếp
  }
  function lbClose() { $('#lb').close(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  /* chuột: cuộn để phóng to; kéo để di chuyển; bấm đúp để phóng 2.5x / về vừa màn hình. Cảm ứng: chụm 2 ngón để phóng */
  (() => {
    const S = () => $('#lbS'), P = new Map(); let drag = null, pinch = null;
    document.addEventListener('wheel', (e) => { if (!$('#lb').open || !e.target.closest('#lbS')) return; e.preventDefault(); zAt(Z.k * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });
    document.addEventListener('dblclick', (e) => { if (!$('#lb').open || !e.target.closest('#lbS')) return; Z.k > 1.01 ? zReset() : zAt(2.5, e.clientX, e.clientY); });
    document.addEventListener('pointerdown', (e) => { if (!$('#lb').open || !e.target.closest('#lbS')) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); S().setPointerCapture(e.pointerId);
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: Z.k }; drag = null; } else drag = { x: e.clientX - Z.x, y: e.clientY - Z.y, moved: false }; });
    document.addEventListener('pointermove', (e) => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && P.size === 2) { const [a, b] = [...P.values()]; zAt(pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); }
      else if (drag && Z.k > 1.01) { Z.x = e.clientX - drag.x; Z.y = e.clientY - drag.y; drag.moved = true; zApply(); } });
    const up = (e) => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size < 2) pinch = null; if (!P.size) drag = null; };
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  })();
  /* in báo cáo đợt bay đang xem */
  function report() {
    if (!CUR || !PH.length) return; const a = CUR, P = PH.filter((p) => !p.v);
    $('#rp').innerHTML = `<h1>BÁO CÁO HÌNH ẢNH FLYCAM</h1><div class="sub">Dự án Sun Blanca – Khu ${esc(a.khu)} · Đợt bay ngày ${esc(a.d ? dmy(a.d) : a.name)} · ${P.length} ảnh</div><div class="g">${P.map((p, i) => `<figure><img src="${esc(p.s || p.m)}" alt=""><figcaption>Ảnh ${i + 1} – ${esc(p.n)}</figcaption></figure>`).join('')}</div><div class="ft">Nguồn: ${esc(a.path)} (SharePoint) · In lúc ${new Date().toLocaleString('vi-VN')}</div>`;
    const imgs = [...document.querySelectorAll('#rp img')]; let left = imgs.length;
    const go = () => setTimeout(() => window.print(), 200);
    if (!left) return go(); const done = () => { if (--left <= 0) go(); };
    imgs.forEach((im) => { if (im.complete) done(); else { im.onload = im.onerror = done; } });
    setTimeout(() => { if (left > 0) { left = 0; go(); } }, 15000);
  }

  /* ---------- sự kiện ---------- */
  document.addEventListener('click', (e) => {
    const k = e.target.closest('#tabs [data-k]'); if (k) { KHU = k.dataset.k; LS.set('khu', KHU); CUR = null; render(); return; }
    const d = e.target.closest('#dates [data-a]'); if (d) { open(d.dataset.a); return; }
    const f = e.target.closest('#grid .ph'); if (f) { lb(+f.dataset.i); return; }
  });
  $('#lbP').onclick = () => lb(LI - 1); $('#lbN').onclick = () => lb(LI + 1); $('#lbX').onclick = lbClose;
  $('#lbIn').onclick = () => { const r = $('#lbS').getBoundingClientRect(); zAt(Z.k * 1.5, r.left + r.width / 2, r.top + r.height / 2); };
  $('#lbOut').onclick = () => { const r = $('#lbS').getBoundingClientRect(); zAt(Z.k / 1.5, r.left + r.width / 2, r.top + r.height / 2); };
  $('#lbFit').onclick = zReset;
  $('#lbF').onclick = () => { const d = $('#lb'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (d.requestFullscreen) d.requestFullscreen().catch(() => {}); };
  $('#lb').addEventListener('close', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
  document.addEventListener('keydown', (e) => { if (!$('#lb').open) return; if (e.key === 'ArrowLeft') lb(LI - 1); if (e.key === 'ArrowRight') lb(LI + 1); if (e.key === '+' || e.key === '=') $('#lbIn').click(); if (e.key === '-') $('#lbOut').click(); if (e.key === '0') zReset(); if (e.key === 'f' || e.key === 'F') $('#lbF').click(); });
  $('#bScan').onclick = () => scan(true);
  $('#bPrint').onclick = report;
  $('#bEdit').onclick = async () => {
    const ed = $('#srcEd');
    if (ed.hidden) { ed.hidden = false; $('#srcA').hidden = true; $('#srcIn').value = LINK; $('#bEdit').textContent = 'Lưu link'; $('#srcIn').focus(); return; }
    const v = $('#srcIn').value.trim();
    if (!/^https:\/\/[^/]+\.sharepoint\.com\//i.test(v)) { alert('Link phải là thư mục trên SharePoint (https://…sharepoint.com/…)'); return; }
    ed.hidden = true; $('#srcA').hidden = false; $('#bEdit').textContent = 'Đổi link';
    if (v !== LINK) { LINK = v; showSrc(); FCACHE = {}; ALB = []; CUR = null; render(); try { if (DB) await DB.doc('cfg/flycam').set({ url: v, at: Date.now(), by: (window.appAuth && appAuth.me && appAuth.me.email) || '' }); } catch (err) { alert('Chưa lưu được link lên máy chủ: ' + (err.message || err)); } scan(true); }
  };
  function showSrc() { $('#srcA').href = LINK; $('#srcA').textContent = 'Thư mục 03--FLYCAM trên SharePoint ↗'; }

  /* ---------- khởi động ---------- */
  showSrc(); render();
  (async () => {
    try { if (window.appAuth && appAuth.ready) await Promise.race([appAuth.ready, new Promise((r) => setTimeout(r, 4000))]); } catch (e) {}
    CAN = window.appAuth && appAuth.canEdit ? appAuth.canEdit('fc') : false; $('#bEdit').hidden = !CAN;
    (async () => { try {   // link thư mục (đổi được ở nút “Đổi link”) lưu ở cfg/flycam – chạy song song, không chặn việc quét ảnh
      DB = await window.claude.use('db');
      DB.collection('cfg').onSnapshot((s) => { const d = s.docs.find((x) => x.id === 'flycam'), u = d && d.data().url; if (u && u !== LINK) { LINK = u; showSrc(); FCACHE = {}; ALB = []; CUR = null; render(); scan(false); } });
    } catch (e) {} })();
    const age = Date.now() - (LS.get('at', 0) || 0);
    if (!ALB.length || age > 5 * 60e3) scan(false); else setSync('ok', 'Đã cập nhật lúc ' + new Date(LS.get('at', 0)).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' · tự quét lại mỗi 10 phút');
    setInterval(() => { if (!document.hidden && Date.now() - lastScan > 10 * 60e3) scan(false); }, 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastScan > 10 * 60e3) scan(false); });
  })();
})();
