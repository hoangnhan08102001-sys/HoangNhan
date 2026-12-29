/* Lớp kết nối cho trang "Theo dõi đổ bê tông" khi chạy trên app Vercel.
   Cung cấp window.claude.use('db' | 'user' | 'assets' | 'downloads') giống bản gốc,
   dữ liệu lưu qua /api/qc-sync và /api/qc-blob (Upstash Redis), dùng chung mã PIN với app Register. */
(function () {
  const LS = {
    get(k) { try { return JSON.parse(localStorage.getItem('dv02r.' + k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('dv02r.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const H = (json) => { const p = LS.get('pin'); return Object.assign(json === false ? {} : { 'Content-Type': 'application/json' }, p ? { 'X-App-Pin': String(p) } : {}); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- hộp thoại nhỏ (PIN, tên người dùng) ---------- */
  function ask(title, msg, ph, type) {
    return new Promise((res) => {
      const d = document.createElement('dialog');
      d.style.cssText = 'border:0;border-radius:10px;padding:0;max-width:min(420px,92vw);font:15px system-ui,sans-serif';
      d.innerHTML = '<form method="dialog" style="padding:18px 20px;display:grid;gap:10px"><b style="font-size:18px"></b><span class="m" style="color:#5f666c;font-size:14px"></span>' +
        '<input style="font:inherit;font-size:16px;padding:9px 11px;border:1px solid #c9ced4;border-radius:6px" autocomplete="off">' +
        '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" value="skip" style="font:inherit;padding:8px 14px;border:1px solid #c9ced4;border-radius:6px;background:#fff">Bỏ qua</button><button value="ok" style="font:inherit;padding:8px 14px;border:0;border-radius:6px;background:#ff6a13;color:#1b0d03;font-weight:600">Xác nhận</button></div></form>';
      d.querySelector('b').textContent = title; d.querySelector('.m').textContent = msg || '';
      const inp = d.querySelector('input'); inp.placeholder = ph || ''; if (type) inp.type = type; if (type === 'password') inp.inputMode = 'numeric';
      d.querySelector('[value=skip]').onclick = () => { d.close(); };
      d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? inp.value.trim() : ''; d.remove(); res(v || null); });
      document.body.appendChild(d); d.showModal(); setTimeout(() => inp.focus(), 50);
    });
  }

  /* ---------- cơ sở dữ liệu ---------- */
  const COLS = ['pours', 'plans', 'log', 'hscl', 'vl', 'mbrep', 'cfg', 'users', 'sanluong', 'ipc', 'haohut', 'slreports', 'slplans', 'quanso', 'hsipc', 'billgs', 'tdplan', 'sl3d', 'slnhanh', 'hsnt', 'hsvl', 'ctk'];
  let ver = -1, cache = {}, loaded = false, inflight = 0, lastFull = 0, writable = true;
  const subs = {}, errs = {};
  const snap = (c) => { const o = cache[c] || {}; const docs = Object.keys(o).map((id) => ({ id, exists: true, data: () => o[id] })); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: inflight > 0 } }; };
  const emit = (c) => (subs[c] || []).forEach((f) => { try { f(snap(c)); } catch (e) { console.error(e); } });
  const fail = (e) => { for (const c in errs) errs[c].forEach((f) => { try { f(e); } catch (x) {} }); };

  /* chỉ tải các bộ dữ liệu trang đang dùng (sau lần tải đầu) – giảm số lệnh/băng thông Upstash */
  const used = () => { const k = Object.keys(subs).filter((c) => COLS.includes(c) && (subs[c] || []).length); return k.length ? [...new Set(k.concat('users'))].sort().join(',') : ''; };
  async function pull(full, only) {
    const v = full ? -1 : ver, cs = only || (loaded ? used() : '');
    const r = await fetch('/api/qc-sync?v=' + v + (cs ? '&c=' + cs : '') + '&p=1', { headers: H(), cache: 'no-store' });
    if (r.status === 401) throw { code: 'pin' };
    if (r.status === 503) throw { code: 'off', message: 'Máy chủ chưa bật kho dữ liệu (Upstash Redis)' };
    if (!r.ok) throw { code: 'unavailable', message: 'HTTP ' + r.status };
    const j = await r.json();
    if (full) lastFull = Date.now();
    if (j.same) { loaded = true; return; }
    if (inflight > 0) return;              // đang ghi – lần sau sẽ lấy lại
    if (!only) ver = j.ver;
    const ch = Object.keys(j.data || {});
    for (const c of ch) cache[c] = j.data[c] || {};
    for (const c in (j.parts || {})) { const o = cache[c] = Object.assign({}, cache[c] || {}); for (const id in j.parts[c]) { if (j.parts[c][id] == null) delete o[id]; else o[id] = j.parts[c][id]; } ch.push(c); }
    if (j.full && !cs) for (const c of COLS) if (!(c in j.data)) cache[c] = {};
    const first = !loaded; loaded = true;
    for (const c of first ? Object.keys(subs) : ch) emit(c);
  }
  async function post(items) {
    inflight++;
    try {
      for (let i = 0; i < items.length; i += 200) {
        const r = await fetch('/api/qc-sync', { method: 'POST', headers: H(), body: JSON.stringify({ items: items.slice(i, i + 200) }) });
        if (r.status === 401) { writable = false; throw { code: 'unavailable', message: 'Sai mã PIN – tải lại trang để nhập lại' }; }
        if (!r.ok) { let m = 'HTTP ' + r.status; try { const j = await r.json(); m = j.message || j.error || m; } catch (e) {} throw { code: r.status === 403 ? 'permission_denied' : 'unavailable', message: r.status === 403 ? m + ' – thay đổi chưa được lưu' : 'Lưu lên máy chủ lỗi: ' + m }; }
      }
    } finally { inflight--; }
    setTimeout(() => pull().catch(() => {}), 200);
  }
  const split = (path) => { const i = String(path).indexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
  const db = {
    collection: (c) => ({
      onSnapshot(next, err) {
        (subs[c] = subs[c] || []).push(next); if (err) (errs[c] = errs[c] || []).push(err);
        if (loaded) setTimeout(() => next(snap(c)), 0);
        return () => { subs[c] = (subs[c] || []).filter((f) => f !== next); };
      }
    }),
    doc: (path) => {
      const [c, id] = split(path);
      return {
        async set(data) { const o = JSON.parse(JSON.stringify(data)); (cache[c] = cache[c] || {})[id] = o; emit(c); await post([{ path, data: o }]); },
        async update(patch) { const p = JSON.parse(JSON.stringify(patch)); (cache[c] = cache[c] || {})[id] = Object.assign({}, cache[c][id] || {}, p); emit(c); await post([{ path, patch: p }]); },
        async delete() { if (cache[c]) delete cache[c][id]; emit(c); await post([{ path, del: true }]); },
        async get() { const d = (cache[c] || {})[id]; return { id, exists: !!d, data: () => d }; },
        onSnapshot(next, err) {
          const wrap = () => { const d = (cache[c] || {})[id]; next({ id, exists: !!d, data: () => d, metadata: { fromCache: false, hasPendingWrites: inflight > 0 } }); };
          (subs[c] = subs[c] || []).push(wrap); if (err) (errs[c] = errs[c] || []).push(err);
          if (loaded) setTimeout(wrap, 0);
          return () => { subs[c] = (subs[c] || []).filter((f) => f !== wrap); };
        }
      };
    },
    batchSet: (items) => post(items)       // dùng khi nhập bản sao lưu
  };

  /* ---------- người dùng ---------- */
  let uid = LS.get('qcuid'); if (!uid) { uid = 'u_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(16).padStart(2, '0')).join(''); LS.set('qcuid', uid); }
  const user = {
    id: async () => uid,
    can: async () => writable && !(window.appAuth && !window.appAuth.canEdit()),
    profiles: async (ids) => { const o = {}; for (const i of ids) { const u = (cache.users || {})[i]; o[i] = { name: (u && u.name) || '' }; } return o; }
  };

  /* ---------- tệp ---------- */
  const MAX = 4 * 1024 * 1024;
  async function shrink(file) {
    if (!/^image\//.test(file.type) || file.size <= MAX) return file;
    try {
      const bm = await createImageBitmap(file); let s = Math.min(1, 3200 / Math.max(bm.width, bm.height));
      for (let q = 0.85; q >= 0.5; q -= 0.1) {
        const c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
        c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
        const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= MAX) return b; s *= 0.85;
      }
    } catch (e) {}
    return file;
  }
  const b64 = (buf) => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const assets = {
    async upload(file, opts) {
      const f = await shrink(file); if (f.size > MAX) throw new Error('Tệp lớn hơn 4 MB – hãy giảm dung lượng (in PDF ít trang hơn, hoặc dán link SharePoint).');
      const id = (opts && opts.id) || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      const s = b64(await f.arrayBuffer()), CH = 1000000, n = Math.max(1, Math.ceil(s.length / CH));
      for (let i = 0; i < n; i++) {
        const r = await fetch('/api/qc-blob', { method: 'POST', headers: H(), body: JSON.stringify({ id, i, n, type: f.type || file.type || 'application/octet-stream', name: file.name || '', size: f.size, b64: s.slice(i * CH, (i + 1) * CH) }) });
        if (!r.ok) throw new Error(r.status === 401 ? 'Sai mã PIN' : 'Không tải tệp lên được (HTTP ' + r.status + ')');
      }
      return { id, contentType: f.type || file.type || '' };
    },
    async delete(id) { await fetch('/api/qc-blob?id=' + encodeURIComponent(id), { method: 'DELETE', headers: H(false) }); }
  };

  /* ---------- tải file xuống ---------- */
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename || 'tep'; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    }
  };

  /* ---------- khởi động ---------- */
  let ready = null;
  async function start() {
    if (!/^https?:$/.test(location.protocol)) return false;
    let msg = '';
    for (let i = 0; i < 5; i++) {
      try { await pull(true); break; } catch (e) {
        if (e && e.code === 'pin') { const p = await ask('Mã PIN của đội', msg || 'Nhập mã PIN dùng chung với app Register.', 'Mã PIN', 'password'); if (!p) return false; LS.set('pin', p); msg = 'Mã PIN chưa đúng, nhập lại.'; continue; }
        console.warn('qc-sync', e); return false;
      }
    }
    if (!loaded) return false;
    if (!(cache.users || {})[uid] || !(cache.users[uid] || {}).name) {
      let nm = LS.get('qcname') || (window.appAuth && window.appAuth.me && window.appAuth.me.name) || null;
      if (!nm) { nm = await ask('Tên của bạn', 'Tên hiện ở mục “Cập nhật gần đây” và nhật ký thay đổi.', 'VD: Nguyễn Văn A'); if (nm) LS.set('qcname', nm); }
      if (nm) post([{ path: 'users/' + uid, data: { name: nm.slice(0, 60), at: new Date().toISOString() } }]).catch(() => {});
    }
    setInterval(() => { if (!document.hidden) pull(Date.now() - lastFull > 30 * 60000).catch(fail); }, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pull().catch(() => {}); });
    window.addEventListener('online', () => pull().catch(() => {}));
    return true;
  }
  window.claude = {
    use: async (name) => {
      if (name === 'downloads') return downloads;
      if (!ready) ready = start();
      const ok = await ready;
      if (!ok) return null;
      return { db, user, assets }[name] || null;
    }
  };

  /* ---------- đọc / ghi Tiến độ của app Register (/api/sync) ---------- */
  window.qcTienDo = {
    async get() { const r = await fetch('/api/sync', { headers: H(), cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return ((await r.json()).data || {}).tiendo || {}; },
    async post(items) { const r = await fetch('/api/sync', { method: 'POST', headers: H(), body: JSON.stringify({ items }) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  };
})();
