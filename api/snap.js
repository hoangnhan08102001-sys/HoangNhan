// GET /api/snap                → {today, dates:[ngày có thay đổi], first, detail:{ngày:[khoá]}} – để chọn ngày xem lại
// GET /api/snap?dl=YYYY-MM-DD  → toàn bộ dữ liệu đã lưu cuối ngày đó (chỉ Admin) – để tải bản sao lưu
// --- Sao lưu tự động về ổ NAS (chỉ ĐỌC, dùng khoá BACKUP_KEY đặt trong Vercel, gửi qua header x-backup-key) ---
// GET /api/snap?nas=keys        → danh sách khoá dữ liệu, mỗi dòng: <khoá đã mã hoá URL>\t<kiểu>
// GET /api/snap?nas=get&k=<khoá> → {k, type, ttl, v} – nội dung đầy đủ của 1 khoá
// GET /api/snap?nas=splist      → link SharePoint nguồn của từng mục: <link>\t<tên file>
// GET /api/snap?nas=xlsxlist     → khoá có bản Excel, mỗi dòng: <khoá>\t<tên file>;  ?nas=xlsx&k=<khoá> → file .xlsx
// GET /api/snap?nas=blobs       → danh sách tệp/ảnh, mỗi dòng: <id>\t<đuôi>\t<thư mục>\t<tên theo nội dung> (đã mã hoá URL)  (tải tệp qua /api/qc-blob?id=)
const A = require('./_auth');
const SN = require('./_snap');
const crypto = require('crypto'), zlib = require('zlib'), W = require('./_xlsxw');
const SKIP = [/^snap:/, /^snapidx:/, /^qcb:[a-f0-9]+:\d+$/, /^nv:lock:/, /^remind:sent:/];
const { nasOk, spList } = require('./_nas');
const FM = require('./_forms'), A_ = require('./_auth');
// đọc dữ liệu các bộ cần cho mục (qc:<bộ>) → {bộ: {mã: object}}
async function formData(redis, need) {
  const cols = need || [...new Set(FM.FORMS.flatMap((f) => f.need))];
  const vals = await redis(cols.map((c) => ['HGETALL', 'qc:' + c])), A = {};
  cols.forEach((c, i) => { const v = vals[i] || [], o = {}; for (let j = 0; j < v.length; j += 2) { try { o[v[j]] = JSON.parse(v[j + 1]); } catch (e) { o[v[j]] = v[j + 1]; } } A[c] = o; });
  return A;
}
function send(req, res, type, body) {
  res.setHeader('Content-Type', type);
  if (/\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) && body.length > 2048) { res.setHeader('Content-Encoding', 'gzip'); return res.status(200).send(zlib.gzipSync(Buffer.from(body))); }
  return res.status(200).send(body);
}
async function nas(req, res, redis) {
  if (!String(process.env.BACKUP_KEY || '').trim()) return res.status(503).json({ error: 'no_key', message: 'Chưa đặt BACKUP_KEY trong Vercel' });
  if (!nasOk(req)) { await new Promise(r => setTimeout(r, 800)); return res.status(401).json({ error: 'key', message: 'Sai khoá sao lưu' }); }
  const m = String(req.query.nas);
  if (m === 'keys') {
    let cur = '0', all = [];
    for (let i = 0; i < 500; i++) { const [r] = await redis([['SCAN', cur, 'COUNT', '1000']]); cur = String(r[0]); all = all.concat(r[1] || []); if (cur === '0') break; }
    const keys = [...new Set(all)].filter(k => !SKIP.some(x => x.test(k))).sort();
    const types = keys.length ? await redis(keys.map(k => ['TYPE', k])) : [];
    return send(req, res, 'text/plain; charset=utf-8', keys.map((k, i) => encodeURIComponent(k) + '\t' + types[i]).join('\n') + '\n');
  }
  if (m === 'get') {
    const k = String(req.query.k || '');
    if (!k || SKIP.some(x => x.test(k))) return res.status(400).json({ error: 'k' });
    const [t, ttl] = await redis([['TYPE', k], ['TTL', k]]);
    const cmd = { string: ['GET', k], hash: ['HGETALL', k], list: ['LRANGE', k, '0', '-1'], set: ['SMEMBERS', k], zset: ['ZRANGE', k, '0', '-1', 'WITHSCORES'] }[t];
    if (!cmd) return res.status(404).json({ error: 'none', type: t });
    let [v] = await redis([cmd]);
    if (t === 'hash' && Array.isArray(v)) { const o = {}; for (let i = 0; i < v.length; i += 2) o[v[i]] = v[i + 1]; v = o; }
    return send(req, res, 'application/json; charset=utf-8', JSON.stringify({ k, type: t, ttl, v }));
  }
  if (m === 'blobs') {
    const [h] = await redis([['HGETALL', 'qcb:meta']]), ids = new Set();
    for (let i = 0; h && i < h.length; i += 2) if (/^[a-f0-9]{16,64}$/.test(h[i])) ids.add(h[i]);
    const ctx = await blobIndex(redis, ids), out = [], used = new Set();
    for (let i = 0; h && i < h.length; i += 2) {
      const id = h[i]; if (!ids.has(id)) continue;
      let me = {}; try { me = JSON.parse(h[i + 1]) || {}; } catch (e) {}
      const nm = String(me.name || ''), ext = ((nm.match(/\.([A-Za-z0-9]{1,6})$/) || [])[1] || String(me.type || '').split('/')[1] || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'bin';
      const c = ctx.get(id) || { dir: 'Khác (không còn gắn trong app)', name: nm.replace(/\.[A-Za-z0-9]{1,6}$/, '') || id.slice(0, 12) };
      let dir = safe(c.dir) || 'Khác', base = safe(c.name) || id.slice(0, 12), f = base, n = 2;
      while (used.has((dir + '/' + f + '.' + ext).toLowerCase())) f = base + ' (' + n++ + ')';
      used.add((dir + '/' + f + '.' + ext).toLowerCase());
      out.push(id + '\t' + ext + '\t' + encodeURIComponent(dir) + '\t' + encodeURIComponent(f));
    }
    return send(req, res, 'text/plain; charset=utf-8', out.join('\n') + '\n');
  }
  if (m === 'splist') {   // link SharePoint nguồn của từng mục → script tải file qua /api/sp-fetch?nas=1&u=
    const L = await spList(redis);
    return send(req, res, 'text/plain; charset=utf-8', L.map(x => encodeURIComponent(x.u) + '\t' + encodeURIComponent(x.name)).join('\n') + '\n');
  }
  if (m === 'formlist') {   // mục có link SharePoint + có cách điền dữ liệu app vào đúng mẫu file
    const A = await formData(redis, null), out = [];
    for (const f of FM.FORMS) { const u = f.link(A); if (u) out.push(f.id + '\t' + encodeURIComponent(f.name) + '\t' + encodeURIComponent(u)); }
    return send(req, res, 'text/plain; charset=utf-8', out.join('\n') + '\n');
  }
  if (m === 'form') {      // file SharePoint của mục + dữ liệu mới nhất trên app, giữ nguyên định dạng file
    const F = FM.FORMS.find((x) => x.id === String(req.query.id || '')); if (!F) return res.status(400).json({ error: 'id' });
    const A = await formData(redis, F.need), u = F.link(A); if (!u) return res.status(404).json({ error: 'Mục chưa có link SharePoint' });
    const ms = (await A_.loadPerm(redis)).ms || {};
    let buf; try { buf = await require('./sp-fetch').download(u, ms); } catch (e) { return res.status(502).json({ error: String(e && e.message || e) }); }
    let r; try { r = FM.fill(F.id, new Uint8Array(buf), A); } catch (e) { res.setHeader('X-Form-Note', encodeURIComponent('lỗi điền dữ liệu: ' + String(e && e.message || e).slice(0, 200) + ' – giữ nguyên file SharePoint')); r = { buf: new Uint8Array(buf) }; }
    if (!r.buf) r.buf = new Uint8Array(buf);
    if (r.note) res.setHeader('X-Form-Note', encodeURIComponent(r.note));
    const isPdf = r.buf[0] === 0x25 && r.buf[1] === 0x50;
    res.setHeader('Content-Type', isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return res.status(200).send(Buffer.from(r.buf.buffer, r.buf.byteOffset, r.buf.length));
  }
  if (m === 'xlsxlist') {
    let cur = '0', all = [];
    for (let i = 0; i < 500; i++) { const [r] = await redis([['SCAN', cur, 'COUNT', '1000']]); cur = String(r[0]); all = all.concat(r[1] || []); if (cur === '0') break; }
    const keys = [...new Set(all)].filter(k => !SKIP.some(x => x.test(k)) && xname(k)).sort();
    return send(req, res, 'text/plain; charset=utf-8', keys.map(k => encodeURIComponent(k) + '\t' + encodeURIComponent(xname(k))).join('\n') + '\n');
  }
  if (m === 'xlsx') {
    const k = String(req.query.k || '');
    if (!k || SKIP.some(x => x.test(k)) || !xname(k)) return res.status(400).json({ error: 'k' });
    const [t] = await redis([['TYPE', k]]);
    const sheets = await xsheets(redis, k, t);
    const buf = W.book(sheets);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return res.status(200).send(buf);
  }
  return res.status(400).json({ error: 'nas' });
}
// --- đặt tên ảnh/tệp theo nội dung: tìm bản ghi nào trong app đang dùng tệp đó ---
const safe = (x) => String(x || '').replace(/[\u0000-\u001f\/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 110).trim();
const IMGDIR = { pours: 'Đổ bê tông - mặt bằng, biên bản', plans: 'Kế hoạch đổ bê tông - mặt bằng', mbrep: 'Ảnh cập nhật tiến độ đổ bê tông', slreports: 'Mặt bằng sản lượng hằng ngày' };
const vnD = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };
const ymd = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[1] + '-' + m[2] + '-' + m[3] : ''; };
const stripExt = (x) => String(x || '').replace(/\.[A-Za-z0-9]{1,6}$/, '');
function label(col, rec, hold, id) {
  const r = rec && typeof rec === 'object' ? rec : {}, h = hold && typeof hold === 'object' ? hold : {};
  const d = ymd(r.date || r.ngay || r.d || h.date || r.at || '');
  if (col === 'slreports') return 'Mặt bằng sản lượng ' + (d || '');
  const parts = [d];
  for (const k of ['zone', 'lvl', 'name', 'title', 'ten', 'hang_muc', 'grp']) { const v = r[k]; if (v != null && v !== '' && typeof v !== 'object' && !parts.includes(String(v))) parts.push(String(v)); if (parts.length >= 4) break; }
  const orig = stripExt(h.n || h.name || '');
  if (orig && !/^[a-f0-9]{16,64}$/.test(orig) && !/^(IMG|DSC|PXL|image|photo)[_-]?\d*/i.test(orig)) parts.push(orig);
  return parts.filter(Boolean).join(' - ');
}
async function blobIndex(redis, ids) {
  const map = new Map(); if (!ids.size) return map;
  let cur = '0', all = [];
  for (let i = 0; i < 500; i++) { const [r] = await redis([['SCAN', cur, 'MATCH', 'qc:*', 'COUNT', '1000']]); cur = String(r[0]); all = all.concat(r[1] || []); if (cur === '0') break; }
  const cols = [...new Set(all)].filter(k => /^qc:[a-z0-9]+$/.test(k) && !/^qc:(cv|ver|seq)$/.test(k));
  const tp = cols.length ? await redis(cols.map(k => ['TYPE', k])) : [];
  const hs = cols.filter((k, i) => tp[i] === 'hash');
  const vals = hs.length ? await redis(hs.map(k => ['HGETALL', k])) : [];
  const seq = new Map();
  hs.forEach((k, ci) => {
    const col = k.slice(3), v = vals[ci] || [];
    for (let i = 0; i < v.length; i += 2) {
      if (!/[a-f0-9]{16}/.test(v[i + 1] || '')) continue;
      let rec; try { rec = JSON.parse(v[i + 1]); } catch (e) { continue; }
      const walk = (o, holder, depth) => {
        if (depth > 6 || o == null) return;
        if (typeof o === 'string') {
          const m = /^(?:\/_blob\/|\/api\/qc-blob\?id=)?([a-f0-9]{16,64})$/.exec(o);
          if (m && ids.has(m[1]) && !map.has(m[1])) {
            let name = label(col, rec, holder, m[1]);
            const key = col + '|' + name, c = (seq.get(key) || 0) + 1; seq.set(key, c);
            if (c > 1 || /\bphotos\b/.test(JSON.stringify(Object.keys(rec)))) name += ' - ' + String(c).padStart(2, '0');
            map.set(m[1], { dir: IMGDIR[col] || ('Ảnh - ' + (QN[col] || col)), name });
          }
          return;
        }
        if (Array.isArray(o)) { o.forEach(x => walk(x, x && typeof x === 'object' ? x : holder, depth + 1)); return; }
        if (typeof o === 'object') for (const f of Object.keys(o)) walk(o[f], o, depth + 1);
      };
      walk(rec, rec, 0);
    }
  });
  return map;
}
// tên file Excel cho từng bộ dữ liệu (khoá không có tên ở đây thì không xuất Excel – vẫn có trong bản .json)
const QN = { pours: 'Đổ bê tông', plans: 'Kế hoạch đổ bê tông', log: 'Nhật ký đổ bê tông', hscl: 'Hồ sơ chất lượng', vl: 'Vật liệu', mbrep: 'Báo cáo mặt bằng', cfg: 'Cấu hình chung', users: 'Người dùng', sanluong: 'Sản lượng', ipc: 'Theo dõi IPC', haohut: 'Hao hụt', slreports: 'Báo cáo sản lượng', slplans: 'Kế hoạch sản lượng', quanso: 'Quân số nhà thầu phụ', hsipc: 'Hồ sơ IPC', billgs: 'Bill giám sát', tdplan: 'Tiến độ thi công', sl3d: 'Sản lượng 3D', slnhanh: 'Báo cáo nhanh hiện trường', hsnt: 'Hồ sơ nghiệm thu', hsvl: 'Hồ sơ vật liệu', ctk: 'Combine thiết kế' };
const RN = { regedits: 'Register hồ sơ', ncredits: 'NCR', regsets: 'Register - cài đặt', ncrset: 'NCR - cài đặt', bvset: 'Bản vẽ - cài đặt', tiendo: 'Register - tiến độ' };
function xname(k) {
  let m = /^qc:([a-z0-9]+)$/.exec(k); if (m && m[1] !== 'cv' && m[1] !== 'ver' && m[1] !== 'seq') return 'QAQC - ' + m[1] + ' - ' + (QN[m[1]] || m[1]);
  m = /^c:([a-z0-9]+)$/.exec(k); if (m && m[1] !== 'settings') return 'Register - ' + m[1] + ' - ' + (RN[m[1]] || m[1]);
  if (/:items$/.test(k)) return 'Nghiệm thu - ' + k.replace(/:items$/, '');
  if (k === 'tb:data') return 'Thiết bị - chi phí thiết bị';
  if (k === 'audit') return 'Nhật ký thay đổi';
  if (k === 'perm') return 'Phân quyền';
  return '';
}
const J = (s) => { if (typeof s !== 'string') return s; try { return JSON.parse(s); } catch (e) { return s; } };
function subSheets(name, entries, out) { // thêm sheet cho các mảng bản ghi lớn nằm trong từng mục (VD: các dòng của 1 báo cáo)
  for (const [id, v] of entries) {
    if (out.length >= 40 || !v || typeof v !== 'object' || Array.isArray(v)) continue;
    for (const f of Object.keys(v)) {
      const a = v[f];
      if (Array.isArray(a) && a.length >= 3 && a.some(x => x && typeof x === 'object') && out.length < 40) out.push({ name: (entries.length > 1 ? id + '.' : '') + f, rows: W.table(a) });
    }
  }
}
async function xsheets(redis, k, t) {
  const out = [];
  if (t === 'hash') {
    const [v] = await redis([['HGETALL', k]]), e = [];
    for (let i = 0; v && i < v.length; i += 2) e.push([v[i], J(v[i + 1])]);
    out.push({ name: 'Dữ liệu', rows: W.table(e, 'Mã') }); subSheets(k, e, out);
  } else if (t === 'list') {
    const [v] = await redis([['LRANGE', k, '0', '-1']]);
    out.push({ name: 'Dữ liệu', rows: W.table((v || []).map(J)) });
  } else if (t === 'string') {
    const [s] = await redis([['GET', k]]);
    let v = J(s);
    if (k === 'tb:data' && typeof s === 'string') { try { v = JSON.parse(zlib.inflateRawSync(Buffer.from(s, 'base64')).toString('utf8')); } catch (e) { v = {}; } }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const simple = [];
      for (const f of Object.keys(v)) {
        const a = v[f];
        if (Array.isArray(a)) out.push({ name: f, rows: W.table(a) });
        else if (a && typeof a === 'object') out.push({ name: f, rows: W.table(Object.entries(a), 'Mã') });
        else simple.push([f, a]);
      }
      if (simple.length) out.unshift({ name: 'Thông tin', rows: [['Mục', 'Giá trị'], ...simple.map(([a, b]) => [a, b == null ? '' : b])] });
    } else out.push({ name: 'Dữ liệu', rows: W.table(Array.isArray(v) ? v : [v]) });
  }
  return out;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  if (!redis) return res.status(503).json({ configured: false });
  try {
    if (req.query && req.query.nas) return await nas(req, res, redis);
    const ctx = await A.context(req, redis);
    if (!ctx.ok) return A.deny(res, ctx);
    const dl = req.query && req.query.dl;
    if (dl) {
      if (!(await A.owner(req, redis))) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app tải được bản sao lưu' });
      if (!SN.okDate(dl)) return res.status(400).json({ error: 'date' });
      const r = await SN.dumpAt(redis, dl), data = {};
      for (const k in r.data) { const o = {}; for (const id in r.data[k]) { try { o[id] = JSON.parse(r.data[k][id]); } catch (e) { o[id] = r.data[k][id]; } } data[k] = o; }
      return res.status(200).json({ app: 'SunBlanca DV02.3', date: dl, exportedAt: new Date().toISOString(), from: r.from, data });
    }
    const detail = await SN.listDetail(redis), dates = Object.keys(detail).sort();
    const own = await A.owner(req, redis);
    return res.status(200).json({ today: SN.vnDate(), dates, first: dates[0] || null, detail: own ? detail : undefined });
  } catch (e) { return res.status(500).json({ error: String(e && e.message || e) }); }
};

module.exports.config = { maxDuration: 60 };
