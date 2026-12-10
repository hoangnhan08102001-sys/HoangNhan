// Hỏi đáp hợp đồng cho app Vercel (trang ipc.html, tab "Hợp đồng & hỏi đáp").
// Trên claude.ai trang hỏi Claude trực tiếp; trên Vercel trang gọi API này.
// Cần biến môi trường ANTHROPIC_API_KEY (Vercel → Settings → Environment Variables). Tuỳ chọn HD_MODEL.
// Chỉ người đã đăng nhập và được cấp quyền 'Hỏi đáp HĐ' (mục Phân quyền) mới hỏi được (key nằm trên máy chủ, không lộ ra trình duyệt).
// POST /api/hoi-dap {q} → {text}
const A = require('./_auth');
const MODEL = process.env.HD_MODEL || 'claude-haiku-5-5';
const HD_MAP='Hợp đồng (hd, 380 trang): trang 1 bìa; 2–3 Thỏa thuận hợp đồng (các bên, thứ tự ưu tiên, trọng tài); 4–26 C. Điều khoản chi tiết (ĐKCT, sửa đổi ĐKC); 27–71 D. Điều khoản chung (ĐKC: Điều 1–4 tr.27–30, Điều 5 tr.31, Điều 6 tr.33, Điều 7 tr.39, Điều 8 tr.42, Điều 9–10 tr.44, Điều 12 tr.54, Điều 13–14 tr.57, Điều 15 tr.58, Điều 17–18 tr.60–61, Điều 20–21 tr.61–62, Điều 22 tr.64, Điều 23 tr.65, Điều 24 tr.66, Điều 25–26 tr.70); 72–159 Phụ lục 1-01 Nội dung, khối lượng, giá trị tạm tính (BOQ); 160 Phụ lục 1-02 Tiến độ; 161–162 Phụ lục 1-03 Vật tư chính; 163–380 Phụ lục 1-04 Hồ sơ thiết kế/biện pháp (bản vẽ). PL04 (37 trang): đổi cách thanh toán biện pháp thi công thành 5 đợt; bổ sung Phụ lục 02 Danh mục hồ sơ thanh toán (tr.5–12) và Phụ lục 03 Quy định vệ sinh, ATLĐ, chất lượng, tiến độ, xử lý vi phạm (tr.14–37; bảng mức phạt chất lượng tr.31). PL05 (4 trang): thanh toán bằng chuyển khoản hoặc L/C. PL06 (22 trang): bổ sung giá trị 72.338.818.755 đ (cập nhật khối lượng phần ngầm), tạm ứng 25%, bảng giá trị chi tiết tr.5–22.';
const HD_SYS=`Bạn là trợ lý tra cứu hợp đồng xây dựng cho kỹ sư của Công ty SOL E&C (Bên B). Trả lời bằng tiếng Việt, ngắn gọn, chính xác.
QUY TẮC:
1. Chỉ dựa vào nội dung hợp đồng và các phụ lục lấy bằng công cụ tim_kiem và doc_trang. Luôn tìm kiếm trước khi trả lời; với câu hỏi về số tiền, thời hạn, tỷ lệ phải đọc đúng trang chứa con số.
2. Mỗi ý phải ghi nguồn bằng mã [[ma:trang]], ví dụ [[hd:13]] hoặc [[pl06:3]] (ma là hd, pl04, pl05, pl06; trang là số trang trong file). Trích nguyên văn câu then chốt trong ngoặc kép.
3. Phụ lục sửa đổi được ưu tiên hơn hợp đồng gốc; Điều khoản chi tiết (hd trang 4–26) ưu tiên hơn Điều khoản chung (hd trang 27–71). Nếu nội dung đã bị phụ lục sửa, nói rõ bản gốc và bản đã sửa.
4. Văn bản là chữ nhận dạng từ bản scan nên có thể sai chính tả/số; nếu nghi ngờ con số hãy nói "cần đối chiếu trang scan".
5. Nếu hợp đồng không quy định, trả lời rõ "Hợp đồng không quy định nội dung này" và không suy diễn. Không tư vấn pháp lý ngoài nội dung hợp đồng.
6. Trình bày: dòng đầu bắt đầu bằng "**Trả lời trực tiếp:**" rồi 1–2 câu. Sau đó mỗi nhóm ý có một dòng tiêu đề riêng dạng "**1. Tiêu đề**", các ý con là dòng bắt đầu bằng "- ". Không dùng bảng.
SƠ ĐỒ TÀI LIỆU: ${HD_MAP}`;
const hdNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9%.,/ ]+/g,' ').replace(/\s+/g,' ');
const HD_STOP=new Set('va cua cac la co cho trong theo duoc thi khi nay voi tu den mot nhu cung ve hay hoac neu da bi tai tren ben hop dong'.split(' '));
let TXT = null, IDX = null, AT = 0;
async function load(req) {
  if (TXT && Date.now() - AT < 3600e3) return;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const r = await fetch('https://' + host + '/hd/text.json');
  if (!r.ok) throw new Error('Không tải được nội dung hợp đồng (hd/text.json)');
  TXT = await r.json(); AT = Date.now();
  IDX = []; Object.entries(TXT).forEach(([d, o]) => o.pages.forEach((t, i) => IDX.push({ doc: d, page: i + 1, raw: t, n: ' ' + hdNorm(t) + ' ' })));
  const df = {}; IDX.forEach(x => { new Set(x.n.split(' ')).forEach(w => { if (w) df[w] = (df[w] || 0) + 1; }); }); IDX.df = df;
}
function search(q, k) {
  const toks = hdNorm(q).split(' ').filter(w => w && !HD_STOP.has(w)); if (!toks.length) return [];
  const N = IDX.length, df = IDX.df, bi = [];
  for (let i = 0; i < toks.length - 1; i++) bi.push(' ' + toks[i] + ' ' + toks[i + 1] + ' ');
  const res = IDX.map(x => { let s = 0; toks.forEach(w => { const c = x.n.split(' ' + w + ' ').length - 1; if (c) s += Math.log(1 + N / (df[w] || 1)) * (1 + Math.log(c)); }); bi.forEach(b => { if (x.n.includes(b)) s += 3; });
    if (x.doc !== 'hd') s *= 1.15; if (x.doc === 'hd' && x.page >= 4 && x.page <= 26) s *= 1.2; if (x.doc === 'hd' && x.page >= 163) s *= 0.5; return { x, s }; })
    .filter(r => r.s > 0).sort((a, b) => b.s - a.s).slice(0, k || 8);
  return res.map(({ x, s }) => { const lw = toks.slice().sort((a, b) => (df[a] || 0) - (df[b] || 0))[0];
    const nn = x.raw.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
    const at = Math.max(0, nn.indexOf(lw) - 250); return { doc: x.doc, page: x.page, diem: Math.round(s * 10) / 10, trich: x.raw.slice(at, at + 700) }; });
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST' });
  const key = String(process.env.ANTHROPIC_API_KEY || '').replace(/^\s*["']?|["']?\s*$/g, '').replace(/\s+/g, ''); // bỏ khoảng trắng, xuống dòng, dấu nháy lỡ dán thừa
  if (!key) return res.status(503).json({ error: 'Chưa cài hỏi đáp trên app: Admin cần thêm biến ANTHROPIC_API_KEY trên Vercel.' });
  try {
    const redis = A.makeRedis();
    if (redis) { const ctx = await A.context(req, redis); if (!ctx.ok) return A.deny(res, ctx); if (!ctx.can('hd')) return res.status(403).json({ error: 'Bạn chưa được cấp quyền Hỏi đáp hợp đồng. Liên hệ Admin để được cấp trong mục Phân quyền.' }); }
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const q = String(body.q || '').trim().slice(0, 1000);
    if (!q) return res.status(400).json({ error: 'Chưa nhập câu hỏi' });
    await load(req);
    const tools = [
      { name: 'tim_kiem', description: 'Tìm các trang trong hợp đồng/phụ lục chứa từ khóa. Trả về mã tài liệu, số trang và đoạn trích. Dùng từ khóa tiếng Việt cụ thể.', input_schema: { type: 'object', properties: { tu_khoa: { type: 'string' } }, required: ['tu_khoa'] } },
      { name: 'doc_trang', description: 'Đọc toàn văn một trang. ma: ' + Object.keys(TXT).join(', ') + '; trang: số trang trong file.', input_schema: { type: 'object', properties: { ma: { type: 'string' }, trang: { type: 'integer' } }, required: ['ma', 'trang'] } }];
    const run = u => {
      if (u.name === 'tim_kiem') return search(u.input.tu_khoa, 8);
      if (u.name === 'doc_trang') { const D = TXT[u.input.ma]; if (!D) throw new Error('Mã tài liệu không đúng'); const t = D.pages[(+u.input.trang) - 1]; if (t == null) throw new Error('Không có trang này'); return { ma: u.input.ma, trang: +u.input.trang, noi_dung: t.slice(0, 6000) }; }
      throw new Error('Công cụ không có');
    };
    const msgs = [{ role: 'user', content: 'CÂU HỎI: ' + q }]; let text = '';
    for (let turn = 0; turn < 8; turn++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: MODEL, max_tokens: 2000, system: [{ type: 'text', text: HD_SYS, cache_control: { type: 'ephemeral' } }], tools, messages: msgs }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(502).json({ error: r.status === 401 ? 'API key Anthropic trên Vercel không đúng.' : r.status === 429 ? 'Đang hỏi quá nhiều hoặc hết hạn mức, thử lại sau.' : ((j.error && j.error.message) || ('Lỗi API ' + r.status)) });
      msgs.push({ role: 'assistant', content: j.content }); text = j.content.filter(c => c.type === 'text').map(c => c.text).join('');
      const uses = j.content.filter(c => c.type === 'tool_use'); if (j.stop_reason !== 'tool_use' || !uses.length) break;
      msgs.push({ role: 'user', content: uses.map(u => { let o, e = false; try { o = run(u); } catch (x) { o = x.message; e = true; } return { type: 'tool_result', tool_use_id: u.id, content: typeof o === 'string' ? o : JSON.stringify(o), is_error: e }; }) });
    }
    return res.status(200).json({ text });
  } catch (e) { return res.status(500).json({ error: String(e && e.message || e) }); }
};
module.exports.config = { maxDuration: 60 };
