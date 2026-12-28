// Tải file Excel từ link chia sẻ SharePoint (loại "Anyone with the link") để app tự cập nhật.
// Giữ cookie khách qua các bước chuyển hướng của SharePoint; thử thêm đường download.aspx?share=.
const crypto = require('crypto');
const A = require('./_auth');
const zlib = require('zlib');
const X = require('./_xlsx');
const MAX = 4 * 1024 * 1024;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

function allowed(u) {
  return (u.protocol === 'https:' && /\.sharepoint\.com$/i.test(u.hostname)) ||
    (!!process.env.SP_TEST_HOST && u.host === process.env.SP_TEST_HOST);
}

function candidates(u) {
  const list = [];
  const a = new URL(u.toString()); a.searchParams.set('download', '1'); list.push(a);
  const m = u.pathname.match(/^\/:[a-z]:\/([a-z])\/(.+)$/i);
  if (m) {
    const parts = m[2].split('/').filter(Boolean);
    const token = parts.pop();
    let base = '';
    const k = m[1].toLowerCase();
    if (k === 's' && parts.length) base = '/sites/' + parts.join('/');
    else if (k === 't' && parts.length) base = '/teams/' + parts.join('/');
    else if (k === 'g') base = parts.length ? '/' + parts.join('/') : '';
    if (token && (k === 's' || k === 't' || k === 'g')) {
      const b = new URL(u.origin + base + '/_layouts/15/download.aspx');
      b.searchParams.set('share', token);
      list.push(b);
    }
  }
  return list;
}

function cookiesOf(r) {
  if (typeof r.headers.getSetCookie === 'function') return r.headers.getSetCookie();
  const raw = r.headers.get('set-cookie');
  return raw ? raw.split(/,(?=\s*[^;,\s]+=)/) : [];
}

async function getWithCookies(start) {
  const jar = new Map();
  let cur = new URL(start.toString());
  for (let i = 0; i < 12; i++) {
    const h = { 'User-Agent': UA, 'Accept': '*/*' };
    if (jar.size) h.Cookie = [...jar].map(([k, v]) => k + '=' + v).join('; ');
    const r = await fetch(cur.toString(), { redirect: 'manual', headers: h });
    for (const c of cookiesOf(r)) {
      const p = c.split(';')[0]; const e = p.indexOf('=');
      if (e > 0) jar.set(p.slice(0, e).trim(), p.slice(e + 1).trim());
    }
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) {
      const nx = new URL(loc, cur);
      if (!allowed(nx)) return { status: 'login', host: nx.hostname };
      cur = nx; continue;
    }
    if (!r.ok) return { status: r.status, host: cur.hostname };
    const buf = Buffer.from(await r.arrayBuffer());
    return { status: 200, buf, host: cur.hostname };
  }
  return { status: 'loop' };
}

/* Tải qua Microsoft Graph bằng chính app Azure (client credentials) – dùng được cả link chỉ chia sẻ trong công ty.
   Cần: biến MAIL_CLIENT_SECRET (hoặc GRAPH_CLIENT_SECRET) trên Vercel + quyền ứng dụng Files.Read.All hoặc Sites.Read.All đã được admin chấp thuận. */
async function viaGraph(url, ms) {
  const e = process.env, secret = e.GRAPH_CLIENT_SECRET || e.MAIL_CLIENT_SECRET, tenant = e.MAIL_TENANT_ID || ms.tenant, client = e.MAIL_CLIENT_ID || ms.client;
  if (!secret || !tenant || !client) return { skip: true };
  const tr = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(tenant) + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: client, client_secret: secret, scope: 'https://graph.microsoft.com/.default' }) });
  const tj = await tr.json().catch(() => ({}));
  if (!tr.ok || !tj.access_token) return { err: 'Graph token: ' + (tj.error_description || tj.error || tr.status).toString().split('\r')[0].slice(0, 160) };
  const id = 'u!' + Buffer.from(url).toString('base64').replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
  const r = await fetch('https://graph.microsoft.com/v1.0/shares/' + id + '/driveItem/content', { headers: { Authorization: 'Bearer ' + tj.access_token } });
  if (!r.ok) { let m = ''; try { m = (await r.json()).error.message } catch (_) {} return { err: 'Graph ' + r.status + (m ? ' – ' + m.slice(0, 160) : '') }; }
  return { buf: Buffer.from(await r.arrayBuffer()) };
}


/* ===== Báo cáo HST: 4 file Excel trên OneDrive của GĐDA – đọc giá trị ô, lưu bản mới nhất vào Redis =====
   GET  /api/sp-fetch?k=ll|dt|dtac|ns[&fresh=1]  → {at, src, mod, name, sheets}  (quyền xem 'hst')
   POST /api/sp-fetch?k=…  body {name, sheets}    → lưu bản nhập tay từ file Excel (quyền sửa 'hst') */
const HST = {
  ll: { drive: 'b!f8JraFxvfUmzfrgsZgC_Vt1c-KJHSVdJg0o8ZC2NBkHFbJukIYbzTIGE8ap7x0z3', item: '0127D37LBPCVZXXY2VNZG2OJNJPNGSXPJW', url: 'https://smartvietnam-my.sharepoint.com/:x:/g/personal/buu_hoang_solenc_vn/cQovFXN741VuTaclqXtNK702EgUDYlFYvqDeCwWW5d3E6htQYg' },
  // Kế hoạch doanh thu: file “SUN GROUP - CTX & BLANCA - TỔNG HỢP SẢN LƯỢNG VÀ CÔNG NỢ.xlsx” (OneDrive Minh Nguyễn)
  dt: { drive: 'b!TICRyeg2IkCPCGSDoVPJvgGIVPVMyixLsMNbHvuVD_olhAB-TjrmRoujqJGPYdVa', item: '01FFIB63C2OF46RSLGA5GLOLDFXS56A6Y4', url: 'https://smartvietnam-my.sharepoint.com/:x:/g/personal/minh_nguyen_solenc_vn/cQpacXnoyWYHTLcsZby74HscEgUDnTfMk08ssbpv1qWw977s8g' },
  dtac: { drive: 'b!f8JraFxvfUmzfrgsZgC_Vt1c-KJHSVdJg0o8ZC2NBkHFbJukIYbzTIGE8ap7x0z3', item: '0127D37LEO7GLRW6PYCND3FTN4UXMIRQN6', url: 'https://smartvietnam-my.sharepoint.com/:x:/g/personal/buu_hoang_solenc_vn/cQqO-ZcbefgTR7LNvKXYiMG-EgUD-sK5j42SI7GsGpqnc5DimA' },
  // Danh sách đội nhóm thi công (OneDrive BCH Sun Blanca – sunvt)
  dn: { drive: 'b!DEF9EXa0d0mg6Q-X_F7BPkWYp1TXX4lBpxweCuUjlzT80O5rGtRkQZcTMofLhiry', item: '012SQGEDGRMM7MVGQNV5FLBNEJELXLR56O', url: 'https://smartvietnam-my.sharepoint.com/:x:/g/personal/sunvt_solenc_vn/cQrRYz7Kmg2vSrC0iSLuuPfOEgUDz1_PRAJYCQHFho3TIr1WgQ' },
  ns: { drive: 'b!f8JraFxvfUmzfrgsZgC_Vt1c-KJHSVdJg0o8ZC2NBkHFbJukIYbzTIGE8ap7x0z3', item: '0127D37LERRKIWDSGTDVDLVL2OWVQOY6V4', url: 'https://smartvietnam-my.sharepoint.com/:x:/g/personal/buu_hoang_solenc_vn/cQqRipFhyNMdRrqvTrVg7Hq8EgUDP-8Ot0ovfZWa7tUzQEngJQ' }
};
const HMAX = 80 * 1024 * 1024, STALE = 20 * 60e3;
async function graphToken(ms) {
  const e = process.env, secret = e.GRAPH_CLIENT_SECRET || e.MAIL_CLIENT_SECRET, tenant = e.MAIL_TENANT_ID || ms.tenant, client = e.MAIL_CLIENT_ID || ms.client;
  if (!secret || !tenant || !client) return { err: 'chưa có biến GRAPH_CLIENT_SECRET/MAIL_CLIENT_SECRET trên Vercel' };
  const tr = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(tenant) + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: client, client_secret: secret, scope: 'https://graph.microsoft.com/.default' }) });
  const tj = await tr.json().catch(() => ({}));
  if (!tr.ok || !tj.access_token) return { err: 'Graph token: ' + String(tj.error_description || tj.error || tr.status).split('\r')[0].slice(0, 160) };
  return { tok: tj.access_token };
}
async function hstDownload(f, ms) {
  const notes = [];
  let t; try { t = await graphToken(ms); } catch (e) { t = { err: 'Graph token: ' + String(e.message || e).slice(0, 120) }; }
  if (t.tok) {
    const H = { Authorization: 'Bearer ' + t.tok };
    const sid = 'u!' + Buffer.from(f.url).toString('base64').replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
    for (const base of ['https://graph.microsoft.com/v1.0/drives/' + encodeURIComponent(f.drive) + '/items/' + f.item, 'https://graph.microsoft.com/v1.0/shares/' + sid + '/driveItem']) {
      try {
        const mr = await fetch(base + '?$select=name,size,lastModifiedDateTime', { headers: H });
        if (!mr.ok) { let m = ''; try { m = (await mr.json()).error.message } catch (_) {} notes.push('Graph ' + mr.status + (m ? ' – ' + m.slice(0, 120) : '')); continue; }
        const meta = await mr.json();
        if (meta.size > HMAX) return { err: 'File lớn hơn 80 MB' };
        const r = await fetch(base + '/content', { headers: H });
        if (!r.ok) { notes.push('Graph tải file ' + r.status); continue; }
        return { buf: Buffer.from(await r.arrayBuffer()), src: 'graph', name: meta.name, mod: meta.lastModifiedDateTime };
      } catch (e) { notes.push('Graph: ' + String(e.message || e).slice(0, 120)); }
    }
  } else notes.push(t.err);
  for (const c of candidates(new URL(f.url))) {
    let g; try { g = await getWithCookies(c); } catch (e) { notes.push('link chia sẻ: ' + String(e.message || e).slice(0, 80)); continue; }
    if (g.status === 200 && g.buf[0] === 0x50 && g.buf[1] === 0x4b) return { buf: g.buf, src: 'share' };
    notes.push(g.status === 'login' ? 'link cần đăng nhập' : g.status === 200 ? 'trang HTML' : 'lỗi ' + g.status);
  }
  return { err: notes.join('; ') };
}
const pack = (o) => JSON.stringify({ at: o.at, src: o.src, mod: o.mod || '', name: o.name || '', by: o.by || '', gz: zlib.deflateRawSync(Buffer.from(JSON.stringify(o.sheets))).toString('base64') });
const unpack = (s) => { try { const o = JSON.parse(s); o.sheets = JSON.parse(zlib.inflateRawSync(Buffer.from(o.gz, 'base64')).toString('utf8')); delete o.gz; return o; } catch (e) { return null; } };
const clean = (sheets) => (Array.isArray(sheets) ? sheets : []).slice(0, 40).map((s) => ({ name: String(s && s.name || '').slice(0, 80), state: s && s.state === 'hidden' ? 'hidden' : 'visible', merges: (Array.isArray(s && s.merges) ? s.merges : []).slice(0, 2000).map(String), rows: (Array.isArray(s && s.rows) ? s.rows : []).slice(0, 5000).map((r) => (Array.isArray(r) ? r : []).slice(0, 80).map((v) => v == null ? null : typeof v === 'number' || typeof v === 'boolean' ? v : String(v).slice(0, 4000))) }));

async function hstHandler(req, res, k) {
  const f = HST[k]; if (!f) return res.status(400).json({ error: 'Mục không hợp lệ' });
  const redis = A.makeRedis();
  let ctx = { can: () => true, ms: {}, email: '' };
  if (redis) { ctx = await A.context(req, redis); if (!ctx.ok || !ctx.can('hst')) return A.deny(res, ctx.ok ? { status: 403, error: 'forbidden' } : ctx); }
  const KEY = 'hst:' + k + ':' + f.item.slice(-8); // đổi file nguồn → không dùng bản lưu của file cũ
  if (req.method === 'POST') {
    if (!ctx.can('hst', 'e')) return A.deny(res, { status: 403, error: 'forbidden' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
    const sheets = clean(b && b.sheets); if (!sheets.length) return res.status(400).json({ error: 'File không có sheet nào' });
    const o = { at: Date.now(), src: b.src === 'me' ? 'me' : 'upload', name: String(b.name || '').slice(0, 120), mod: /^\d{4}-\d\d-\d\dT[\d:.]+Z?$/.test(String(b.mod || '')) ? String(b.mod) : '', by: ctx.email || '', sheets };
    if (redis) await redis([['SET', KEY, pack(o)]]);
    return res.status(200).json(o);
  }
  let cached = null;
  if (redis) { const [s] = await redis([['GET', KEY]]); if (s) cached = unpack(s); }
  const fresh = String(req.query.fresh || '') === '1';
  if (cached && !fresh && Date.now() - cached.at < STALE) return res.status(200).json(cached);
  let d; try { d = await hstDownload(f, ctx.ms || {}); } catch (e) { d = { err: String(e && e.message || e) }; }
  if (d.buf) {
    try {
      const o = { at: Date.now(), src: d.src, name: d.name || '', mod: d.mod || '', sheets: X.parse(d.buf) };
      if (redis) await redis([['SET', KEY, pack(o)]]);
      return res.status(200).json(o);
    } catch (e) { d.err = 'Không đọc được file: ' + String(e.message || e); }
  }
  if (cached) return res.status(200).json(Object.assign(cached, { warn: 'Chưa lấy được bản mới từ SharePoint (' + d.err + '). Đang hiện bản lưu gần nhất.' }));
  return res.status(502).json({ error: 'Chưa lấy được dữ liệu từ SharePoint: ' + d.err, hint: 'graph' });
}


/* Thiết bị (chi phí thiết bị DV02): số liệu sổ kho + bill lưu nén ở 'tb:data' (quyền 'tb').
   GET /api/sp-fetch?tb=1 → số liệu (hoặc {empty:true}); POST /api/sp-fetch?tb=1 body = số liệu đã đọc từ Excel (quyền sửa 'tb') */
const tbClean = (v, d) => { if (d > 6) return null; if (v == null || typeof v === 'number' || typeof v === 'boolean') return (typeof v === 'number' && !isFinite(v)) ? null : v; if (typeof v === 'string') return v.slice(0, 600);
  if (Array.isArray(v)) return v.slice(0, 60000).map((x) => tbClean(x, d + 1)); if (typeof v === 'object') { const o = {}; Object.keys(v).slice(0, 40).forEach((k) => { o[String(k).slice(0, 40)] = tbClean(v[k], d + 1); }); return o; } return null; };
async function tbHandler(req, res) {
  const redis = A.makeRedis(); if (!redis) return res.status(503).json({ error: 'Máy chủ chưa cấu hình lưu trữ' });
  const ctx = await A.context(req, redis); if (!ctx.ok || !ctx.can('tb')) return A.deny(res, ctx.ok ? { status: 403, error: 'forbidden' } : ctx);
  const KEY = 'tb:data';
  if (req.method === 'POST') {
    if (!ctx.can('tb', 'e')) return A.deny(res, { status: 403, error: 'forbidden' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || !Array.isArray(b.bill) || !b.bill.length) return res.status(400).json({ error: 'Số liệu không có dòng bill nào' });
    const keep = ['bill', 'nx', 'plan', 'ncc', 'map', 'issues', 'printed', 'td', 'name', 'sp', 'hash'], o = {};
    keep.forEach((k) => { if (b[k] !== undefined) o[k] = tbClean(b[k], 0); });
    if (o.sp && !/^https:\/\/[^/]+\.sharepoint\.com\//i.test(String(o.sp))) delete o.sp;
    o.at = Date.now(); o.by = ctx.email || '';
    await redis([['SET', KEY, zlib.deflateRawSync(Buffer.from(JSON.stringify(o))).toString('base64')]]);
    return res.status(200).json(o);
  }
  const [s] = await redis([['GET', KEY]]);
  if (!s) return res.status(200).json({ empty: true });
  try { return res.status(200).json(JSON.parse(zlib.inflateRawSync(Buffer.from(s, 'base64')).toString('utf8'))); } catch (e) { return res.status(200).json({ empty: true }); }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.query && req.query.tb) { try { return await tbHandler(req, res); } catch (e) { return res.status(502).json({ error: String(e && e.message || e) }); } }
  if (req.query && req.query.k) { try { return await hstHandler(req, res, String(req.query.k)); } catch (e) { return res.status(502).json({ error: String(e && e.message || e) }); } }
  const redis = A.makeRedis();
  let MS = {};
  if (req.query && req.query.nas) {   // sao lưu NAS: khoá BACKUP_KEY, chỉ tải link SharePoint đã gắn trong app
    const N = require('./_nas');
    if (!redis) return res.status(503).json({ configured: false });
    if (!N.nasOk(req)) { await new Promise(r => setTimeout(r, 800)); return res.status(401).json({ error: 'key' }); }
    const want = String(req.query.u || '').trim(), L = await N.spList(redis);
    if (!L.some(x => x.u === want)) return res.status(403).json({ error: 'Link không có trong cấu hình app' });
    MS = (await A.loadPerm(redis)).ms || {};
  } else if (redis) { const ctx = await A.context(req, redis); if (!ctx.ok || !ctx.can('*', 'e')) return A.deny(res, ctx.ok ? { status: 403, error: 'forbidden' } : ctx); MS = ctx.ms || {}; }
  else { const PIN = process.env.APP_PIN; if (PIN && String(req.headers['x-app-pin'] || '') !== String(PIN)) return res.status(401).json({ error: 'pin' }); }
  let u;
  try { u = new URL(String((req.query && req.query.u) || '').trim()); } catch (e) { return res.status(400).json({ error: 'Link không hợp lệ' }); }
  if (!allowed(u)) return res.status(400).json({ error: 'Chỉ nhận link SharePoint (…sharepoint.com)' });
  const notes = [];
  const send = (buf) => { if (buf.length > MAX) return res.status(413).json({ error: 'File lớn hơn 4 MB' }); const hash = crypto.createHash('sha1').update(buf).digest('hex'); res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('X-File-Hash', hash); res.setHeader('Access-Control-Expose-Headers', 'X-File-Hash'); return res.status(200).send(buf); };
  try {
    const gr = await viaGraph(u.toString(), MS);
    if (gr.buf) return send(gr.buf);
    if (gr.err) notes.push(gr.err);
    for (const c of candidates(u)) {
      const g = await getWithCookies(c);
      if (g.status === 200) {
        if (g.buf.length > MAX) return res.status(413).json({ error: 'File lớn hơn 4 MB' });
        if ((g.buf[0] === 0x50 && g.buf[1] === 0x4b) || (g.buf[0] === 0x25 && g.buf[1] === 0x50 && g.buf[2] === 0x44 && g.buf[3] === 0x46)) { /* Excel (zip) hoặc PDF */
          const hash = crypto.createHash('sha1').update(g.buf).digest('hex');
          res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          res.setHeader('X-File-Hash', hash);
          res.setHeader('Access-Control-Expose-Headers', 'X-File-Hash');
          return res.status(200).send(g.buf);
        }
        notes.push('trang HTML');
      } else if (g.status === 'login') notes.push('chuyển tới ' + g.host);
      else notes.push('lỗi ' + g.status);
    }
    return res.status(403).json({ error: 'Không tải được file: link yêu cầu đăng nhập. Dùng link loại “Anyone with the link” (tắt “Block download”), hoặc để IT cấp quyền Files.Read.All cho app (' + notes.join('; ') + ')' });
  } catch (e) {
    return res.status(502).json({ error: 'Không tải được từ SharePoint: ' + String(e && e.message || e) });
  }
};

// tải file SharePoint (dùng chung cho sao lưu NAS): trả Buffer hoặc ném lỗi
async function download(url, ms) {
  const u = new URL(String(url).trim()); if (!allowed(u)) throw new Error('Chỉ nhận link SharePoint');
  const gr = await viaGraph(u.toString(), ms || {}); if (gr.buf) return gr.buf;
  for (const c of candidates(u)) { const g = await getWithCookies(c); if (g.status === 200 && g.buf && ((g.buf[0] === 0x50 && g.buf[1] === 0x4b) || (g.buf[0] === 0x25 && g.buf[1] === 0x50))) { if (g.buf.length > MAX) throw new Error('File lớn hơn 4 MB'); return g.buf; } }
  throw new Error('Không tải được file: link cần loại “Anyone with the link”');
}
module.exports.download = download;
module.exports.config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '4mb' } } };
