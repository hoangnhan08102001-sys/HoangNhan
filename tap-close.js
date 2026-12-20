/* Chạm ra ngoài để đóng – áp dụng toàn app (dialog, lớp phủ, menu bên trên điện thoại) */
(function () {
  if (window.__tapClose) return; window.__tapClose = 1;
  const SKIP = '#auGate,#pvDlg,[data-noclose]';
  let down = null;
  const inRect = (el, x, y) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const closeBtn = (root) => {
    const bs = root.querySelectorAll('button,[role=button],a.x,.x,.close,[data-close]');
    for (const b of bs) {
      if (b.hidden || b.offsetParent === null) continue;
      const t = (b.textContent || '').trim(), a = (b.getAttribute('aria-label') || b.title || '').toLowerCase();
      if (b.matches('[data-close],.close,.x,[value=cancel]') || /^(✕|×|x|✖|đóng|huỷ|hủy|thoát|close)$/i.test(t) || /^(đóng|close)/.test(a)) return b;
    }
    return null;
  };
  // Lớp phủ toàn màn hình tự viết (không phải <dialog>)
  const isOverlay = (el) => {
    if (!el || el === document.body || el === document.documentElement || el.matches(SKIP) || !el.children.length) return false;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.85;
  };
  // Theo dõi có chỉnh sửa trong bảng đang mở hay không
  const hostOf = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.tagName === 'DIALOG' || isOverlay(n)) return n; } return null; };
  const markDirty = (e) => { const h = e.target && e.target.closest && hostOf(e.target); if (h && !h.matches(SKIP)) h.__dirty = true; };
  addEventListener('input', markDirty, true); addEventListener('change', markDirty, true);
  addEventListener('close', (e) => { if (e.target && e.target.tagName === 'DIALOG') e.target.__dirty = false; }, true);
  const saveBtn = (root) => {
    for (const b of root.querySelectorAll('button,input[type=submit]')) {
      if (b.hidden || b.disabled || b.offsetParent === null || b.value === 'cancel') continue;
      if (/^\s*(💾\s*)?(lưu|save|cập nhật|ghi|xác nhận)/i.test(b.textContent || b.value || '')) return b;
    }
    for (const b of root.querySelectorAll('button[type=submit],button:not([type])')) if (!b.hidden && !b.disabled && b.offsetParent !== null && b.value !== 'cancel' && !/huỷ|hủy|đóng|✕|×|xoá|xóa/i.test(b.textContent)) return b;
    return null;
  };
  let ask = null;
  function confirmLeave(host, doClose) {
    if (ask) ask.remove();
    const sb = saveBtn(host);
    ask = document.createElement('div');
    ask.setAttribute('role', 'alertdialog'); ask.setAttribute('data-noclose', '');
    ask.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483600;background:#fff;color:#1b2a3a;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.35);padding:16px 16px 12px;width:min(340px,90vw);font:14px/1.45 system-ui,sans-serif';
    ask.innerHTML = '<div style="font-weight:700;font-size:15px;margin-bottom:4px">Có chỉnh sửa chưa lưu</div><div style="color:#56657a;margin-bottom:12px">Anh/chị muốn lưu thay đổi trước khi đóng không?</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">' +
      '<button type="button" data-a="stay" style="padding:9px 12px;border:1px solid #c9d3df;border-radius:8px;background:#fff;font:inherit">Tiếp tục sửa</button>' +
      '<button type="button" data-a="drop" style="padding:9px 12px;border:1px solid #e3b4b4;border-radius:8px;background:#fff;color:#b42318;font:inherit">Không lưu</button>' +
      (sb ? '<button type="button" data-a="save" style="padding:9px 14px;border:0;border-radius:8px;background:#1E5FB8;color:#fff;font:inherit;font-weight:700">Lưu</button>' : '') + '</div>';
    // đặt hộp nhắc trong dialog đang mở để nằm trên lớp nền (top layer)
    (host.tagName === 'DIALOG' ? host : document.body).appendChild(ask);
    ask.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (!a) return; e.stopPropagation();
      ask.remove(); ask = null;
      if (a.dataset.a === 'save') { sb.click(); setTimeout(() => { if (host.tagName === 'DIALOG' ? !host.open : !isOverlay(host)) host.__dirty = false; }, 50); }
      else if (a.dataset.a === 'drop') { host.__dirty = false; doClose(); }
    });
    const f = ask.querySelector('[data-a=save]') || ask.querySelector('[data-a=stay]'); try { f.focus(); } catch (e) {}
  }
  addEventListener('pointerdown', (e) => { down = { t: e.target, x: e.clientX, y: e.clientY }; }, true);
  addEventListener('click', (e) => {
    const d0 = down; down = null;
    if (!d0 || d0.t !== e.target || e.button) return;
    if (Math.abs(e.clientX - d0.x) > 12 || Math.abs(e.clientY - d0.y) > 12) return; // kéo/chọn chữ thì bỏ qua
    const t = e.target;
    { const bb = t.closest && t.closest('button,input[type=submit]'); const h = bb && !bb.closest('[data-a]') && hostOf(bb); if (h && /lưu|save|cập nhật|xác nhận|huỷ|hủy|đóng|✕|×/i.test(bb.textContent || bb.value || '')) setTimeout(() => { if (h.tagName === 'DIALOG' ? !h.open : !isOverlay(h)) h.__dirty = false; }, 60); }
    // 1) <dialog> mở dạng modal: chạm vào vùng nền mờ bên ngoài khung
    if (t.tagName === 'DIALOG' && t.open && !t.matches(SKIP)) {
      if (e.clientX === 0 && e.clientY === 0) return; // click giả từ bàn phím
      if (!inRect(t, e.clientX, e.clientY)) {
        e.preventDefault(); e.stopPropagation();
        const doClose = () => { const b = closeBtn(t); if (b && !/lưu|save|xác nhận|ok/i.test(b.textContent)) b.click(); else t.close(); t.__dirty = false; };
        if (t.__dirty) confirmLeave(t, doClose); else doClose();
      }
      return;
    }
    // 2) Lớp phủ tự viết: chạm đúng vào nền
    if (isOverlay(t)) {
      e.preventDefault(); e.stopPropagation();
      const doClose = () => {
        const b = closeBtn(t);
        if (b) b.click();
        else if (t.classList.contains('on') || t.classList.contains('show') || t.classList.contains('open')) t.classList.remove('on', 'show', 'open');
        else if (t.style.display && t.style.display !== 'none') t.style.display = 'none';
        else t.hidden = true;
        t.__dirty = false;
      };
      if (t.__dirty) confirmLeave(t, doClose); else doClose();
      return;
    }
    // 3) Menu bên trái trên điện thoại: chạm ra ngoài thì thu gọn
    const h = document.documentElement;
    if (innerWidth < 900 && h.classList.contains('sol-side') && !h.classList.contains('sol-mini')) {
      const side = document.getElementById('solSide');
      if (side && !side.contains(t)) h.classList.add('sol-mini');
    }
  }, true);
})();
