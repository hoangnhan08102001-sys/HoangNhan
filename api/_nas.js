// Dùng chung cho sao lưu về NAS: kiểm khoá BACKUP_KEY (chỉ đọc) và tìm các link SharePoint đã gắn trong từng mục của app.
const crypto = require('crypto'), zlib = require('zlib');
function nasOk(req) {
  const want = String(process.env.BACKUP_KEY || '').trim(), got = String(req.headers['x-backup-key'] || '').trim();
  if (want.length < 24 || !got) return false;
  const a = crypto.createHash('sha256').update(want).digest(), b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}
// tên file SharePoint theo mục (bộ dữ liệu/mã cấu hình) – cái nào không có thì dùng tên bộ dữ liệu
const SPN = {
  'cfg/sphs': 'Đổ bê tông - Hồ sơ công việc', 'cfg/spvl': 'Vật liệu', 'cfg/ckhs': 'Tự kiểm hồ sơ trước khi gửi CĐT',
  'haohut/sp': 'Hao hụt bê tông', 'ipc/sp': 'Theo dõi IPC và Phát sinh', 'tdplan/cfg-sp': 'Tiến độ thi công',
  'hsipc/cfg-sp': 'Hồ sơ IPC', 'hsnt/cfg-sp': 'Hồ sơ nghiệm thu DV02.1', 'hsnt/occ1-cfg-sp': 'Hồ sơ nghiệm thu OCC1', 'hsvl/cfg-sp': 'Hồ sơ vật liệu',
  'settings/reg': 'Register hồ sơ', 'settings/ncr': 'NCR', 'settings/td': 'Register - Tiến độ', 'tb/sp': 'Thiết bị - sổ kho'
};
const SRC = new Set(['cfg/sphs', 'cfg/spvl', 'ipc/sp', 'haohut/sp', 'quanso/cfg', 'hsipc/cfg-sp', 'tdplan/cfg-sp', 'hsnt/cfg-sp', 'hsnt/occ1-cfg-sp', 'hsvl/cfg-sp', 'ctk/cfg-sp', 'billgs/cfg-sp']);
const COLN = { quanso: 'Quân số nhà thầu phụ', haohut: 'Hao hụt', ipc: 'Theo dõi IPC', tdplan: 'Tiến độ thi công', hsipc: 'Hồ sơ IPC', hsnt: 'Hồ sơ nghiệm thu', hsvl: 'Hồ sơ vật liệu', ctk: 'Combine thiết kế', billgs: 'Bill giám sát' };
const SPRE = /^https:\/\/[a-z0-9.-]+\.sharepoint\.com\/\S+$/i;
const J = (s) => { if (typeof s !== 'string') return s; try { return JSON.parse(s); } catch (e) { return s; } };
function collect(v, base, out, path) {
  if (v == null) return;
  if (typeof v === 'string') { const s = v.trim(); if (SPRE.test(s)) out.push({ u: s, base, path }); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => collect(x, base, out, path)); return; }
  if (typeof v === 'object') for (const k of Object.keys(v)) collect(v[k], base, out, path ? path + '.' + k : k);
}
async function spList(redis) {
  let cur = '0', all = [];
  for (let i = 0; i < 500; i++) { const [r] = await redis([['SCAN', cur, 'MATCH', 'qc:*', 'COUNT', '1000']]); cur = String(r[0]); all = all.concat(r[1] || []); if (cur === '0') break; }
  const cols = [...new Set(all)].filter(k => /^qc:[a-z0-9]+$/.test(k) && !/^qc:(cv|ver|seq)$/.test(k));
  const tp = cols.length ? await redis(cols.map(k => ['TYPE', k])) : [];
  const hs = cols.filter((k, i) => tp[i] === 'hash');
  const cmds = hs.map(k => ['HGETALL', k]).concat([['HGETALL', 'c:settings'], ['GET', 'tb:data']]);
  const vals = await redis(cmds), found = [];
  hs.forEach((k, ci) => {
    const col = k.slice(3), v = vals[ci] || [];
    for (let i = 0; i < v.length; i += 2) {
      const id = v[i];
      if (!SRC.has(col + '/' + id)) continue;   // chỉ link file nguồn của từng mục (không lấy thư mục hợp đồng, link hồ sơ lẻ…)
      collect(J(v[i + 1]), SPN[col + '/' + id] || ((COLN[col] || col) + (col === 'cfg' ? ' - ' + id : '')), found, '');
    }
  });
  const st = vals[hs.length] || [];
  for (let i = 0; i < st.length; i += 2) if (st[i] === 'sp') { const v = J(st[i + 1]) || {}; for (const k of ['reg', 'ncr', 'td']) if (typeof v[k] === 'string') collect(v[k], SPN['settings/' + k], found, ''); }
  const tbs = vals[hs.length + 1];
  if (typeof tbs === 'string') { try { const t = JSON.parse(zlib.inflateRawSync(Buffer.from(tbs, 'base64')).toString('utf8')); if (t && t.sp) collect(t.sp, SPN['tb/sp'], found, ''); } catch (e) {} }
  // gộp trùng link; nhiều link trong cùng mục thì đánh số
  const seen = new Map(), cnt = new Map(), out = [];
  for (const f of found) { if (seen.has(f.u)) continue; seen.set(f.u, 1); cnt.set(f.base, (cnt.get(f.base) || 0) + 1); }
  const idx = new Map();
  for (const f of found) {
    if (idx.has('u|' + f.u)) continue; idx.set('u|' + f.u, 1);
    const n = (idx.get(f.base) || 0) + 1; idx.set(f.base, n);
    out.push({ u: f.u, name: cnt.get(f.base) > 1 ? f.base + ' - ' + String(n).padStart(2, '0') : f.base });
  }
  return out;
}
module.exports = { nasOk, spList };
