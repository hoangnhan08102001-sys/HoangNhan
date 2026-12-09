// Nhật ký chỉnh sửa: mỗi lần ghi dữ liệu, máy chủ ghi lại ai (email đăng nhập Microsoft, hoặc tên trên máy khi dùng mã PIN chung),
// lúc nào, trang nào, mục nào và trường nào đổi từ giá trị gì sang giá trị gì. Lưu trong Redis list "audit" (giữ 20.000 dòng mới nhất).
const KEEP = 20000;
const LABEL = ['name', 'w', 'code', 'pl', 'cong_viec', 'n', 'ten', 'title', 'date', 'bb', 'ipc'];
const short = (v) => { if (v == null || v === '') return ''; let s = typeof v === 'object' ? JSON.stringify(v) : String(v); return s.length > 120 ? s.slice(0, 117) + '…' : s; };
const SKIP = new Set(['at', 'by', 'ts', 'updatedAt', 'src', 'order', 'row']);
function diff(a, b) {
  const out = [];
  const ka = a && typeof a === 'object' ? a : {}, kb = b && typeof b === 'object' ? b : {};
  for (const k of new Set([...Object.keys(ka), ...Object.keys(kb)])) {
    if (SKIP.has(k)) continue;
    const ea = ka[k] === '' || ka[k] == null, eb = kb[k] === '' || kb[k] == null; if (ea && eb) continue;
    const x = JSON.stringify(ka[k] ?? null), y = JSON.stringify(kb[k] ?? null);
    if (x !== y) out.push({ f: k, a: short(ka[k]), b: short(kb[k]) });
    if (out.length >= 12) { out.push({ f: '…', a: '', b: 'và các trường khác' }); break; }
  }
  return out;
}
function label(o, id) { if (o && typeof o === 'object') for (const k of LABEL) if (o[k]) return short(o[k]); return id; }
function who(req, ctx) {
  if (ctx && ctx.mode === 'ms' && ctx.email) return { u: ctx.email, n: ctx.name || ctx.email };
  let n = ''; try { n = decodeURIComponent(String(req.headers['x-app-name'] || '')).slice(0, 60); } catch (e) {}
  return { u: null, n: (n ? n + ' ' : '') + '(mã PIN chung)' };
}
// list: [{p: trang, c: bộ dữ liệu, id, act: 'add'|'edit'|'del', old, now}]
function cmds(req, ctx, list) {
  const w = who(req, ctx), t = new Date().toISOString(), rows = [];
  for (const x of list) {
    const ch = x.act === 'del' ? [] : diff(x.old, x.now);
    if (x.act === 'edit' && !ch.length) continue;
    rows.push(JSON.stringify({ t, u: w.u, n: w.n, p: x.p, c: x.c, id: x.id, l: label(x.now || x.old, x.id), a: x.act, ch }));
  }
  if (!rows.length) return [];
  const out = [];
  for (let i = 0; i < rows.length; i += 200) out.push(['LPUSH', 'audit', ...rows.slice(i, i + 200)]);
  out.push(['LTRIM', 'audit', '0', String(KEEP - 1)]);
  // thời điểm cập nhật cuối của từng trang – dùng cho email nhắc nhở (api/remind.js)
  const pg = [...new Set(rows.map(r => JSON.parse(r).p).filter(p => p && p !== 'perm' && p !== 'cfg'))];
  if (pg.length) out.push(['HSET', 'lastup', ...pg.flatMap(p => [p, t])]);
  return out;
}
const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
module.exports = { cmds, parse };
