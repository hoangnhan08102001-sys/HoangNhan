/* Thiết bị – chi phí thiết bị DV02 (bill thuê, sổ kho, kế hoạch). Số liệu lưu ở máy chủ (quyền 'tb'),
   nạp từ file Excel sổ kho hoặc link SharePoint. Dựa trên trang "Chi phí thiết bị DV02". */
{
const $=i=>document.getElementById(i),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),V=n=>Math.round(n).toLocaleString('vi-VN'),Q=n=>n==null||n===''?'':(+n).toLocaleString('vi-VN',{maximumFractionDigits:2}),M=n=>(n/1e6).toLocaleString('vi-VN',{maximumFractionDigits:n&&Math.abs(n)<1e7?1:0}),P=n=>(n*100).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%',K=k=>String(k).slice(4)+'/'+String(k).slice(0,4),DM=d=>d?d.split('-').reverse().join('/'):'';
const sum=(a,f)=>a.reduce((s,x)=>s+(f(x)||0),0),uniq=a=>[...new Set(a)],T=['Thuê','Chiết khấu, khấu trừ','Mua','Vận chuyển','Dịch vụ cẩu','Vận hành cẩu'],RENT=T.slice(0,2);
const VHC='Vận hành cẩu tháp';let D,RAW=null,KY,types=new Set(RENT),by='nhom',lim=60,nlim=60,CAN=false;
const B=r=>({ncc:r[0],loai:r[1],ky:r[2],kv:r[3],ct:r[4],d:r[5],ma:r[6],ten:r[7],nhom:r[8],dvt:r[9],bd:r[10],kl:r[11],md:r[12],dg:r[13],ng:r[14],gt:r[15]||0,tin:r[16]}),N=r=>({d:r[0],ph:r[1],ma:r[2],ten:r[3],dvt:r[4],nx:r[5],sl:r[6]||0,dv:r[7],nhom:r[8],nt:r[9],mb:r[10]});
const opt=(e,a,all,f=x=>x,v)=>{const o=e.value;e.innerHTML=(all?`<option value="">${all}</option>`:'')+a.map(x=>`<option value="${E(x)}">${E(f(x))}</option>`).join('');e.value=v??o;if(e.selectedIndex<0)e.selectedIndex=0};
const tbl=(id,h,rows,foot)=>{$(id).innerHTML=`<thead><tr>${h.map(x=>`<th class="${x[1]||''}">${E(x[0])}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr class="${r.c||''}">${r.v.map((x,i)=>`<td class="${h[i][1]||''} ${x?.c||''}">${x?.h??E(x?.t??x)}</td>`).join('')}</tr>`).join('')}${foot?`<tr class="t">${foot.map((x,i)=>`<td class="${h[i][1]||''}">${E(x)}</td>`).join('')}</tr>`:''}</tbody>`};
const bars=(id,a)=>{const m=Math.max(...a.map(x=>x[1]),1);$(id).innerHTML=a.map(x=>`<div class="br" data-t="${E(x[0])}: ${V(x[1])} đồng"><span>${E(x[0])}</span><div class="tr"><i style="width:${Math.max(0,x[1]/m*100)}%"></i></div><span>${M(x[1])}</span></div>`).join('')};
const grp=(a,k)=>{const o={};for(const x of a)o[x[k]]=(o[x[k]]||0)+x.gt;return Object.entries(o).filter(x=>x[1]).sort((p,q)=>q[1]-p[1])};

function planRows(){const k=+$('pK').value,ix=$('pC').value=='a'?[1,3]:[2,4],mp=Object.fromEntries(D.map||[]);
 const get=(g,t)=>sum(D.bill,x=>x.ky<=k&&(mp[x.nhom]||'Ngoài kế hoạch')==g&&/^Tạm/.test(x.tin)==t?x.gt:0);
 const r=(D.plan||[]).map(p=>({n:p[0],p:(p[ix[0]]||0)+(p[ix[1]]||0),a:get(p[0],false),b:get(p[0],true)}));return{r,o:{a:get('Ngoài kế hoạch',false),b:get('Ngoài kế hoạch',true)},v:{a:get(VHC,false),b:0},p:sum(r,x=>x.p),a:sum(r,x=>x.a),b:sum(r,x=>x.b)}}
function home(){const R=D.bill.filter(x=>RENT.includes(x.loai)),k=KY.at(-1),k0=KY.at(-2),v=y=>sum(R,x=>x.ky==y?x.gt:0),a=v(k),b=v(k0),pl=planRows();
 $('kpi').innerHTML=[['Tiền thuê kỳ '+K(k),M(a)+' triệu',b?`${a>=b?'Tăng':'Giảm'} ${P(Math.abs(a/b-1))} so với kỳ ${K(k0)}`:''],['Tiền thuê lũy kế',M(sum(R,x=>x.gt))+' triệu',`${uniq(R.map(x=>x.ncc)).length} nhà cung cấp`],['Tổng chi phí ghi nhận',M(sum(D.bill,x=>x.gt))+' triệu','Thuê, mua, vận chuyển, dịch vụ và vận hành cẩu'],['Đã dùng so với kế hoạch',pl.p?P((pl.a+pl.b)/pl.p):'—',`Kế hoạch ${M(pl.p)} triệu`]].map(x=>`<div class="card"><p class="m">${x[0]}</p><strong>${x[1]}</strong><p class="m">${x[2]}</p></div>`).join('');
 const m=Math.max(...KY.map(v),1);$('c1').innerHTML=KY.map(y=>`<div data-t="Kỳ ${K(y)}: ${V(v(y))} đồng">${M(v(y))}<i style="height:${Math.max(0,v(y)/m*86)}%"></i></div>`).join('');$('c1x').innerHTML=KY.map(y=>`<span>${K(y)}</span>`).join('');
 bars('b1',grp(R,'nhom'));bars('b2',grp(R,'ncc'))}
function cost(){const n=$('fN').value,g=$('fG').value,a=+$('fA').value,b=+$('fB').value,kv=$('fK').value;
 $('ty').innerHTML=T.map(t=>`<button data-ty="${E(t)}" aria-pressed="${types.has(t)}">${E(t)}</button>`).join('');
 $('by').innerHTML=[['nhom','Theo nhóm hàng'],['ncc','Theo nhà cung cấp'],['ma','Theo mã hàng']].map(x=>`<button data-by="${x[0]}" aria-pressed="${by==x[0]}">${x[1]}</button>`).join('');
 const F=D.bill.filter(x=>types.has(x.loai)&&(!n||x.ncc==n)&&(!g||x.nhom==g)&&x.ky>=a&&x.ky<=b&&(!kv||x.kv==kv)),ks=KY.filter(k=>k>=a&&k<=b),tot=sum(F,x=>x.gt);
 $('sm').textContent=V(tot)+' đồng';$('sm2').textContent=`${[...types].join(', ')||'Chưa chọn loại chi phí'}. Kỳ ${K(a)} đến ${K(b)}, chưa VAT${kv?', '+kv:''}.`;
 const key=x=>by=='ma'?(x.ma||'Không có mã'):x[by],o=new Map();for(const x of F){const q=key(x);if(!o.has(q))o.set(q,{});const r=o.get(q);r[x.ky]=(r[x.ky]||0)+x.gt;r.t=(r.t||0)+x.gt}
 const L=[...o].sort((p,q)=>q[1].t-p[1].t);
 tbl('pv',[[by=='ncc'?'Nhà cung cấp':by=='ma'?'Mã trên bill':'Nhóm hàng','l name'],['Cộng'],['Tỷ trọng'],...ks.map(k=>[K(k)])],L.map(([q,r])=>({v:[by=='ma'?q:{h:`<button data-dr="${E(q)}">${E(q)}</button>`},{t:V(r.t),c:'sum'},tot?P(r.t/tot):'',...ks.map(k=>r[k]?V(r[k]):'-')]})),['Cộng',V(tot),'',...ks.map(k=>V(sum(F,x=>x.ky==k?x.gt:0)))]);
 $('dn').textContent=`${V(F.length)} dòng`;F.sort((p,q)=>q.ky-p.ky||q.gt-p.gt);
 tbl('dt',[['Kỳ','l'],['Nhà cung cấp','l'],['Khu','l'],['Diễn giải','l w'],['Số phiếu','l'],['Ngày giao','l'],['Khối lượng'],['Đơn giá'],['Số ngày'],['Thành tiền']],F.slice(0,lim).map(x=>({v:[K(x.ky),x.ncc,x.kv,x.ten+(x.bd?` (${String(x.bd).toLowerCase()})`:''),x.ct||'',DM(x.d),Q(x.md||x.kl),Q(x.dg),Q(x.ng),V(x.gt)]})));$('more').hidden=F.length<=lim}
function plan(){const p=planRows(),W=x=>x.p?(x.a+x.b)/x.p:0;$('ph').textContent=p.p?`Đã dùng ${P((p.a+p.b)/p.p)} kế hoạch, còn ${M(p.p-p.a-p.b)} triệu đồng`:'Chưa có kế hoạch chi phí thiết bị trong file';
 $('pb').innerHTML=p.r.filter(x=>x.p).map(x=>`<div class="br" data-t="${E(x.n)}: đã chi ${V(x.a+x.b)} trên ${V(x.p)} đồng"><span>${E(x.n)}</span><div class="tr"><i style="width:${Math.min(100,x.a/x.p*100)}%"></i>${x.b?`<i class="x" style="width:${Math.min(100,x.b/x.p*100)}%"></i>`:''}</div><span class="${W(x)>1?'bad':''}">${P(W(x))}</span></div>`).join('');
 const row=x=>[x.n,x.p?V(x.p):'-',V(x.a),x.b?V(x.b):'-',x.p?V(x.p-x.a-x.b):'-',x.p?{t:P(W(x)),c:W(x)>1?'bad':''}:'-'];
 tbl('pt',[['Hạng mục','l name'],['Kế hoạch'],['Đã chi theo bill'],['Tạm từ báo cáo'],['Còn lại'],['Đã dùng']],[...p.r.map(x=>({v:row(x)})),{c:'t',v:row({n:'Cộng trong kế hoạch',p:p.p,a:p.a,b:p.b})},{v:row({n:'Ngoài kế hoạch: vật tư phụ, bảo hộ, container',p:0,...p.o})},{v:row({n:'Vận hành cẩu tháp, đầu mục riêng',p:0,...p.v})}]);
 const k=+$('pK').value,L=(D.ncc||[]).filter(x=>x[2]).map(x=>({n:x[0],h:x[2],a:sum(D.bill,y=>y.ncc==x[0]&&y.ky<=k?y.gt:0)*1.08})).sort((a,b)=>b.a/b.h-a.a/a.h);
 tbl('lt',[['Nhà cung cấp','l name'],['Hạn mức'],['Đã chi'],['Còn lại'],['Đã dùng']],L.map(x=>({v:[x.n,V(x.h),V(x.a),{t:V(x.h-x.a),c:x.a>x.h?'bad':''},{t:P(x.a/x.h)+(x.a>x.h?' vượt':''),c:x.a>x.h?'bad':''}]})))}
function check(){tbl('mt',[['Nhà cung cấp','l name'],['Cộng các dòng'],['Tổng in trên bill'],['Lệch'],['Kết quả','l']],(D.printed||[]).map(x=>{const s=sum(D.bill,y=>y.ncc==x[0]?y.gt:0),d=Math.round(s-x[1]);return{v:[x[0],V(s),V(x[1]),V(d),{t:d?'Lệch':'Khớp',c:d?'bad':'good'}]}}));
 const n=$('qN').value,k=+$('qK').value,sp=(D.ncc||[]).find(x=>x[0]==n)?.[1]=='Có',o={},g=(m,t)=>o[m]??={t,s:0,b:0};
 for(const x of D.nx)if(x.dv==n&&x.mb&&ky(x.d)<=k)g(x.mb,x.ten).s+=x.nx=='N'?x.sl:-x.sl;
 for(const x of D.bill)if(x.ncc==n&&x.ma&&!/^(VC|XAGO)/.test(x.ma)&&(x.bd=='Tăng'||x.bd=='Giảm')&&x.ky<=k&&(!sp||x.kv=='DV02.3')){const r=g(x.ma);r.b+=x.kl||0;r.t=x.ten||r.t}
 const A=Object.entries(o).sort(),L=A.filter(x=>!$('qD').value||Math.abs(x[1].s-x[1].b)>.001);
 $('qh').textContent=n?`${n}: ${A.filter(x=>Math.abs(x[1].s-x[1].b)<=.001).length} trên ${A.length} mã khớp số lượng`:'Chưa có nhà cung cấp nào có cả sổ kho và bill';
 $('qs').textContent=n?(sp?'Bill tách khu, đang so riêng phần DV02.3.':'Bill gộp hai khu, còn sổ là của DV02.3. Phần bill nhiều hơn có thể là hàng của DV02.1.'):'';
 tbl('qt',[['Mã trên bill','l name'],['Tên hàng','l w'],['Sổ kho'],['Bill'],['Lệch'],['Nhận xét','l']],L.map(([m,r])=>{const d=r.s-r.b;return{v:[m,r.t,Q(r.s),Q(r.b),{t:Q(d),c:d?'bad':''},d>0?'Sổ nhiều hơn bill':d<0?'Bill nhiều hơn sổ':'Khớp']}}))}
function ky(d){if(!d)return 0;let[y,m,g]=d.split('-').map(Number);if(g>15&&++m>12){m=1;y++}return y*100+m}
function nx(){const n=$('nN').value,t=$('nX').value,g=$('nG').value,a=$('nA').value,b=$('nB').value,q=$('nQ').value.trim().toLowerCase();
 const F=D.nx.filter(x=>(!n||x.dv==n)&&(!t||x.nx==t)&&(!g||x.nhom==g)&&(!a||x.d>=a)&&(!b||x.d<=b)&&(!q||[x.ma,x.ten,x.ph].join(' ').toLowerCase().includes(q))).sort((p,r)=>(r.d||'').localeCompare(p.d||''));
 $('nh').textContent=`${V(F.length)} dòng: nhập ${Q(sum(F,x=>x.nx=='N'?x.sl:0))}, xuất ${Q(sum(F,x=>x.nx=='X'?x.sl:0))}`;
 tbl('nt',[['Ngày','l'],['Loại','l'],['Đơn vị','l'],['Mã hàng','l'],['Tên hàng','l w'],['Số lượng'],['ĐVT','l'],['Số phiếu','l'],['Ghi chú','l w']],F.slice(0,nlim).map(x=>({v:[DM(x.d),x.nx=='N'?'Nhập':'Xuất',x.dv,x.ma,x.ten,Q(x.sl),x.dvt,x.ph||'',x.nt||'']})));$('nmore').hidden=F.length<=nlim}
const issH=a=>a.map(x=>`<div class="is"><div><b>${E(x[0])}</b><span class="m">${E(x[1])}</span></div><div><p>${E(x[2])}</p>${x[3]?`<p class="bad">${V(x[3])} đồng</p>`:''}<p class="m">Việc cần làm: ${E(x[4])}</p></div></div>`).join('');
function badge(){const n=(D&&D.issues||[]).length;$('nI').textContent=n||'';document.querySelectorAll('a[href*="thiet-bi.html#can-xu-ly"]').forEach(a=>{let b=a.querySelector('.tbB');if(!b){b=document.createElement('b');b.className='tbB';b.style.cssText='margin-left:auto;background:#dc2626;color:#fff;border-radius:999px;padding:0 7px;font-size:11px;line-height:18px;font-weight:700';a.appendChild(b)}b.textContent=n||'';b.hidden=!n})}
function iss(){const I=D.issues||[];badge();$('is').innerHTML='<h2>Các điểm phát hiện khi đọc bill và sổ kho</h2>'+(issH(I)||'<p class="m">Chưa có.</p>')}
function crane(){const R=D.bill.filter(x=>x.nhom==VHC),k=R.length?Math.max(...R.map(x=>x.ky)):0,s=f=>sum(R.filter(f),x=>x.gt),ms=uniq(R.map(x=>x.ma)).filter(m=>m&&m!='VH-LE').sort((p,q)=>q.slice(0,9).localeCompare(p.slice(0,9))||p.localeCompare(q)),nm=m=>m.replace(/^VH-(.*)-(CT\d+)$/,'$2 của $1');
 $('vk').innerHTML=[['Đến nay',M(s(()=>1))+' triệu',`${ms.length} cẩu`],['Tháng '+(k?K(k):'—'),M(s(x=>x.ky==k))+' triệu',''],['Riêng DV02.3',M(s(x=>x.kv=='DV02.3'))+' triệu',''],['Riêng DV02.1',M(s(x=>x.kv=='DV02.1'))+' triệu','']].map(x=>`<div class="card"><p class="m">${x[0]}</p><strong>${x[1]}</strong><p class="m">${x[2]}</p></div>`).join('');
 const c=[...ms.map(m=>[nm(m),x=>x.ma==m]),['Hỗ trợ lễ',x=>x.ma=='VH-LE']],z=n=>n?V(n):'-';
 tbl('v1',[['Tháng','l'],...c.map(x=>[x[0]]),['Cộng']],uniq(R.map(x=>x.ky)).sort().map(y=>({v:[K(y),...c.map(x=>z(s(r=>r.ky==y&&x[1](r)))),{t:V(s(r=>r.ky==y)),c:'sum'}]})),['Cộng',...c.map(x=>z(s(x[1]))),V(s(()=>1))]);
 $('v2').innerHTML='<h2>Cần xử lý về vận hành cẩu tháp</h2>'+(issH((D.issues||[]).filter(x=>x[0]==VHC))||'<p class="m">Chưa có.</p>')}
let tdAll=false,TDR=null,TDMSG='Đang tải tiến độ thi công…';
/* "Trễ và phát sinh": tự tính từ Tiến độ thi công (DV02.3) + tiền thuê kỳ bill mới nhất */
function calcTd(){if(!D||!TDR||!TDR.length)return null;const DAY=864e5,P0=x=>x?Date.parse(String(x).slice(0,10)+'T00:00:00Z'):null,T=Math.floor((Date.now()+7*36e5)/DAY)*DAY,dd=(a,b)=>Math.round((a-b)/DAY),iso=t=>new Date(t).toISOString().slice(0,10);
 const rows=TDR.filter(r=>r.hang_muc&&r.bl_ket_thuc&&r.tt_ket_thuc);
 const task=rows.map(r=>{const bs=P0(r.bl_bat_dau),bf=P0(r.bl_ket_thuc),ts=P0(r.tt_bat_dau),tf=P0(r.tt_ket_thuc);let pc=r.pct!=null&&r.pct!==''?+r.pct/100:null;if(pc==null)pc=tf<=T?1:ts>T?0:Math.max(0,Math.min(1,(T-ts)/Math.max(DAY,tf-ts)));
  const done=pc>=1,tre=done?Math.max(0,dd(tf,bf)):Math.max(0,dd(T,bf)),db=done?null:Math.max(0,dd(Math.max(tf,T),bf));
  return{n:r.hang_muc,ph:r.phan||'',bs,bf,ts,tf,pc,tre,db,w:Math.max(1,dd(bf,bs)+1)}});
 const ham=task.filter(x=>/hầm/i.test(x.ph)),Hm=ham.length?ham:task,W=sum(Hm,x=>x.w),pa=sum(Hm,x=>x.w*x.pc)/W,pp=sum(Hm,x=>x.w*Math.max(0,Math.min(1,(T-x.bs)/Math.max(DAY,x.bf-x.bs+DAY))))/W;
 const worst=task.filter(x=>x.tre>0).sort((a,b)=>b.tre-a.tre)[0],fut=task.filter(x=>x.db!=null&&x.db>0).sort((a,b)=>b.db-a.db)[0];
 const k=KY.at(-1),R=D.bill.filter(x=>x.ky==k&&RENT.includes(x.loai)&&x.kv!='DV02.1'),g={};for(const x of R)g[x.nhom]=(g[x.nhom]||0)+x.gt/30;
 const day=Object.entries(g).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),vh=sum(D.bill.filter(x=>x.ky==k&&x.nhom==VHC&&x.kv!='DV02.1'),x=>x.gt)/30,cr=sum(day.filter(x=>/cẩu/i.test(x[0])),x=>x[1]),kd=sum(day.filter(x=>/container/i.test(x[0])),x=>x[1]);
 const ps=(D.issues||[]).filter(x=>+x[3]>0).map(x=>[x[0]+(x[1]?' – '+x[1]:''),+x[3],x[2]]);
 return{auto:1,s:{pa,pp,d1:worst?worst.tre:0,d1n:worst?worst.n:'',d2:fut?fut.db:0,d2n:fut?fut.n:'',day:sum(day,x=>x[1]),cr,vh,kd,du:0},k,
  task:task.map(x=>[x.n,x.bf?iso(x.bf):'',x.tf?iso(x.tf):'',x.pc,x.tre,x.db]),day:day.map(x=>[x[0],Math.round(x[1])]),du:[],hh:[],ps}}
function late(){const t=RAW&&RAW.td?D.td:calcTd();
 if(!t){$('tk').innerHTML='';['t1','t2','t3','t4','t5'].forEach(i=>$(i).innerHTML='');$('tdNote').textContent=TDMSG;$('t2n').textContent='';return}
 const s=t.s,n=$('tN');if(n.value==='')n.value=s.d1;const k=Math.max(0,+n.value||0);
 $('tdNote').textContent=t.auto?`Tự tính từ trang Tiến độ thi công (kế hoạch gốc so với thực tế/dự báo, đã cập nhật theo báo cáo sản lượng) và tiền thuê kỳ bill ${K(t.k)} của DV02.3 (gồm phần dùng chung 2 khu). Trễ = ngày xong thực tế (hoặc hôm nay, nếu chưa xong) so với ngày xong theo kế hoạch gốc. Hạng mục đang làm/chưa làm: dự báo trễ = ngày dự kiến xong trên trang Tiến độ so với kế hoạch gốc.`:(t.note||'Kế hoạch gốc và thực tế lấy từ bản phân tích kèm số liệu.');
 $('tk').innerHTML=(t.auto?[['Phần hầm đã làm',P(s.pa),`Kế hoạch gốc đến hôm nay phải đạt ${P(s.pp)}`],['Trễ đến hôm nay, lớn nhất',s.d1+' ngày',s.d1n||'Không có hạng mục trễ'],['Hạng mục đang làm dự báo trễ nhất',s.d2+' ngày',s.d2n||'Không có'],['Đã phát sinh do trễ, ước tính',M(s.day*s.d1)+' triệu',`${M(s.day)} triệu tiền thuê mỗi ngày trễ × ${s.d1} ngày`]]:[['Phần hầm đã làm',P(s.pa),`Kế hoạch gốc phải đạt ${P(s.pp)}`],['Sàn B1 xong trễ',s.d1+' ngày',`Sàn tầng 1 có thể trễ thêm ${s.d2} ngày`],['Đã phát sinh do trễ, ước tính',M(s.day*s.d1)+' triệu',`${M(s.day)} triệu mỗi ngày trễ`],['Có thể trả bớt',M(s.du*30)+' triệu mỗi tháng','Cần BCH xác nhận nhu cầu']]).map(x=>`<div class="card"><p class="m">${x[0]}</p><strong>${x[1]}</strong><p class="m">${E(x[2])}</p></div>`).join('');
 $('tdA').textContent=tdAll?'Thu gọn':'Hiện tất cả hạng mục';$('tdA').setAttribute('aria-pressed',tdAll);
 const L=t.task.filter(x=>tdAll||/tầng [23]$|MÁI$|tầng mái$/.test(x[0])||(x[3]!=null&&(x[4]>0||x[5]>0||(x[3]<1&&x[3]>0))));
 tbl('t1',[['Hạng mục','l name'],['Kế hoạch gốc xong'],['Thực tế, dự kiến xong'],['Đã làm'],['Trễ (ngày)'],['Dự báo trễ theo phần còn lại']],L.map(x=>({c:/^1/.test(x[0])?'t':'',v:[x[0],DM(x[1]),DM(x[2]),x[3]==null?'-':P(x[3]),{t:x[4]||'0',c:x[4]>0?'bad':''},x[5]==null?'-':{t:x[5],c:x[5]>0?'bad':''}]})));
 tbl('t2',[['Nhóm thiết bị','l name'],['Mỗi ngày'],['Phát sinh']],t.day.map(x=>({v:[x[0],V(x[1]),V(x[1]*k)]})),['Cộng',V(s.day),V(s.day*k)]);
 $('t2n').textContent=(t.auto?`Tiền mỗi ngày = tiền thuê kỳ ${K(t.k)} chia 30 ngày. `:'')+`Thuê và bảo trì cẩu là ${V(s.cr*k)} đồng, vận hành cẩu là ${V(s.vh*k)} đồng. Hai khoản này chỉ thành tiền thật nếu cẩu phải ở lại lâu hơn. Nếu ngày hoàn thành toàn dự án cũng lùi ${k} ngày thì cộng thêm ${V(s.kd*k)} đồng tiền container.`;
 $('t3').closest('.card').hidden=!t.du.length;$('t4').closest('.card').hidden=!(t.hh||[]).length&&!!t.auto;$('t5').closest('.card').hidden=!(t.ps||[]).length;
 tbl('t3',[['Loại','l name'],['ĐVT','l'],['Đang thuê'],['Cần cho 3 tầng'],['Dư'],['Tiền dư mỗi ngày']],t.du.map(x=>({v:[x[0],x[1],V(x[2]),V(x[3]),V(x[4]),V(x[5])]})),['Cộng','','','','',V(s.du)]);
 for(const [i,a] of[['t4',t.hh||[]],['t5',t.ps||[]]])tbl(i,[['Khoản','l w'],['Đồng']],a.map(x=>({v:[{h:`${E(x[0])}<br><span class="m">${E(x[2])}</span>`},V(x[1])]})))}
const VW={'van-hanh':['Vận hành cẩu tháp',crane],'tien-do':['Trễ tiến độ và chi phí phát sinh',late],'tong-quan':['Tổng quan chi phí thiết bị',home],'tien-thue':['Lọc chi phí thuê, mua, vận chuyển',cost],'ke-hoach':['So với kế hoạch chi phí thiết bị',plan],'doi-chieu':['Đối chiếu sổ kho và bill',check],'nhap-xuat':['Phiếu nhập xuất',nx],'can-xu-ly':['Việc cần xử lý',iss]};
function route(){const show=v=>document.querySelectorAll('.tbx [data-v]').forEach(s=>s.hidden=s.dataset.v!=v);
 if(!D){show('trong');$('h').textContent='Thiết bị – chi phí thiết bị';document.querySelector('.tbx .tabs').hidden=true;return}
 document.querySelector('.tbx .tabs').hidden=false;$('aTd').hidden=false;badge();setTimeout(badge,800);
 let v=VW[location.hash.slice(1)]?location.hash.slice(1):'tong-quan';show(v);
 document.querySelectorAll('.tbx .tabs a').forEach(a=>{const o=a.hash=='#'+v;a.classList.toggle('on',o);o?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});$('h').textContent=VW[v][0];VW[v][1]()}
function load(raw){RAW=raw;const d=JSON.parse(JSON.stringify(raw));d.bill=(d.bill||[]).map(B);d.nx=(d.nx||[]).map(N);if(!d.bill.length){D=null;route();return}D=d;KY=uniq(d.bill.map(x=>x.ky)).sort();const nc=uniq(d.bill.map(x=>x.ncc)),g=uniq(d.bill.map(x=>x.nhom)),l=KY.at(-1);
 opt($('fN'),nc.sort((a,b)=>String(a).localeCompare(String(b),'vi')),'Tất cả');opt($('fG'),g,'Tất cả');opt($('fA'),KY,'',K,KY[0]);opt($('fB'),KY,'',K,l);opt($('fK'),['DV02.1','DV02.3','Chung 2 khu'],'Tất cả');opt($('pK'),KY,'',K,l);opt($('qK'),KY,'',K,l);
 opt($('qN'),nc.filter(n=>d.nx.some(x=>x.dv==n&&x.mb)&&d.bill.some(x=>x.ncc==n&&x.bd=='Tăng')),'');opt($('nN'),uniq(d.nx.map(x=>x.dv)).sort((a,b)=>String(a).localeCompare(String(b),'vi')),'Tất cả');opt($('nG'),uniq(d.nx.map(x=>x.nhom)),'Tất cả');
 $('sub').textContent=`Số liệu đến kỳ ${K(l)}: ${V(d.bill.length)} dòng bill, ${V(d.nx.length)} dòng nhập xuất`+(raw.name?` · nguồn: ${raw.name}`:'')+(raw.at?` · cập nhật ${new Date(raw.at).toLocaleString('vi-VN')}`:'')+(raw.by?` bởi ${raw.by}`:'')+'.';iss();route()}
addEventListener('hashchange',route);$('tN').oninput=late;$('tdA').onclick=()=>{tdAll=!tdAll;late()};
for(const i of['fN','fG','fA','fB','fK'])$(i).onchange=()=>{lim=60;cost()};
for(const i of['pK','pC'])$(i).onchange=plan;for(const i of['qN','qK','qD'])$(i).onchange=check;for(const i of['nN','nX','nG','nA','nB'])$(i).onchange=()=>{nlim=60;nx()};$('nQ').oninput=()=>{nlim=60;nx()};
$('more').onclick=()=>{lim+=200;cost()};$('nmore').onclick=()=>{nlim+=200;nx()};
$('rs').onclick=()=>{for(const i of['fN','fG','fK'])$(i).value='';$('fA').value=KY[0];$('fB').value=KY.at(-1);types=new Set(RENT);cost()};
document.addEventListener('click',e=>{const b=e.target.closest('.tbx button');if(!b)return;const s=b.dataset;
 if(s.ty){types.has(s.ty)?types.delete(s.ty):types.add(s.ty);cost()}else if(s.by){by=s.by;cost()}else if(s.dr){if(by=='nhom'){$('fG').value=s.dr;by=$('fN').value?'ma':'ncc'}else{$('fN').value=s.dr;by=$('fG').value?'ma':'nhom'}cost()}
 else if(s.copy){const t=[...$(s.copy).rows].map(r=>[...r.cells].map(c=>c.innerText.trim()).join('\t')).join('\n');navigator.clipboard.writeText(t).then(()=>b.textContent='Đã chép',()=>b.textContent='Không chép được');setTimeout(()=>b.textContent='Chép bảng',1800)}});
document.addEventListener('pointermove',e=>{const t=e.target.closest?.('.tbx [data-t]'),p=$('tip');p.hidden=!t;if(t){p.textContent=t.dataset.t;p.style.left=Math.min(e.clientX+12,innerWidth-300)+'px';p.style.top=e.clientY+16+'px'}});

/* ---- đọc file sổ kho (Excel) ---- */
const say=t=>$('msg').textContent=t;
async function parseXlsx(buf){for(let i=0;i<80&&!window.XLSX;i++)await new Promise(r=>setTimeout(r,100));if(!window.XLSX)throw Error('Chưa tải được thư viện Excel');
 const w=XLSX.read(buf,{type:'array'}),S=(n,r,opt)=>{if(!w.Sheets[n]){if(opt)return[];throw Error('Thiếu sheet '+n)}return XLSX.utils.sheet_to_json(w.Sheets[n],{header:1,range:r,defval:null,raw:true})},dt=v=>typeof v=='number'?new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10):null;
 const dv=S('DM ĐƠN VỊ',4,1),d={bill:S('DATA BILL',4).filter(r=>r[1]&&r[3]).map(r=>[r[1],r[2],+r[3],r[4],r[5],dt(r[6]),r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14],r[15],+r[16]||0,r[23]||'']),nx:S('NHẬP XUẤT',4,1).filter(r=>r[3]).map(r=>[dt(r[1]),r[2],r[3],r[4],r[5],r[6],+r[7]||0,r[9],r[10],r[12],r[15]||null]),plan:S('KẾ HOẠCH',7,1).slice(0,9).map(r=>r.slice(1,6)),ncc:dv.filter(r=>r[4]).map(r=>[r[4],r[6],r[8]]),map:dv.filter(r=>r[13]).map(r=>[r[13],r[14]]),issues:S('CẦN XỬ LÝ',4,1).filter(r=>r[1]).map(r=>r.slice(1,6)),printed:S('KIỂM TIỀN BILL',4,1).filter(r=>r[0]&&r[0]!='Cộng'&&typeof r[2]=='number').map(r=>[r[0],r[2]])};
 if(!d.bill.length)throw Error('DATA BILL chưa có dòng nào');return d}
async function saveServer(d){const r=await fetch('/api/sp-fetch?tb=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||('HTTP '+r.status));return j}
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;say('Đang đọc '+f.name+'…');
 try{const d=await parseXlsx(await f.arrayBuffer());d.name=f.name;if(RAW&&RAW.td)d.td=RAW.td;if(RAW&&RAW.sp)d.sp=RAW.sp;
  if(CAN){say('Đang lưu lên máy chủ…');const j=await saveServer(d);load(j);say('Đã nạp '+f.name+' – cả đội đã thấy số liệu mới.')}else{load(d);say('Đang xem '+f.name+' trên máy bạn (không có quyền lưu chung).')}}
 catch(x){say('Không đọc được file: '+(x.message||x)+'. Hãy chọn đúng file sổ kho.')}};
/* ---- link SharePoint: tự lấy bản mới khi file đổi ---- */
async function spPull(force){const u=RAW&&RAW.sp;if(!u||!CAN)return;$('spSt').textContent='Đang kiểm tra file trên SharePoint…';
 try{const r=await fetch('/api/sp-fetch?u='+encodeURIComponent(u),{cache:'no-store'});if(!r.ok){let m='HTTP '+r.status;try{m=(await r.json()).error||m}catch(e){}throw Error(m)}
  const h=r.headers.get('X-File-Hash')||'';if(!force&&h&&h===RAW.hash){$('spSt').textContent='File trên SharePoint chưa đổi · kiểm lúc '+new Date().toLocaleTimeString('vi-VN');return}
  const d=await parseXlsx(await r.arrayBuffer());d.name='SharePoint';d.sp=u;d.hash=h;if(RAW&&RAW.td)d.td=RAW.td;const j=await saveServer(d);load(j);$('spSt').textContent='Đã cập nhật số liệu mới từ SharePoint · '+new Date().toLocaleTimeString('vi-VN')}
 catch(x){$('spSt').textContent='Lỗi: '+(x.message||x)}}
$('spSave').onclick=async()=>{const u=$('spL').value.trim();if(!/^https:\/\/[^/]+\.sharepoint\.com\//i.test(u))return alert('Link phải là link SharePoint/OneDrive dạng https://….sharepoint.com/…');
 if(!RAW||!RAW.bill||!RAW.bill.length){RAW={sp:u};await spFirst(u);return}const d=Object.assign({},RAW,{sp:u,hash:''});try{const j=await saveServer(d);RAW=j;spPull(true)}catch(x){$('spSt').textContent='Lỗi: '+(x.message||x)}};
async function spFirst(u){try{const r=await fetch('/api/sp-fetch?u='+encodeURIComponent(u),{cache:'no-store'});if(!r.ok){let m='HTTP '+r.status;try{m=(await r.json()).error||m}catch(e){}throw Error(m)}const d=await parseXlsx(await r.arrayBuffer());d.name='SharePoint';d.sp=u;d.hash=r.headers.get('X-File-Hash')||'';const j=await saveServer(d);load(j);$('spSt').textContent='Đã lấy số liệu từ SharePoint'}catch(x){$('spSt').textContent='Lỗi: '+(x.message||x)}}
$('spRun').onclick=()=>spPull(true);
/* ---- tiến độ thi công (để tính Trễ và phát sinh): giống trang Tiến độ thi công = file tiến độ (hoặc bản mặc định) + tự cập nhật theo báo cáo sản lượng ---- */
let SLP=null,SLM={},SLON=true;try{SLON=localStorage.getItem('td.slOff')!=='1'}catch(e){}
const flo=t=>{t=String(t||'');let m=t.match(/\b(B[1-3])\b/i);if(m)return m[1].toUpperCase();m=t.match(/tầng\s*(\d+)/i);return m?'T'+(+m[1]):''};
function slGroup(ten){const t=String(ten||'').toLowerCase();if(/tháo|shoring|đào|capping|cọc|đắp|chống thấm|xây|hoàn thiện/.test(t))return'';const f=flo(ten);if(!f)return'';
 if(/cột|vách/.test(t))return'cot:'+f;if(/sàn/.test(t))return'san:'+f;return''}
const GN={san:f=>['Cốp pha dầm sàn '+f,'Thép dầm sàn '+f,'Bê tông sàn '+f],cot:f=>['Thép cột '+f,'Bê tông cột '+f]};
const gLabel=g=>{const[k,f]=g.split(':');return(k==='san'?'Dầm sàn ':'Cột, vách ')+f};
function slAll(){if(!SLP)return[];const s=new Set();SLP.items.forEach(x=>{const m=x.n.match(/^(Cốp pha dầm sàn|Thép dầm sàn|Bê tông sàn|Thép cột|Bê tông cột) (.+)$/);if(m)s.add((/cột/.test(m[1])?'cot:':'san:')+m[2])});return[...s].sort()}
function slMapFor(rows){const auto={},used={};rows.forEach(r=>{const g=slGroup(r.hang_muc);if(g&&!used[g]){used[g]=1;auto[r.hang_muc]=g}});const out={};rows.forEach(r=>{const m=SLM[r.hang_muc];out[r.hang_muc]=m==='none'?'':m&&m!=='auto'?m:(auto[r.hang_muc]||'')});return out}
function slCalc(g){if(!SLP||!g)return null;const[k,f]=g.split(':'),L=GN[k](f).map(n=>SLP.items.find(x=>x.n===n)).filter(Boolean);if(!L.length)return null;
 const pct=Math.round(L.reduce((a,x)=>a+x.pct,0)/L.length*10)/10,first=SLP.first||'';const st=L.map(x=>x.s).filter(Boolean).sort()[0]||null;const done=L.every(x=>x.f);const fin=done?L.map(x=>x.f).sort().pop():null;
 const td=new Date(Date.now()+7*36e5).toISOString().slice(0,10);let fc=null;if(!done&&st){const rem=Math.max(...L.map(x=>x.f?0:x.rate>0?(x.tot-x.lk)/x.rate:Infinity));if(isFinite(rem))fc=new Date(Date.parse(td+'T00:00:00Z')+Math.ceil(rem)*864e5).toISOString().slice(0,10)}
 return{pct:done?100:pct,st:st&&st>first?st:null,stRaw:st,fin,fc,L}}
function slOverlay(rows){if(!SLON||!SLP)return rows;const mp=slMapFor(rows);return rows.map(r=>{const g=mp[r.hang_muc];if(!g)return r;if(r.pct!=null&&+r.pct>=100)return r;const c=slCalc(g);if(!c)return r;
 const o=Object.assign({},r,{pct:c.pct,_sl:g});if(c.st)o.tt_bat_dau=c.st;if(c.fin)o.tt_ket_thuc=c.fin;else if(c.fc)o.tt_ket_thuc=c.fc;else if(c.pct>0){const td=new Date(Date.now()+7*36e5).toISOString().slice(0,10);if(o.tt_ket_thuc<td)o.tt_ket_thuc=td}
 if(o.tt_ket_thuc<o.tt_bat_dau)o.tt_ket_thuc=o.tt_bat_dau;return o})}
let TDCUR=null,TDSEED=null;const tdRe=()=>{const b=TDCUR||TDSEED;TDR=b?slOverlay(b):null;TDMSG=TDR?'':'Chưa đọc được Tiến độ thi công.';if(D&&location.hash==='#tien-do')late()};
fetch('tien-do.html',{cache:'no-cache'}).then(r=>r.ok?r.text():'').then(t=>{const m=t.match(/<script[^>]*id="tdseed"[^>]*>([\s\S]*?)<\/script>/);if(m)try{const a=JSON.parse(m[1]);if(Array.isArray(a))TDSEED=a}catch(e){}tdRe()}).catch(()=>tdRe());
(async()=>{try{for(let i=0;i<50&&!(window.claude&&window.claude.use);i++)await new Promise(r=>setTimeout(r,100));const db=await window.claude.use('db');if(!db)return;
 db.collection('tdplan').onSnapshot(s=>{let c=null;s.docs.forEach(d=>{if(d.id==='cur')c=d.data();if(d.id==='cfg-sl'){const m=(d.data()||{}).map;SLM=m&&typeof m==='object'?m:{}}});TDCUR=c&&Array.isArray(c.rows)&&c.rows.length?c.rows:null;tdRe()},()=>{});
 db.collection('cfg').onSnapshot(s=>{const d=s.docs.find(x=>x.id==='slprog'),v=d?d.data():null;SLP=v&&Array.isArray(v.items)?v:null;tdRe()},()=>{})}catch(e){}})();
/* ---- khởi động ---- */
(async()=>{try{if(window.appAuth&&appAuth.ready)await Promise.race([appAuth.ready,new Promise(r=>setTimeout(r,4000))])}catch(e){}
 CAN=!!(window.appAuth&&appAuth.canEdit?appAuth.canEdit('tb'):!(window.appAuth&&appAuth.enabled));$('upL').hidden=!CAN;$('spq').hidden=!CAN;
 try{const r=await fetch('/api/sp-fetch?tb=1',{cache:'no-store'});const j=await r.json().catch(()=>({}));if(r.status===403){$('h').textContent='Chưa được cấp quyền xem mục Thiết bị';$('sub').textContent='Liên hệ Admin để cấp quyền "Thiết bị" trong trang Phân quyền.';document.querySelector('.tbx .tabs').hidden=true;return}
  if(!r.ok)throw Error(j.error||('HTTP '+r.status));if(j.sp)$('spL').value=j.sp;if(j.empty){RAW=null;route()}else{load(j);if(j.sp){$('spSt').textContent='';spPull(false);setInterval(()=>{if(!document.hidden)spPull(false)},15*60e3)}}}
 catch(x){$('h').textContent='Không tải được số liệu thiết bị';$('sub').textContent=String(x.message||x)+' – tải lại trang, hoặc nạp file sổ kho.';document.querySelector('.tbx .tabs').hidden=true}})();
}
