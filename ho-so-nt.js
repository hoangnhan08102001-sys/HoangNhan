/* Hồ sơ nghiệm thu công việc (HS IN DV02.1) – danh sách biên bản cần in + theo dõi Đã xuất / Đã ký.
   Bộ dữ liệu "hsnt": doc "data" {rows,at,by,src,chg}, doc "st" {m:{id:{x,k,n}}}, doc "cfg-sp" (link SharePoint). */
{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SEED=JSON.parse(document.getElementById('ntseed').textContent);
let DATA={rows:SEED.rows,src:SEED.src},STM={},DB=null,CAN=false,SPC={},seedMode=true,SH=null;
try{const v=localStorage.getItem('hsnt.sh');if(v)SH=v}catch(e){}
const today=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
const dmy=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
const dm=s=>s?s.slice(8,10)+'/'+s.slice(5,7):'';
/* Biểu mẫu theo “Ô tham chiếu” trong file: mã công tác → các sheet mẫu cần in */
const FT={'1':'Phiếu yêu cầu nghiệm thu','2':'Biên bản nghiệm thu công việc xây dựng','3':'Lấy mẫu thí nghiệm','10':'BB kiểm tra lắp đặt cốt thép rọ cọc','11':'BB kiểm tra GCLD ván khuôn và đổ bê tông lót','12':'BB kiểm tra thi công màng chống thấm HDPE','13':'BB kiểm tra GCLD băng cản nước','14':'BB kiểm tra dán xốp PE bảo vệ chống thấm','15':'BB kiểm tra chống thấm vách','16':'BB kiểm tra công tác thép','17':'BB kiểm tra SX lắp dựng ván khuôn','18':'BB kiểm tra công tác tháo ván khuôn','19':'BB kiểm tra công tác đổ bê tông','20':'BB kiểm tra công tác sau khi đổ bê tông','24':'BB kiểm tra công tác thép (đài, dầm sàn hầm)','25':'BB kiểm tra SX lắp dựng ván khuôn (đài, dầm sàn hầm)','26':'BB kiểm tra công tác đục bê tông','X':'BB kiểm tra công tác đắp đất (cát)','Y':'BB kiểm tra công tác đào đất','Z':'BB kiểm tra công tác cắt đầu cọc','ÉP CỪ':'BB kiểm tra ép cừ','KP':'BB kiểm tra lắp dựng kingpost','HÀN':'BB kiểm tra hàn kết cấu thép'};
const FM={THEP:['1','2','16'],VK:['1','2','17'],DBT:['1','2','3','19'],TVK:['1','2','18'],BT:['1','2','20'],BT1:['1','2','20'],BT2:['1','2','20'],BTLOT:['1','2','3','11'],TVKBTLOT:['1','2','18'],KTBTLOT:['1','2','20'],DUC:['1','2','26'],HDPE:['1','2','12'],DAPDAT:['1','2','X'],DAODAT:['1','2','Y'],CATCOC:['1','2','Z'],WTB:['13'],CTV:['1','2','15'],DX:['1','2','14'],THDC:['1','2','10'],EPCU:['1','2','ÉP CỪ'],HAKP:['1','2','KP'],GKCP:['1','2','HÀN']};
const CN={THEP:'Cốt thép',VK:'Ván khuôn',DBT:'Đổ bê tông',TVK:'Tháo ván khuôn',BT:'KT chất lượng BT',BT1:'KT chất lượng BT',BT2:'KT chất lượng BT',BTLOT:'Bê tông lót',TVKBTLOT:'Tháo VK BT lót',KTBTLOT:'KT BT lót',DUC:'Đục moi thép chờ',HDPE:'Chống thấm HDPE',DAPDAT:'Đắp đất',DAODAT:'Đào đất',CATCOC:'Cắt đầu cọc',WTB:'Waterbar',CTV:'Chống thấm vách',DX:'Dán xốp PE',THDC:'Thép neo đầu cọc',EPCU:'Ép cừ Larsen',HAKP:'Lắp dựng kingpost',GKCP:'Hàn nối kingpost'};
const forms=r=>FM[r.code]||(/^BT\d*$/.test(r.code)?FM.BT:[]);
const stOf=r=>{const s=STM[r.id]||{};return s.k?2:s.x?1:0};
const SHN=s=>s==='LIST'?'LIST – DV02.1 (2026)':s==='LIST-2'?'LIST-2 (giai đoạn 2025)':s;
function msg(t,bad){const m=$('#msg');m.hidden=!t;m.className='iomsg'+(bad?' bad':'');m.innerHTML=t||''}
const sheets=()=>[...new Set(DATA.rows.map(r=>r.sh))];
function rowsF(){const q=$('#fQ').value.trim().toLowerCase(),c=$('#fCode').value,mo=$('#fMon').value,s=$('#fSt').value;
 return DATA.rows.filter(r=>r.sh===SH&&(!c||r.code===c)&&(!mo||(r.d||'').slice(0,7)===mo)&&(s===''||String(stOf(r))===s)&&(!q||[r.name,r.vt,r.bb,r.code,r.tang,r.mac,r.gs,r.tv].join(' ').toLowerCase().includes(q)))}
function opts(sel,list,all){const v=sel.value;sel.innerHTML=`<option value="">${all}</option>`+list.map(([k,l])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(l)}</option>`).join('')}
function render(){
 const shs=sheets();if(!shs.includes(SH))SH=shs[0]||null;
 $('#shTabs').innerHTML=shs.map(s=>`<button type="button" data-sh="${esc(s)}" aria-pressed="${s===SH}">${esc(SHN(s))} · ${DATA.rows.filter(r=>r.sh===s).length}</button>`).join('');
 const all=DATA.rows.filter(r=>r.sh===SH);
 opts($('#fCode'),[...new Set(all.map(r=>r.code))].map(c=>[c,c+(CN[c]?' – '+CN[c]:'')]),'Mọi công tác');
 opts($('#fMon'),[...new Set(all.map(r=>(r.d||'').slice(0,7)).filter(Boolean))].sort().reverse().map(m=>[m,'Tháng '+m.slice(5)+'/'+m.slice(0,4)]),'Mọi tháng');
 const n=all.length,x=all.filter(r=>stOf(r)>=1).length,k=all.filter(r=>stOf(r)===2).length,t=today(),due=all.filter(r=>stOf(r)===0&&r.d&&r.d<=t).length;
 const lots=new Set(all.map(r=>r.bb||r.d)).size,pages=all.reduce((a,r)=>a+forms(r).length,0);
 const T=[['Biên bản nghiệm thu',n,lots+' lô / đợt'],['Đã xuất hồ sơ',x+'/'+n,n?Math.round(x/n*100)+'%':''],['Đã ký',k+'/'+n,n?Math.round(k/n*100)+'%':''],['Chờ ký',x-k,'đã xuất, chưa ký'],['Chưa xuất',n-x,due?due+' biên bản đã qua ngày nghiệm thu':''],['Biểu mẫu cần in',pages,'theo ô tham chiếu của file']];
 $('#tiles').innerHTML=T.map(([l,v,s])=>`<div class="card"><p class="lb">${l}</p><p class="big">${v}</p><p class="sm">${s||'&nbsp;'}</p></div>`).join('');
 $('#take').innerHTML=`<b>${esc(SHN(SH)||'')}</b>: ${n} biên bản · ${x} đã xuất · ${k} đã ký · ${n-x} chưa xuất${DATA.at?` · dữ liệu file cập nhật ${esc(new Date(DATA.at).toLocaleString('vi-VN'))}`:' · dữ liệu mẫu từ file HS IN DV02.1'}.`;
 const CH=DATA.chg;$('#chg').hidden=!CH;$('#chg').textContent=CH||'';
 const can=CAN||!DB,R=rowsF();let h='',last=null,i=0;const NC=11;
 const grp=r=>r.bb?'bb'+r.bb:'d'+(r.d||'');
 for(const r of R){const g=grp(r);
  if(g!==last){last=g;const G=R.filter(y=>grp(y)===g),dd=[...new Set(G.map(y=>y.d).filter(Boolean))].sort(),gk=G.filter(y=>stOf(y)===2).length,gx=G.filter(y=>stOf(y)>=1).length;
   h+=`<tr class="g"><td colspan="${NC}">${r.bb?'Biên bản số '+esc(r.bb):'Ngày '+esc(dmy(r.d)||'—')}${r.khu?' · '+esc(r.khu):''}<span class="sm">${dd.length?(dd.length>1?dm(dd[0])+' – '+dm(dd[dd.length-1]):dmy(dd[0]))+' · ':''}${G.length} biên bản · xuất ${gx}/${G.length} · ký ${gk}/${G.length}</span></td></tr>`}
  i++;const s=STM[r.id]||{},fm=forms(r);
  const ck=(f,lbl)=>`<td class="ck"><label><input type="checkbox" data-r="${esc(r.id)}" data-f="${f}"${s[f]?' checked':''}${can?'':' disabled'} aria-label="${lbl} – ${esc(r.name)}">${s[f]?`<span class="dt">${esc(dm(s[f]))}</span>`:''}</label></td>`;
  h+=`<tr class="${stOf(r)===2?'done':''}"><td>${i}</td><td><span class="code c-${esc(r.code)}" title="${esc(CN[r.code]||r.code)}">${esc(r.code)}</span></td><td class="nm">${esc(r.name)}${r.vt?`<div class="sm">${esc(r.vt)}</div>`:''}</td><td class="dd">${esc(dmy(r.d))}${r.g1?`<div class="sm">${esc(r.g1)}${r.g2?'–'+esc(r.g2):''}${r.d2&&r.d2!==r.d?' ('+esc(dm(r.d2))+')':''}</div>`:''}</td><td>${[r.kl,r.mau?r.mau+' mẫu':'',r.mac].filter(Boolean).map(esc).join(' · ')}</td><td><div class="fm">${fm.map(f=>`<span title="${esc(FT[f]||'Sheet '+f)}">${esc(f)}</span>`).join('')}</div></td><td class="pp">${esc(r.gs||'')}${r.tv?`<div class="sm">TV: ${esc(r.tv)}</div>`:''}</td>${ck('x','Đã xuất')}${ck('k','Đã ký')}<td class="l">${can?`<input class="nt" data-r="${esc(r.id)}" data-f="n" value="${esc(s.n??r.note??'')}" aria-label="Ghi chú – ${esc(r.name)}">`:esc(s.n??r.note??'')}</td></tr>`}
 $('#tb tbody').innerHTML=h||`<tr><td colspan="${NC}" class="sm">Không có biên bản nào khớp bộ lọc.</td></tr>`;
 $('#tblH').textContent=`Danh sách biên bản nghiệm thu (${R.length}/${n})`;
 $('#ioI').disabled=!can}
let stT=null;
async function saveSt(){if(!DB)return;clearTimeout(stT);stT=setTimeout(async()=>{try{await DB.doc('hsnt/st').set({m:JSON.parse(JSON.stringify(STM)),at:new Date().toISOString(),by:(window.appAuth&&appAuth.me&&appAuth.me.email)||null})}catch(e){msg('Không lưu được: '+esc(e&&e.message||e),true)}},300)}
$('#tb').addEventListener('change',e=>{const t=e.target,id=t.dataset.r,f=t.dataset.f;if(!id||!f)return;const s=STM[id]=Object.assign({},STM[id]);
 if(f==='n'){const r=DATA.rows.find(y=>y.id===id);const v=t.value.trim();if(v===(r&&r.note||''))delete s.n;else s.n=v}
 else if(t.checked){s[f]=today();if(f==='k'&&!s.x)s.x=s.k}else{delete s[f];if(f==='x')delete s.k}
 if(!Object.keys(s).length)delete STM[id];saveSt();render()});
$('#shTabs').addEventListener('click',e=>{const b=e.target.closest('[data-sh]');if(!b)return;SH=b.dataset.sh;try{localStorage.setItem('hsnt.sh',SH)}catch(e){}['fCode','fMon'].forEach(i=>$('#'+i).value='');render()});
['fCode','fMon','fSt'].forEach(id=>$('#'+id).addEventListener('change',render));let qT;$('#fQ').addEventListener('input',()=>{clearTimeout(qT);qT=setTimeout(render,200)});

/* ---------- Excel ---------- */
let XL=null;const loadX=()=>XL||(XL=new Promise((ok,no)=>{if(window.XLSX)return ok(window.XLSX);const s=document.createElement('script');s.src='xlsx-style.js';s.onload=()=>ok(window.XLSX);s.onerror=()=>{XL=null;no(new Error('Không tải được thư viện Excel'))};document.head.appendChild(s)}));
const nk=v=>String(v??'').replace(/\s+/g,' ').trim().toLowerCase();
const toIso=v=>{if(v==null||v==='')return null;if(v instanceof Date)return new Date(Date.UTC(v.getFullYear(),v.getMonth(),v.getDate())).toISOString().slice(0,10);if(typeof v==='number'&&v>30000&&v<80000)return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);const m=String(v).trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:null};
const sv=v=>{if(v==null)return'';if(typeof v==='number')return String(Math.round(v*1000)/1000);return String(v).replace(/\s+/g,' ').trim()};
function parse(wb,X){const rows=[];
 for(const sn of wb.SheetNames){const a=X.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null});let hi=-1;
  for(let r=0;r<Math.min(a.length,20);r++)if((a[r]||[]).some(c=>nk(c).startsWith('hạng mục nghiệm thu'))){hi=r;break}
  if(hi<0)continue;const H=a[hi].map(nk),ci=(...k)=>H.findIndex(h=>k.some(x=>h.startsWith(x))),key=sn.trim();
  const C={code:ci('vùng điều'),khu:ci('tên lô'),bb:ci('số biên bản'),name:ci('hạng mục nghiệm thu'),vt:ci('vị trí'),tang:ci('tầng'),d:ci('ngày bắt đầu nghiệm thu','ngày nghiệm thu'),d2:ci('ngày kết thúc nghiệm thu'),kl:ci('khối lượng'),mau:ci('số tổ mẫu','số mẫu'),mac:ci('mác'),g1:ci('giờ bắt đầu'),g2:ci('giờ kết thúc'),gs:ci('gs sol'),ntc:ci('nhà thầu chính'),tv:ci('tv qlda'),tnv:ci('thí nghiệm viên'),note:ci('ghi chú')};
  if(C.code<0||C.name<0)continue;const seen={};
  for(const line of a.slice(hi+1)){const g=k=>C[k]>=0?line[C[k]]:null,code=sv(g('code')),name=sv(g('name'));if(!code||!name||/^#/.test(name))continue;
   const bb=sv(g('bb')),kk=bb+'|'+code;seen[kk]=(seen[kk]||0)+1;
   const o={sh:key,code,bb,khu:sv(g('khu')),name,vt:sv(g('vt')),tang:sv(g('tang')),d:toIso(g('d')),d2:toIso(g('d2')),kl:sv(g('kl')),mau:sv(g('mau')),mac:sv(g('mac')),g1:sv(g('g1')),g2:sv(g('g2')),gs:sv(g('gs')),ntc:sv(g('ntc')),tv:sv(g('tv')),tnv:sv(g('tnv')),note:sv(g('note')),id:key+'|'+(bb||'-')+'|'+code+'|'+seen[kk]};
   for(const k in o)if(o[k]===''||o[k]==null)delete o[k];rows.push(o)}}
 if(!rows.length)throw new Error('Không thấy sheet có cột “Hạng mục nghiệm thu cấu kiện” và “Vùng điều kiện” (như sheet LIST).');return rows}
async function importBuf(buf,src){const X=await loadX(),rows=parse(X.read(buf,{type:'array',cellDates:true}),X);
 const old=seedMode?null:DATA.rows,oId=new Set((old||[]).map(r=>r.id)),add=rows.filter(r=>!oId.has(r.id)).length,nId=new Set(rows.map(r=>r.id)),rem=(old||[]).filter(r=>!nId.has(r.id)).length;
 const at=new Date().toISOString(),chg=old?`Lần cập nhật ${new Date(at).toLocaleString('vi-VN')}: ${old.length} → ${rows.length} biên bản${add?' · thêm '+add:''}${rem?' · bớt '+rem:''}.`:`Lần cập nhật ${new Date(at).toLocaleString('vi-VN')}: nhập ${rows.length} biên bản.`;
 DATA={rows,at,src,chg,by:(window.appAuth&&appAuth.me&&appAuth.me.email)||null};seedMode=false;
 if(DB){try{await DB.doc('hsnt/data').set(JSON.parse(JSON.stringify(DATA)))}catch(e){msg('Không lưu được: '+esc(e&&e.message||e),true)}}
 render();return rows.length+' biên bản'+(add&&old?' (thêm '+add+')':'')}
$('#ioI').addEventListener('click',()=>$('#ioF').click());
$('#ioF').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;msg('Đang đọc file…');try{msg('Đã nhập '+esc(await importBuf(await f.arrayBuffer(),f.name))+' từ '+esc(f.name)+(DB?' – đã lưu cho cả đội.':'.'))}catch(err){msg('Nhập file lỗi: '+esc(err.message||err),true)}});
$('#ioX').addEventListener('click',async()=>{try{const X=await loadX(),ST=['Chưa xuất','Đã xuất','Đã ký'];
 const aoa=[['HỒ SƠ NGHIỆM THU CÔNG VIỆC – '+SHN(SH)],['Dự án: Khu đô thị đường 3 tháng 2, P.10, P.11, TP. Vũng Tàu (Sun Blanca)'],[],['STT','Số BB','Công tác','Hạng mục nghiệm thu','Vị trí','Ngày NT','Giờ','Khối lượng','Số mẫu','Mác','Biểu mẫu in','GS SOL E&C','TV QLDA & TVGS','Tình trạng','Ngày xuất','Ngày ký','Ghi chú']];
 rowsF().forEach((r,i)=>{const s=STM[r.id]||{};aoa.push([i+1,r.bb||'',r.code,r.name,r.vt||'',r.d?new Date(r.d+'T00:00:00'):'',(r.g1||'')+(r.g2?'–'+r.g2:''),r.kl?+r.kl||r.kl:'',r.mau||'',r.mac||'',forms(r).join(', '),r.gs||'',r.tv||'',ST[stOf(r)],s.x?new Date(s.x+'T00:00:00'):'',s.k?new Date(s.k+'T00:00:00'):'',s.n??r.note??''])});
 const ws=X.utils.aoa_to_sheet(aoa,{cellDates:true,dateNF:'dd/mm/yyyy'});ws['!cols']=[{wch:5},{wch:7},{wch:9},{wch:60},{wch:14},{wch:11},{wch:12},{wch:10},{wch:7},{wch:11},{wch:12},{wch:18},{wch:18},{wch:11},{wch:11},{wch:11},{wch:26}];
 const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'HSNT');const buf=X.write(wb,{type:'array',bookType:'xlsx'}),blob=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),fn='Ho so nghiem thu '+SH+'.xlsx';
 const dl=window.claude&&await window.claude.use('downloads');if(dl)await dl.save({filename:fn,data:blob});else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;a.click()}}catch(e){msg('Xuất Excel lỗi: '+esc(e.message||e),true)}});

/* ---------- SharePoint ---------- */
function spShow(){const i=$('#spL');if(document.activeElement!==i)i.value=SPC.sp||'';$('#spSt').textContent=SPC.at?'Kiểm tra lần cuối '+new Date(SPC.at).toLocaleString('vi-VN')+(SPC.msg?' – '+SPC.msg:''):(SPC.sp?'Chưa kiểm tra lần nào.':'Chưa có link. App kiểm tra file mỗi khi mở trang (tối đa 15 phút một lần) và tự nhập khi file thay đổi.')}
let spBusy=false;
async function spRun(force){if(spBusy||!DB||!SPC.sp)return;spBusy=true;const st=Object.assign({},SPC,{at:Date.now()});
 try{const r=await fetch('/api/sp-fetch?u='+encodeURIComponent(SPC.sp),{cache:'no-store'});if(!r.ok){let m='HTTP '+r.status;try{m=(await r.json()).error||m}catch(e){}throw new Error(m)}
  const hash=r.headers.get('X-File-Hash')||'';if(!force&&hash&&hash===SPC.hash)st.msg='file không đổi';else{st.msg='đã nhập '+await importBuf(await r.arrayBuffer(),'SharePoint');st.hash=hash}}
 catch(e){st.msg='lỗi: '+(e&&e.message||e);if(force)msg('Không cập nhật được từ SharePoint: '+esc(e&&e.message||e),true)}
 SPC=st;try{await DB.doc('hsnt/cfg-sp').set(SPC)}catch(e){}spShow();spBusy=false}
$('#spSave').addEventListener('click',async()=>{if(!DB||!CAN)return msg('Cần kết nối máy chủ và quyền sửa mục Hồ sơ công việc.',true);const u=$('#spL').value.trim();if(u&&!/^https:\/\/[^/]+\.sharepoint\.com\//i.test(u))return msg('Link phải là link SharePoint dạng https://….sharepoint.com/…',true);
 SPC=Object.assign({},SPC,{sp:u,hash:''});try{await DB.doc('hsnt/cfg-sp').set(SPC);spShow();if(u)spRun(true)}catch(e){msg('Không lưu được link: '+esc(e.message||e),true)}});
$('#spRun').addEventListener('click',()=>spRun(true));

window.__hsnt={parse:(...x)=>parse(...x),importBuf};
render();spShow();
(async()=>{try{DB=window.claude&&await window.claude.use('db')}catch(e){DB=null}
 $('#sync').textContent=DB?'Đồng bộ trực tuyến':'Bản xem trước – chưa kết nối máy chủ';$('#sync').className='sync'+(DB?' on':'');
 if(!DB){$('#spq').classList.add('off');$('#spSt').textContent='Ô link chỉ dùng được trên app thật (sunblanca-rgdv023.vercel.app).';render();return}
 try{if(window.appAuth)await Promise.race([appAuth.ready,new Promise(r=>setTimeout(r,4000))]);CAN=window.appAuth?appAuth.canEdit('hs'):false;if(!window.appAuth||!appAuth.enabled){const u=await window.claude.use('user');CAN=!!(u&&await u.can('data.write'))}}catch(e){CAN=false}if(!CAN)$('#spq').classList.add('off');
 let first=true;DB.collection('hsnt').onSnapshot(s=>{let cfg={};s.docs.forEach(x=>{const v=x.data();if(x.id==='cfg-sp')cfg=v||{};else if(x.id==='st')STM=(v&&v.m)||{};else if(x.id==='data'&&v&&Array.isArray(v.rows)&&v.rows.length){DATA=v;seedMode=false}});
  SPC=cfg;spShow();if(!document.activeElement||!document.activeElement.closest('#tb'))render();
  if(first){first=false;if(CAN&&SPC.sp&&(!SPC.at||Date.now()-SPC.at>15*60*1000))setTimeout(()=>spRun(false),1200)}},()=>{})})();
}
