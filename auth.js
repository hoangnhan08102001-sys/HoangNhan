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
  const NAMES = { reg: 'Register', nt: 'Kế hoạch nghiệm thu', hs: 'Hồ sơ chất lượng', vl: 'Hồ sơ vật liệu đầu vào', kh: 'Kế hoạch thí nghiệm', td: 'Tiến độ thi công', sl: 'Sản lượng & Quân số NTP', hh: 'Báo cáo hao hụt bê tông', ipc: 'Theo dõi IPC & Phát sinh' };
  const ofHref = (h) => {
    const u = new URL(h, location.href), f = (u.pathname.split('/').pop() || 'index.html').toLowerCase(), hs = (u.hash || '').slice(1);
    if (f === 'index.html' || f === '') return hs.startsWith('danh-sach') ? 'reg' : hs.startsWith('tien-do') ? 'td' : 'admin';
    if (f === 'nghiem-thu.html') return 'nt';
    if (f === 'be-tong.html') return /^vl/.test(hs) ? 'vl' : /^(kh|log)/.test(hs) ? 'kh' : 'hs';
    if (f === 'sl-mat-bang.html' || f === 'san-luong.html' || f === 'quan-so.html') return 'sl';
    if (f === 'hao-hut.html') return 'hh';
    if (f === 'ipc.html' || f === 'phat-sinh.html') return 'ipc';
    if (f === 'phan-quyen.html') return 'perm';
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
    '#auGate img{height:52px}#auGate h2{font-size:14pt;margin:14px 0 6px}#auGate p{font-size:12pt;color:#4A5A6C;margin:6px 0 14px}' +
    '#auGate button{font:inherit;font-size:12pt;padding:9px 16px;border-radius:7px;border:1px solid #17324D;background:#17324D;color:#fff;cursor:pointer;margin:4px}#auGate button.s{background:#fff;color:#17324D}' +
    '#auGate .er{color:#b3261e;font-size:11pt;min-height:1em}' +
    '#auRo{background:#FFF1CC;color:#7A4F00;font-size:11pt;padding:5px 14px;text-align:center;border-bottom:1px solid #f0d36b}' +
    '#auHist{background:#E3ECF7;color:#1E4F8A;font-size:11pt;padding:6px 14px;text-align:center;border-bottom:1px solid #b9cde8}#auHist button{font:inherit;font-size:11pt;margin-left:10px;padding:2px 10px;border:1px solid #1E4F8A;border-radius:5px;background:#fff;color:#1E4F8A;cursor:pointer}' +
    '.appnav .auDay{display:flex;align-items:center;gap:6px}.appnav .auDay input{font-size:11pt!important;padding:2px 4px!important;min-height:0!important;border-radius:4px;border:1px solid #4a6078;background:#0F2236;color:#fff;color-scheme:dark;width:auto}' +
    '.appnav .auMe{margin-left:auto;display:flex;align-items:center;gap:10px;color:#cfd5df;font-size:11pt!important;white-space:nowrap;padding:0 4px}.appnav .auMe a,.appnav .auMe button{color:#cfd5df!important;background:none!important;border:0!important;font-weight:400!important;font-size:11pt!important;cursor:pointer;text-decoration:underline;padding:0!important;min-height:0}';
  (document.head || document.documentElement).appendChild(css);
  function gate(title, msg, btns) {
    const go = () => {
      let g = document.getElementById('auGate'); if (!g) { g = document.createElement('div'); g.id = 'auGate'; document.body.appendChild(g); }
      g.innerHTML = '<div class="bx"><img src="img/logo-sol.png" alt="SOL E&amp;C"><h2></h2><p></p><div class="bt"></div><div class="er"></div></div>';
      g.querySelector('h2').textContent = title; g.querySelector('p').textContent = msg;
      for (const [t, f, s] of btns) { const b = document.createElement('button'); b.textContent = t; if (s) b.className = 's'; b.onclick = async () => { g.querySelector('.er').textContent = ''; try { await f(); } catch (e) { g.querySelector('.er').textContent = errMsg(e); } }; g.querySelector('.bt').appendChild(b); }
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }
  const errMsg = (e) => { const c = e && e.errorCode || ''; return c === 'popup_window_error' || c === 'empty_window_error' ? 'Trình duyệt đã chặn cửa sổ đăng nhập – cho phép cửa sổ bật lên (popup) rồi bấm lại.' : c === 'user_cancelled' ? 'Bạn đã đóng cửa sổ đăng nhập.' : (e && e.message || String(e)); };
  const canView = (p) => !S.enabled || p === 'admin' || (p === 'perm' ? !!(S.me && S.me.owner) : !!(S.me && (S.me.admin || (S.me.pages || {})[p])));
  const canEdit = (p) => { p = p || page(); if (asOf) return false; return !S.enabled || !!(S.me && (S.me.admin || (S.me.pages || {})[p] === 'e')); };
  function decorate() {
    if (!document.body) return document.addEventListener('DOMContentLoaded', decorate);
    // thẻ trên trang Admin: ẩn thẻ của trang không được xem
    if (S.enabled) { const hide = ['#danh-sach', '#tien-do', 'nghiem-thu.html', 'be-tong.html#hs-all', 'be-tong.html#vl-all', 'be-tong.html#kh-all', 'sl-mat-bang.html', 'quan-so.html', 'hao-hut.html', 'ipc.html'].filter((h) => !canView(ofHref(h)));
      if (hide.length) { const st = document.createElement('style'); st.textContent = hide.map((h) => 'a.adm-card[href^="' + h + '"]').join(',') + '{display:none!important}'; document.head.appendChild(st); } }
    // menu: ẩn trang không được xem
    document.querySelectorAll('.appnav select.navsel').forEach((sel) => {
      let vis = 0; [...sel.options].forEach((o) => { if (!o.value) return; const ok = canView(ofHref(o.value)); o.hidden = !ok; o.disabled = !ok; if (ok) vis++; });
      sel.style.display = vis ? '' : 'none';
    });
    // ô tài khoản + link Phân quyền
    const nav = document.querySelector('.appnav .w, .appnav .wrap, nav.appnav.flat');
    if (nav && !nav.querySelector('.auMe')) {
      const d = document.createElement('span'); d.className = 'auMe';
      // chọn ngày xem lại
      if (S.state === 'ok' && page() !== 'perm') {
        const w = document.createElement('label'); w.className = 'auDay'; w.title = 'Xem lại dữ liệu cuối ngày đã chọn';
        const t = document.createElement('span'); t.textContent = 'Xem ngày'; const i = document.createElement('input'); i.type = 'date'; i.max = vnToday(); if (S.first) i.min = S.first; i.value = asOf || vnToday(); i.setAttribute('aria-label', 'Xem dữ liệu ngày');
        i.addEventListener('change', () => { if (/^\d{4}-\d{2}-\d{2}$/.test(i.value)) setAsOf(i.value); });
        w.append(t, i); d.appendChild(w);
      }
      if (S.enabled && S.me) { const n = document.createElement('span'); n.textContent = S.me.name || S.me.email; n.title = S.me.email; d.appendChild(n); }
      if (S.me && S.me.owner) { const a = document.createElement('a'); a.href = 'phan-quyen.html'; a.textContent = 'Phân quyền & lịch sử'; d.appendChild(a); }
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
        [['Về trang General', () => { location.href = './#tong-quan'; }], ...(first ? [['Mở ' + NAMES[first], () => { location.href = { reg: './#danh-sach', td: './#tien-do', nt: 'nghiem-thu.html', hs: 'be-tong.html#hs-all', vl: 'be-tong.html#vl-all', kh: 'be-tong.html#kh-all', sl: 'sl-mat-bang.html', hh: 'hao-hut.html', ipc: 'ipc.html' }[first]; if (/^\.\/#/.test(location.href)) location.reload(); }, true]] : [])]);
      return;
    }
    const g = document.getElementById('auGate'); if (g) g.remove();
    let ro = document.getElementById('auRo');
    const show = p !== 'admin' && p !== 'perm' && !canEdit(p);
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
  async function loadFirst() { try { const t = S.enabled ? await token() : null; const r = await of('/api/snap', { headers: Object.assign(t ? { Authorization: 'Bearer ' + t } : {}, (() => { try { const p = JSON.parse(localStorage.getItem('dv02r.pin') || 'null'); return p ? { 'X-App-Pin': String(p) } : {}; } catch (e) { return {}; } })()), cache: 'no-store' }); if (r.ok) { const j = await r.json(); S.first = j.first; S.dates = j.dates || []; const i = document.querySelector('.auDay input'); if (i && j.first) i.min = j.first; if (asOf) check(); } } catch (e) {} }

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
  const LOGO_RGB = 'img/SOL%20EnC%20-%20Logo%20ngang%20(RGB).png';      // nền sáng (file gốc, tải lên repo)
  const LOGO_DARK = 'img/logo-sol.png';                                  // nền tối (âm bản) – dùng khi chưa có file RGB
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function crumbParts() {
    const f = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (f === 'phan-quyen.html') return ['Phân quyền & lịch sử'];
    const sel = document.querySelector('.appnav .navsel.on');
    if (sel && sel.selectedIndex >= 0) { const t = sel.options[sel.selectedIndex].text; if (t.includes('›')) return t.split('›').map((x) => x.trim()); }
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
    const c = document.createElement('div'); c.id = 'solCrumb'; c.className = 'sol-crumb'; nav.insertAdjacentElement('afterend', c);
    paint();
    addEventListener('hashchange', () => setTimeout(paint, 0));
    document.addEventListener('change', (e) => { if (e.target.classList && e.target.classList.contains('navsel')) setTimeout(paint, 0); });
    setTimeout(paint, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
