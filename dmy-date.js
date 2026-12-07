/* Hiển thị và nhập mọi ô ngày theo dạng ngày/tháng/năm (dd/mm/yyyy), không phụ thuộc ngôn ngữ trình duyệt.
   Ô <input type="date"> gốc vẫn giữ nguyên (ẩn đi) để mã hiện có đọc/ghi .value dạng yyyy-mm-dd như cũ;
   bên cạnh là ô chữ dd/mm/yyyy và nút lịch mở bộ chọn ngày của trình duyệt. */
(function () {
  if (window.__dmyDate) return; window.__dmyDate = true;
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const iso2dmy = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const dmy2iso = (s) => {
    s = String(s || '').trim(); if (!s) return '';
    let m = /^(\d{1,2})[\/.\-\s](\d{1,2})[\/.\-\s](\d{2}|\d{4})$/.exec(s);
    if (!m) { m = /^(\d{2})(\d{2})(\d{4})$/.exec(s); }
    if (!m) { const k = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return k ? s : null; }
    const d = +m[1], mo = +m[2], y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  const css = document.createElement('style');
  css.textContent = '.dmyw{display:inline-flex;align-items:stretch;position:relative;max-width:100%;vertical-align:middle}' +
    '.dmyw>input.dmyt{width:8.6em;min-width:0;flex:1 1 auto;border-top-right-radius:0!important;border-bottom-right-radius:0!important}' +
    '.dmyw>input.dmyt.bad{border-color:#d93b40!important;background:#fdeceb!important}' +
    '.dmyw>button.dmyb{flex:none;width:36px;min-height:0;padding:0;margin:0;border:1px solid #c9ced4;border-left:0;border-radius:0 7px 7px 0;background:#fff;cursor:pointer;display:grid;place-items:center;color:#4A5A6C}' +
    '.dmyw>button.dmyb:hover{background:#EEF4FB}.dmyw>button.dmyb svg{width:16px;height:16px}' +
    '.dmyw>input.dmyo{position:absolute!important;left:0;bottom:0;width:1px!important;height:1px!important;min-height:0!important;opacity:0;pointer-events:none;padding:0!important;border:0!important}';
  document.head.appendChild(css);
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  function enhance(inp) {
    if (inp.dataset.dmy || inp.type !== 'date' || inp.getAttribute('aria-hidden') === 'true') return; inp.dataset.dmy = '1';
    const w = document.createElement('span'); w.className = 'dmyw';
    const t = document.createElement('input'); t.type = 'text'; t.className = 'dmyt'; t.inputMode = 'numeric'; t.autocomplete = 'off';
    t.placeholder = inp.getAttribute('placeholder') && /\d/.test(inp.getAttribute('placeholder')) ? inp.getAttribute('placeholder') : 'dd/mm/yyyy';
    t.setAttribute('aria-label', (inp.getAttribute('aria-label') || inp.closest('label')?.textContent?.trim() || 'Ngày') + ' (ngày/tháng/năm)');
    if (inp.required) t.required = false; if (inp.disabled) t.disabled = true;
    for (const c of ['style']) if (inp.getAttribute(c)) t.setAttribute(c, inp.getAttribute(c));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dmyb'; b.innerHTML = ICON; b.title = 'Chọn ngày'; b.setAttribute('aria-label', 'Mở lịch chọn ngày'); b.tabIndex = -1;
    inp.parentNode.insertBefore(w, inp); w.appendChild(t); w.appendChild(b); w.appendChild(inp); inp.classList.add('dmyo'); inp.tabIndex = -1;
    const show = () => { t.value = iso2dmy(desc.get.call(inp)); t.classList.remove('bad'); };
    Object.defineProperty(inp, 'value', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); show(); } });
    const fire = () => { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); };
    const commit = () => {
      const iso = dmy2iso(t.value);
      if (iso === null) { t.classList.add('bad'); t.title = 'Nhập ngày dạng ngày/tháng/năm, ví dụ 03/12/2026'; return; }
      t.classList.remove('bad'); t.title = '';
      if (iso !== desc.get.call(inp)) { desc.set.call(inp, iso); fire(); }
      show();
    };
    t.addEventListener('change', commit);
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    t.addEventListener('input', () => { const v = t.value; if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v) && dmy2iso(v)) t.classList.remove('bad'); });
    inp.addEventListener('change', show); inp.addEventListener('input', show);
    b.addEventListener('click', () => { try { inp.showPicker(); } catch (e) { inp.style.pointerEvents = 'auto'; inp.focus(); inp.click(); inp.style.pointerEvents = ''; } });
    const mo = new MutationObserver(() => { t.disabled = inp.disabled; }); mo.observe(inp, { attributes: true, attributeFilter: ['disabled'] });
    show();
  }
  const scan = (root) => { (root.querySelectorAll ? root : document).querySelectorAll('input[type="date"]:not([data-dmy])').forEach(enhance); };
  const start = () => { scan(document); new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches('input[type="date"]')) enhance(n); else scan(n); } }).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.dmyDate = { iso2dmy, dmy2iso };
})();
