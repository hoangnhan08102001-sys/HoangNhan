/* In biểu mẫu nghiệm thu (HS IN DV02.1) – dựng lại các sheet mẫu của file Excel (hsnt-forms.json) và điền dữ liệu dòng đang chọn,
   giống cách file dùng “Ô tham chiếu” + VLOOKUP sang sheet LIST. In bằng trình duyệt (chọn máy in hoặc “Lưu thành PDF” / pdfFactory). */
(function(){
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let FORMS=null;const FC={};
async function load(url){url=url||'hsnt-forms.json';if(!FC[url]){const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error('Không tải được biểu mẫu (HTTP '+r.status+')');FC[url]=await r.json()}FORMS=FC[url];return FORMS}
const colNum=L=>{let n=0;for(const ch of L.replace(/\$/g,''))n=n*26+(ch.charCodeAt(0)-64);return n};
const isoToSerial=s=>Math.round(Date.parse(s+'T00:00:00Z')/864e5)+25569;
const ERR=e=>typeof e==='string'&&/^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?)/.test(e);

/* ---------- tách công thức ---------- */
function lex(f){const T=[];let i=0;const re=/\s+|"(?:[^"]|"")*"|(?:'(?:[^']|'')+'|\[?\d*\]?[A-Za-zÀ-ỹ0-9_.]+)!\$?[A-Z]{1,3}\$?\d*(?::\$?[A-Z]{1,3}\$?\d*)?|#REF!|#N\/A|\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3}|(?:_xlfn\.)?[A-Z][A-Z0-9.]*\(|_xlpm\.[A-Za-z0-9_]+|\d+(?:\.\d+)?(?:E[+-]?\d+)?|TRUE|FALSE|<=|>=|<>|[-+*\/^&=<>(),%:]/gy;
 while(i<f.length){re.lastIndex=i;const m=re.exec(f);if(!m)throw new Error('lex '+f.slice(i,i+12));i=re.lastIndex;const t=m[0];if(/^\s+$/.test(t))continue;T.push(t)}return T}
function parse(f){const T=lex(f);let p=0;const peek=()=>T[p],next=()=>T[p++];
 const prim=()=>{const t=next();if(t==null)throw new Error('end');
  if(t==='(' ){const e=cmp();if(next()!==')')throw new Error(')');return e}
  if(t==='-')return{op:'neg',a:una()};if(t==='+')return una();
  if(t[0]==='"')return{v:t.slice(1,-1).replace(/""/g,'"')};
  if(/^\d/.test(t))return{v:+t};if(t==='TRUE'||t==='FALSE')return{v:t==='TRUE'};
  if(t==='#REF!'||t==='#N/A')return{err:t};
  if(/^_xlpm\./.test(t))return{nm:t.slice(6)};
  if(/\($/.test(t)){const name=t.slice(0,-1).replace(/^_xlfn\./,''),args=[];if(peek()!==')'){for(;;){args.push(peek()===','||peek()===')'?{v:null}:cmp());if(peek()===','){next();continue}break}}if(next()!==')')throw new Error('fn )');return{fn:name,args}}
  if(t.includes('!')){const k=t.lastIndexOf('!');let sh=t.slice(0,k);if(sh[0]==="'")sh=sh.slice(1,-1).replace(/''/g,"'");return{ref:t.slice(k+1).replace(/\$/g,''),sh}}
  return{ref:t.replace(/\$/g,'')}};
 const una=()=>{let e=prim();while(peek()==='%'){next();e={op:'*',a:e,b:{v:.01}}}return e};
 const pow=()=>{let e=una();while(peek()==='^'){next();e={op:'^',a:e,b:una()}}return e};
 const mul=()=>{let e=pow();while(peek()==='*'||peek()==='/'){const o=next();e={op:o,a:e,b:pow()}}return e};
 const add=()=>{let e=mul();while(peek()==='+'||peek()==='-'){const o=next();e={op:o,a:e,b:mul()}}return e};
 const cat=()=>{let e=add();while(peek()==='&'){next();e={op:'&',a:e,b:add()}}return e};
 const cmp=()=>{let e=cat();while(['=','<>','<','>','<=','>='].includes(peek())){const o=next();e={op:o,a:e,b:cat()}}return e};
 const e=cmp();if(p<T.length)throw new Error('dư '+T[p]);return e}
const PC={};const parsed=f=>PC[f]||(PC[f]=parse(f));

/* ---------- tính giá trị ô ---------- */
function Ctx(ctx){/* ctx: {cur, rows (dòng cùng sheet theo thứ tự), valOf(row, listColIndex1)} */
 const memo={};
 const num=v=>{if(v==null||v==='')return 0;if(typeof v==='number')return v;if(typeof v==='boolean')return v?1:0;const n=Number(String(v).replace(',','.'));if(isFinite(n))return n;throw new Error('#VALUE!')};
 const str=v=>v==null?'':typeof v==='boolean'?(v?'TRUE':'FALSE'):typeof v==='number'?String(Math.round(v*1e10)/1e10):String(v);
 const RF=FORMS.ref||{cell:'E1',keyCol:1};function cellVal(sh,ref){if(sh==='LIST '&&ref===RF.cell)return ctx.cur;const S=FORMS.sheets[sh];if(!S)throw new Error('sheet');
  const m=ref.match(/^([A-Z]{1,3})(\d+)$/);if(!m)throw new Error('ref');const key=m[2]+','+colNum(m[1]),mk=sh+'!'+key;if(mk in memo)return memo[mk];memo[mk]=null;
  const e=S.cells[key];let v=null;if(e){if(e.f!=null){try{v=ev(parsed(e.f),sh)}catch(x){v=e.cv!=null?e.cv:(ERR(x.message)?x.message:'')}}else if(e.d)v=isoToSerial(e.d);else if(e.v!=null)v=e.v}
  return memo[mk]=v}
 function vlookup(a,sh){const key=num(ev(a[0],sh)),rg=a[1];if(!rg||!rg.ref)throw new Error('vl');if(rg.sh!=='LIST ')throw new Error('vl sheet');
  const c0=colNum(rg.ref.split(':')[0].replace(/\d/g,'')),n=num(ev(a[2],sh));const r=ctx.rows[Math.round(key)-1];if(!r)return '#N/A';
  const col=c0+n-1;return col===RF.keyCol?Math.round(key):ctx.valOf(r,col)}
 const ENV=[];function ev(e,sh){if('v'in e)return e.v;if(e.err)throw new Error(e.err);
  if(e.nm!=null){for(let i=ENV.length-1;i>=0;i--)if(e.nm in ENV[i])return ENV[i][e.nm];throw new Error('#NAME?')}
  if(e.ref!=null){const s=e.sh!=null?e.sh:sh;if(/^\[\d+\]/.test(s)||!(s in FORMS.sheets||s==='LIST '))throw new Error('ext');return cellVal(s,e.ref)}
  if(e.fn){const a=e.args;switch(e.fn){case'VLOOKUP':return vlookup(a,sh);case'ABS':return Math.abs(num(ev(a[0],sh)));case'TIME':return(num(ev(a[0],sh))*3600+num(ev(a[1],sh))*60+num(ev(a[2],sh)))/86400;
   case'LET':{const o={};ENV.push(o);try{for(let i=0;i+1<a.length;i+=2){if(a[i].nm==null)throw new Error('let');o[a[i].nm]=ev(a[i+1],sh)}return ev(a[a.length-1],sh)}finally{ENV.pop()}}
   case'TRIM':return str(ev(a[0],sh)).replace(/ +/g,' ').trim();case'UPPER':return str(ev(a[0],sh)).toUpperCase();case'LOWER':return str(ev(a[0],sh)).toLowerCase();
   case'LEN':return str(ev(a[0],sh)).length;case'LEFT':return str(ev(a[0],sh)).slice(0,a[1]?num(ev(a[1],sh)):1);case'RIGHT':{const x=str(ev(a[0],sh)),n=a[1]?num(ev(a[1],sh)):1;return n?x.slice(-n):''}
   case'MID':{const x=str(ev(a[0],sh)),st=num(ev(a[1],sh));return x.substr(st-1,num(ev(a[2],sh)))}
   case'SUBSTITUTE':{const x=str(ev(a[0],sh)),f=str(ev(a[1],sh)),t=str(ev(a[2],sh));return f?x.split(f).join(t):x}
   case'CONCATENATE':return a.map(z=>str(ev(z,sh))).join('');case'TEXT':return fmt(num(ev(a[0],sh)),str(ev(a[1],sh)));
   case'IFERROR':{try{const v=ev(a[0],sh);return ERR(v)?ev(a[1],sh):v}catch(x){return ev(a[1],sh)}}
   case'IF':return ev(a[0],sh)?ev(a[1],sh):(a[2]?ev(a[2],sh):false);case'ROUND':{const k=Math.pow(10,num(ev(a[1],sh)));return Math.round(num(ev(a[0],sh))*k)/k}
   case'DAY':case'MONTH':case'YEAR':{const d=new Date((num(ev(a[0],sh))-25569)*864e5);return e.fn==='DAY'?d.getUTCDate():e.fn==='MONTH'?d.getUTCMonth()+1:d.getUTCFullYear()}
   default:throw new Error('fn')}}
  const A=ev(e.a,sh);if(e.op==='neg')return -num(A);const B=ev(e.b,sh);if(ERR(A))return A;if(ERR(B))return B;
  switch(e.op){case'&':return str(A)+str(B);case'+':return num(A)+num(B);case'-':return num(A)-num(B);case'*':return num(A)*num(B);case'/':return num(A)/num(B);case'^':return Math.pow(num(A),num(B));
   case'=':return str(A)===str(B);case'<>':return str(A)!==str(B);case'<':return num(A)<num(B);case'>':return num(A)>num(B);case'<=':return num(A)<=num(B);case'>=':return num(A)>=num(B)}}
 return{_cv:cellVal}}
const L2=n=>{let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};

/* ---------- định dạng số / ngày theo number format của ô ---------- */
function fmt(v,nf){if(v==null)return'';if(typeof v==='boolean')return v?'TRUE':'FALSE';if(typeof v!=='number')return String(v);
 if(!nf||nf==='General'||nf==='@'){return String(Math.round(v*1e9)/1e9)}
 let f=nf.split(';')[v<0&&nf.split(';').length>1?1:0];f=f.replace(/\[\$[^\]]*\]/g,'').replace(/\[[A-Za-z]+\]/g,'');
 const lit=[];f=f.replace(/"([^"]*)"|\\(.)/g,(m,a,b)=>{lit.push(a!=null?a:b);return'\u0001'+(lit.length-1)+'\u0002'});
 const restore=s=>s.replace(/\u0001(\d+)\u0002/g,(m,i)=>lit[i]);
 if(/[dyhs]|m/i.test(f.replace(/\u0001\d+\u0002/g,''))&&!/[0#]/.test(f.replace(/\u0001\d+\u0002/g,''))){
  const d=new Date(Math.round((v-25569)*864e5)),p2=n=>String(n).padStart(2,'0');const Y=d.getUTCFullYear(),M=d.getUTCMonth()+1,D=d.getUTCDate(),h=d.getUTCHours(),mi=d.getUTCMinutes(),se=d.getUTCSeconds();
  const toks=f.match(/\u0001\d+\u0002|yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|./gi)||[];let out='',lastH=false;
  toks.forEach((t,i)=>{const l=t.toLowerCase();if(l==='yyyy')out+=Y;else if(l==='yy')out+=p2(Y%100);else if(l==='dd')out+=p2(D);else if(l==='d')out+=D;else if(l==='dddd'||l==='ddd')out+=['CN','T2','T3','T4','T5','T6','T7'][d.getUTCDay()];
   else if(l==='hh'){out+=p2(h);lastH=true}else if(l==='h'){out+=h;lastH=true}else if(l==='ss')out+=p2(se);else if(l==='s')out+=se;
   else if(l==='mm'||l==='m'){const isMin=lastH||/^s/i.test((toks.slice(i+1).find(x=>/[a-z]/i.test(x))||''));out+=isMin?(l==='mm'?p2(mi):mi):(l==='mm'?p2(M):M);lastH=false}
   else if(l==='mmmm'||l==='mmm')out+='tháng '+M;else out+=t});return restore(out)}
 const pct=/%/.test(f),dec=(f.match(/\.([0#]+)/)||[,''])[1].length,grp=/#,##|0,0/.test(f);let x=pct?v*100:v;
 let s=Math.abs(x).toFixed(dec);if(grp){const[a,b]=s.split('.');s=a.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(b?'.'+b:'')}
 if(/#/.test(f)&&!/0\./.test(f)&&dec===0&&!grp&&Math.abs(x)<1&&!/0/.test(f))s=s==='0'?'':s;
 const pre=restore((f.match(/^[^0#?,.%]*/)||[''])[0]).replace(/[_*]./g,''),post=restore((f.match(/[0#?%][^0#?%]*$/)||[''])[0].replace(/^[0#?%]+/,'')).replace(/[_*]./g,'');
 return(x<0&&f===nf.split(';')[0]?'-':'')+pre+s+(pct?'%':'')+post.replace('%','')}
const WING={'¨':'☐','o':'☐','q':'☐','þ':'☑','ý':'☒','ü':'✓','û':'✗','n':'■','l':'●'};
const BST={thin:'1px solid',hair:'1px dotted',dotted:'1px dotted',dashed:'1px dashed',dashDot:'1px dashed',dashDotDot:'1px dashed',mediumDashed:'2px dashed',mediumDashDot:'2px dashed',slantDashDot:'2px dashed',medium:'2px solid',thick:'3px solid',double:'3px double'};

/* ---------- dựng 1 trang biểu mẫu ---------- */
function renderSheet(sh,ctx){const S=FORMS.sheets[sh],[r1,c1,r2,c2]=S.area,E=Ctx(ctx),ST=FORMS.styles;
 const val=(r,c)=>{const e=S.cells[r+','+c];if(!e)return null;if(e.f==null)return e.d?isoToSerial(e.d):e.v;return E._cv(sh,L2(c)+r)};
 const cols=[];for(let c=c1;c<=c2;c++)if(S.cw[c-1]>0)cols.push(c);const W=cols.reduce((a,c)=>a+S.cw[c-1],0);
 const rows=[];for(let r=r1;r<=r2;r++)if((S.rh[r-1]??20)>0)rows.push(r);
 const visC=new Set(cols),visR=new Set(rows),cover=new Set(),span={};
 for(const[a,b,c,d]of S.merges){const rs=rows.filter(r=>r>=a&&r<=c).length,cs=cols.filter(x=>x>=b&&x<=d).length;if(!rs||!cs)continue;
  const fr=rows.find(r=>r>=a&&r<=c),fc=cols.find(x=>x>=b&&x<=d);span[fr+','+fc]={rs,cs,a,b};for(let r=a;r<=c;r++)for(let x=b;x<=d;x++)if(r!==fr||x!==fc)cover.add(r+','+x)}
 let H=rows.reduce((a,r)=>a+(S.rh[r-1]??20),0);
 let h=`<table class="xf" style="width:${W}px"><colgroup>${cols.map(c=>`<col style="width:${S.cw[c-1]}px">`).join('')}</colgroup>`;
 for(const r of rows){h+=`<tr style="height:${S.rh[r-1]??20}px!important">`;
  for(const c of cols){const k=r+','+c;if(cover.has(k))continue;const sp=span[k],src=sp?(sp.a+','+sp.b):k,e=S.cells[src]||S.cells[k],sty=e&&e.s!=null?ST[e.s]:{};
   let css='';const own=S.cells[k]&&S.cells[k].s!=null?ST[S.cells[k].s]:sty;
   if(sty.fn)css+=`font-family:'${sty.fn}',${/calibri|arial|tahoma|verdana/i.test(sty.fn)?"'Carlito',sans-serif":"'Times New Roman','Liberation Serif',serif"};`;if(sty.fs)css+=`font-size:${sty.fs}pt;`;if(sty.b)css+='font-weight:700;';if(sty.i)css+='font-style:italic;';if(sty.u)css+='text-decoration:underline;';if(sty.fc)css+=`color:#${sty.fc};`;if(sty.bg)css+=`background:#${sty.bg};`;
   const ha=sty.ha||'',va=sty.va||'bottom';if(ha==='center'||ha==='centerContinuous')css+='text-align:center;';else if(ha==='right')css+='text-align:right;';else if(ha==='justify'||ha==='distributed')css+='text-align:justify;';else css+='text-align:'+(ha===''||ha==='general'?'__GEN__':'left')+';';
   css+=`vertical-align:${va==='center'?'middle':va==='top'?'top':'bottom'};`;if(sty.in)css+=`padding-left:${sty.in*9+2}px;`;
   // viền: ô gộp lấy viền ô đầu + viền phải/dưới của ô cuối
   const bd=(o,sd)=>o&&o['b'+sd]?`${BST[o['b'+sd][0]]||'1px solid'} #${o['b'+sd][1]||'000'}`:'';
   let lastR=r,lastC=c;if(sp){lastR=rows[rows.indexOf(r)+sp.rs-1];lastC=cols[cols.indexOf(c)+sp.cs-1]}
   const sOf=(rr,cc)=>{const x=S.cells[rr+','+cc];return x&&x.s!=null?ST[x.s]:null};
   const bt=bd(own,'t'),bl=bd(own,'l'),bb=bd(sOf(lastR,c)||own,'b')||bd(sOf(lastR,lastC),'b'),br=bd(sOf(r,lastC)||own,'r')||bd(sOf(lastR,lastC),'r');
   if(bt)css+=`border-top:${bt};`;if(bl)css+=`border-left:${bl};`;if(bb)css+=`border-bottom:${bb};`;if(br)css+=`border-right:${br};`;
   let v=val(...src.split(',').map(Number));let t=ERR(v)?'':fmt(v,sty.nf);css=css.replace('__GEN__',typeof v==='number'?'right':'left');if(/wingdings/i.test(sty.fn||''))t=[...t].map(ch=>WING[ch]||ch).join('');
   const wrap=sty.w||sp&&sp.rs>1;css+=wrap?'white-space:pre-wrap;':'white-space:pre;';
   const spill=!wrap&&!sp&&t&&(ha===''||ha==='left'||ha==='general');
   if(!sty.fn)css+="font-family:'Calibri','Carlito',sans-serif;";if(!sty.fs)css+='font-size:11pt;';if(!sty.b)css+='font-weight:400;';if(!sty.bg)css+='background:transparent;';if(!sty.fc)css+='color:#000;';
   css=css.split(';').filter(Boolean).map(d=>d+'!important').join(';')+';';
   const th=sp?rows.slice(rows.indexOf(r),rows.indexOf(r)+sp.rs).reduce((a,x)=>a+(S.rh[x-1]??20),0):(S.rh[r-1]??20);
   h+=`<td${sp?` rowspan="${sp.rs}" colspan="${sp.cs}"`:''} style="${css}" data-h="${th}" data-fs="${sty.fs||11}"${wrap?' data-w="1"':''}${spill?' class="sp"':''}>${t?esc(t).replace(/\n/g,'<br>'):''}</td>`}
  h+='</tr>'}
 h+='</table>';
 // hình (logo)
 const offX=cols.length?S.cw.slice(0,c1-1).reduce((a,b)=>a+b,0):0,offY=S.rh.slice(0,r1-1).reduce((a,b)=>a+(b??20),0);
 const imgs=(S.imgs||[]).map(im=>`<img src="${FORMS.img[im.src]}" alt="" style="position:absolute;left:${im.x-offX}px;top:${im.y-offY}px;width:${im.w}px;height:${im.h}px">`).join('');
 return{html:`<div class="xw" style="width:${W}px;height:${H}px">${h}${imgs}</div>`,W,H,S}}
function page(sh,ctx){const R=renderSheet(sh,ctx),S=R.S,pw=(S.land?11.69:8.27)*96,ph=(S.land?8.27:11.69)*96,[ml,mr,mt,mb]=S.m.map(x=>(x||0.5)*96);
 const aw=pw-ml-mr,ah=ph-mt-mb;/* Fit to page (Excel): dàn đủ chiều rộng giữa 2 lề như Excel; sheet không bật Fit thì theo % Scaling. Luôn vừa 1 trang A4; còn dư chiều ngang thì căn giữa cho đều 2 lề */
 let z=S.fit?Math.min(aw/R.W,ah/R.H):Math.min(1,(S.scale||100)/100,aw/R.W,ah/R.H);const ctr=S.hc||R.W*z<aw-2;
 return `<div class="xp${S.land?' land':''}" contenteditable="true" spellcheck="true" lang="vi" style="padding:${mt}px ${mr}px ${mb}px ${ml}px"><div class="xz" data-z="${z.toFixed(4)}" style="zoom:${z.toFixed(4)};${ctr?'width:'+R.W+'px;margin-left:auto;margin-right:auto;':''}${S.vc?'margin-top:'+Math.max(0,(ah-R.H*z)/2/z)+'px;':''}">${R.html}</div></div>`}

/* ---------- tự co chữ cho vừa ô (như Shrink to fit của Excel): ô có chữ dài hơn ô thì giảm cỡ chữ tới khi vừa, tối thiểu 55% ---------- */
function fitCells(root){root.querySelectorAll('.xz').forEach(zd=>{const z=zd.style.zoom;zd.style.zoom='1';
  zd.querySelectorAll('td').forEach(td=>{if(!td.textContent.trim()||td.classList.contains('sp'))return;const fs=+td.dataset.fs||11,H=+td.dataset.h||0,W=td.dataset.w==='1';
   const rg=document.createRange();rg.selectNodeContents(td);const cw=td.clientWidth-4;const over=()=>{const b=rg.getBoundingClientRect();return W?b.height>H-1:b.width>cw+0.5};if(!over())return;
   let k=1;while(k>0.55&&over()){k-=0.05;td.style.setProperty('font-size',(fs*k).toFixed(2)+'pt','important');td.style.setProperty('line-height','1.05','important')}
   td.classList.add('fitd')});zd.style.zoom=z})}
/* ---------- hộp thoại in ---------- */
const CSS=`#pvDlg{position:fixed;inset:0;z-index:9999;background:rgba(20,30,45,.55);display:flex;flex-direction:column}
#pvDlg .pvBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;background:#fff;border-bottom:1px solid #d8dee5;font:14px system-ui,sans-serif}
#pvDlg .pvBar b{font-size:15px}#pvDlg .pvBar label{display:inline-flex;gap:4px;align-items:center;font-size:13px;padding:3px 8px;border:1px solid #d8dee5;border-radius:14px;cursor:pointer;background:#f7f9fb}
#pvDlg .pvBar .sp1{flex:1}#pvDlg .pvTip{font-size:12px;color:#7B8794}mark.spm{background:#FFD8D6;color:inherit;border-bottom:2px solid #E5484D}.xp[contenteditable]:focus{outline:2px solid #9CC3EA}#pvDlg .pvBar button{font:inherit;font-weight:600;padding:6px 14px;border-radius:7px;border:1px solid #d8dee5;background:#fff;cursor:pointer}#pvDlg .pvBar button.pri{background:#1E7B4F;border-color:#1E7B4F;color:#fff}
#pvDlg .pvBody{flex:1;overflow:auto;padding:18px;display:flex;flex-direction:column;align-items:center;gap:18px}
.xp{flex:none;width:210mm;height:297mm;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);box-sizing:border-box;overflow:hidden;color:#000}.xp.land{width:297mm;height:210mm}
.xw{position:relative}table.xf{border-collapse:collapse;table-layout:fixed;font-family:'Times New Roman',serif;font-size:11pt;color:#000;background:transparent}
table.xf td{padding:0 2px;overflow:hidden;line-height:1.15;border:0}table.xf td.sp{overflow:visible}
@media print{body.hsnt-printing>*:not(#pvDlg){display:none!important}body.hsnt-printing{background:#fff!important;margin:0!important;padding:0!important}
 #pvDlg{position:static!important;background:none!important;display:block!important}#pvDlg .pvBar{display:none!important}#pvDlg .pvBody{display:block!important;padding:0!important;overflow:visible!important}
 mark.spm{background:none!important;border:0!important} .xp{box-shadow:none!important;page-break-after:always;break-after:page;page:fp;height:296.5mm!important}.xp.land{page:fl;height:209.5mm!important}.xp:last-child{page-break-after:auto;break-after:auto}
 #pvDlg table.xf{font-size:11pt!important}#pvDlg table.xf td{padding:0 2px!important;position:static!important}#pvDlg table.xf tr{break-inside:auto}}
@page fp{size:A4 portrait;margin:0}@page fl{size:A4 landscape;margin:0}`;
async function open(o){/* o: {items:[{row,rows,valOf,forms,label}], title} */
 const F=await load(o.forms);if(!document.getElementById('pvCss')){const s=document.createElement('style');s.id='pvCss';s.textContent=CSS;document.head.appendChild(s)}
 let d=document.getElementById('pvDlg');if(d)d.remove();d=document.createElement('div');d.id='pvDlg';d.setAttribute('role','dialog');d.setAttribute('aria-label','In biểu mẫu nghiệm thu');document.body.appendChild(d);
 const all=[...new Set(o.items.flatMap(it=>it.forms))].filter(f=>F.sheets[f]),pick=new Set(all);
 const others=Object.keys(F.sheets).filter(k=>!all.includes(k));
 const SIMPLE=!!F.simple,GT=[...new Set(all.map(f=>F.sheets[f].title))];
 d.innerHTML=`<div class="pvBar"><b>🖨 ${esc(o.title)}</b><span id="pvF">${SIMPLE?GT.map(t=>`<label><input type="checkbox" data-gt="${esc(t)}" checked> ${esc(t)}</label>`).join(' '):all.map(f=>`<label title="${esc(F.sheets[f].title)}"><input type="checkbox" value="${esc(f)}" checked> ${esc(f)} – ${esc(F.sheets[f].title.replace(/^BIÊN BẢN KIỂM TRA /,'BBKT '))}</label>`).join(' ')}</span>
  <select id="pvAdd"${SIMPLE?' hidden':''} aria-label="Thêm biểu mẫu"><option value="">+ Thêm biểu mẫu khác…</option>${others.map(f=>`<option value="${esc(f)}">${esc(f)} – ${esc(F.sheets[f].title)}</option>`).join('')}</select>
  <button type="button" id="pvSp" title="Đánh dấu chữ sai chính tả trên các trang">🔤 Kiểm tra chính tả</button><span class="sp1"></span><span class="pvTip">Bấm vào trang để sửa chữ trước khi in</span><span id="pvN" style="font-size:13px;color:#4A5A6C"></span><button type="button" class="pri" id="pvGo">In / Lưu PDF</button><button type="button" id="pvX">Đóng</button></div><div class="pvBody" id="pvB"></div>`;
 const draw=()=>{let h='',n=0;for(const it of o.items)for(const f of it.forms.concat([...pick].filter(x=>!all.includes(x))))if(pick.has(f)&&F.sheets[f]){try{h+=page(f,it.ctx)}catch(e){h+=`<div class="xp" style="padding:40px">Không dựng được mẫu ${esc(f)}: ${esc(e.message)}</div>`}n++}
  d.querySelector('#pvB').innerHTML=h||'<p style="color:#fff">Chưa chọn biểu mẫu nào.</p>';d.querySelector('#pvN').textContent=n+' trang · '+o.items.length+' dòng';fitCells(d.querySelector('#pvB'))};
 let EDITED=false;d.querySelector('#pvB').addEventListener('input',()=>{EDITED=true});
 const okRedraw=()=>!EDITED||confirm('Đổi biểu mẫu sẽ dựng lại các trang và mất phần chữ vừa sửa trên bản xem trước. Tiếp tục?');
 d.querySelector('#pvSp').onclick=()=>{if(!window.viSpell)return alert('Chưa tải được bộ kiểm tra chính tả');d.querySelectorAll('#pvB mark.spm').forEach(m=>m.replaceWith(document.createTextNode(m.textContent)));let n=0;
  d.querySelectorAll('#pvB td').forEach(td=>{const w=document.createTreeWalker(td,NodeFilter.SHOW_TEXT);const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
   for(const tn of nodes){const errs=viSpell.check(tn.textContent).filter(x=>x.w[0]!=='(');if(!errs.length)continue;const f=document.createDocumentFragment();let p=0;const t=tn.textContent;
    for(const x of errs){f.appendChild(document.createTextNode(t.slice(p,x.i)));const m=document.createElement('mark');m.className='spm';m.title=x.why;m.textContent=x.w;f.appendChild(m);p=x.i+x.w.length;n++}
    f.appendChild(document.createTextNode(t.slice(p)));tn.replaceWith(f)}});
  d.querySelector('#pvN').textContent=(n?n+' chữ cần xem (tô đỏ) · ':'Không thấy lỗi chính tả · ')+d.querySelectorAll('.xp').length+' trang';const fm=d.querySelector('#pvB mark.spm');if(fm)fm.scrollIntoView({block:'center'})};
 d.addEventListener('change',e=>{const t=e.target;if((t.type==='checkbox'||t.id==='pvAdd')&&t.closest('.pvBar')&&!okRedraw()){if(t.type==='checkbox')t.checked=!t.checked;else t.value='';return}if(t.type==='checkbox'){const fs=t.dataset.gt?all.filter(f=>F.sheets[f].title===t.dataset.gt):[t.value];fs.forEach(f=>t.checked?pick.add(f):pick.delete(f));draw()}else if(t.id==='pvAdd'&&t.value){const f=t.value;pick.add(f);all.push(f);t.querySelector(`option[value="${CSS.escape?CSS.escape(f):f}"]`)?.remove();
  d.querySelector('#pvF').insertAdjacentHTML('beforeend',` <label><input type="checkbox" value="${esc(f)}" checked> ${esc(f)} – ${esc(F.sheets[f].title)}</label>`);t.value='';draw()}});
 const close=()=>{d.remove();document.body.classList.remove('hsnt-printing');removeEventListener('keydown',kd)};const kd=e=>{if(e.key==='Escape')close()};addEventListener('keydown',kd);
 d.querySelector('#pvX').onclick=close;
 d.querySelector('#pvGo').onclick=()=>{document.body.classList.add('hsnt-printing');const old=document.title;document.title=o.file||o.title;const done=()=>{document.body.classList.remove('hsnt-printing');document.title=old;removeEventListener('afterprint',done)};addEventListener('afterprint',done);setTimeout(()=>window.print(),80)};
 draw()}
window.HSNTPrint={open,load,_fmt:fmt,_parse:parse};
})();
