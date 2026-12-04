// Lưu "ảnh chụp" dữ liệu theo ngày để xem lại các ngày trước.
// Sau mỗi lần ghi, bộ dữ liệu bị thay đổi được sao chép nguyên trong Redis sang khoá snap:<khoá>:<ngày>
// (ngày theo giờ Việt Nam). Xem ngày D = lấy bản chụp gần nhất <= D của từng bộ dữ liệu.
const KEEP = 400 * 86400; // giữ 400 ngày
const COPY = "local d=redis.call('HGETALL',KEYS[1]) redis.call('DEL',KEYS[2]) " +
  "for i=1,#d,2000 do redis.call('HSET',KEYS[2],unpack(d,i,math.min(i+1999,#d))) end " +
  "if #d==0 then redis.call('HSET',KEYS[2],'__empty','1') end " +
  "redis.call('EXPIRE',KEYS[2],tonumber(ARGV[1])) redis.call('ZADD',KEYS[3],tonumber(ARGV[2]),ARGV[3]) redis.call('SADD','snap:keys',KEYS[1]) return #d";

const vnDate = (t) => new Date((t || Date.now()) + 7 * 3600e3).toISOString().slice(0, 10);
const num = (d) => +String(d).replace(/-/g, '');
const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

// lệnh Redis chụp lại các khoá hash vừa ghi (đưa vào cuối pipeline ghi)
function snapCmds(keys, date) {
  const d = date || vnDate();
  return [...new Set(keys)].map((k) => ['EVAL', COPY, '3', k, 'snap:' + k + ':' + d, 'snapidx:' + k, String(KEEP), String(num(d)), d]);
}
// chụp lần đầu cho các khoá chưa có lịch sử (mốc bắt đầu xem lại)
async function ensureBase(redis, keys) {
  const n = await redis(keys.map((k) => ['ZCARD', 'snapidx:' + k]));
  const miss = keys.filter((k, i) => !n[i]);
  if (miss.length) await redis(snapCmds(miss));
}
// đọc dữ liệu của các khoá hash tại ngày D. Trả về {data:{key:{id:jsonString}}, from:{key:ngày chụp|null}}
async function readAt(redis, keys, d) {
  const found = await redis(keys.map((k) => ['ZREVRANGEBYSCORE', 'snapidx:' + k, String(num(d)), '-inf', 'LIMIT', '0', '1']));
  const at = keys.map((k, i) => (found[i] && found[i][0]) || null);
  const want = keys.map((k, i) => at[i] ? ['HGETALL', 'snap:' + k + ':' + at[i]] : ['ECHO', '']);
  const out = await redis(want);
  const data = {}, from = {};
  keys.forEach((k, i) => {
    const a = Array.isArray(out[i]) ? out[i] : [], o = {};
    for (let j = 0; j < a.length; j += 2) if (a[j] !== '__empty') o[a[j]] = a[j + 1];
    data[k] = o; from[k] = at[i];
  });
  return { data, from };
}
// danh sách ngày có thay đổi (mọi khoá)
async function listDates(redis) {
  const [keys] = await redis([['SMEMBERS', 'snap:keys']]);
  if (!keys || !keys.length) return [];
  const out = await redis(keys.map((k) => ['ZRANGE', 'snapidx:' + k, '0', '-1']));
  return [...new Set(out.flat().filter(Boolean))].sort();
}
// chi tiết: ngày → danh sách khoá có thay đổi
async function listDetail(redis) {
  const [keys] = await redis([['SMEMBERS', 'snap:keys']]);
  if (!keys || !keys.length) return {};
  const out = await redis(keys.map((k) => ['ZRANGE', 'snapidx:' + k, '0', '-1']));
  const m = {}; keys.forEach((k, i) => (out[i] || []).forEach((d) => { (m[d] = m[d] || []).push(k); }));
  return m;
}
// toàn bộ dữ liệu tại ngày D (mọi khoá đã từng chụp)
async function dumpAt(redis, d) {
  const [keys] = await redis([['SMEMBERS', 'snap:keys']]);
  return readAt(redis, keys || [], d);
}
module.exports = { vnDate, okDate, snapCmds, ensureBase, readAt, listDates, listDetail, dumpAt };
