const CACHE='register-dv023-v232';
const CORE=['./','./index.html','./nghiem-thu.html','./be-tong.html','./san-luong.html','./sl-mat-bang.html','./quan-so.html','./ho-so-ipc.html', './ho-so-nt.html', './ho-so-nt.js', './ho-so-vl.html', './combine-tk.html', './flycam.html', './flycam.js', './tu-kiem-hs.html', './tu-kiem-hs.js', './thiet-bi.html', './thiet-bi.js', './ho-so-vl.js', './hsnt-print.js', './vi-spell.js', './bill-gs.html', './hao-hut-thep.html', './tien-do.html', './sl-3d.html', './sl-r3.js', './td-dash.js', './d3.min.js','./xlsx-style.js','./ipc.html','./phat-sinh.html','./hao-hut.html','./hao-hut-data.json','./theme.css','./dmy-date.js','./img/logo-sol.png','./img/logo-sol-ngang.png','./img/logo-sol-ngang-trang.png','./img/logo-sol-doc.png','./qc-runtime.js','./auth.js','./tap-close.js','./zoom.js','./phan-quyen.html','./nhac-viec.html','./msal-browser.min.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./favicon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.pathname.startsWith('/api/')||u.pathname.startsWith('/_blob/'))return;
  if(u.origin===location.origin){ // mạng trước để luôn lấy bản mới, mất mạng thì dùng bản lưu
    e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))));
  }else if(u.hostname==='cdnjs.cloudflare.com'||u.hostname.endsWith('fonts.googleapis.com')||u.hostname.endsWith('fonts.gstatic.com')){
    e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{const c=n.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return n})));
  }
});
