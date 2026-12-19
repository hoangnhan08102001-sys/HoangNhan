/* Hồ sơ nghiệm thu vật liệu đầu vào (HS in VLĐV DV IPC10) – bảng giống sheet LIST của file, nhập/sửa trực tiếp, in biểu mẫu YCCV / BBNT / BBLM.
   (Bản sao có chỉnh của ho-so-nt.js – bộ dữ liệu "hsvl", quyền "hsvl".)
   Bộ dữ liệu "hsnt": doc "data" {sheets,rows,del,trk,at,src,chg}, doc "st" {m:{id:{x,k}}} (Đã xuất/Đã ký), doc "cfg-sp" (link SharePoint).
   Ô sửa trên app được đánh dấu r.e[k]=1 → nhập lại file / SharePoint không ghi đè; dòng thêm trên app (r.app) và dòng đã xoá (del) được giữ. */
{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SEED=JSON.parse(document.getElementById('vlseed').textContent);
let DATA=SEED,STM={},DB=null,CAN=false,SPC={},seedMode=true,SH=null,LASTF=null,dirty=false;
try{const v=localStorage.getItem('hsvl.sh');if(v)SH=v}catch(e){}
const today=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
const dmy=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):(s??'');
const dm=s=>s?s.slice(8,10)+'/'+s.slice(5,7):'';
const nk=v=>String(v??'').replace(/\s+/g,' ').trim().toLowerCase();
const FT={'01.YCCV Bulong':'Phiếu yêu cầu nghiệm thu','02.BBNT Bulong':'Biên bản nghiệm thu'};
const FM={VLCT:['01.YCCV Bulong','02.BBNT Bulong','BBLM-VLCT-1'],THEP:['01.YCCV Bulong','02.BBNT Bulong','BBLM-THEP THANH'],BULONG:['01.YCCV Bulong','02.BBNT Bulong','BBLM-BULONG-1'],KP:['01.YCCV Bulong','02.BBNT Bulong','BBLM-KP-1'],VLCP:['01.YCCV Bulong','02.BBNT Bulong','BBLM-CP-1'],CU:['01.YCCV Bulong','02.BBNT Bulong','BBLM-CU-1'],SHORING:['01.YCCV Bulong','02.BBNT Bulong','BBLM-SHORING']};
const CN={VLCT:'Vật liệu chống thấm',THEP:'Thép',BULONG:'Bulong',KP:'Kingpost',VLCP:'Coupler',CU:'Cừ Larsen',SHORING:'Shoring'};
/* vai trò cột theo tiêu đề trong file */
function roleOf(l){l=nk(l).replace(/\(\s*\d+\s*\)/g,'').trim();
 if(l==='stt')return'stt';if(l.startsWith('mã hồ sơ'))return'code';if(l==='vật liệu')return'name';if(l==='đợt')return'bb';
 if(l.startsWith('ngày bắt đầu nghiệm thu'))return'd';if(l.startsWith('ngày'))return'date';if(l.startsWith('tư vấn giám sát')||l.startsWith('giám sát xây dựng'))return'ppl';
 if(l.startsWith('xuất hồ sơ'))return'x';if(l.startsWith('đã ký'))return'k';if(l.startsWith('xuất kết quả'))return'kq';if(l.startsWith('hồ sơ đính kèm')||l.startsWith('tcvn')||l.startsWith('vật liệu nghiệm thu')||l.startsWith('quy cách'))return'long';
 if(l.startsWith('số lượng'))return'num';if(l.startsWith('ghi chú'))return'note';if(l.startsWith('nhà sản xuất')||l==='ncc')return'vt';return''}
const colsAll=sh=>(DATA.sheets&&DATA.sheets[sh]&&DATA.sheets[sh].cols)||[];const cols=sh=>colsAll(sh).filter(c=>!c.h);
const keyOf=(sh,role)=>{const c=cols(sh).find(c=>c.role===role);return c?c.k:null};
const val=(r,role)=>{const k=keyOf(r.sh,role);return k?r.v[k]:null};
const codeOf=r=>String(val(r,'code')||'').trim().toUpperCase(),bbOf=r=>String(val(r,'bb')??'').trim(),dOf=r=>String(val(r,'d')||'');
const forms=r=>{const c=codeOf(r);return FM[c]||(/^BT\d*$/.test(c)?FM.BT:[])};
const stOf=r=>{const s=STM[r.id]||{},kx=keyOf(r.sh,'x'),kk=keyOf(r.sh,'k');const x=s.x||(kx&&r.v[kx]),k=s.k||(kk&&r.v[kk]);return k?2:x?1:0};
const SHN=s=>s==='LIST'?'LIST – Vật liệu đầu vào':s;
function msg(t,bad){const m=$('#msg');m.hidden=!t;m.className='iomsg'+(bad?' bad':'');m.innerHTML=t||''}
const sheets=()=>(DATA.trk?['TRK']:[]).concat(Object.keys(DATA.sheets||{}));
const rowsOf=sh=>DATA.rows.filter(r=>r.sh===sh);
function rowsF(){const q=$('#fQ').value.trim().toLowerCase(),c=$('#fCode').value,mo=$('#fMon').value,s=$('#fSt').value;
 return rowsOf(SH).filter(r=>(!c||codeOf(r)===c)&&(!mo||dOf(r).slice(0,7)===mo)&&(s===''||String(stOf(r))===s)&&(!q||Object.values(r.v).join(' ').toLowerCase().includes(q)))}
function opts(sel,list,all){const v=sel.value;sel.innerHTML=`<option value="">${all}</option>`+list.map(([k,l])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(l)}</option>`).join('')}
const can=()=>CAN||!DB;
const W={stt:44,code:92,khu:76,ma:76,bb:66,name:330,vt:110,d:100,date:100,ppl:150,long:190,num:74,note:170,x:66,k:66};
function shown(c,v){if(v==null||v==='')return'';if(c.role==='d'||c.role==='date')return dmy(v);return String(v)}
function head(sh){const C=cols(sh),two=C.some(c=>c.g);let a='<tr>',b='<tr>';
 C.forEach((c,i)=>{const lab=esc(c.l).replace(/\n/g,'<br>'),st=` style="min-width:${W[c.role]||90}px"`;if(!two){a+=`<th${st}>${lab}</th>`;return}
  if(c.g){if(i===0||C[i-1].g!==c.g){let n=1;while(C[i+n]&&C[i+n].g===c.g)n++;a+=`<th colspan="${n}">${esc(c.g)}</th>`}b+=`<th${st}>${lab}</th>`}
  else a+=`<th rowspan="2"${st}>${lab}</th>`});
 a+=`<th${two?' rowspan="2"':''} class="act">Thao tác<br><span class="sm">BM in</span></th></tr>`;return two?a+b+'</tr>':a}
function render(){for(const k in ITEMK)delete ITEMK[k];
 const shs=sheets();if(!shs.includes(SH))SH=Object.keys(DATA.sheets||{})[0]||shs[0]||null;
 $('#shTabs').innerHTML=shs.map(s=>`<button type="button" data-sh="${esc(s)}" aria-pressed="${s===SH}">${esc(SHN(s))}${s==='TRK'?'':' · '+rowsOf(s).length}</button>`).join('');
 const isT=SH==='TRK';$('#gridBox').hidden=isT;$('#trkBox').hidden=!isT;$('#tiles').style.display=isT?'none':'';$('#addRow').style.display=isT?'none':'';
 if(isT){renderTrk();return}
 const all=rowsOf(SH);
 opts($('#fCode'),[...new Set(all.map(codeOf).filter(Boolean))].map(c=>[c,c+(CN[c]?' – '+CN[c]:'')]),'Mọi mã hồ sơ');
 opts($('#fMon'),[...new Set(all.map(r=>dOf(r).slice(0,7)).filter(m=>/^\d{4}-\d\d$/.test(m)))].sort().reverse().map(m=>[m,'Tháng '+m.slice(5)+'/'+m.slice(0,4)]),'Mọi tháng');
 const n=all.length,x=all.filter(r=>stOf(r)>=1).length,k=all.filter(r=>stOf(r)===2).length,t=today(),due=all.filter(r=>stOf(r)===0&&dOf(r)&&dOf(r)<=t).length;
 const lots=new Set(all.map(r=>r.sec||codeOf(r))).size,pages=all.reduce((a,r)=>a+forms(r).length,0),ed=all.filter(r=>r.app||r.e&&Object.keys(r.e).length).length;
 const T=[['Hồ sơ vật liệu',n,lots+' nhóm vật liệu'],['Đã xuất hồ sơ',x+'/'+n,n?Math.round(x/n*100)+'%':''],['Đã ký',k+'/'+n,n?Math.round(k/n*100)+'%':''],['Chờ ký',x-k,'đã xuất, chưa ký'],['Chưa xuất',n-x,due?due+' biên bản đã qua ngày nghiệm thu':''],['Biểu mẫu cần in',pages,'theo ô tham chiếu của file']];
 $('#tiles').innerHTML=T.map(([l,v,s])=>`<div class="card"><p class="lb">${l}</p><p class="big">${v}</p><p class="sm">${s||'&nbsp;'}</p></div>`).join('');
 $('#take').innerHTML=`<b>${esc(SHN(SH)||'')}</b>: ${n} hồ sơ · ${x} đã xuất · ${k} đã ký · ${n-x} chưa xuất${ed?` · ${ed} dòng sửa/thêm trên app`:''}${DATA.at?` · file nhập lúc ${esc(new Date(DATA.at).toLocaleString('vi-VN'))}`:' · dữ liệu từ file HS in VLĐV'}.`;
 const CH=DATA.chg;$('#chg').hidden=!CH;$('#chg').textContent=CH||'';
 const C=cols(SH),E=can(),R=rowsF();$('#tb thead').innerHTML=head(SH);
 let h='',last=null,i=0;const IDX=new Map(all.map((r,j)=>[r.id,j+1]));const grp=r=>r.sec||codeOf(r);
 for(const r of R){const g=grp(r);if(g!==last){h+=`<tr class="sep sec"><td colspan="${C.length+1}">${esc(r.sec||CN[codeOf(r)]||codeOf(r)||'')}</td></tr>`;last=g}
  i=IDX.get(r.id);const s=STM[r.id]||{};const subs=r.sub||[],NL=1+subs.length,MG=mgOf(r);
  const cellOf=(c,ln,li)=>{const v=shown(c,ln.v[c.k]),edc=ln.e&&ln.e[c.k]?'ed':'',L=['name','long','note','vt'].includes(c.role)?' l':'',sk=r.id+'|'+li+'|'+c.k,rs=li===0&&NL>1&&MG.has(c.k)?` rowspan="${NL}"`:'';
   if(!E)return `<td${rs} class="${edc}${L}" title="${esc(v)}">${esc(v)}</td>`;
   const se=SPE.has(sk)?' sperr':'';return `<td${rs} class="${edc}${se}"${se?` title="${esc(SPE.get(sk))}"`:''}>${L?`<textarea class="ce${L}" rows="1" spellcheck="true" lang="vi" data-k="${esc(c.k)}" aria-label="${esc(c.l.split('\n')[0])} – dòng ${i}">${esc(v)}</textarea>`:`<input class="ce" spellcheck="false" data-k="${esc(c.k)}" value="${esc(v)}" title="${esc(v)}" aria-label="${esc(c.l.split('\n')[0])} – dòng ${i}"${c.role==='d'||c.role==='date'?' placeholder="dd/mm/yyyy"':''}>`}</td>`};
  const rsA=NL>1?` rowspan="${NL}"`:'',cls=`${stOf(r)===2?'done':''}${r.app?' app':''}${SEL.has(r.id)?' sel':''}`;
  h+=`<tr data-id="${esc(r.id)}" data-s="0" class="${cls}">`+C.map(c=>{
   if(c.role==='stt')return `<td${rsA} class="n rh" data-rh="${esc(r.id)}" title="Bấm chọn hồ sơ (Shift = chọn liền, Ctrl = chọn thêm) · chuột phải để copy / chèn / xoá">${i}</td>`;
   if(c.role==='x'||c.role==='k'||c.role==='kq'){const f=c.role,on=s[f]||r.v[c.k];return `<td${rsA} class="ck"><label><input type="checkbox" data-f="${f}"${on?' checked':''}${E?'':' disabled'} aria-label="${f==='x'?'Đã xuất hồ sơ':f==='k'?'Đã ký':'Đã xuất kết quả'} – dòng ${i}">${s[f]?`<span class="dt">${esc(dm(s[f]))}</span>`:''}</label></td>`}
   return cellOf(c,r,0)}).join('')+
   `<td class="act"><button type="button" class="mini pr" data-pr="${esc(r.id)}" title="In biểu mẫu của hồ sơ này">🖨</button>${E?`<button type="button" class="mini" data-addsub="${esc(r.id)}" title="Thêm dòng vật liệu trong hồ sơ này">＋VL</button><button type="button" class="mini" data-add="${esc(r.id)}" title="Chèn hồ sơ mới bên dưới">＋</button><button type="button" class="mini del" data-del="${esc(r.id)}" title="Xoá hồ sơ">✕</button>`:''}${forms(r).length?`<div class="fm" title="${esc(forms(r).map(f=>f+': '+(FT[f]||'Biên bản lấy mẫu ('+f+')')).join('\n'))}">${forms(r).map(f=>/^01\./.test(f)?'Phiếu YC':/^02\./.test(f)?'BB nghiệm thu':'BB lấy mẫu').join(' · ')}</div>`:''}</td></tr>`;
  subs.forEach((ln,j)=>{h+=`<tr data-id="${esc(r.id)}" data-s="${j+1}" class="subl ${cls}">`+C.filter(c=>!(MG.has(c.k)||['stt','x','k','kq'].includes(c.role))).map(c=>cellOf(c,ln,j+1)).join('')+`<td class="act">${E?`<button type="button" class="mini del" data-delsub="${esc(r.id)}|${j}" title="Xoá dòng vật liệu này">✕ VL</button>`:''}</td></tr>`})}
 $('#tb tbody').innerHTML=h||`<tr><td colspan="${C.length+1}" class="sm">Không có dòng nào khớp bộ lọc.</td></tr>`;
 $('#tblH').textContent=`${SHN(SH)} (${R.length}/${n} dòng)`;{const r1=$('#tb thead tr');if(r1)$('#tb').style.setProperty('--h1',r1.offsetHeight+'px')}fitAll();
 selBar();$('#ioI').disabled=!E;$('#addRow').hidden=!E;$('#prBox').style.display=SH==='TRK'?'none':'';prInfo();$('#edHint').hidden=!E;
 if(LASTF){const el=document.querySelector(`#tb tr[data-id="${CSS.escape(LASTF[0])}"] .ce[data-k="${CSS.escape(LASTF[1])}"]`);if(el&&document.activeElement!==el&&LASTF[2]){el.focus({preventScroll:false});try{el.select()}catch(e){}LASTF[2]=0}}}
function renderTrk(){const T=DATA.trk,H=T.hdr;
 const skip=new Set(),span={};(T.merges||[]).filter(m=>m.r1>=H).forEach(m=>{span[m.r1+','+m.c1]=m;for(let r=m.r1;r<=m.r2;r++)for(let c=m.c1;c<=m.c2;c++)if(r!==m.r1||c!==m.c1)skip.add(r+','+c)});
 const pc=new Set();(T.aoa[H+1]||[]).forEach((v,c)=>{if(String(v||'').trim()==='%')pc.add(c)});
 const title=T.aoa.slice(0,H).map(r=>r.filter(v=>v!=null).join(' ')).filter(Boolean).join(' · ');
 let h=`<h3 class="trkT">${esc(title||'Tracking HSNT')}</h3><div class="scroll"><table class="trk"><tbody>`;
 for(let r=H;r<T.aoa.length;r++){const row=T.aoa[r],hd=r===H||r===H+1,sec=/^[IVX]+$/.test(String(row[0]||''));h+=`<tr class="${hd?'th':''}${sec?' sec':''}">`;
  for(let c=0;c<T.nc;c++){if(skip.has(r+','+c))continue;const m=span[r+','+c],at=m?` rowspan="${m.r2-m.r1+1}" colspan="${m.c2-m.c1+1}"`:'';let v=row[c];
   if(!hd&&pc.has(c)&&typeof v==='number')v=Math.round(v*1000)/10+'%';
   h+=`<${hd?'th':'td'}${at} class="${c===1||c===T.nc-1?'l':''}">${esc(v??'')}</${hd?'th':'td'}>`}h+='</tr>'}
 $('#trkBox').innerHTML=h+'</tbody></table></div><p class="sm" style="margin:8px 0 0">Bảng lấy nguyên từ sheet “Tracking HSNT” của file; nhập lại file để cập nhật.</p>';
 $('#tblH').textContent='Tracking HSNT';$('#take').innerHTML='<b>Tracking hồ sơ nghiệm thu công việc</b> – theo sheet Tracking HSNT của file.'}

/* ---------- lưu ---------- */
let svT=null;
function saveData(){dirty=true;$('#sync').textContent='Đang lưu…';clearTimeout(svT);svT=setTimeout(async()=>{if(!DB){dirty=false;$('#sync').textContent='Bản xem trước – chưa kết nối máy chủ';return}
 try{DATA.ed=new Date().toISOString();DATA.edBy=(window.appAuth&&appAuth.me&&appAuth.me.email)||null;await DB.doc('hsvl/data').set(JSON.parse(JSON.stringify(DATA)));seedMode=false;$('#sync').textContent='✓ Đã lưu'}catch(e){msg('Không lưu được: '+esc(e&&e.message||e),true)}dirty=false},600)}
let stT=null;
function saveSt(){if(!DB)return;clearTimeout(stT);stT=setTimeout(async()=>{try{await DB.doc('hsvl/st').set({m:JSON.parse(JSON.stringify(STM)),at:new Date().toISOString(),by:(window.appAuth&&appAuth.me&&appAuth.me.email)||null})}catch(e){msg('Không lưu được: '+esc(e&&e.message||e),true)}},300)}
const findR=id=>DATA.rows.find(r=>r.id===id);
/* cột gộp (rowspan) của 1 hồ sơ: theo ô gộp trong file; hồ sơ thêm trên app: cột chưa từng có giá trị ở dòng vật liệu con */
const ITEMK={};const itemKeys=sh=>{if(ITEMK[sh])return ITEMK[sh];const set=new Set();DATA.rows.filter(r=>r.sh===sh).forEach(r=>(r.sub||[]).forEach(l=>Object.keys(l.v).forEach(k=>set.add(k))));['long','num',''].forEach(role=>cols(sh).filter(c=>c.role===role&&!/hồ sơ đính kèm|tcvn/i.test(c.l)).forEach(c=>set.add(c.k)));return ITEMK[sh]=set};
function mgOf(r){if(r.mg)return new Set(r.mg);const it=itemKeys(r.sh);return new Set(cols(r.sh).filter(c=>!it.has(c.k)&&!['stt','x','k','kq'].includes(c.role)).map(c=>c.k))}
const lineOf=(r,li)=>li>0?(r.sub||[])[li-1]:r;
const fitTA=t=>{t.style.height='auto';t.style.height=Math.max(30,t.scrollHeight+2)+'px'};const fitAll=()=>requestAnimationFrame(()=>document.querySelectorAll('#tb textarea.ce').forEach(fitTA));
$('#tb').addEventListener('input',e=>{if(e.target.tagName==='TEXTAREA')fitTA(e.target)});addEventListener('resize',()=>{clearTimeout(window.__fitT);window.__fitT=setTimeout(fitAll,200)});
function parseIn(c,t){t=String(t??'').trim();if(t==='')return null;if(c.role==='d'||c.role==='date'){const m=t.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?$/);if(m){const y=m[3]?(m[3].length===2?'20'+m[3]:m[3]):String(new Date().getFullYear());return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}return t}
 if(c.role==='num'||c.role==='bb'){if(/^-?\d+([.,]\d+)?$/.test(t))return Number(t.replace(',','.'));return t}return t}
function setCell(r,k,raw,li){li=li||0;const ln=lineOf(r,li);if(!ln)return false;if(li>0&&mgOf(r).has(k))return false;const c=cols(r.sh).find(x=>x.k===k);if(!c)return false;const v=parseIn(c,raw);if((ln.v[k]??null)===v)return false;if(v==null)delete ln.v[k];else ln.v[k]=v;if(!r.app&&!ln.app){ln.e=ln.e||{};ln.e[k]=1}return true}
$('#tb').addEventListener('change',e=>{const t=e.target,tr=t.closest('tr[data-id]');if(!tr)return;const r=findR(tr.dataset.id);if(!r)return;
 if(t.type==='checkbox'){const f=t.dataset.f,s=STM[r.id]=Object.assign({},STM[r.id]);if(t.checked){s[f]=today();if(f==='k'&&!s.x)s.x=s.k}else{delete s[f];if(f==='x')delete s.k}if(!Object.keys(s).length)delete STM[r.id];saveSt();render();return}
 const li=+(tr.dataset.s||0);if(t.classList.contains('ce')&&setCell(r,t.dataset.k,t.value,li)){saveData();if(window.viSpell&&SPE.size){const v=lineOf(r,li).v[t.dataset.k],er=typeof v==='string'?viSpell.check(v):[];const kk=r.id+'|'+li+'|'+t.dataset.k;if(er.length)SPE.set(kk,er.map(x=>x.why).join('; '));else SPE.delete(kk);t.parentElement.classList.toggle('sperr',!!er.length)}const c=cols(r.sh).find(x=>x.k===t.dataset.k);if(!r.app)t.parentElement.classList.add('ed');if(c){t.value=shown(c,lineOf(r,li).v[t.dataset.k]);t.title=t.value}}});
$('#tb').addEventListener('focusin',e=>{const t=e.target;if(t.classList&&t.classList.contains('ce'))LASTF=[t.closest('tr').dataset.id,t.dataset.k,0]});
function move(t,dr){const trs=[...document.querySelectorAll('#tb tbody tr[data-id]')];for(let i=trs.indexOf(t.closest('tr'))+dr;i>=0&&i<trs.length;i+=dr){const el=trs[i].querySelector(`.ce[data-k="${CSS.escape(t.dataset.k)}"]`);if(el){el.focus();el.select();return}}}
$('#tb').addEventListener('keydown',e=>{const t=e.target;if(!t.classList||!t.classList.contains('ce'))return;
 if(e.key==='Enter'&&e.altKey&&t.tagName==='TEXTAREA'){e.preventDefault();const p=t.selectionStart;t.value=t.value.slice(0,p)+'\n'+t.value.slice(t.selectionEnd);t.selectionStart=t.selectionEnd=p+1;fitTA(t);return}
 if(e.key==='Enter'||e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();t.dispatchEvent(new Event('change',{bubbles:true}));move(t,e.key==='ArrowUp'||(e.key==='Enter'&&e.shiftKey)?-1:1)}
 else if(e.key==='Escape'){const tr=t.closest('tr'),r=findR(tr.dataset.id),c=r&&cols(r.sh).find(x=>x.k===t.dataset.k);if(c)t.value=shown(c,lineOf(r,+(tr.dataset.s||0)).v[t.dataset.k]);t.blur()}});
/* dán vùng ô copy từ Excel (Ctrl+V): điền từ ô đang chọn sang phải và xuống dưới; thiếu dòng thì thêm dòng mới */
$('#tb').addEventListener('paste',e=>{const t=e.target;if(!t.classList||!t.classList.contains('ce'))return;const txt=(e.clipboardData||window.clipboardData).getData('text');if(!/[\t\n]/.test(txt.replace(/\r?\n$/,'')))return;e.preventDefault();
 const grid=txt.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(l=>l.split('\t'));const C=cols(SH).filter(c=>!['stt','x','k'].includes(c.role)),ci=C.findIndex(c=>c.k===t.dataset.k);
 const trs=[...document.querySelectorAll('#tb tbody tr[data-id]')].map(x=>[findR(x.dataset.id),+(x.dataset.s||0)]);const me=t.closest('tr');const ri=trs.findIndex(([r,li])=>r&&r.id===me.dataset.id&&li===+(me.dataset.s||0));let n=0;
 grid.forEach((line,j)=>{let p=trs[ri+j];if(!p){const r=newRow(trs[trs.length-1][0]);p=[r,0];trs.push(p)}line.forEach((v,q)=>{const c=C[ci+q];if(c&&setCell(p[0],c.k,v,p[1]))n++})});
 saveData();render();msg(`Đã dán ${grid.length} dòng × ${grid[0].length} cột (${n} ô thay đổi).`)});
function newRow(after){const sh=SH,r={id:'app|'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),sh,app:1,v:{}};
 if(after){['khu','ma','bb','code'].forEach(role=>{const k=keyOf(sh,role);if(k&&after.v[k]!=null)r.v[k]=after.v[k]});r.after=after.id}
 const i=after?DATA.rows.indexOf(after):-1;if(i>=0)DATA.rows.splice(i+1,0,r);else DATA.rows.push(r);return r}
const firstK=()=>keyOf(SH,'name')||(cols(SH)[1]||{}).k;
$('#tb').addEventListener('click',e=>{const a=e.target.closest('[data-add]'),d=e.target.closest('[data-del]');
 const pb=e.target.closest('[data-pr]');if(pb){printRows([findR(pb.dataset.pr)],'Dòng '+(rowsF().indexOf(findR(pb.dataset.pr))+1));return}
 if(a){insBlank(findR(a.dataset.add),'below',1);return}
 if(d){const id=d.dataset.del;delRows(SEL.has(id)?[...SEL]:[id]);return}
 const rh=e.target.closest('[data-rh]');if(rh){selClick(rh.dataset.rh,e);return}
 const as=e.target.closest('[data-addsub]');if(as){const r=findR(as.dataset.addsub);if(!r)return;snap();(r.sub=r.sub||[]).push({v:{},app:1});saveData();LASTF=[r.id,(cols(r.sh).find(c=>c.role==='long')||{}).k,1];render();const trs=document.querySelectorAll(`#tb tr[data-id="${CSS.escape(r.id)}"]`),last=trs[trs.length-1],f=last&&last.querySelector('.ce');f&&f.focus();okMsg('Đã thêm 1 dòng vật liệu vào hồ sơ.');return}
 const ds=e.target.closest('[data-delsub]');if(ds){const[id,j]=ds.dataset.delsub.split('|');const r=findR(id);if(!r||!r.sub)return;snap();const ln=r.sub[+j];r.sub.splice(+j,1);if(!ln.app){r.subDel=r.subDel||[];}if(!r.sub.length)delete r.sub;saveData();render();okMsg('Đã xoá 1 dòng vật liệu.');return}});
$('#addRow').addEventListener('click',()=>{const rs=selRows(),cur=rs[rs.length-1]||(LASTF&&findR(LASTF[0])),R=rowsOf(SH);['fQ','fCode','fMon','fSt'].forEach(i=>$('#'+i).value='');insBlank(cur&&cur.sh===SH?cur:R[R.length-1],'below',1)});
$('#shTabs').addEventListener('click',e=>{const b=e.target.closest('[data-sh]');if(!b)return;SH=b.dataset.sh;LASTF=null;SEL.clear();try{localStorage.setItem('hsvl.sh',SH)}catch(e){}['fCode','fMon'].forEach(i=>$('#'+i).value='');render()});
['fCode','fMon','fSt'].forEach(id=>$('#'+id).addEventListener('change',render));let qT;$('#fQ').addEventListener('input',()=>{clearTimeout(qT);qT=setTimeout(render,200)});

/* ---------- thao tác dòng như Excel: chọn nhiều dòng, copy / dán chèn, chèn dòng trống, nhân bản, xoá, hoàn tác ---------- */
const SEL=new Set();let ANCH=null,CLIP=[],UNDO=null;
const visIds=()=>[...new Set([...document.querySelectorAll('#tb tbody tr[data-id]')].map(t=>t.dataset.id))];
function selClick(id,e){const ids=visIds();if(e.shiftKey&&ANCH&&ids.includes(ANCH)){const a=ids.indexOf(ANCH),b=ids.indexOf(id);if(!(e.ctrlKey||e.metaKey))SEL.clear();ids.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>SEL.add(x))}
 else if(e.ctrlKey||e.metaKey){SEL.has(id)?SEL.delete(id):SEL.add(id);ANCH=id}else{const only=SEL.size===1&&SEL.has(id);SEL.clear();if(!only)SEL.add(id);ANCH=id}
 if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();paintSel()}
function paintSel(){document.querySelectorAll('#tb tbody tr[data-id]').forEach(t=>t.classList.toggle('sel',SEL.has(t.dataset.id)));selBar()}
const selRows=()=>{const ids=new Set(SEL);return DATA.rows.filter(r=>r.sh===SH&&ids.has(r.id))};
function selBar(){try{prInfo()}catch(e){}const b=$('#selBar');if(!b)return;const n=selRows().length,E=can();b.hidden=!n&&!CLIP.length||SH==='TRK';if(b.hidden)return;
 b.innerHTML=`<b>${n?n+' dòng đang chọn':'Chưa chọn dòng'}</b>${n?`<button type="button" data-op="print">🖨 In ${n} dòng</button><button type="button" data-op="copy">⧉ Copy</button>`:''}${E&&CLIP.length?`<button type="button" data-op="paste"${n?'':' disabled'}>📋 Chèn ${CLIP.length} dòng đã copy</button>`:''}${E&&n?`<button type="button" data-op="above">⤒ Chèn dòng trống phía trên</button><button type="button" data-op="below">⤓ Chèn dòng trống phía dưới</button><button type="button" data-op="dup">⧉ Nhân bản</button><button type="button" data-op="del" class="dl">✕ Xoá ${n} dòng</button>`:''}${n?`<button type="button" data-op="none">Bỏ chọn</button>`:''}<span class="sm">Ctrl+C copy · Ctrl+V chèn · Delete xoá · Ctrl+Z hoàn tác</span>`}
function snap(){UNDO={rows:JSON.parse(JSON.stringify(DATA.rows)),del:[...(DATA.del||[])],stm:JSON.parse(JSON.stringify(STM))}}
function undo(){if(!UNDO)return msg('Không có thao tác để hoàn tác.');DATA.rows=UNDO.rows;DATA.del=UNDO.del;STM=UNDO.stm;UNDO=null;SEL.clear();saveData();saveSt();render();msg('Đã hoàn tác.')}
function okMsg(t){msg(esc(t)+' <button type="button" class="mini" id="undoBtn">↶ Hoàn tác</button>');const u=$('#undoBtn');if(u)u.onclick=undo}
function delRows(ids){if(!can())return;const set=new Set(ids),rs=DATA.rows.filter(r=>set.has(r.id));if(!rs.length)return;snap();
 DATA.rows=DATA.rows.filter(r=>!set.has(r.id));DATA.del=DATA.del||[];rs.forEach(r=>{if(!r.app)DATA.del.push(r.id);if(STM[r.id]){delete STM[r.id]}});
 SEL.clear();LASTF=null;saveData();saveSt();render();okMsg(`Đã xoá ${rs.length} dòng.`)}
const newId=()=>'app|'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function insertAt(anchor,pos,list){/* chèn list dòng (đã có v) trước/sau anchor, giữ thứ tự */
 const sh=anchor?anchor.sh:SH,rowsSh=DATA.rows.filter(r=>r.sh===sh);let prev=pos==='above'?rowsSh[rowsSh.indexOf(anchor)-1]||null:anchor;
 let idx=prev?DATA.rows.indexOf(prev)+1:(anchor?DATA.rows.indexOf(anchor):DATA.rows.length);const made=[];
 for(const it of list){const w=it&&it.v&&typeof it.v==='object'&&!Array.isArray(it.v)&&('sub'in it||'sec'in it||Object.keys(it).length<=3&&'v'in it)?it:{v:it};const r={id:newId(),sh,app:1,v:JSON.parse(JSON.stringify(w.v))};if(w.sub&&w.sub.length)r.sub=JSON.parse(JSON.stringify(w.sub));if(prev){r.after=prev.id;if(prev.sec)r.sec=prev.sec}else if(anchor&&anchor.sec)r.sec=anchor.sec;DATA.rows.splice(idx++,0,r);made.push(r);prev=r}return made}
function insBlank(anchor,pos,n){if(!can()||!anchor)return;snap();const base={};['khu','ma','bb'].forEach(role=>{const k=keyOf(anchor.sh,role);if(k&&anchor.v[k]!=null)base[k]=anchor.v[k]});
 const made=insertAt(anchor,pos,Array.from({length:n},()=>base));SEL.clear();made.forEach(r=>SEL.add(r.id));saveData();LASTF=[made[0].id,firstK(),1];render();okMsg(`Đã chèn ${n} dòng trống ${pos==='above'?'phía trên':'phía dưới'}.`)}
const tsv=rs=>{const C=cols(SH).filter(c=>!['x','k'].includes(c.role));return rs.map(r=>C.map(c=>c.role==='stt'?'':shown(c,r.v[c.k]).replace(/[\t\n]/g,' ')).join('\t')).join('\n')};
function copyRows(){const rs=selRows();if(!rs.length)return;CLIP=rs.map(r=>({v:r.v,sub:(r.sub||[]).map(l=>({v:l.v})),sec:r.sec}));try{navigator.clipboard&&navigator.clipboard.writeText(tsv(rs)).catch(()=>{})}catch(e){}selBar();msg(`Đã copy ${rs.length} dòng – chọn dòng rồi bấm “Chèn ${rs.length} dòng đã copy” (hoặc Ctrl+V) để chèn bên dưới. Có thể dán sang Excel.`)}
function pasteRows(){if(!can()||!CLIP.length)return;const rs=selRows(),anchor=rs[rs.length-1]||rowsOf(SH).slice(-1)[0];if(!anchor)return;snap();const made=insertAt(anchor,'below',CLIP);SEL.clear();made.forEach(r=>SEL.add(r.id));saveData();render();okMsg(`Đã chèn ${made.length} dòng đã copy.`)}
function dupRows(){const rs=selRows();if(!can()||!rs.length)return;snap();const made=insertAt(rs[rs.length-1],'below',rs.map(r=>({v:r.v,sub:(r.sub||[]).map(l=>({v:l.v}))})));SEL.clear();made.forEach(r=>SEL.add(r.id));saveData();render();okMsg(`Đã nhân bản ${made.length} dòng.`)}
function op(k){const rs=selRows();if(k==='print'){printRows(rs,rs.length+' dòng đã chọn');hideCtx();return}if(k==='copy')copyRows();else if(k==='paste')pasteRows();else if(k==='dup')dupRows();else if(k==='del')delRows(rs.map(r=>r.id));
 else if(k==='above')insBlank(rs[0],'above',rs.length);else if(k==='below')insBlank(rs[rs.length-1],'below',rs.length);else if(k==='none'){SEL.clear();paintSel()}hideCtx()}
document.addEventListener('click',e=>{const b=e.target.closest('#selBar [data-op],#ctxM [data-op]');if(b){op(b.dataset.op);return}if(!e.target.closest('#ctxM'))hideCtx()});
function hideCtx(){const m=$('#ctxM');if(m)m.hidden=true}
$('#tb').addEventListener('contextmenu',e=>{const tr=e.target.closest('tbody tr[data-id]');if(!tr||e.target.closest('input.ce:focus'))return;e.preventDefault();const id=tr.dataset.id;if(!SEL.has(id)){SEL.clear();SEL.add(id);ANCH=id;paintSel()}
 const n=selRows().length,E=can();let m=$('#ctxM');if(!m){m=document.createElement('div');m.id='ctxM';m.setAttribute('role','menu');document.body.appendChild(m)}
 m.innerHTML=`<button data-op="print">🖨 In ${n} dòng<i>Ctrl+P</i></button><button data-op="copy">⧉ Copy ${n} dòng<i>Ctrl+C</i></button>`+(E?`${CLIP.length?`<button data-op="paste">📋 Chèn ${CLIP.length} dòng đã copy (bên dưới)<i>Ctrl+V</i></button>`:''}<hr><button data-op="above">⤒ Chèn ${n} dòng trống phía trên</button><button data-op="below">⤓ Chèn ${n} dòng trống phía dưới</button><button data-op="dup">⧉ Nhân bản ${n} dòng</button><hr><button data-op="del" class="dl">✕ Xoá ${n} dòng<i>Delete</i></button>`:'');
 m.hidden=false;const W=m.offsetWidth,H=m.offsetHeight;m.style.left=Math.min(e.clientX,innerWidth-W-8)+'px';m.style.top=Math.min(e.clientY,innerHeight-H-8)+'px'});
document.addEventListener('keydown',e=>{if(SH==='TRK'||$('#pvDlg'))return;const a=document.activeElement,typing=a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'||a.isContentEditable);
 if(e.key==='Escape'){hideCtx();if(!typing&&SEL.size){SEL.clear();paintSel()}return}
 if(typing)return;const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(mod&&k==='z'){e.preventDefault();undo();return}if(!selRows().length)return;
 if(mod&&k==='p'){e.preventDefault();op('print')}else if(mod&&k==='c'){e.preventDefault();copyRows()}else if(mod&&k==='v'){e.preventDefault();pasteRows()}else if(mod&&k==='d'){e.preventDefault();dupRows()}
 else if(e.key==='Delete'||(mod&&(k==='-'||k==='backspace'))){e.preventDefault();op('del')}else if(mod&&(k==='+'||k==='='||(e.shiftKey&&k==='='))){e.preventDefault();op('above')}});

/* ---------- liên kết mẻ đổ bê tông (Báo cáo hao hụt bê tông) ---------- */
let POURS=null,POURSRC='';const ZN=s=>String(s||'').replace(/\s/g,'').toUpperCase();
async function loadPours(){if(POURS)return POURS;try{const r=await fetch('hao-hut-data.json',{cache:'no-cache'});const j=await r.json();if(!POURS){POURS=j.pours||[];POURSRC='file hao hụt gốc '+((j.meta&&j.meta.date)||'')}}catch(e){POURS=POURS||[]}render();return POURS}
const isPourRow=r=>false;
function zoneOf(r){return ZN(val(r,'khu')||val(r,'ma')||(r.sh==='LIST'?'DV02.1':''))||'DV02.1'}
function grpOf(t){t=String(t||'').toLowerCase();return /dầm|sàn/.test(t)?'ds':/vách|cột/.test(t)?'cv':/móng|đài|giằng/.test(t)?'m':/lót/.test(t)?'l':''}
function pourGrp(p){const g=String(p.group||'').toLowerCase();return /dầm|sàn/.test(g)?'ds':/vách|cột/.test(g)?'cv':/móng|đài/.test(g)?'m':/lót/.test(g)?'l':''}
function poursOf(r){if(!POURS||!isPourRow(r))return[];const d=dOf(r);if(!/^\d{4}-\d\d-\d\d$/.test(d))return[];const z=zoneOf(r),g=grpOf(val(r,'name')),t=Date.parse(d+'T00:00:00Z');
 let L=POURS.filter(p=>ZN(p.zone)===z&&p.date===d);if(!L.length)L=POURS.filter(p=>ZN(p.zone)===z&&p.date&&Math.abs(Date.parse(p.date+'T00:00:00Z')-t)<=864e5);
 if(g&&L.some(p=>pourGrp(p)===g))L=L.filter(p=>pourGrp(p)===g||!pourGrp(p));return L}
const nf1=v=>v==null||v===''?'':Number(v).toLocaleString('vi-VN',{maximumFractionDigits:2});
function pourBadge(r){if(!isPourRow(r))return'';if(!POURS)return'';const L=poursOf(r);if(!L.length)return`<div class="pb none" title="Không tìm thấy đợt đổ cùng ngày trong Báo cáo hao hụt bê tông">🚚 chưa có đợt đổ</div>`;
 const a=L.reduce((s,p)=>s+(+p.actual||0),0);return`<button type="button" class="pb" data-pour="${esc(r.id)}" title="Xem chi tiết đợt đổ trong Báo cáo hao hụt bê tông">🚚 ${L.length} đợt · ${nf1(a)} m³</button>`}
function showPours(r){const L=poursOf(r),kl=keyOf(r.sh,'num');const klK=cols(r.sh).find(c=>/^khối lượng/i.test(c.l));let m=$('#pourDlg');if(!m){m=document.createElement('div');m.id='pourDlg';m.setAttribute('role','dialog');document.body.appendChild(m)}
 const a=L.reduce((s,p)=>s+(+p.actual||0),0),t=L.reduce((s,p)=>s+(+p.theory||0),0);
 m.innerHTML=`<div class="pdBox"><div class="pdH"><b>🚚 Chi tiết đợt đổ bê tông – ${esc(dmy(dOf(r)))}</b><button type="button" class="mini" data-pd="x" aria-label="Đóng">✕</button></div>
  <p class="sm">${esc(String(val(r,'name')||''))}<br>Theo dữ liệu <a href="hao-hut.html" target="_blank" rel="noopener">Báo cáo hao hụt bê tông</a> (${esc(POURSRC)}) – khu ${esc(zoneOf(r))}, cùng ngày nghiệm thu${L.some(p=>p.date!==dOf(r))?' (±1 ngày)':''}.</p>
  ${L.length?`<div class="pdT"><table><thead><tr><th>Ngày đổ</th><th>Tầng</th><th>Cấu kiện</th><th>Mác</th><th>R</th><th>Nhà cung cấp</th><th>KL lý thuyết (m³)</th><th>KL thực tế (m³)</th><th>Hao hụt</th><th>Giám sát</th><th class="l">Ghi chú</th></tr></thead><tbody>${L.map(p=>`<tr><td>${esc(dmy(p.date))}</td><td>${esc(p.tang||'')}</td><td>${esc(p.group||'')}</td><td>${esc(p.grade||'')}</td><td>${esc(p.r||'')}</td><td>${esc(p.supplier||'')}</td><td>${nf1(p.theory)}</td><td><b>${nf1(p.actual)}</b></td><td class="${p.theory&&(p.actual-p.theory)/p.theory>0.02?'bad':''}">${p.theory?nf1((p.actual-p.theory)/p.theory*100)+'%':''}</td><td>${esc(p.supervisor||'')}</td><td class="l">${esc(p.item||p.note||'')}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="6">Cộng ${L.length} đợt</td><td>${nf1(t)}</td><td><b>${nf1(a)}</b></td><td>${t?nf1((a-t)/t*100)+'%':''}</td><td colspan="2"></td></tr></tfoot></table></div>
  ${can()&&klK?`<div class="pdA">Khối lượng trên biên bản: <b>${esc(r.v[klK.k]??'(trống)')}</b> <button type="button" class="btn" data-pd="kl" data-v="${a}">Điền KL thực tế ${nf1(a)} m³ vào biên bản</button>${t?` <button type="button" class="btn" data-pd="kl" data-v="${t}">Điền KL lý thuyết ${nf1(t)} m³</button>`:''}</div>`:''}`:'<p>Không tìm thấy đợt đổ cùng ngày (±1 ngày) trong Báo cáo hao hụt bê tông. Kiểm tra lại ngày nghiệm thu hoặc cập nhật báo cáo hao hụt.</p>'}</div>`;
 m.hidden=false;m.dataset.id=r.id;m.dataset.k=klK?klK.k:''}
document.addEventListener('click',e=>{const pb=e.target.closest('[data-pour]');if(pb){showPours(findR(pb.dataset.pour));return}
 const b=e.target.closest('#pourDlg [data-pd]');if(!b&&e.target.id==='pourDlg'){e.target.hidden=true;return}if(!b)return;const m=$('#pourDlg');
 if(b.dataset.pd==='x'){m.hidden=true;return}
 if(b.dataset.pd==='kl'){const r=findR(m.dataset.id);if(!r||!m.dataset.k)return;snap();if(setCell(r,m.dataset.k,String(Math.round(+b.dataset.v*100)/100))){saveData();render();okMsg('Đã điền khối lượng từ Báo cáo hao hụt bê tông.')}m.hidden=true}});

/* ---------- kiểm tra chính tả (vi-spell.js) ---------- */
const SPE=new Map();const TXT=['name','vt','note','long','khu',''];
function spellRun(){if(!window.viSpell)return msg('Chưa tải được bộ kiểm tra chính tả.',true);SPE.clear();const C=cols(SH).filter(c=>TXT.includes(c.role)),all=rowsOf(SH),out=[];
 all.forEach((r,j)=>{[r,...(r.sub||[])].forEach((ln,li)=>{for(const c of C){const v=ln.v[c.k];if(typeof v!=='string')continue;const errs=viSpell.check(v);if(errs.length){SPE.set(r.id+'|'+li+'|'+c.k,errs.map(x=>x.why+(x.w[0]==='('?'':': '+x.w)).join('; '));errs.forEach(x=>out.push({r,li,j:j+1,c,x}))}}})});
 render();const p=$('#spPanel');p.hidden=false;
 p.innerHTML=`<div class="spH"><b>🔤 Kiểm tra chính tả – ${esc(SHN(SH))}</b>: ${out.length?out.length+' chỗ cần xem':'không thấy lỗi ✓'} <button type="button" class="mini" data-sp="close">Đóng</button></div>`+(out.length?`<ol>${out.slice(0,300).map(o=>`<li><a href="#" data-spgo="${esc(o.r.id)}|${esc(o.c.k)}|${o.li}">STT ${o.j} · ${esc(o.c.l.split('\n')[0])}</a>: <b class="spw">${esc(o.x.w)}</b> <span class="sm">${esc(o.x.why)}</span>${o.x.w[0]!=='('&&!/^Lặp/.test(o.x.why)?` <button type="button" class="mini" data-spign="${esc(o.x.w)}" title="Đây là từ đúng (tên riêng, thuật ngữ) – không báo nữa">Bỏ qua từ này</button>`:''}</li>`).join('')}</ol>`:'')+'<p class="sm">Kiểm tra theo quy tắc ghép vần tiếng Việt (phụ âm đầu, vần, dấu thanh với vần c/ch/p/t), từ lặp và dấu cách thừa. Mã hiệu viết hoa, số, trục… được bỏ qua.</p>'}
document.addEventListener('click',e=>{const g=e.target.closest('[data-spgo]'),ig=e.target.closest('[data-spign]'),cl=e.target.closest('[data-sp="close"]');
 if(g){e.preventDefault();const[id,k,li]=g.dataset.spgo.split('|');['fQ','fCode','fMon','fSt'].forEach(i=>$('#'+i).value='');render();const el=document.querySelector(`#tb tr[data-id="${CSS.escape(id)}"][data-s="${li||0}"] .ce[data-k="${CSS.escape(k)}"]`);if(el){el.scrollIntoView({block:'center',inline:'center'});el.focus()}}
 if(ig){viSpell.ignore(ig.dataset.spign);spellRun()}if(cl){$('#spPanel').hidden=true;SPE.clear();render()}});
$('#spBtn').addEventListener('click',spellRun);

/* ---------- Excel ---------- */
let XL=null;const loadX=()=>XL||(XL=new Promise((ok,no)=>{if(window.XLSX)return ok(window.XLSX);const s=document.createElement('script');s.src='xlsx-style.js';s.onload=()=>ok(window.XLSX);s.onerror=()=>{XL=null;no(new Error('Không tải được thư viện Excel'))};document.head.appendChild(s)}));
const toIso=v=>v instanceof Date&&!isNaN(v)?new Date(Date.UTC(v.getFullYear(),v.getMonth(),v.getDate())+43200000).toISOString().slice(0,10):null;
const cv=v=>{if(v==null)return null;const d=toIso(v);if(d)return d;if(typeof v==='number')return Math.round(v*1000)/1000;const s=String(v).replace(/[ \t]+/g,' ').trim();return s===''||/^#(N\/A|REF!|VALUE!|DIV\/0!)/.test(s)?null:s};
function parse(wb,X){const out={sheets:{},rows:[],trk:null},HID=new Set(((wb.Workbook&&wb.Workbook.Sheets)||[]).filter(s=>s.Hidden).map(s=>s.name));
 for(const sn of wb.SheetNames){const ws=wb.Sheets[sn];if(!ws||!ws['!ref']||HID.has(sn))continue;const a=X.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
  if(/tracking/i.test(sn)){const hr=a.findIndex(r=>r&&nk(r[0])==='stt');if(hr<0)continue;let end=a.length;while(end>hr&&!(a[end-1]||[]).some(v=>v!=null&&v!==''))end--;
   let nc=0;a.slice(0,end).forEach(r=>{(r||[]).forEach((v,c)=>{if(v!=null&&v!=='')nc=Math.max(nc,c+1)})});
   out.trk={name:sn.trim(),aoa:a.slice(0,end).map(r=>Array.from({length:nc},(_,c)=>cv(r?r[c]:null))),merges:(ws['!merges']||[]).filter(m=>m.s.r<end&&m.s.c<nc).map(m=>({r1:m.s.r,c1:m.s.c,r2:Math.min(m.e.r,end-1),c2:Math.min(m.e.c,nc-1)})),hdr:hr,nc};continue}
  let hi=-1;for(let r=0;r<Math.min(a.length,20);r++)if((a[r]||[]).some(c=>nk(c)==='stt')&&(a[r]||[]).some(c=>nk(c).startsWith('mã hồ sơ'))){hi=r;break}if(hi<0)continue;
  const H=[...(a[hi]||[])],S=a[hi+1]||[];for(const m of ws['!merges']||[])if(m.s.r===hi&&m.e.r===hi)for(let c=m.s.c+1;c<=m.e.c;c++)H[c]=H[m.s.c];const HC=new Set((ws['!cols']||[]).map((x,i)=>x&&x.hidden?i:-1).filter(i=>i>=0)),lab=v=>String(v??'').replace(/[ \t]+/g,' ').replace(/\s*\n\s*/g,'\n').trim();
  const subUsed=S.some((v,c)=>lab(v)&&!lab(H[c])||lab(v)&&lab(H[c])&&lab(v)!==lab(H[c]));const C=[];let g=null;
  for(let c=0;c<Math.max(H.length,S.length);c++){const h=lab(H[c]),s=subUsed?lab(S[c]):'';let l,gg=null;
   if(h&&s&&h!==s){gg=h;l=s}else if(s){l=s}else if(h){l=h}else continue;
   C.push({k:'c'+c,i:c,l,g:gg,role:roleOf(l),h:HC.has(c)?1:0})}
  const key=sn.trim(),kc=C.find(c=>c.role==='code'),kn=C.find(c=>c.role==='name'),kb=C.find(c=>c.role==='bb');if(!kc||!kn)continue;
  out.sheets[key]={cols:C.map(({k,l,g,role,h})=>Object.assign({k,l,role},g?{g}:{},h?{h}:{}))};const seen={};let sec='';const kst=C.find(c=>c.role==='stt');
  const MGS=ws['!merges']||[];let cur=null;const vals=line=>{const v={};for(const c of C){if(c.role==='stt')continue;const x=cv(line[c.i]);if(x!=null)v[c.k]=x}return v};
  for(let ri=hi+(subUsed?2:1);ri<a.length;ri++){const line=a[ri]||[];const code=cv(line[kc.i]),name=cv(line[kn.i]);
   if(!name){const t=kst?cv(line[kst.i]):null;if(typeof t==='string'&&/[A-Za-zÀ-ỹ]/.test(t)){sec=t;cur=null;continue}
    const v=vals(line);if(cur&&Object.keys(v).length)(cur.sub=cur.sub||[]).push({v});else cur=null;continue}
   if(!code){cur=null;continue}const bb=kb?String(cv(line[kb.i])??''):'',kk=bb+'|'+code;seen[kk]=(seen[kk]||0)+1;
   const mg=C.filter(c=>MGS.some(m=>m.s.r===ri&&m.s.c===c.i&&m.e.r>ri)).map(c=>c.k);
   cur=Object.assign({id:key+'|'+(bb||'-')+'|'+code+'|'+seen[kk],sh:key,v:vals(line)},sec?{sec}:{},mg.length?{mg}:{});out.rows.push(cur)}}
 if(!out.rows.length)throw new Error('Không thấy sheet có cột “STT”, “Mã hồ sơ”, “Vật liệu” (như sheet LIST của file HS in VLĐV).');return out}
async function importBuf(buf,src){const X=await loadX(),got=parse(X.read(buf,{type:'array',cellDates:true,cellStyles:true}),X);
 const old=seedMode?{rows:[],del:[]}:DATA,om=new Map(old.rows.map(r=>[r.id,r])),del=new Set(old.del||[]);
 const rows=got.rows.filter(r=>!del.has(r.id)).map(r=>{const o=om.get(r.id);if(o&&o.e){for(const k in o.e){if(o.v[k]==null)delete r.v[k];else r.v[k]=o.v[k]}r.e=o.e}
  if(o&&o.sub){const ns=r.sub||[];o.sub.forEach((ol,j)=>{if(ol.app){ns.push(ol);return}if(ol.e&&ns[j]){for(const k in ol.e){if(ol.v[k]==null)delete ns[j].v[k];else ns[j].v[k]=ol.v[k]}ns[j].e=ol.e}});if(o.subDel)r.sub=ns.filter((x,j)=>!o.subDel.includes(j));else r.sub=ns;if(!r.sub.length)delete r.sub;if(o.subDel)r.subDel=o.subDel}return r});
 for(const a of old.rows.filter(r=>r.app)){let i=rows.findIndex(r=>r.id===a.after);if(i<0){rows.push(a);continue}while(i+1<rows.length&&rows[i+1].app)i++;rows.splice(i+1,0,a)}
 const oId=new Set(old.rows.map(r=>r.id)),add=seedMode?0:got.rows.filter(r=>!oId.has(r.id)).length,at=new Date().toISOString(),keep=old.rows.filter(r=>r.app||r.e).length;
 DATA={sheets:got.sheets,rows,del:[...del],trk:got.trk||DATA.trk||null,at,src,chg:`Lần nhập file ${new Date(at).toLocaleString('vi-VN')}: ${got.rows.length} dòng từ file${add?' · '+add+' dòng mới':''}${keep?' · giữ '+keep+' dòng đã sửa/thêm trên app':''}.`};seedMode=false;
 saveData();render();return got.rows.length+' dòng'}
$('#ioI').addEventListener('click',()=>$('#ioF').click());
$('#ioF').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;msg('Đang đọc file…');try{msg('Đã nhập '+esc(await importBuf(await f.arrayBuffer(),f.name))+' từ '+esc(f.name)+(DB?' – đã lưu cho cả đội.':'.'))}catch(err){msg('Nhập file lỗi: '+esc(err.message||err),true)}});
$('#ioX').addEventListener('click',async()=>{try{const X=await loadX(),wb=X.utils.book_new();
 if(DATA.trk){const ws=X.utils.aoa_to_sheet(DATA.trk.aoa);ws['!merges']=(DATA.trk.merges||[]).map(m=>({s:{r:m.r1,c:m.c1},e:{r:m.r2,c:m.c2}}));X.utils.book_append_sheet(wb,ws,'Tracking HSNT')}
 for(const sh of Object.keys(DATA.sheets||{})){const C=cols(sh),two=C.some(c=>c.g),aoa=[],merges=[];
  aoa.push(C.map((c,i)=>c.g?(i===0||C[i-1].g!==c.g?c.g:''):c.l));if(two){aoa.push(C.map(c=>c.g?c.l:''));C.forEach((c,i)=>{if(!c.g)merges.push({s:{r:0,c:i},e:{r:1,c:i}});else if(i===0||C[i-1].g!==c.g){let j=i;while(j+1<C.length&&C[j+1].g===c.g)j++;merges.push({s:{r:0,c:i},e:{r:0,c:j}})}})}
  let i=0,last=null;for(const r of rowsOf(sh)){const g=r.sec||codeOf(r);if(g!==last){aoa.push([r.sec||'']);last=g}i++;const s=STM[r.id]||{};const MG=mgOf(r),n0=aoa.length,NL=1+(r.sub||[]).length;
   if(NL>1)C.forEach((c,ci)=>{if(MG.has(c.k)||['stt','x','k','kq'].includes(c.role))merges.push({s:{r:n0,c:ci},e:{r:n0+NL-1,c:ci}})});
   (r.sub||[]).forEach(()=>{});const one=(ln,li)=>C.map(c=>{if(li>0&&(MG.has(c.k)||['stt','x','k','kq'].includes(c.role)))return'';const v0=ln.v[c.k];if(c.role==='stt')return i;if(c.role==='x'||c.role==='k'||c.role==='kq'){const d=s[c.role];return d?new Date(d+'T00:00:00'):(v0??'')}if((c.role==='d'||c.role==='date')&&/^\d{4}-\d\d-\d\d$/.test(v0||''))return new Date(v0+'T00:00:00');return v0??''});
   aoa.push(one(r,0));(r.sub||[]).forEach((ln,j)=>aoa.push(one(ln,j+1)));continue;
   aoa.push(C.map(c=>{if(c.role==='stt')return i;if(c.role==='x'||c.role==='k'){const d=s[c.role];return d?new Date(d+'T00:00:00'):(r.v[c.k]??'')}const v=r.v[c.k];if((c.role==='d'||c.role==='date')&&/^\d{4}-\d\d-\d\d$/.test(v||''))return new Date(v+'T00:00:00');return v??''}))}
  const ws=X.utils.aoa_to_sheet(aoa,{cellDates:true,dateNF:'dd/mm/yyyy'});ws['!merges']=merges;ws['!cols']=C.map(c=>({wch:Math.round((W[c.role]||90)/7)}));X.utils.book_append_sheet(wb,ws,sh.slice(0,31))}
 const buf=X.write(wb,{type:'array',bookType:'xlsx'}),blob=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),fn='HS in VLDV (app).xlsx';
 const dl=window.claude&&await window.claude.use('downloads');if(dl)await dl.save({filename:fn,data:blob});else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;a.click()}}catch(e){msg('Xuất Excel lỗi: '+esc(e.message||e),true)}});

/* ---------- SharePoint ---------- */
function spShow(){const i=$('#spL');if(document.activeElement!==i)i.value=SPC.sp||'';$('#spSt').textContent=SPC.at?'Kiểm tra lần cuối '+new Date(SPC.at).toLocaleString('vi-VN')+(SPC.msg?' – '+SPC.msg:''):(SPC.sp?'Chưa kiểm tra lần nào.':'Chưa có link. App kiểm tra file mỗi khi mở trang (tối đa 15 phút một lần) và tự nhập khi file thay đổi.')}
let spBusy=false;
async function spRun(force){if(spBusy||!DB||!SPC.sp)return;spBusy=true;const st=Object.assign({},SPC,{at:Date.now()});
 try{const r=await fetch('/api/sp-fetch?u='+encodeURIComponent(SPC.sp),{cache:'no-store'});if(!r.ok){let m='HTTP '+r.status;try{m=(await r.json()).error||m}catch(e){}throw new Error(m)}
  const hash=r.headers.get('X-File-Hash')||'';if(!force&&hash&&hash===SPC.hash)st.msg='file không đổi';else{st.msg='đã nhập '+await importBuf(await r.arrayBuffer(),'SharePoint');st.hash=hash}}
 catch(e){st.msg='lỗi: '+(e&&e.message||e);if(force)msg('Không cập nhật được từ SharePoint: '+esc(e&&e.message||e),true)}
 SPC=st;try{await DB.doc('hsvl/cfg-sp').set(SPC)}catch(e){}spShow();spBusy=false}
$('#spSave').addEventListener('click',async()=>{if(!DB||!CAN)return msg('Cần kết nối máy chủ và quyền sửa mục Hồ sơ nghiệm thu vật liệu.',true);const u=$('#spL').value.trim();if(u&&!/^https:\/\/[^/]+\.sharepoint\.com\//i.test(u))return msg('Link phải là link SharePoint dạng https://….sharepoint.com/…',true);
 SPC=Object.assign({},SPC,{sp:u,hash:''});try{await DB.doc('hsvl/cfg-sp').set(SPC);spShow();if(u)spRun(true)}catch(e){msg('Không lưu được link: '+esc(e.message||e),true)}});
$('#spRun').addEventListener('click',()=>spRun(true));

/* ---------- in biểu mẫu (hsnt-print.js + hsnt-forms.json, tải khi cần) ---------- */
let PRL=null;const loadPr=()=>PRL||(PRL=new Promise((ok,no)=>{if(window.HSNTPrint)return ok(window.HSNTPrint);const s=document.createElement('script');s.src='hsnt-print.js';s.onload=()=>ok(window.HSNTPrint);s.onerror=()=>{PRL=null;no(new Error('Không tải được chức năng in'))};document.head.appendChild(s)}));
const lab0=l=>nk(l).replace(/\(\s*\d+\s*\)/g,'').replace(/\u200a/g,'').trim();
function valOf(r,n){const LC=cols('LIST');let k='c'+(n-1);if(r.sh!=='LIST'){const lc=LC.find(c=>c.k===k);if(!lc)return null;const RC=cols(r.sh);const m=RC.find(c=>lab0(c.l)===lab0(lc.l))||(['d','code','name','bb','khu','ma','vt'].includes(lc.role)?RC.find(c=>c.role===lc.role):null);if(!m)return null;k=m.k}
 const v=r.v[k];if(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v))return Math.round(Date.parse(v+'T00:00:00Z')/864e5)+25569;if(v==null){const s=STM[r.id]||{},c=cols(r.sh).find(x=>x.k===k);if(c&&(c.role==='x'||c.role==='k')&&s[c.role])return Math.round(Date.parse(s[c.role]+'T00:00:00Z')/864e5)+25569}return v??null}
async function printRows(list,label){list=list.filter(Boolean);if(!list.length)return msg('Chưa chọn dòng để in.',true);msg('Đang tải biểu mẫu…');
 try{const P=await loadPr();const items=list.map(r=>{const rows=rowsOf(r.sh);return{forms:forms(r).length?forms(r):['01.YCCV Bulong','02.BBNT Bulong'],ctx:{cur:rows.indexOf(r)+1,rows,valOf}}});
  await P.open({items,title:'In hồ sơ vật liệu – '+label,file:'HSVL '+label,forms:'hsvl-forms.json'});msg('')}catch(e){msg('Không mở được chức năng in: '+esc(e.message||e),true)}}
/* In theo khoảng: từ STT … đến STT … (STT cột đầu bảng, theo thứ tự trong sheet) hoặc từ số biên bản … đến …; có dòng đang chọn thì in các dòng đó */
function prList(){const mode=$('#prMode').value,a=$('#prFrom').value.trim(),b=$('#prTo').value.trim(),all=rowsOf(SH);
 if(mode==='sel'){const r=selRows();return[r,r.length+' dòng đã chọn']}
 if(!a&&!b)return[[],''];const A=a||b,B=b||a;
 if(mode==='stt'){let x=parseInt(A,10),y=parseInt(B,10);if(!(x>0&&y>0))return[null,'Nhập số STT hợp lệ'];if(x>y)[x,y]=[y,x];return[all.slice(x-1,y),'STT '+x+(y>x?'–'+y:'')]}
 const n=v=>parseFloat(String(v).replace(',','.'));let x=n(A),y=n(B);if(!isFinite(x)||!isFinite(y))return[null,'Nhập số biên bản hợp lệ'];if(x>y)[x,y]=[y,x];
 return[all.filter(r=>{const v=n(bbOf(r));return isFinite(v)&&v>=x&&v<=y}),'Biên bản số '+x+(y>x?'–'+y:'')]}
function prInfo(){const el=$('#prInfo');if(!el)return;const m=$('#prMode');const hasSel=selRows().length;const o=m.querySelector('option[value=sel]');o.disabled=!hasSel;o.textContent=hasSel?'Dòng đang chọn ('+hasSel+')':'Dòng đang chọn';if(m.value==='sel'&&!hasSel)m.value='stt';
 const isSel=m.value==='sel';$('#prFrom').disabled=$('#prTo').disabled=isSel;const[L,lab]=prList();if(L===null){el.textContent=lab;el.className='sm bad';return}
 const pages=(L||[]).reduce((t,r)=>t+(forms(r).length||2),0);el.className='sm';el.textContent=L&&L.length?`${L.length} dòng · ${pages} trang`:(m.value==='stt'?`Có ${rowsOf(SH).length} dòng (STT 1–${rowsOf(SH).length})`:'')}
['prMode','prFrom','prTo'].forEach(id=>$('#'+id).addEventListener('input',prInfo));$('#prMode').addEventListener('change',prInfo);
$('#prFrom').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#prTo').focus()}});$('#prTo').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#prBtn').click()}});
$('#prBtn').addEventListener('click',()=>{const[L,lab]=prList();if(L===null)return msg(lab,true);
 if(!L.length){const cur=LASTF&&findR(LASTF[0]);if(cur&&cur.sh===SH){const b=bbOf(cur);return printRows(b?rowsOf(SH).filter(r=>bbOf(r)===b):[cur],b?'Biên bản số '+b:'1 dòng')}return msg('Nhập khoảng cần in (từ … đến …), hoặc chọn dòng bằng cách bấm số STT.',true)}
 if(L.length>300)return msg('Khoảng in có '+L.length+' dòng – hãy in tối đa 300 dòng mỗi lần.',true);printRows(L,lab)});
window.__hsvl={printRows,parse:(...x)=>parse(...x),importBuf,loadX,get data(){return DATA}};
render();spShow();
(async()=>{try{DB=window.claude&&await window.claude.use('db')}catch(e){DB=null}
 $('#sync').textContent=DB?'Đồng bộ trực tuyến':'Bản xem trước – chưa kết nối máy chủ';$('#sync').className='sync'+(DB?' on':'');
 if(!DB){$('#spq').classList.add('off');$('#spSt').textContent='Ô link chỉ dùng được trên app thật (sunblanca-rgdv023.vercel.app).';render();return}
 try{if(window.appAuth)await Promise.race([appAuth.ready,new Promise(r=>setTimeout(r,4000))]);CAN=window.appAuth?appAuth.canEdit('hsvl'):false;if(!window.appAuth||!appAuth.enabled){const u=await window.claude.use('user');CAN=!!(u&&await u.can('data.write'))}}catch(e){CAN=false}if(!CAN)$('#spq').classList.add('off');
 let first=true;DB.collection('hsvl').onSnapshot(s=>{let cfg={};s.docs.forEach(x=>{const v=x.data();if(x.id==='cfg-sp')cfg=v||{};else if(x.id==='st')STM=(v&&v.m)||{};else if(x.id==='data'&&v&&v.sheets&&Array.isArray(v.rows)&&!dirty){DATA=v;seedMode=false}});
  SPC=cfg;spShow();if(!dirty&&(!document.activeElement||!document.activeElement.closest('#tb')))render();
  if(first){first=false;try{0&&DB.collection('haohut').onSnapshot(hs=>{const m=hs.docs.find(x=>x.id==='main'),v=m&&m.data();if(v&&v.v===2&&Array.isArray(v.pours)&&v.pours.length){POURS=v.pours;POURSRC='bản cập nhật '+(v.at?new Date(v.at).toLocaleDateString('vi-VN'):'');render()}},()=>{})}catch(e){}if(CAN&&SPC.sp&&(!SPC.at||Date.now()-SPC.at>15*60*1000))setTimeout(()=>spRun(false),1200)}},()=>{})})();
}
