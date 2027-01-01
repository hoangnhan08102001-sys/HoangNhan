/* Mục QAQC › Combine thiết kế: thêm vào ô chọn QAQC của mọi trang (menu trái đọc từ ô này) */
window.__ctkOpt = function () { document.querySelectorAll('.appnav select.navsel').forEach((sel) => { if (![...sel.options].some((o) => /nghiem-thu\.html/.test(o.value)) || [...sel.options].some((o) => /combine-tk\.html/.test(o.value))) return; const o = document.createElement('option'); o.value = 'combine-tk.html'; o.textContent = 'QAQC › Combine thiết kế'; sel.appendChild(o); });
  document.querySelectorAll('.appnav select.navsel').forEach((sel) => { if (![...sel.options].some((o) => /combine-tk\.html/.test(o.value)) || [...sel.options].some((o) => /flycam\.html/.test(o.value))) return; const o = document.createElement('option'); o.value = 'flycam.html'; o.textContent = 'QAQC › Báo cáo hình ảnh Flycam'; sel.appendChild(o); }); };
/* Đăng nhập Microsoft + phân quyền cho mọi trang của app.
   Nạp ĐẦU TIÊN trong <head>. Khi Admin đã bật phân quyền:
   - người chưa đăng nhập thấy màn hình "Đăng nhập Microsoft";
   - mọi lệnh gọi /api/… tự kèm token đăng nhập (máy chủ kiểm tra quyền);
   - menu chỉ hiện các trang được xem; trang chỉ được xem có dải "Chỉ xem".
   Khi chưa bật: app chạy như cũ (mã PIN chung). */
(function () {
  if (window.appAuth) return;
  // định dạng ngày/tháng/năm cho mọi ô ngày ở mọi trang
  if (!window.__dmyDate && !document.querySelector('script[src*="dmy-date.js"]')) { const s = document.createElement('script'); s.src = 'dmy-date.js'; (document.head || document.documentElement).appendChild(s); }
  const SC = ['openid', 'profile', 'User.Read']; // chỉ xin quyền đăng nhập cơ bản – quyền đọc SharePoint xin riêng ở mục Register
  const NAMES = { reg: 'Register', hs: 'Hồ sơ công việc', vl: 'Hồ sơ vật liệu đầu vào', hsnt: 'Hồ sơ nghiệm thu công việc', hsvl: 'Hồ sơ nghiệm thu vật liệu', ctk: 'Combine thiết kế', fc: 'Báo cáo hình ảnh Flycam', tb: 'Thiết bị', hsipc: 'Theo dõi hồ sơ IPC', kh: 'Kế hoạch thí nghiệm', nt: 'Kế hoạch nghiệm thu', td: 'Tiến độ thi công', sl: 'Sản lượng thi công 3D', qs: 'Quân số nhà thầu phụ', hh: 'Báo cáo hao hụt bê tông', hht: 'Báo cáo hao hụt thép', ipc: 'Theo dõi IPC', ps: 'Phát sinh & Phụ lục hợp đồng', bill: 'Thống kê bill theo giám sát', hd: 'Hỏi đáp hợp đồng', hst: 'Báo cáo HST' };
  const ofHref = (h) => {
    const u = new URL(h, location.href), f = (u.pathname.split('/').pop() || 'index.html').toLowerCase(), hs = (u.hash || '').slice(1);
    if (f === 'index.html' || f === '') return hs.startsWith('danh-sach') ? 'reg' : hs.startsWith('tien-do') ? 'td' : 'admin';
    if (f === 'nghiem-thu.html') return 'nt';
    if (f === 'be-tong.html') return /^vl/.test(hs) ? 'vl' : /^(kh|log)/.test(hs) ? 'kh' : 'hs';
    if (f === 'sl-mat-bang.html' || f === 'sl-3d.html' || f === 'san-luong.html' || f === 'bc-nhanh.html') return 'sl';
    if (f === 'quan-so.html') return 'qs';
    if (f === 'hao-hut.html') return 'hh';
    if (f === 'hao-hut-thep.html') return 'hht';
    if (f === 'tien-do.html') return 'td';
    if (f === 'ipc.html') return 'ipc';
    if (f === 'phat-sinh.html') return 'ps';
    if (f === 'ho-so-ipc.html') return 'hsipc';
    if (f === 'ho-so-nt.html') return 'hsnt';
    if (f === 'ho-so-vl.html') return 'hsvl';
    if (f === 'combine-tk.html') return 'ctk';
    if (f === 'flycam.html') return 'fc';
    if (f === 'tu-kiem-hs.html') return 'hs';
    if (f === 'thiet-bi.html') return 'tb';
    if (f === 'bill-gs.html') return 'bill';
    if (f === 'phan-quyen.html') return 'perm';
    if (f === 'nhac-viec.html') return 'mail';
    if (f === 'cai-app.html') return 'admin';
    if (f === 'bao-cao-hst.html') return 'hst';
    return 'admin';
  };
  const page = () => ofHref(location.href);
  // xem lại dữ liệu ngày cũ (lưu theo tab trình duyệt)
  const vnToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  let asOf = null; try { asOf = sessionStorage.getItem('dv02r.asof') || null; } catch (e) {}
  if (asOf && !(/^\d{4}-\d{2}-\d{2}$/.test(asOf) && asOf < vnToday())) { asOf = null; try { sessionStorage.removeItem('dv02r.asof'); } catch (e) {} }
  const setAsOf = (d) => { try { if (d && d < vnToday()) sessionStorage.setItem('dv02r.asof', d); else sessionStorage.removeItem('dv02r.asof'); } catch (e) {} location.reload(); };
  const HIST = /^\/api\/(qc-sync|sync|nghiem-thu-sync)$/;
  const dmy = (d) => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  const S = { state: 'loading', enabled: false, cfg: {}, me: null, app: null, acc: null, tok: null, exp: 0 };
  let readyRes; const ready = new Promise((r) => { readyRes = r; });
  const of = window.fetch.bind(window);
  const isApi = (u) => { try { const x = new URL(typeof u === 'string' ? u : u.url, location.href); return x.origin === location.origin && x.pathname.startsWith('/api/') && x.pathname !== '/api/perm'; } catch (e) { return false; } };

  /* ---------- MSAL ---------- */
  let libP = null;
  const lib = () => libP || (libP = new Promise((ok, no) => { if (window.msal) return ok(window.msal); const s = document.createElement('script'); s.src = 'msal-browser.min.js'; s.onload = () => ok(window.msal); s.onerror = () => { libP = null; no(new Error('Không tải được thư viện đăng nhập Microsoft')); }; document.head.appendChild(s); }));
  async function app() {
    if (S.app) return S.app; if (!S.cfg.client) throw new Error('Chưa cài đặt đăng nhập Microsoft');
    const L = await lib();
    const a = new L.PublicClientApplication({ auth: { clientId: S.cfg.client, authority: 'https://login.microsoftonline.com/' + (S.cfg.tenant || 'organizations'), redirectUri: location.origin + '/auth.html' }, cache: { cacheLocation: 'localStorage' } });
    await a.initialize(); S.app = a; S.acc = a.getAllAccounts()[0] || null; return a;
  }
  const expOf = (t) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch (e) { return 0; } };
  async function token(force) {
    if (!force && S.tok && S.exp - Date.now() > 5 * 60e3) return S.tok;
    const a = await app(); if (!S.acc) return null;
    try {
      let r = await a.acquireTokenSilent({ scopes: SC, account: S.acc, forceRefresh: !!force });
      if (r.idToken && expOf(r.idToken) - Date.now() < 5 * 60e3) r = await a.acquireTokenSilent({ scopes: SC, account: S.acc, forceRefresh: true });
      S.tok = r.idToken || null; S.exp = S.tok ? expOf(S.tok) : 0; return S.tok;
    } catch (e) { return null; }
  }
  function clearIx() { for (const st of [sessionStorage, localStorage]) { try { for (const k of Object.keys(st)) if (/interaction\.status/.test(k)) st.removeItem(k); } catch (e) {} } }
  async function login() {
    const a = await app(); clearIx();
    const r = await a.acquireTokenPopup({ scopes: SC, prompt: 'select_account' });
    S.acc = r.account; S.tok = r.idToken; S.exp = expOf(r.idToken); return r;
  }
  async function logout() { try { const a = await app(); const acc = S.acc; S.acc = null; S.tok = null; if (acc) await a.clearCache({ account: acc }); } catch (e) {} location.reload(); }

  /* ---------- gọi máy chủ ---------- */
  window.fetch = async function (input, init) {
    if (!isApi(input)) return of(input, init);
    await ready;
    if (asOf) {
      const u = new URL(typeof input === 'string' ? input : input.url, location.href), m = String((init && init.method) || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
      if (m !== 'GET' && m !== 'HEAD') return new Response(JSON.stringify({ error: 'asof', message: 'Đang xem dữ liệu ngày ' + dmy(asOf) + ' – không sửa được. Bấm “Về hôm nay” để chỉnh sửa.' }), { status: 409, headers: { 'Content-Type': 'application/json' } });
      if (HIST.test(u.pathname)) { u.searchParams.set('asof', asOf); input = u.pathname + u.search; }
      else if (u.pathname === '/api/sp-fetch') return new Promise(() => {});
    }
    if (S.enabled) {
      const t = await token(); if (!t) return new Promise(() => {}); // chưa đăng nhập – chờ (màn hình đăng nhập đang hiện)
      init = Object.assign({}, init || {}); const h = new Headers((init.headers) || (typeof input !== 'string' && input.headers) || {}); h.set('Authorization', 'Bearer ' + t); init.headers = h;
    }
    try { const nm = JSON.parse(localStorage.getItem('dv02r.qcname') || 'null'); if (nm) { init = Object.assign({}, init || {}); const h = new Headers((init.headers) || (typeof input !== 'string' && input.headers) || {}); if (!h.has('X-App-Name')) h.set('X-App-Name', encodeURIComponent(String(nm).slice(0, 60))); init.headers = h; } } catch (e) {}
    return of(input, init);
  };
  async function getPerm(t) { const r = await of('/api/perm', { headers: t ? { Authorization: 'Bearer ' + t } : {}, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }

  /* ---------- giao diện ---------- */
  const css = document.createElement('style');
  css.textContent = '#auGate{position:fixed;inset:0;z-index:2147483000;background:#F4F6F8;display:grid;place-items:center;padding:20px;font-family:"Times New Roman",Times,serif}' +
    '#auGate .bx{background:#fff;border:1px solid #D8DEE5;border-radius:12px;max-width:440px;width:100%;padding:28px 26px;text-align:center;box-shadow:0 6px 30px #0001;color:#16263A}' +
    '#auGate img{height:76px}#auGate h2{font-size:14pt;margin:14px 0 6px}#auGate p{font-size:12pt;color:#4A5A6C;margin:6px 0 14px}' +
    '#auGate button{font:inherit;font-size:12pt;padding:9px 16px;border-radius:7px;border:1px solid #17324D;background:#17324D;color:#fff;cursor:pointer;margin:4px}#auGate button.s{background:#fff;color:#17324D}' +
    '#auGate .er{color:#b3261e;font-size:11pt;min-height:1em}' +
    '#auRo{background:#FFF1CC;color:#7A4F00;font-size:11pt;padding:5px 14px;text-align:center;border-bottom:1px solid #f0d36b}' +
    '#auHist{background:#E3ECF7;color:#1E4F8A;font-size:11pt;padding:6px 14px;text-align:center;border-bottom:1px solid #b9cde8}#auHist button{font:inherit;font-size:11pt;margin-left:10px;padding:2px 10px;border:1px solid #1E4F8A;border-radius:5px;background:#fff;color:#1E4F8A;cursor:pointer}' +
    '.appnav .auDay{display:flex;align-items:center;gap:6px}.appnav .auDay input{font-size:11pt!important;padding:2px 4px!important;min-height:0!important;border-radius:4px;border:1px solid #C9D3DF!important;background:#fff!important;color:#16263A!important;color-scheme:light;width:auto}' +
    '.appnav .auMe{margin-left:auto;display:flex;align-items:center;gap:10px;color:#cfd5df;font-size:11pt!important;white-space:nowrap;padding:0 4px}.appnav .auMe a,.appnav .auMe button{color:#cfd5df!important;background:none!important;border:0!important;font-weight:400!important;font-size:11pt!important;cursor:pointer;text-decoration:underline;padding:0!important;min-height:0}';
  (document.head || document.documentElement).appendChild(css);
  function gate(title, msg, btns) {
    const go = () => {
      let g = document.getElementById('auGate'); if (!g) { g = document.createElement('div'); g.id = 'auGate'; document.body.appendChild(g); }
      g.innerHTML = '<div class="bx"><img src="img/logo-sol-doc.png" alt="SOL E&amp;C"><h2></h2><p></p><div class="bt"></div><div class="er"></div></div>';
      g.querySelector('h2').textContent = title; g.querySelector('p').textContent = msg;
      for (const [t, f, s] of btns) { const b = document.createElement('button'); b.textContent = t; if (s) b.className = 's'; b.onclick = async () => { g.querySelector('.er').textContent = ''; try { await f(); } catch (e) { g.querySelector('.er').textContent = errMsg(e); } }; g.querySelector('.bt').appendChild(b); }
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }
  const errMsg = (e) => { const c = e && e.errorCode || ''; return c === 'popup_window_error' || c === 'empty_window_error' ? 'Trình duyệt đã chặn cửa sổ đăng nhập – cho phép cửa sổ bật lên (popup) rồi bấm lại.' : c === 'user_cancelled' ? 'Bạn đã đóng cửa sổ đăng nhập.' : (e && e.message || String(e)); };
  const canView = (p) => !S.enabled || p === 'admin' || (p === 'perm' ? !!(S.me && (S.me.owner || S.me.admin)) : p === 'mail' ? !!(S.me && (S.me.admin || S.me.owner)) : !!(S.me && (S.me.admin || (S.me.pages || {})[p])));
  const canEdit = (p) => { p = p || page(); if (asOf) return false; return !S.enabled || !!(S.me && (S.me.admin || (S.me.pages || {})[p] === 'e')); };
  function decorate() {
    if (!document.body) return document.addEventListener('DOMContentLoaded', decorate);
    // thẻ trên trang Admin: ẩn thẻ của trang không được xem
    if (S.enabled) { const hide = ['#danh-sach', '#tien-do', 'tien-do.html', 'nghiem-thu.html', 'be-tong.html#hs-all', 'be-tong.html#vl-all', 'be-tong.html#kh-all', 'sl-mat-bang.html', 'quan-so.html', 'hao-hut.html', 'hao-hut-thep.html', 'ipc.html', 'ho-so-ipc.html', 'ho-so-nt.html', 'ho-so-vl.html', 'bill-gs.html', 'combine-tk.html', 'flycam.html', 'thiet-bi.html'].filter((h) => !canView(ofHref(h)));
      if (hide.length) { const st = document.createElement('style'); st.textContent = hide.map((h) => 'a.adm-card[href^="' + h + '"]').join(',') + '{display:none!important}'; document.head.appendChild(st); } }
    // menu: ẩn trang không được xem
    try { window.__ctkOpt(); } catch (e) {}
    document.querySelectorAll('.appnav select.navsel').forEach((sel) => {
      let vis = 0; [...sel.options].forEach((o) => { if (!o.value) return; if (/hs-all/.test(o.value) && !o.dataset.alt3) o.dataset.alt3 = 'ho-so-nt.html'; if (/hs-all/.test(o.value) && !o.dataset.alt4) o.dataset.alt4 = 'ho-so-vl.html'; const ok = canView(ofHref(o.value)) || (!!o.dataset.alt && canView(ofHref(o.dataset.alt))) || (!!o.dataset.alt2 && canView(ofHref(o.dataset.alt2))) || (!!o.dataset.alt3 && canView(ofHref(o.dataset.alt3))) || (!!o.dataset.alt4 && canView(ofHref(o.dataset.alt4))); if (ok && !canView(ofHref(o.value))) { const alt = [o.dataset.alt, o.dataset.alt2, o.dataset.alt3, o.dataset.alt4].find((v) => v && canView(ofHref(v))); if (alt) { o.value = alt; o.selected = o.selected; } } o.hidden = !ok; o.disabled = !ok; if (ok) vis++; });
      sel.style.display = vis ? '' : 'none';
    });
    // ô tài khoản + link Phân quyền
    const nav = document.querySelector('.appnav .w, .appnav .wrap, nav.appnav.flat');
    if (nav && !nav.querySelector('.auMe')) {
      const d = document.createElement('span'); d.className = 'auMe';
      // chọn ngày xem lại
      if (S.state === 'ok' && page() !== 'perm' && page() !== 'mail') {
        const w = document.createElement('label'); w.className = 'auDay'; w.title = 'Xem lại dữ liệu cuối ngày đã chọn';
        const t = document.createElement('span'); t.textContent = 'Xem ngày'; const i = document.createElement('input'); i.type = 'date'; i.max = vnToday(); if (S.first) i.min = S.first; i.value = asOf || vnToday(); i.setAttribute('aria-label', 'Xem dữ liệu ngày');
        i.addEventListener('change', () => { if (/^\d{4}-\d{2}-\d{2}$/.test(i.value)) setAsOf(i.value); });
        w.append(t, i); d.appendChild(w);
      }
      if (S.enabled && S.me) { const n = document.createElement('span'); n.textContent = S.me.name || S.me.email; n.title = S.me.email; d.appendChild(n); }
      if (canView('mail')) { const a = document.createElement('a'); a.href = 'nhac-viec.html'; a.textContent = 'Nhắc việc qua mail'; d.appendChild(a); }
      if (S.me && (S.me.owner || S.me.admin)) { const a = document.createElement('a'); a.href = 'phan-quyen.html'; a.textContent = 'Phân quyền & lịch sử'; d.appendChild(a); }
      if (!S.enabled && S.cfg.client && !S.me) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Đăng nhập'; b.title = 'Đăng nhập Microsoft (tài khoản công ty)'; b.onclick = async () => { try { await login(); location.reload(); } catch (e) { b.textContent = 'Đăng nhập lỗi – thử lại'; b.title = errMsg(e); } }; d.appendChild(b); }
      if (!S.enabled && S.me) { const n = document.createElement('span'); n.textContent = S.me.name || S.me.email; n.title = S.me.email; d.appendChild(n); }
      if (S.enabled && S.me) { const b = document.createElement('button'); b.textContent = 'Đăng xuất'; b.onclick = logout; d.appendChild(b); }
      if (d.childNodes.length) nav.appendChild(d);
    }
    check();
  }
  function check() {
    const p = page();
    if (!canView(p)) {
      const first = Object.keys(NAMES).find((k) => canView(k));
      gate('Không có quyền xem trang này', 'Tài khoản ' + (S.me ? S.me.email : '') + ' chưa được cấp quyền xem “' + (NAMES[p] || 'Phân quyền') + '”. Liên hệ Admin nếu cần.',
        [['Về trang General', () => { location.href = './#tong-quan'; }], ...(first ? [['Mở ' + NAMES[first], () => { location.href = { reg: './#danh-sach', td: 'tien-do.html', nt: 'nghiem-thu.html', hs: 'be-tong.html#hs-all', vl: 'be-tong.html#vl-all', kh: 'be-tong.html#kh-all', sl: 'sl-mat-bang.html', hh: 'hao-hut.html', ipc: 'ipc.html', hd: 'ipc.html#hd-qa', hst: 'bao-cao-hst.html' }[first]; if (/^\.\/#/.test(location.href)) location.reload(); }, true]] : [])]);
      return;
    }
    const g = document.getElementById('auGate'); if (g) g.remove();
    let ro = document.getElementById('auRo');
    const show = p !== 'admin' && p !== 'perm' && p !== 'mail' && !canEdit(p);
    if (show && !ro) { ro = document.createElement('div'); ro.id = 'auRo'; const nav = document.querySelector('nav.appnav'); (nav && nav.parentNode ? nav.parentNode : document.body).insertBefore(ro, nav ? nav.nextSibling : document.body.firstChild); }
    if (asOf) {
      let h = document.getElementById('auHist');
      if (!h) { h = document.createElement('div'); h.id = 'auHist'; const nav = document.querySelector('nav.appnav'); (nav && nav.parentNode ? nav.parentNode : document.body).insertBefore(h, nav ? nav.nextSibling : document.body.firstChild);
        h.innerHTML = '<span></span><button type="button">Về hôm nay</button>'; h.querySelector('button').onclick = () => setAsOf(null); }
      h.querySelector('span').textContent = 'Đang xem dữ liệu đã lưu cuối ngày ' + dmy(asOf) + (S.first && asOf < S.first ? ' – app bắt đầu lưu lịch sử từ ' + dmy(S.first) + ', trước ngày này chưa có dữ liệu.' : ' – chỉ xem, không sửa được.');
      if (ro) ro.hidden = true; return;
    }
    if (ro) { ro.hidden = !show; ro.textContent = 'Chế độ chỉ xem – tài khoản ' + (S.me ? S.me.email : '') + ' không có quyền sửa “' + (NAMES[p] || '') + '”. Các thay đổi sẽ không được lưu.'; }
  }
  addEventListener('hashchange', () => { if (S.state === 'ok') check(); });
  async function loadFirst() { try { const C = JSON.parse(localStorage.getItem('dv02r.snapfirst') || 'null'); if (C && Date.now() - C.at < 6 * 3600e3) { S.first = C.first; S.dates = C.dates || []; const i = document.querySelector('.auDay input'); if (i && C.first) i.min = C.first; if (asOf) check(); return; } } catch (e) {}
    /* danh sách ngày có lịch sử: nhớ 6 giờ trên máy, không hỏi máy chủ mỗi lần mở trang (giảm lệnh Upstash) */
    try { const t = S.enabled ? await token() : null; const r = await of('/api/snap', { headers: Object.assign(t ? { Authorization: 'Bearer ' + t } : {}, (() => { try { const p = JSON.parse(localStorage.getItem('dv02r.pin') || 'null'); return p ? { 'X-App-Pin': String(p) } : {}; } catch (e) { return {}; } })()), cache: 'no-store' }); if (r.ok) { const j = await r.json(); S.first = j.first; S.dates = j.dates || []; try { localStorage.setItem('dv02r.snapfirst', JSON.stringify({ at: Date.now(), first: j.first, dates: S.dates })); } catch (e) {} const i = document.querySelector('.auDay input'); if (i && j.first) i.min = j.first; if (asOf) check(); } } catch (e) {} }

  /* ---------- khởi động ---------- */
  (async () => {
    try {
      let j = await getPerm(null);
      S.enabled = !!j.enabled; S.cfg = j.cfg || {};
      if (S.cfg.client) { try { await app(); if (S.acc) { const t = await token(); if (t) j = await getPerm(t); } } catch (e) {} }
      S.me = j.me || null;
      if (S.enabled && !S.me) {
        S.state = 'login'; readyRes();
        gate('Đăng nhập để dùng app', 'App QAQC & Tiến độ – Sun Blanca DV02.3 yêu cầu đăng nhập bằng tài khoản Microsoft công ty.',
          [['Đăng nhập Microsoft', async () => { await login(); location.reload(); }]]);
        return;
      }
      if (S.enabled && S.me && !S.me.admin && !Object.values(S.me.pages || {}).some(Boolean)) {
        S.state = 'noaccess'; readyRes();
        gate('Chưa được cấp quyền', 'Tài khoản ' + S.me.email + ' chưa có quyền xem trang nào. Liên hệ Admin để được cấp quyền. Nếu vừa được cấp, bấm “Thử lại”.', [['Thử lại', () => location.reload()], ['Đăng xuất / đổi tài khoản', logout, true]]);
        return;
      }
      S.state = 'ok';
    } catch (e) { S.state = 'ok'; S.enabled = false; }
    readyRes(); decorate(); loadFirst();
  })();

  window.appAuth = { asOf, setAsOf, ready, page, canView, canEdit, login, logout, token, get enabled() { return S.enabled; }, get me() { return S.me; }, get cfg() { return S.cfg; }, get state() { return S.state; }, NAMES, ofHref };
})();

/* ===== Khung trang theo Format chuẩn SOL HRM: logo trên thanh menu + thanh breadcrumb xanh ===== */
(function () {
  const LOGO_RGB = 'img/logo-sol-ngang.png';      // logo ngang chuẩn (bản màu) – nền sáng
  const LOGO_DARK = 'img/logo-sol-ngang-trang.png';                        // logo ngang âm bản – nền tối (dự phòng)
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function crumbParts() {
    const f = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (f === 'phan-quyen.html') return ['Admin', 'Phân quyền & lịch sử'];
    if (f === 'nhac-viec.html') return ['Admin', 'Nhắc việc qua mail'];
    if (f === 'cai-app.html') return ['Admin', 'Đăng nhập & cài app'];
    if (f === 'thiet-bi.html') return ['Thiết bị', { 'tien-thue': 'Lọc chi phí', 'ke-hoach': 'So với kế hoạch', 'van-hanh': 'Vận hành cẩu tháp', 'tien-do': 'Trễ và phát sinh', 'doi-chieu': 'Đối chiếu bill', 'nhap-xuat': 'Phiếu nhập xuất', 'can-xu-ly': 'Cần xử lý' }[location.hash.slice(1)] || 'Tổng quan chi phí'];
    if (f === 'bao-cao-hst.html') return ['Báo cáo HST', { dt: 'Kế hoạch doanh thu', dtac: 'Quản lý đối tác', ns: 'Kế hoạch nhân sự', dn: 'Đội nhóm thi công' }[location.hash.slice(1)] || 'Lesson Learn'];
    if (f === 'ipc.html' && /^#hd/.test(location.hash)) return ['QS', 'Hỏi đáp hợp đồng'];
    const sel = document.querySelector('.appnav .navsel.on');
    if (sel && sel.selectedIndex >= 0) { const t = sel.options[sel.selectedIndex].text; if (t.includes('›')) { const a = t.split('›').map((x) => x.trim()); if (f === 'be-tong.html') { const hh = location.hash.slice(1, 3); if (hh === 'hs') a.push('Danh mục hồ sơ công việc'); else if (hh === 'vl') a.push('Danh mục hồ sơ vật liệu đầu vào'); } if (f === 'ho-so-ipc.html') a.push('Theo dõi hồ sơ IPC'); if (f === 'ho-so-nt.html') a.push('Hồ sơ nghiệm thu công việc'); if (f === 'ho-so-vl.html') a.push('Hồ sơ nghiệm thu vật liệu'); if (f === 'tu-kiem-hs.html') a.push('Tự kiểm tra trước khi gửi CĐT'); if (f === 'sl-3d.html') a.push('Theo dõi cấu kiện 3D'); if (f === 'bc-nhanh.html') a.push('Báo cáo nhanh hiện trường'); return a; } }
    const h = (location.hash || '#tong-quan').slice(1);
    if ((f === 'index.html' || f === '') && h === 'danh-sach') return ['QAQC', 'Register'];
    if ((f === 'index.html' || f === '') && h === 'tien-do') return ['Planning', 'Tiến độ thi công'];
    return ['General'];
  }
  function paint() {
    const c = document.getElementById('solCrumb'); if (!c) return;
    c.innerHTML = '<span>⌂ Trang chủ</span>' + crumbParts().map((p, i, a) => '<span>' + (i === a.length - 1 ? '<b>' + esc(p) + '</b>' : esc(p)) + '</span>').join('');
  }
  function init() {
    const nav = document.querySelector('nav.appnav');
    if (!nav || nav.dataset.sol) return; nav.dataset.sol = '1';
    document.documentElement.classList.add('sol-kit');
    const w = nav.querySelector('.w, .wrap') || nav;
    const a = document.createElement('a'); a.href = './#tong-quan'; a.className = 'sol-logo'; a.setAttribute('aria-label', 'SOL E&C – về trang General');
    const img = document.createElement('img'); img.alt = 'SOL E&C'; img.src = LOGO_RGB;
    img.onerror = () => { img.onerror = null; img.src = LOGO_DARK; nav.classList.add('sol-dark'); };
    a.appendChild(img); w.insertBefore(a, w.firstChild);
    // nút Xuất PDF (in trang hiện tại ra PDF, khổ A4 ngang)
    const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'sol-pdf'; pb.title = 'Xuất trang đang xem ra file PDF (chọn “Lưu dưới dạng PDF” trong hộp thoại in)';
    pb.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 2h9l5 5v15H6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 13h6M9 17h6M12 9v8m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>Xuất PDF</span>';
    pb.addEventListener('click', () => {
      const parts = crumbParts(), d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('-');
      const old = document.title; document.title = 'SOL - Sun Blanca DV02.3 - ' + parts[parts.length - 1] + ' - ' + d;
      document.documentElement.classList.add('sol-printing');
      document.querySelectorAll('details').forEach((x) => { if (!x.open) { x.dataset.solOpen = '1'; } });
      const done = () => { document.title = old; document.documentElement.classList.remove('sol-printing'); removeEventListener('afterprint', done); };
      addEventListener('afterprint', done); setTimeout(() => window.print(), 60);
    });
    w.appendChild(pb);
    const c = document.createElement('div'); c.id = 'solCrumb'; c.className = 'sol-crumb'; nav.insertAdjacentElement('afterend', c);
    paint(); window.solCrumb = paint; addEventListener('hashchange', paint);
    // Thanh chuyển nhanh giữa các trang trong mục QAQC
    (function qaqcTabs() {
      const T = [['./#danh-sach', 'Register'], ['be-tong.html#hs-all', 'Danh mục hồ sơ công việc'], ['be-tong.html#vl-all', 'Danh mục hồ sơ vật liệu đầu vào'], ['ho-so-nt.html', 'Hồ sơ nghiệm thu công việc'], ['ho-so-vl.html', 'Hồ sơ nghiệm thu vật liệu'], ['ho-so-ipc.html', 'Theo dõi hồ sơ IPC'], ['tu-kiem-hs.html', 'Tự kiểm tra trước khi gửi CĐT'], ['be-tong.html#kh-all', 'Kế hoạch thí nghiệm'], ['nghiem-thu.html', 'Kế hoạch nghiệm thu'], ['combine-tk.html', 'Combine thiết kế'], ['flycam.html', 'Báo cáo hình ảnh Flycam']];
      const key = (h) => { const u = new URL(h, location.href); return (u.pathname.split('/').pop() || 'index.html').toLowerCase().replace(/^$/, 'index.html') + '#' + (u.hash || '').slice(1, 3); };
      const here = () => { const f = (location.pathname.split('/').pop() || 'index.html').toLowerCase() || 'index.html', h = (location.hash || '').slice(1); if (f === 'index.html') return h.startsWith('danh-sach') ? 'index.html#da' : ''; if (f === 'be-tong.html') return 'be-tong.html#' + (/^vl/.test(h) ? 'vl' : /^(kh|log)/.test(h) ? 'kh' : 'hs'); return f + '#'; };
      const isQ = () => T.some(([h]) => key(h) === here() || (key(h) === 'index.html#da' && here() === 'index.html#da'));
      if (!document.getElementById('qqStyle')) document.head.insertAdjacentHTML('beforeend', '<style id="qqStyle">.qq-tabs{display:flex;gap:6px;padding:8px 24px 0;background:#fff;border-bottom:1px solid #D8DEE5;overflow-x:auto;position:relative;z-index:2}.qq-tabs[hidden]{display:none}.qq-tabs a{flex:none;padding:9px 16px;border-radius:8px 8px 0 0;color:#4A5A6C;font-weight:600;font-size:14px;text-decoration:none;white-space:nowrap;border:1px solid transparent;border-bottom:0;margin-bottom:-1px}.qq-tabs a:hover{background:#F0F5FE;color:#1E5FB8}.qq-tabs a.sel{background:#F5F7FB;color:#1B3A6B;border-color:#D8DEE5;box-shadow:inset 0 3px 0 #1e88f0}@media(max-width:700px){.qq-tabs{padding:6px 12px 0}}@media print{.qq-tabs{display:none}}.qq-on .qtabs[aria-label="Danh mục hồ sơ chất lượng"]{display:none!important}</style>');
      const bar = document.createElement('div'); bar.className = 'qq-tabs'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Các trang mục QAQC');
      c.insertAdjacentElement('afterend', bar);
      const draw = () => {
        const cur = here(); bar.hidden = !isQ(); document.documentElement.classList.toggle('qq-on', !bar.hidden);
        if (bar.hidden) return;
        bar.innerHTML = T.filter(([h]) => { try { return canView(ofHref(h)); } catch (e) { return true; } }).map(([h, l]) => '<a href="' + h + '" role="tab"' + (key(h) === cur ? ' class="sel" aria-selected="true"' : '') + '>' + esc(l) + '</a>').join('');
      };
      draw(); addEventListener('hashchange', draw); window.qqTabs = draw; [800, 2500, 6000].forEach((t) => setTimeout(draw, t));
      bar.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; const u = new URL(a.href, location.href); if (u.pathname === location.pathname && u.hash !== location.hash) { e.preventDefault(); location.hash = u.hash; } });
    })();
    addEventListener('hashchange', () => setTimeout(paint, 0));
    document.addEventListener('change', (e) => { if (e.target.classList && e.target.classList.contains('navsel')) setTimeout(paint, 0); });
    setTimeout(paint, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ===== Menu dọc bên trái (thu gọn được) – thay cho các ô chọn General / QAQC / Planning / QS trên thanh trên ===== */
(function () {
  const IC = {
    qa: '<path d="M4 4h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10.2 8.3a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="12.9" r=".9"/>',
    gen: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M14 2.5V10h7.5A8 8 0 0 0 14 2.5z"/>',
    reg: '<path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 11h7M9 15h7" stroke="currentColor" stroke-width="2"/>',
    hs: '<path d="M4 5h6l2 2h8v12H4z" fill="none" stroke="currentColor" stroke-width="2"/>',
    vl: '<path d="M4 8l8-4 8 4-8 4z M4 12l8 4 8-4M4 16l8 4 8-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    kh: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3" fill="none" stroke="currentColor" stroke-width="2"/>',
    nt: '<rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 3v4M16 3v4M8 13l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2"/>',
    td: '<path d="M4 6h10M4 12h14M4 18h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    sl: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    qs: '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 5a3 3 0 0 1 0 6M18 14c2 .8 3 2.8 3 6" fill="none" stroke="currentColor" stroke-width="2"/>',
    hh: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" fill="none" stroke="currentColor" stroke-width="2"/>',
    ipc: '<rect x="3" y="6" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18" stroke="currentColor" stroke-width="2"/>',
    ps: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 8h6M9 12h6" stroke="currentColor" stroke-width="2"/>',
    perm: '<rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/>',
    xls: '<rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 9h16M4 15h16M10 3v18" stroke="currentColor" stroke-width="1.6"/>',
app: '<rect x="6" y="2" width="12" height="20" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 18h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
mail: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 7l9 6 9-6" fill="none" stroke="currentColor" stroke-width="2"/>',
    apps: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><path d="M17 13v8M13 17h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    tb: '<path d="M3 18h12l3-6h3v6h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7" cy="19" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="19" r="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 18V6l6 3" fill="none" stroke="currentColor" stroke-width="2"/>',
    ctk: '<path d="M3 7l9-4 9 4-9 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 12v5l5 3 5-3v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    fc: '<path d="M9 12h6M12 9v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="5" cy="5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="19" cy="5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="5" cy="19" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="19" cy="19" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" fill="none" stroke="currentColor" stroke-width="2"/>',
    col: '<path d="M14 6l-6 6 6 6M20 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const icOf = (href) => { const h = href.toLowerCase(); if (h.includes('#hd-qa')) return 'qa'; if (h.includes('bao-cao-hst')) return 'xls'; if (h.includes('thiet-bi')) return 'tb';
    if (h.includes('danh-sach')) return 'reg'; if (h.includes('tien-do')) return 'td'; if (h.includes('tong-quan')) return 'gen';
    if (h.includes('#hs')) return 'hs'; if (h.includes('#vl')) return 'vl'; if (h.includes('#kh')) return 'kh'; if (h.includes('nghiem-thu')) return 'nt'; if (h.includes('combine-tk')) return 'ctk'; if (h.includes('flycam')) return 'fc';
    if (h.includes('sl-mat-bang')) return 'sl'; if (h.includes('quan-so')) return 'qs'; if (h.includes('hao-hut')) return 'hh';
    if (h.includes('phat-sinh')) return 'ps'; if (h.includes('ho-so-ipc') || h.includes('ho-so-nt') || h.includes('ho-so-vl')) return 'reg'; if (h.includes('bill-gs')) return 'qs'; if (h.includes('ipc')) return 'ipc'; if (h.includes('phan-quyen')) return 'perm'; if (h.includes('nhac-viec')) return 'mail'; if (h.includes('cai-app')) return 'app'; if (h.includes('sharepoint.com/:x:')) return 'xls'; if (/^https?:\/\//.test(h)) return 'apps'; return 'gen'; };
  const svg = (k) => '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' + (IC[k] || IC.gen) + '</svg>';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KEY = 'dv02r.side';
  function isCur(href) {
    const u = new URL(href, location.href), f = (p) => (p.split('/').pop() || 'index.html').toLowerCase() || 'index.html';
    const fa = f(u.pathname), fb = f(location.pathname);
    const ha = u.hash.slice(1), hb = location.hash.slice(1);
    if (fa === 'be-tong.html' && (fb === 'ho-so-ipc.html' || fb === 'ho-so-nt.html' || fb === 'ho-so-vl.html' || fb === 'tu-kiem-hs.html') && (ha.slice(0, 2) || 'hs') === 'hs') return true;
    if (fa === 'sl-mat-bang.html' && (fb === 'sl-3d.html' || fb === 'bc-nhanh.html')) return true;
    if (fa !== fb) return false;
    if (fa === 'index.html') return (ha || 'tong-quan') === (hb || 'tong-quan');
    if (fa === 'ipc.html') return /^hd/.test(ha) === /^hd/.test(hb);
    if (fa === 'bao-cao-hst.html') return (ha || 'll') === (hb || 'll');
    if (fa === 'thiet-bi.html') return (ha || 'tong-quan') === (hb || 'tong-quan');
    if (fa === 'be-tong.html') { const g = (x) => { x = x.slice(0, 2) || 'hs'; return x === 'vl' ? 'hs' : x; }; return g(ha) === g(hb); }
    return true;
  }
  function build() {
    const nav = document.querySelector('nav.appnav'); if (!nav) return;
    let side = document.getElementById('solSide');
    if (!side) {
      side = document.createElement('aside'); side.id = 'solSide'; side.setAttribute('aria-label', 'Menu');
      document.body.insertBefore(side, document.body.firstChild);
      document.documentElement.classList.add('sol-side');
      try { if (innerWidth <= 700 || localStorage.getItem(KEY) === 'mini' || (localStorage.getItem(KEY) == null && innerWidth < 900)) document.documentElement.classList.add('sol-mini'); } catch (e) {}
      side.addEventListener('click', (e) => { const g = e.target.closest('.sd-g'); if (g) { const k = g.dataset.g, c = JSON.parse(localStorage.getItem(KEY + '.g') || '{}'); c[k] = !g.parentElement.classList.contains('shut'); try { localStorage.setItem(KEY + '.g', JSON.stringify(c)); } catch (e3) {} g.parentElement.classList.toggle('shut', c[k]); g.setAttribute('aria-expanded', String(!c[k])); return; }
        if (innerWidth <= 700 && e.target.closest('a')) document.documentElement.classList.add('sol-mini');
        if (e.target.closest('.sd-tg')) { const m = document.documentElement.classList.toggle('sol-mini'); try { localStorage.setItem(KEY, m ? 'mini' : 'open'); } catch (e2) {} } });
      addEventListener('hashchange', () => setTimeout(build, 0));
    }
    try { window.__ctkOpt(); } catch (e) {}
    const groups = [];
    const gen = [...nav.querySelectorAll('a')].find((a) => /tong-quan/.test(a.getAttribute('href') || '') && !a.classList.contains('sol-logo'));
    if (gen) groups.push({ t: '', items: [{ href: gen.getAttribute('href'), txt: 'Tổng quan (General)' }] });
    nav.querySelectorAll('select.navsel').forEach((s) => {
      const items = [...s.options].filter((o) => o.value && !o.hidden && !o.disabled).map((o) => ({ href: o.value, txt: o.text.split('›').pop().trim() }));
      const t = (s.options[0] && s.options[0].text) || '';
      if (items.length) groups.push({ t, items });
    });
    /* Hỏi đáp hợp đồng: nằm trong nhóm QS (mở tab hỏi đáp trong trang Theo dõi IPC) */
    { const k = groups.findIndex((g) => g.items.some((i) => /(^|\/)ipc\.html($|#)/i.test(i.href))); if (k >= 0 && (!window.appAuth || !appAuth.canView || appAuth.canView('hd')) && !groups[k].items.some((i) => /#hd/.test(i.href))) groups[k].items.push({ href: 'ipc.html#hd-qa', txt: 'Hỏi đáp hợp đồng' }); }
    /* Thiết bị: chi phí thiết bị DV02 (bill thuê, sổ kho, kế hoạch) – quyền 'tb', nằm ngay dưới QS */
    if (!window.appAuth || !appAuth.canView || appAuth.canView('tb')) groups.push({ t: 'Thiết bị', items: [
      { href: 'thiet-bi.html#tong-quan', txt: 'Tổng quan chi phí' },
      { href: 'thiet-bi.html#tien-thue', txt: 'Lọc chi phí' },
      { href: 'thiet-bi.html#ke-hoach', txt: 'So với kế hoạch' },
      { href: 'thiet-bi.html#van-hanh', txt: 'Vận hành cẩu tháp' },
      { href: 'thiet-bi.html#tien-do', txt: 'Trễ và phát sinh' },
      { href: 'thiet-bi.html#doi-chieu', txt: 'Đối chiếu bill' },
      { href: 'thiet-bi.html#nhap-xuat', txt: 'Phiếu nhập xuất' },
      { href: 'thiet-bi.html#can-xu-ly', txt: 'Cần xử lý' }] });
    /* Báo cáo HST: bảng + dashboard đọc từ 5 file Excel trên SharePoint (quyền riêng 'hst') */
    if (!window.appAuth || !appAuth.canView || appAuth.canView('hst')) groups.push({ t: 'Báo cáo HST', items: [
      { href: 'bao-cao-hst.html#ll', txt: 'Lesson Learn' },
      { href: 'bao-cao-hst.html#dt', txt: 'Kế hoạch doanh thu' },
      { href: 'bao-cao-hst.html#dtac', txt: 'Quản lý đối tác' },
      { href: 'bao-cao-hst.html#ns', txt: 'Kế hoạch nhân sự' },
      { href: 'bao-cao-hst.html#dn', txt: 'Đội nhóm thi công' }] });
    /* Ứng dụng khác của công ty: bấm là mở ứng dụng của từng phòng ban (tab mới). Thêm phòng ban mới vào danh sách OTHER_APPS. */
    const OTHER_APPS = [{ href: 'https://qaqc-solenc.netlify.app/', txt: 'QAQC SOL E&C - KKT' }, { href: 'https://docs.solenc.vn/du-an', txt: 'Tài liệu dự án SOL E&C - PCHT' }, { href: 'https://dms.solenc.vn/', txt: 'DMS SOL E&C' }, { href: 'https://hr.solenc.vn/', txt: 'Nhân sự (HR) SOL E&C' }, { href: 'https://ccm.solenc.vn/', txt: 'CCM SOL E&C' }];
    if (OTHER_APPS.length) groups.push({ t: 'Ứng dụng khác của cty', items: OTHER_APPS.map((x) => ({ href: x.href, txt: x.txt, ext: true })) });
    const nv = nav.querySelector('a[href*="nhac-viec"]'), pq = nav.querySelector('a[href*="phan-quyen"]'), adm = [];
    if (nv) adm.push({ href: nv.getAttribute('href'), txt: 'Nhắc việc qua mail' }); if (pq) adm.push({ href: pq.getAttribute('href'), txt: 'Phân quyền & lịch sử' }); adm.push({ href: 'cai-app.html', txt: 'Đăng nhập & cài app' });
    if (adm.length) groups.push({ t: 'Admin', items: adm });
    side.innerHTML = '<button type="button" class="sd-tg" title="Thu gọn / mở rộng menu">' + svg('col') + '<span>Thu gọn</span></button><nav>' +
      groups.map((g) => { let shut = false; try { shut = !!JSON.parse(localStorage.getItem(KEY + '.g') || '{}')[g.t]; } catch (e) {}
        const cur = g.items.some((i) => isCur(i.href)); if (cur) shut = false;
        const links = g.items.map((i) => '<a href="' + esc(i.href) + '" class="' + (!i.ext && isCur(i.href) ? 'on' : '') + '" title="' + esc(i.txt) + (i.ext ? ' – mở tab mới' : '') + '"' + (i.ext ? ' target="_blank" rel="noopener"' : '') + '>' + svg(icOf(i.href)) + '<span>' + esc(i.txt) + '</span></a>').join('');
        return g.t ? '<div class="sd-grp' + (shut ? ' shut' : '') + '"><button type="button" class="sd-g" data-g="' + esc(g.t) + '" aria-expanded="' + !shut + '"><span>' + esc(g.t) + '</span><i></i></button><div class="sd-items">' + links + '</div></div>' : links; }).join('') + '</nav>';
  }
  function init() {
    if (!document.querySelector('nav.appnav')) return;
    build();
    // dựng lại khi phân quyền ẩn/hiện mục trên menu
    let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(build, 50); }).observe(document.querySelector('nav.appnav'), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'style', 'href'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ===== Xuất Excel theo format web (Format chuẩn SOL HRM) =====
   Mọi trang nạp thư viện xlsx-style.js (SheetJS + kiểu ô). Trước khi ghi file, tự định dạng từng sheet:
   dòng tiêu đề trên cùng chữ đậm navy · hàng tiêu đề bảng nền xanh chữ trắng đậm · viền ô · số có dấu phân cách
   · hàng nhóm nền xanh nhạt · hàng tổng nền xanh lá · độ rộng cột tự tính · bộ lọc ở hàng tiêu đề. */
(function () {
  const FONT = 'Arial', NAVY = '1C3467', TH = '3A68AD', LINE = 'D5DDEC', GRP = 'E3EDF9', TOT = 'E4F0DC', NUM = '0F2A6B';
  const bd = (c) => ({ top: { style: 'thin', color: { rgb: c } }, bottom: { style: 'thin', color: { rgb: c } }, left: { style: 'thin', color: { rgb: c } }, right: { style: 'thin', color: { rgb: c } } });
  function styleSheet(X, ws) {
    if (!ws || !ws['!ref']) return;
    const R = X.utils.decode_range(ws['!ref']), nc = R.e.c - R.s.c + 1;
    const cell = (r, c) => ws[X.utils.encode_cell({ r, c })];
    const rowInfo = (r) => { let n = 0, str = 0, first = null, firstC = -1; for (let c = R.s.c; c <= R.e.c; c++) { const x = cell(r, c); if (x && x.v !== null && x.v !== undefined && x.v !== '') { n++; if (x.t === 's') str++; if (first === null) { first = x; firstC = c; } } } return { n, str, first, firstC }; };
    let maxN = 0; for (let r = R.s.r; r <= Math.min(R.e.r, R.s.r + 40); r++) maxN = Math.max(maxN, rowInfo(r).n);
    let h = -1;
    for (let r = R.s.r; r <= Math.min(R.e.r, R.s.r + 12); r++) { const i = rowInfo(r); if (i.n >= Math.max(2, Math.ceil(maxN * 0.55)) && i.str >= i.n * 0.7) { h = r; break; } }
    if (h < 0) h = R.s.r;
    // hàng tiêu đề 2 tầng (dòng ngay dưới cũng toàn chữ, phía dưới nữa là số)
    let h2 = h; { const a = rowInfo(h + 1), b = rowInfo(h + 2); const c0 = cell(h + 1, R.s.c); if ((a.n >= 2 && a.str === a.n && b.n && b.str < b.n) || ((!c0 || c0.v == null || c0.v === '') && a.n >= Math.ceil(maxN * 0.5))) h2 = h + 1; }
    const widths = new Array(nc).fill(6);
    for (let r = R.s.r; r <= R.e.r; r++) {
      const info = rowInfo(r), ftxt = info.first && info.first.t === 's' ? String(info.first.v).trim() : '';
      const isTitle = r < h, isHead = r >= h && r <= h2;
      const isTot = !isTitle && !isHead && /^(tổng|tong|total|cộng|cong)/i.test(ftxt);
      const isGrp = !isTitle && !isHead && !isTot && info.n >= 1 && info.n <= 2 && info.firstC === R.s.c && info.first && info.first.t === 's' && nc > 3;
      for (let c = R.s.c; c <= R.e.c; c++) {
        const addr = X.utils.encode_cell({ r, c }); let x = ws[addr];
        if (!x) { if (isTitle) continue; x = ws[addr] = { t: 'z' }; }
        const s = { font: { name: FONT, sz: 10, color: { rgb: '233851' } }, alignment: { vertical: 'center', wrapText: true } };
        if (isTitle) { s.font = { name: FONT, sz: r === R.s.r ? 14 : 11, bold: true, color: { rgb: NAVY } }; s.alignment = { vertical: 'center' }; }
        else if (isHead) { s.font = { name: FONT, sz: 10, bold: true, color: { rgb: 'FFFFFF' } }; s.fill = { patternType: 'solid', fgColor: { rgb: TH } }; s.alignment = { horizontal: 'center', vertical: 'center', wrapText: true }; s.border = bd('FFFFFF'); }
        else {
          s.border = bd(LINE);
          if (isTot) { s.fill = { patternType: 'solid', fgColor: { rgb: TOT } }; s.font = { name: FONT, sz: 10, bold: true, color: { rgb: NUM } }; }
          else if (isGrp) { s.fill = { patternType: 'solid', fgColor: { rgb: GRP } }; s.font = { name: FONT, sz: 10, bold: true, color: { rgb: '1A56DB' } }; }
          if (x.t === 'n') { s.alignment.horizontal = 'right'; if (!x.z || x.z === 'General') x.z = Number.isInteger(x.v) ? '#,##0' : '#,##0.00'; if (!isTot && !isGrp) s.font.color = { rgb: NUM }; }
          if (x.t === 'd') { s.alignment.horizontal = 'center'; if (!x.z) x.z = 'dd/mm/yyyy'; }
        }
        x.s = Object.assign({}, x.s || {}, s);
        if (!isTitle && x.v != null) { const len = String(x.t === 'n' ? (x.w || x.v.toLocaleString('vi-VN')) : x.t === 'd' ? '00/00/0000' : x.v).split('\n').reduce((m, l) => Math.max(m, l.length), 0); widths[c - R.s.c] = Math.max(widths[c - R.s.c], Math.min(60, len + 2)); }
      }
    }
    if (!ws['!cols']) ws['!cols'] = widths.map((w) => ({ wch: w }));
    const rows = ws['!rows'] || (ws['!rows'] = []); for (let r = h; r <= h2; r++) rows[r] = Object.assign({ hpt: 30 }, rows[r] || {});
    if (!ws['!autofilter'] && R.e.r > h2) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: h2, c: R.s.c }, e: { r: R.e.r, c: R.e.c } }) };
  }
  function styleBook(X, wb) { if (!wb || wb.__sol) return; try { (wb.SheetNames || []).forEach((n) => styleSheet(X, wb.Sheets[n])); } catch (e) { console.warn('xlsx style', e); } try { Object.defineProperty(wb, '__sol', { value: true, enumerable: false }); } catch (e) {} }
  window.solXlsx = function (X) {
    if (!X || X.__sol) return; X.__sol = true;
    const w = X.write, wf = X.writeFile;
    X.write = function (wb, o) { styleBook(X, wb); return w.call(this, wb, Object.assign({ cellStyles: true }, o || {})); };
    if (wf) X.writeFile = function (wb, f, o) { styleBook(X, wb); return wf.call(this, wb, f, Object.assign({ cellStyles: true }, o || {})); };
  };
  if (window.XLSX) window.solXlsx(window.XLSX);
})();

// Nút "Mở file" cạnh mỗi ô link SharePoint – ai xem được trang đều mở được file nguồn
(function () {
  function add() {
    if (!document.getElementById('spOpenCss')) {
      const s = document.createElement('style'); s.id = 'spOpenCss';
      s.textContent = '.spopen{white-space:nowrap}.off .spopen,.spopen{opacity:1!important;pointer-events:auto!important}.spopen.nolink{opacity:.55!important}';
      document.head.appendChild(s);
    }
    [...document.querySelectorAll('button')].forEach((b) => {
      if (b.textContent.trim() !== 'Lưu link' || b.dataset.spo) return;
      let p = b.parentElement, inp = null;
      while (p && p !== document.body) { const ins = p.querySelectorAll('input:not([type=file]):not([type=hidden])'); if (ins.length) { if (ins.length === 1) inp = ins[0]; break; } p = p.parentElement; }
      if (!inp || document.getElementById('splink')) return;
      b.dataset.spo = '1';
      const o = document.createElement('button'); o.type = 'button'; o.className = (b.className ? b.className + ' ' : '') + 'spopen'; o.textContent = 'Mở file';
      if (b.getAttribute('style')) o.setAttribute('style', b.getAttribute('style'));
      const upd = () => { const ok = /^https?:\/\//i.test(inp.value.trim()); o.classList.toggle('nolink', !ok); o.title = ok ? 'Mở file nguồn trên SharePoint (tab mới)' : 'Chưa có link – dán link rồi bấm Lưu link'; };
      o.addEventListener('click', () => { const u = inp.value.trim(); if (/^https?:\/\//i.test(u)) window.open(u, '_blank', 'noopener'); else { upd(); try { inp.focus(); } catch (e) {} } });
      inp.addEventListener('input', upd); setInterval(upd, 1500); upd();
      const nx = b.nextElementSibling && b.nextElementSibling.tagName === 'BUTTON' ? b.nextElementSibling : b;
      /* "Cập nhật ngay" khi vừa dán link mà chưa bấm "Lưu link": lưu link rồi lấy file luôn (trước đây nút không làm gì) */
      if (nx !== b && /Cập nhật ngay/.test(nx.textContent)) nx.addEventListener('click', (ev) => { const v = inp.value.trim(); if (v && v !== (inp.dataset.spSaved || '')) { ev.stopImmediatePropagation(); ev.preventDefault(); inp.dataset.spSaved = v; b.click(); } }, true);
      b.addEventListener('click', () => { inp.dataset.spSaved = inp.value.trim(); }, true);
      { let first = true; const mark = () => { if (first && inp.value.trim()) { inp.dataset.spSaved = inp.value.trim(); first = false; } }; mark(); setTimeout(mark, 3000); setTimeout(mark, 8000); }
      nx.after(o);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

// Nhắc nhở email: khi có người mở app, nhờ máy chủ kiểm tra đã đến giờ gửi nhắc chưa (tối đa 1 lần/giờ mỗi máy)
(function () {
  if (!window.appAuth || !/\.vercel\.app$|solenc/i.test(location.hostname)) return;
  Promise.resolve(appAuth.ready).then(async () => {
    try {
      const k = 'dv02r.rtick', last = +localStorage.getItem(k) || 0;
      if (Date.now() - last < 3600e3) return;
      localStorage.setItem(k, String(Date.now()));
      const h = { 'Content-Type': 'application/json' };
      if (appAuth.enabled) { const t = await appAuth.token().catch(() => null); if (!t) return; h.Authorization = 'Bearer ' + t; }
      try { const p = JSON.parse(localStorage.getItem('dv02r.pin') || 'null'); if (p) h['X-App-Pin'] = String(p); } catch (e) {}
      fetch('/api/remind', { method: 'POST', headers: h, body: '{"action":"tick"}', cache: 'no-store', keepalive: true }).catch(() => {});
    } catch (e) {}
  });
})();

// Thu phóng các bảng rộng (cuộn ngang) để thấy hết cột – tiện chụp màn hình gửi báo cáo
(function () {
  const KEY = 'dv02r.tz.' + (location.pathname.split('/').pop() || 'index') + '.';
  function scrollBox(t) { let p = t.parentElement; while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return p; p = p.parentElement; } return null; }
  function add(t, i) {
    const box = scrollBox(t); if (!box || box.dataset.tz || box.id === 'pqW' || box.closest('#pqW')) return;
    if (t.scrollWidth < box.clientWidth + 40 && !box.dataset.tzWas) return;
    box.dataset.tz = '1';
    const k = KEY + i, bar = document.createElement('div'); bar.className = 'tzBar noprint';
    bar.innerHTML = '<span>Thu phóng bảng</span><button type="button" data-z="-" aria-label="Thu nhỏ">−</button><b>100%</b><button type="button" data-z="+" aria-label="Phóng to">+</button><button type="button" data-z="fit">Vừa khung</button><button type="button" data-z="1">100%</button>';
    box.parentElement.insertBefore(bar, box);
    let z = +(localStorage.getItem(k) || 1) || 1;
    const set = (v) => { z = Math.min(1.4, Math.max(0.3, Math.round(v * 100) / 100)); t.style.zoom = z === 1 ? '' : z; bar.querySelector('b').textContent = Math.round(z * 100) + '%'; try { localStorage.setItem(k, z); } catch (e) {} };
    const fit = () => { t.style.zoom = ''; let v = 1; for (let n = 0; n < 6; n++) { const w = t.getBoundingClientRect().width, r = (box.clientWidth - 4) / w; if (r > 0.98 && r < 1.02) break; v = Math.max(0.3, Math.min(1, v * r)); t.style.zoom = v; } set(Math.floor(v * 100) / 100); };
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.z; if (a === '-') set(z - 0.1); else if (a === '+') set(z + 0.1); else if (a === 'fit') fit(); else set(1); });
    box.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); set(z + (e.deltaY < 0 ? 0.05 : -0.05)); }, { passive: false });
    set(z);
  }
  function scan() { [...document.querySelectorAll('table')].forEach((t, i) => { if (t.offsetParent !== null) add(t, i); }); }
  const css = document.createElement('style');
  css.textContent = '.tzBar{display:flex;justify-content:flex-end;align-items:center;gap:4px;margin:4px 0;font-size:12px;color:#4A5A6C}.tzBar button{border:1px solid #c9ced4!important;background:#fff!important;border-radius:6px!important;padding:1px 9px!important;min-height:0!important;height:24px!important;cursor:pointer;font-size:12px!important;color:#16263A!important;min-width:28px;box-shadow:none!important}.tzBar b{min-width:40px;text-align:center;color:#16263A}@media print{.tzBar{display:none!important}}';
  document.head.appendChild(css);
  const go = () => { scan(); setInterval(scan, 2500); addEventListener('resize', scan); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(go, 800)); else setTimeout(go, 800);
})();

