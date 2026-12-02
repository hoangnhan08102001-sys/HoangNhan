// Tải file Excel từ link chia sẻ SharePoint (loại "Anyone with the link") để app tự cập nhật.
// Chỉ nhận link *.sharepoint.com; cần mã PIN của đội như api/sync.js.
const crypto = require('crypto');
const MAX = 4 * 1024 * 1024;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const PIN = process.env.APP_PIN;
  if (PIN && String(req.headers['x-app-pin'] || '') !== String(PIN)) return res.status(401).json({ error: 'pin' });
  let u;
  try { u = new URL(String((req.query && req.query.u) || '')); } catch (e) { return res.status(400).json({ error: 'Link không hợp lệ' }); }
  const okHost = (u.protocol === 'https:' && /\.sharepoint\.com$/i.test(u.hostname)) || (!!process.env.SP_TEST_HOST && u.host === process.env.SP_TEST_HOST);
  if (!okHost) return res.status(400).json({ error: 'Chỉ nhận link SharePoint (…sharepoint.com)' });
  u.searchParams.set('download', '1');
  try {
    const r = await fetch(u.toString(), { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 RegisterDV023' } });
    if (!r.ok) return res.status(502).json({ error: 'SharePoint trả về lỗi ' + r.status + ' – kiểm tra link còn hạn và là loại “Anyone”' });
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX) return res.status(413).json({ error: 'File lớn hơn 4 MB' });
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) return res.status(403).json({ error: 'Link yêu cầu đăng nhập – cần link loại “Anyone with the link”, đã tắt “Block download”' });
    const hash = crypto.createHash('sha1').update(buf).digest('hex');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('X-File-Hash', hash);
    res.setHeader('Access-Control-Expose-Headers', 'X-File-Hash');
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(502).json({ error: 'Không tải được từ SharePoint: ' + String(e && e.message || e) });
  }
};
