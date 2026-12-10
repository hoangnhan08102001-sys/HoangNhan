// Nhắc nhở cập nhật bằng email.
// Mỗi lần có người lưu dữ liệu, _audit.js ghi thời điểm cập nhật cuối của trang vào hash "lastup".
// Đến giờ hẹn (ngày làm việc admin chọn), trang nào quá số ngày cho phép mà chưa cập nhật thì gửi email
// cho người có quyền Sửa trang đó (+ email thêm), và gửi bản tổng hợp cho Admin nếu bật "CC Admin".
// Kích hoạt: Vercel Cron (vercel.json, 1 lần/ngày) + mỗi khi có người mở app sau giờ hẹn (action 'tick').
// Mỗi ngày chỉ gửi 1 lần (khoá remind:sent:<ngày>).
// GET  /api/remind              → cấu hình, lần cập nhật cuối từng trang, nhật ký gửi (chỉ chủ app)
// GET  /api/remind?cron=1       → Vercel Cron
// POST /api/remind {action:'save', cfg} | {action:'run'} | {action:'test'} (chủ app) | {action:'tick'} (người dùng app)
// Gửi mail: Microsoft 365 (Graph, biến MAIL_CLIENT_SECRET + MAIL_FROM; tuỳ chọn MAIL_TENANT_ID, MAIL_CLIENT_ID)
//           hoặc Resend (RESEND_API_KEY + MAIL_FROM).
const A = require('./_auth');

const PAGES = [
  ['reg', 'Register', './#danh-sach', 7], ['hs', 'Hồ sơ công việc', 'be-tong.html#hs-all', 7], ['vl', 'Hồ sơ vật liệu', 'be-tong.html#vl-all', 7],
  ['hsipc', 'Hồ sơ IPC', 'ho-so-ipc.html', 7], ['kh', 'Kế hoạch thí nghiệm', 'be-tong.html#kh-all', 3], ['nt', 'Kế hoạch nghiệm thu', 'nghiem-thu.html', 1],
  ['td', 'Tiến độ thi công', 'tien-do.html', 7], ['sl', 'Sản lượng thi công 3D', 'sl-mat-bang.html', 1], ['qs', 'Quân số nhà thầu phụ', 'quan-so.html', 1],
  ['hh', 'Báo cáo hao hụt bê tông', 'hao-hut.html', 3], ['hht', 'Báo cáo hao hụt thép', 'hao-hut-thep.html', 30], ['ipc', 'Theo dõi IPC & Phát sinh', 'ipc.html', 15],
  ['bill', 'Thống kê bill theo giám sát', 'bill-gs.html', 16]
];
// trang dùng chung dữ liệu: Phát sinh & PL ghi vào 'ipc'
const KEYS = PAGES.map(p => p[0]);
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vn = (t = Date.now()) => new Date(t + 7 * 3600e3);
const vnDay = t => vn(t).toISOString().slice(0, 10);
const dd = d => d ? d.split('-').reverse().join('/') : '';

function defCfg() {
  const rules = {}; for (const [k, , , d] of PAGES) rules[k] = { on: ['sl', 'nt', 'qs', 'hh'].includes(k), d, to: '' };
  return { on: false, hour: 8, wd: [1, 2, 3, 4, 5, 6], cc: true, rules };
}
function clean(c) {
  const o = defCfg(); c = c || {};
  o.on = !!c.on; o.cc = c.cc !== false;
  o.hour = Math.min(23, Math.max(0, Math.round(+c.hour || 0)));
  if (Array.isArray(c.wd)) o.wd = [...new Set(c.wd.map(Number).filter(x => x >= 0 && x <= 6))];
  for (const k of KEYS) {
    const r = (c.rules || {})[k]; if (!r) continue;
    o.rules[k] = { on: !!r.on, d: Math.min(365, Math.max(1, Math.round(+r.d || 1))), to: String(r.to || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(x => EM.test(x)).join(', ') };
  }
  return o;
}

// thời điểm cập nhật cuối của từng trang; lần đầu lấy từ nhật ký chỉnh sửa
async function lastUpdates(redis) {
  const [h] = await redis([['HGETALL', 'lastup']]);
  const o = {}; for (let i = 0; i < (h || []).length; i += 2) o[h[i]] = h[i + 1];
  const [boot] = await redis([['GET', 'lastup:boot']]);
  if (!boot) {
    const miss = new Set(KEYS.filter(k => !o[k]));
    for (let s = 0; s < 20000 && miss.size; s += 2000) {
      const [rows] = await redis([['LRANGE', 'audit', String(s), String(s + 1999)]]);
      if (!rows || !rows.length) break;
      for (const r of rows) { const x = parse(r, null); if (x && x.p && miss.has(x.p)) { o[x.p] = x.t; miss.delete(x.p); } }
    }
    const set = Object.entries(o).filter(([k]) => KEYS.includes(k));
    await redis([...(set.length ? [['HSET', 'lastup', ...set.flat()]] : []), ['SET', 'lastup:boot', '1']]);
  }
  return o;
}

function mailCfg(ms) {
  const e = process.env, from = String(e.MAIL_FROM || '').trim();
  if (e.RESEND_API_KEY && from) return { via: 'resend', from };
  const tenant = e.MAIL_TENANT_ID || ms.tenant, client = e.MAIL_CLIENT_ID || ms.client;
  if (e.MAIL_CLIENT_SECRET && from && tenant && client) return { via: 'graph', from, tenant, client };
  return { via: null, from };
}
async function send(mc, to, cc, subject, html) {
  if (mc.via === 'resend') {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: mc.from, to, cc: cc.length ? cc : undefined, subject, html }) });
    if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return;
  }
  if (mc.via === 'graph') {
    const tr = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(mc.tenant) + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: mc.client, client_secret: process.env.MAIL_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default' }) });
    const tj = await tr.json().catch(() => ({}));
    if (!tr.ok || !tj.access_token) throw new Error('Microsoft token: ' + (tj.error_description || tj.error || tr.status));
    const ad = a => a.map(x => ({ emailAddress: { address: x } }));
    const r = await fetch('https://graph.microsoft.com/v1.0/users/' + encodeURIComponent(mc.from) + '/sendMail', { method: 'POST', headers: { Authorization: 'Bearer ' + tj.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { subject, body: { contentType: 'HTML', content: html }, toRecipients: ad(to), ccRecipients: ad(cc) }, saveToSentItems: true }) });
    if (!r.ok) throw new Error('Microsoft sendMail ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return;
  }
  throw new Error('Chưa cài đặt hộp thư gửi (xem hướng dẫn trên trang Phân quyền)');
}

function overdue(cfg, last) {
  const today = vnDay(), out = [];
  for (const [k, name, url] of PAGES) {
    const r = cfg.rules[k]; if (!r || !r.on) continue;
    const ld = last[k] ? vnDay(Date.parse(last[k])) : '';
    const days = ld ? Math.round((Date.parse(today) - Date.parse(ld)) / 864e5) : null;
    if (days === null || days >= r.d) out.push({ k, name, url, ld, days, lim: r.d, extra: r.to ? r.to.split(', ') : [] });
  }
  return out;
}
function recipients(perm, k) {
  const ed = Object.entries(perm.users || {}).filter(([e, u]) => !perm.admins.includes(e) && A.pageOf(u, k) === 'e').map(([e]) => e);
  return ed.length ? ed : [...perm.admins];
}
function nameOf(perm, e) { const u = (perm.users || {})[e]; return (u && u.n) || e; }

function body(base, hi, items, footer) {
  const rows = items.map(x => `<tr><td style="padding:6px 10px;border:1px solid #D8DEE5"><a href="${esc(base + x.url)}">${esc(x.name)}</a></td><td style="padding:6px 10px;border:1px solid #D8DEE5">${x.ld ? esc(dd(x.ld)) : 'Chưa có lần cập nhật nào'}</td><td style="padding:6px 10px;border:1px solid #D8DEE5;text-align:center;color:#b3261e;font-weight:700">${x.days === null ? '—' : x.days + ' ngày'}</td><td style="padding:6px 10px;border:1px solid #D8DEE5;text-align:center">${x.lim} ngày</td>${x.who ? `<td style="padding:6px 10px;border:1px solid #D8DEE5">${esc(x.who)}</td>` : ''}</tr>`).join('');
  const who = items.some(x => x.who);
  return `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#16263A"><p>${hi}</p>
<table style="border-collapse:collapse;font-size:14px"><tr style="background:#17324D;color:#fff"><th style="padding:6px 10px;text-align:left">Trang</th><th style="padding:6px 10px;text-align:left">Cập nhật cuối</th><th style="padding:6px 10px">Chưa cập nhật</th><th style="padding:6px 10px">Hạn cho phép</th>${who ? '<th style="padding:6px 10px;text-align:left">Người được nhắc</th>' : ''}</tr>${rows}</table>
<p>${footer}</p><p style="color:#4A5A6C;font-size:12px">Email tự động từ App QAQC &amp; Tiến độ – Sun Blanca DV02.3 · <a href="${esc(base)}">${esc(base.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></p></div>`;
}

async function run(redis, req, opt) {
  const { perm, ms } = await A.loadPerm(redis);
  const [c] = await redis([['GET', 'remind:cfg']]);
  const cfg = clean(parse(c, null) || defCfg());
  const now = vn(), today = vnDay();
  if (!opt.force) {
    if (!cfg.on) return { sent: 0, skip: 'off' };
    if (!cfg.wd.includes(now.getUTCDay()) || now.getUTCHours() < cfg.hour) return { sent: 0, skip: 'notyet' };
  }
  const mc = mailCfg(ms);
  if (!mc.via) return { sent: 0, skip: 'nomail', error: 'Chưa cài đặt hộp thư gửi' };
  if (!opt.force && !opt.test) {
    const [ok] = await redis([['SET', 'remind:sent:' + today, String(Date.now()), 'NX', 'EX', '172800']]);
    if (!ok) return { sent: 0, skip: 'done' };
  }
  const base = 'https://' + String(req.headers['x-forwarded-host'] || req.headers.host || 'sunblanca-rgdv023.vercel.app').split(',')[0].trim() + '/';
  const last = await lastUpdates(redis);
  let list = overdue(cfg, last);
  const log = { t: new Date().toISOString(), by: opt.by || 'tự động', mails: [], errors: [] };
  if (opt.test) {
    if (!list.length) list = [{ k: 'sl', name: 'Sản lượng thi công 3D (ví dụ)', url: 'sl-mat-bang.html', ld: vnDay(Date.now() - 2 * 864e5), days: 2, lim: 1, extra: [] }];
    try { await send(mc, [opt.test], [], '[Thử] Nhắc cập nhật app DV02.3', body(base, 'Đây là email <b>gửi thử</b>. Email nhắc thật sẽ có dạng như sau:', list, 'Bấm vào tên trang để mở và cập nhật.')); log.mails.push(opt.test); }
    catch (e) { log.errors.push(String(e.message || e)); }
    log.test = true;
  } else if (list.length) {
    const per = new Map();
    for (const x of list) { x.to = [...new Set([...recipients(perm, x.k), ...x.extra])]; x.who = x.to.map(e => nameOf(perm, e)).join(', '); for (const e of x.to) { if (!per.has(e)) per.set(e, []); per.get(e).push(x); } }
    for (const [e, items] of per) {
      try { await send(mc, [e], [], 'Nhắc cập nhật app DV02.3 – ' + items.length + ' trang quá hạn', body(base, 'Chào ' + esc(nameOf(perm, e)) + ',<br>Các trang bạn phụ trách đã quá hạn cập nhật:', items.map(x => ({ ...x, who: '' })), 'Bấm vào tên trang để mở và cập nhật. Sau khi lưu, trang sẽ không còn bị nhắc.')); log.mails.push(e); }
      catch (err) { log.errors.push(e + ': ' + String(err.message || err)); }
    }
    if (cfg.cc && perm.admins.length) {
      try { await send(mc, perm.admins, [], 'Tổng hợp nhắc cập nhật app DV02.3 – ' + dd(today), body(base, 'Tổng hợp các trang quá hạn cập nhật hôm nay và người đã được nhắc:', list, '')); log.mails.push('Admin (tổng hợp)'); }
      catch (err) { log.errors.push('Admin: ' + String(err.message || err)); }
    }
  }
  log.pages = list.map(x => x.name);
  await redis([['LPUSH', 'remind:log', JSON.stringify(log)], ['LTRIM', 'remind:log', '0', '99']]);
  return { sent: log.mails.length, pages: log.pages, errors: log.errors };
}

// ---------- Nhắc việc qua mail (trang nhac-viec.html, chỉ Admin) ----------
// Lịch: once (ngày + giờ) | weekly (các thứ trong tuần + giờ; chọn đủ 7 ngày = hằng ngày) | monthly (ngày trong tháng + giờ)
// Người nhận: email, 'edit:<trang>' (mọi người có quyền Sửa trang đó), 'all' (mọi người trong bảng phân quyền)
const JK = 'nv:jobs';
const hhmm = v => /^\d{2}:\d{2}$/.test(v || '') ? v : '08:00';
function cleanJob(j, by) {
  j = j || {};
  const id = /^[a-z0-9]{6,20}$/.test(j.id || '') ? j.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const tok = a => [...new Set((Array.isArray(a) ? a : String(a || '').split(/[\s,;]+/)).map(x => String(x).trim().toLowerCase()).filter(x => EM.test(x) || x === 'all' || /^edit:[a-z]+$/.test(x) && KEYS.includes(x.slice(5))))].slice(0, 80);
  const sc = j.sched || {}, type = ['once', 'weekly', 'monthly'].includes(sc.type) ? sc.type : 'weekly';
  return {
    id, title: String(j.title || '').trim().slice(0, 150) || 'Nhắc việc', body: String(j.body || '').slice(0, 5000),
    to: tok(j.to), cc: tok(j.cc), page: KEYS.includes(j.page) ? j.page : '', on: j.on !== false, sig: /^[^\s]{1,120}$/.test(j.sig || '') ? String(j.sig).toLowerCase() : '',
    sched: { type, date: /^\d{4}-\d{2}-\d{2}$/.test(sc.date || '') ? sc.date : vnDay(), time: hhmm(sc.time), wd: Array.isArray(sc.wd) ? [...new Set(sc.wd.map(Number).filter(x => x >= 0 && x <= 6))] : [1, 2, 3, 4, 5, 6], dom: Math.min(31, Math.max(1, Math.round(+sc.dom || 1))) },
    by: j.by || by || '', t: j.t || new Date().toISOString(), last: j.last || '', sentAt: j.sentAt || '', err: j.err || ''
  };
}
function occOf(j, t = Date.now()) { // lần cần gửi gần nhất đã tới hạn (khoá), hoặc '' nếu chưa tới
  const n = vn(t), day = n.toISOString().slice(0, 10), hm = n.toISOString().slice(11, 16), s = j.sched;
  if (s.type === 'once') return (day + ' ' + hm) >= (s.date + ' ' + s.time) ? s.date + ' ' + s.time : '';
  if (hm < s.time) return '';
  if (s.type === 'weekly') return s.wd.includes(n.getUTCDay()) ? day : '';
  const dim = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 0)).getUTCDate();
  return n.getUTCDate() === Math.min(s.dom, dim) ? day : '';
}
function nextOf(j) { // lần gửi kế tiếp (hiển thị)
  if (!j.on) return '';
  const s = j.sched, now = vn(), hm = now.toISOString().slice(11, 16);
  if (s.type === 'once') return j.last ? '' : s.date + ' ' + s.time + ((now.toISOString().slice(0, 10) + ' ' + hm) >= (s.date + ' ' + s.time) ? ' (đang chờ gửi)' : '');
  for (let i = 0; i < 62; i++) {
    const n = vn(Date.now() + i * 864e5), day = n.toISOString().slice(0, 10);
    const dim = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 0)).getUTCDate();
    const ok = s.type === 'weekly' ? s.wd.includes(n.getUTCDay()) : n.getUTCDate() === Math.min(s.dom, dim);
    if (!ok) continue;
    if (i === 0 && hm >= s.time) { if (j.last !== day) return day + ' ' + s.time + ' (đang chờ gửi)'; continue; }
    return day + ' ' + s.time;
  }
  return '';
}
function expand(perm, list) {
  const out = new Set();
  for (const x of list) {
    if (x === 'all') { for (const e of [...perm.admins, ...Object.keys(perm.users || {})]) out.add(e); }
    else if (x.startsWith('edit:')) { const k = x.slice(5); for (const [e, u] of Object.entries(perm.users || {})) if (!perm.admins.includes(e) && A.pageOf(u, k) === 'e') out.add(e); }
    else out.add(x);
  }
  return [...out];
}
// Chữ ký email của từng Admin: hash nv:sig {email → {text, img (data URL), v}}; ảnh chữ ký phục vụ công khai qua GET /api/remind?sig=<id>
const SK = 'nv:sig';
const sigId = e => require('crypto').createHash('sha256').update(String(e || '').toLowerCase()).digest('hex').slice(0, 20);
async function getSig(redis, e) { if (!e) return null; const [v] = await redis([['HGET', SK, String(e).toLowerCase()]]); return parse(v, null); }
function sigHtml(base, e, sg) {
  if (!sg || (!sg.text && !sg.img)) return '';
  const lines = String(sg.text || '').split('\n').map((l, i) => i === 0 ? '<b>' + esc(l) + '</b>' : esc(l)).join('<br>');
  return `<div style="margin-top:18px;padding-top:10px;border-top:1px solid #D8DEE5;font-size:13px;line-height:1.5;color:#16263A">${sg.img ? `<img src="${esc(base + 'api/remind?sig=' + sigId(e) + '&v=' + (sg.v || 1))}" alt="Chữ ký" style="max-height:90px;max-width:260px;display:block;margin-bottom:6px">` : ''}${lines}</div>`;
}
function jobHtml(base, j, by, sig) {
  const pg = PAGES.find(p => p[0] === j.page);
  const body = esc(j.body).replace(/\n/g, '<br>');
  return `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#16263A"><div style="background:#17324D;color:#fff;padding:10px 14px;border-radius:6px 6px 0 0;font-weight:700">${esc(j.title)}</div><div style="border:1px solid #D8DEE5;border-top:0;padding:14px;border-radius:0 0 6px 6px">${body || ''}${pg ? `<p style="margin-top:14px"><a href="${esc(base + pg[2])}" style="background:#1E88F0;color:#fff;padding:7px 14px;border-radius:6px;text-decoration:none;font-weight:600">Mở trang ${esc(pg[1])}</a></p>` : ''}${sig || ''}</div><p style="color:#4A5A6C;font-size:12px">Nhắc việc tự động từ App QAQC &amp; Tiến độ – Sun Blanca DV02.3${by ? ' · tạo bởi ' + esc(by) : ''}</p></div>`;
}
async function loadJobs(redis) { const [h] = await redis([['HGETALL', JK]]); const o = []; for (let i = 0; i < (h || []).length; i += 2) { const j = parse(h[i + 1], null); if (j) o.push(j); } return o; }
async function sendJob(redis, req, perm, mc, j, who) {
  const base = 'https://' + String(req.headers['x-forwarded-host'] || req.headers.host || 'sunblanca-rgdv023.vercel.app').split(',')[0].trim() + '/';
  const to = expand(perm, j.to), cc = expand(perm, j.cc).filter(e => !to.includes(e));
  if (!to.length) throw new Error('Không có người nhận');
  const sig = j.sig ? sigHtml(base, j.sig, await getSig(redis, j.sig)) : '';
  await send(mc, to, cc, j.title, jobHtml(base, j, (perm.users[j.by] && perm.users[j.by].n) || j.by, sig));
  await redis([['LPUSH', 'remind:log', JSON.stringify({ t: new Date().toISOString(), by: who, job: j.title, pages: [], mails: to.concat(cc), errors: [] })], ['LTRIM', 'remind:log', '0', '99']]);
  return to.length + cc.length;
}
async function runJobs(redis, req) {
  const jobs = (await loadJobs(redis)).filter(j => j.on);
  if (!jobs.length) return { jobs: 0 };
  const { perm, ms } = await A.loadPerm(redis); const mc = mailCfg(ms); if (!mc.via) return { jobs: 0, error: 'nomail' };
  let n = 0;
  for (const j0 of jobs) {
    const j = cleanJob(j0), occ = occOf(j);
    if (!occ || j.last === occ) continue;
    const [ok] = await redis([['SET', 'nv:lock:' + j.id + ':' + occ, '1', 'NX', 'EX', '172800']]);
    if (!ok) continue;
    j.last = occ; j.sentAt = new Date().toISOString(); j.err = '';
    try { await sendJob(redis, req, perm, mc, j, 'tự động'); n++; } catch (e) { j.err = String(e.message || e).slice(0, 300); }
    if (j.sched.type === 'once') j.on = false;
    await redis([['HSET', JK, j.id, JSON.stringify(j)]]);
  }
  return { jobs: n };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  if (!redis) return res.status(503).json({ configured: false });
  try {
    const q = req.query || {};
    if (req.method === 'GET' && q.sig) {
      const [h] = await redis([['HGETALL', SK]]);
      for (let i = 0; i < (h || []).length; i += 2) if (sigId(h[i]) === String(q.sig)) {
        const sg = parse(h[i + 1], null), m = /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec((sg && sg.img) || '');
        if (!m) break;
        res.setHeader('Content-Type', m[1]); res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.status(200).send(Buffer.from(m[2], 'base64'));
      }
      return res.status(404).json({ error: 'sig' });
    }
    if (req.method === 'GET' && q.cron) {
      const sec = process.env.CRON_SECRET;
      const ok = sec ? String(req.headers.authorization || '') === 'Bearer ' + sec : /vercel-cron/i.test(String(req.headers['user-agent'] || ''));
      if (!ok) return res.status(401).json({ error: 'cron' });
      const jr = await runJobs(redis, req);
      return res.status(200).json({ ...(await run(redis, req, { by: 'lịch tự động' })), ...jr });
    }
    const b = req.method === 'POST' ? (typeof req.body === 'string' ? parse(req.body, {}) : (req.body || {})) : {};
    if (req.method === 'POST' && b.action === 'tick') {
      const ctx = await A.context(req, redis);
      if (!ctx.ok) return A.deny(res, ctx);
      const jr = await runJobs(redis, req);
      return res.status(200).json({ ...(await run(redis, req, {})), ...jr });
    }
    if (req.method === 'POST' && /^job/.test(b.action || '')) {
      const ctx = await A.context(req, redis);
      if (!ctx.ok) return A.deny(res, ctx);
      if (!ctx.admin) return res.status(403).json({ error: 'forbidden', message: 'Chỉ Admin dùng được trang Nhắc việc' });
      const who = ctx.email || 'admin';
      if (b.action === 'jobs') {
        const { perm, ms } = await A.loadPerm(redis), mc = mailCfg(ms);
        const users = [...new Set([...perm.admins, ...Object.keys(perm.users || {})])].map(e => ({ e, n: nameOf(perm, e) }));
        const jobs = (await loadJobs(redis)).map(j => { j = cleanJob(j); j.next = nextOf(j); return j; }).sort((a, c) => (c.t || '').localeCompare(a.t || ''));
        const [lg] = await redis([['LRANGE', 'remind:log', '0', '49']]);
        const mySig = await getSig(redis, who);
        return res.status(200).json({ me: who, mySig: mySig ? { text: mySig.text || '', img: mySig.img || '' } : null, jobs, users, pages: PAGES.map(([k, n]) => ({ k, n })), mail: { via: mc.via, from: mc.from }, log: (lg || []).map(x => parse(x, null)).filter(x => x && x.job), today: vnDay(), now: vn().toISOString().slice(11, 16) });
      }
      if (b.action === 'jobSave') {
        const old = b.job && b.job.id ? parse((await redis([['HGET', JK, b.job.id]]))[0], null) : null;
        const j = cleanJob({ ...(old || {}), ...b.job, sig: b.job && b.job.useSig ? ((old && old.sig) || who) : '', by: old ? old.by : who, t: old ? old.t : undefined, last: '' }, who);
        // lịch giữ nguyên → giữ mốc đã gửi; lịch mới/đổi → lần đã qua trong hôm nay coi như xong, chờ lần kế tiếp (trừ nhắc 1 lần)
        if (old && JSON.stringify(cleanJob(old).sched) === JSON.stringify(j.sched)) j.last = old.last || '';
        else if (j.sched.type !== 'once') j.last = occOf(j) || '';
        if (!j.to.length) return res.status(400).json({ error: 'to', message: 'Chọn ít nhất 1 người nhận' });
        await redis([['HSET', JK, j.id, JSON.stringify(j)]]);
        return res.status(200).json({ ok: true, job: j });
      }
      if (b.action === 'jobSig') {
        const text = String(b.text || '').replace(/\r/g, '').slice(0, 1000), img = String(b.img || '');
        if (img && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(img)) return res.status(400).json({ error: 'img', message: 'Ảnh chữ ký phải là PNG hoặc JPG' });
        if (img.length > 300000) return res.status(400).json({ error: 'img', message: 'Ảnh chữ ký quá lớn (tối đa ~200 KB)' });
        if (!text.trim() && !img) { await redis([['HDEL', SK, who]]); return res.status(200).json({ ok: true, sig: null }); }
        const old = await getSig(redis, who);
        const sg = { text, img, v: ((old && old.v) || 0) + 1, t: new Date().toISOString() };
        await redis([['HSET', SK, who, JSON.stringify(sg)]]);
        return res.status(200).json({ ok: true, sig: { text, img } });
      }
      if (b.action === 'jobDel') { await redis([['HDEL', JK, String(b.id || '')]]); return res.status(200).json({ ok: true }); }
      if (b.action === 'jobSend') {
        const j = parse((await redis([['HGET', JK, String(b.id || '')]]))[0], null);
        if (!j) return res.status(404).json({ error: 'job', message: 'Không tìm thấy nhắc việc' });
        const { perm, ms } = await A.loadPerm(redis), mc = mailCfg(ms);
        if (!mc.via) return res.status(400).json({ error: 'nomail', message: 'Chưa cài đặt hộp thư gửi (xem trang Phân quyền)' });
        const n = await sendJob(redis, req, perm, mc, cleanJob(j), who);
        return res.status(200).json({ ok: true, sent: n });
      }
      return res.status(400).json({ error: 'action' });
    }
    const own = await A.manager(req, redis);
    if (!own) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app hoặc Admin' });
    if (req.method === 'GET') {
      const { perm, ms } = await A.loadPerm(redis);
      const [c, lg] = await redis([['GET', 'remind:cfg'], ['LRANGE', 'remind:log', '0', '29']]);
      const last = await lastUpdates(redis), mc = mailCfg(ms);
      const who = {}; for (const [k] of PAGES) who[k] = recipients(perm, k).map(e => nameOf(perm, e));
      return res.status(200).json({ cfg: clean(parse(c, null) || defCfg()), pages: PAGES.map(([k, n, u, d]) => ({ k, n, u, d })), last, who, mail: { via: mc.via, from: mc.from }, log: (lg || []).map(x => parse(x, null)).filter(Boolean), today: vnDay() });
    }
    if (req.method === 'POST') {
      if (b.action === 'save') { const cfg = clean(b.cfg); await redis([['SET', 'remind:cfg', JSON.stringify(cfg)]]); return res.status(200).json({ ok: true, cfg }); }
      if (b.action === 'run') return res.status(200).json(await run(redis, req, { force: true, by: own.email }));
      if (b.action === 'test') return res.status(200).json(await run(redis, req, { force: true, test: own.email, by: own.email }));
      return res.status(400).json({ error: 'action' });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
