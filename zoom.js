/* Phóng to / thu nhỏ trong app (dùng tốt trên điện thoại) – lưu theo từng máy */
(function () {
  if (window.__solZoom) return; window.__solZoom = 1;
  const KEY = 'sol.zoom', STEPS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6, 1.8, 2];
  const NOZOOM = /sl-3d\.html$/i.test(location.pathname); // trang 3D tự có xoay/zoom riêng
  // cho phép chụm 2 ngón phóng to của trình duyệt
  const vp = document.querySelector('meta[name=viewport]');
  if (vp && !/maximum-scale/.test(vp.content)) vp.content += ',maximum-scale=5,user-scalable=yes';
  let z = 1; try { z = parseFloat(localStorage.getItem(KEY)) || 1; } catch (e) {}
  const st = document.createElement('style');
  st.textContent = '#solZ{position:fixed;right:10px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9990;display:flex;align-items:center;gap:2px;background:rgba(30,45,70,.88);border-radius:22px;padding:3px;box-shadow:0 4px 14px rgba(0,0,0,.25);font:600 13px/1 system-ui,sans-serif;color:#fff;touch-action:manipulation;user-select:none;-webkit-user-select:none}' +
    '#solZ button{all:unset;box-sizing:border-box;min-width:36px;height:36px;border-radius:18px;display:grid;place-items:center;cursor:pointer;font-size:18px;color:#fff}#solZ button:active{background:rgba(255,255,255,.2)}' +
    '#solZ .zv{min-width:48px;font-size:12.5px}#solZ:not(.on) .zx{display:none}#solZ:not(.on){opacity:.75}' +
    '@media print{#solZ{display:none!important}html{zoom:1!important}}';
  document.head.appendChild(st);
  const apply = () => {
    if (NOZOOM) return;
    document.documentElement.style.zoom = z === 1 ? '' : String(z);
    const v = box && box.querySelector('.zv'); if (v) v.textContent = Math.round(z * 100) + '%';
    try { localStorage.setItem(KEY, String(z)); } catch (e) {}
    dispatchEvent(new Event('resize'));
  };
  let box = null;
  const step = (d) => { let i = STEPS.findIndex((s) => s >= z - 0.001); if (i < 0) i = STEPS.length - 1; i = Math.max(0, Math.min(STEPS.length - 1, i + d)); z = STEPS[i]; apply(); };
  function mount() {
    if (NOZOOM || document.getElementById('solZ') || !document.body) return;
    box = document.createElement('div'); box.id = 'solZ'; box.setAttribute('aria-label', 'Phóng to thu nhỏ');
    box.innerHTML = '<button type="button" class="zx" data-z="-1" aria-label="Thu nhỏ">−</button><button type="button" class="zv" data-z="0" title="Về 100%">100%</button><button type="button" class="zx" data-z="1" aria-label="Phóng to">+</button><button type="button" class="zt" aria-label="Mở công cụ phóng to">🔍</button>';
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      if (b.classList.contains('zt')) { box.classList.toggle('on'); return; }
      const d = +b.dataset.z; if (d) step(d); else { z = 1; apply(); }
    });
    document.body.appendChild(box);
    const v = box.querySelector('.zv'); v.textContent = Math.round(z * 100) + '%';
    if (z === 1) v.style.display = '';
  }
  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  // Ctrl + lăn chuột / Ctrl +/- trên máy tính vẫn dùng zoom của trình duyệt như cũ
})();
