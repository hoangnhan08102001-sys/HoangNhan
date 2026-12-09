// Tải file Excel từ link chia sẻ SharePoint (loại "Anyone with the link") để app tự cập nhật.
// Giữ cookie khách qua các bước chuyển hướng của SharePoint; thử thêm đường download.aspx?share=.
const crypto = require('crypto');
const A = require('./_auth');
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

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  let MS = {};
  if (redis) { const ctx = await A.context(req, redis); if (!ctx.ok || !ctx.can('*', 'e')) return A.deny(res, ctx.ok ? { status: 403, error: 'forbidden' } : ctx); MS = ctx.ms || {}; }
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
        if (g.buf[0] === 0x50 && g.buf[1] === 0x4b) {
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
