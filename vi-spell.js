/* Kiểm tra chính tả tiếng Việt (không cần mạng): mỗi tiếng phải là âm tiết tiếng Việt hợp lệ
   (phụ âm đầu + vần đúng, c/k, g/gh, ng/ngh đúng chỗ, vần tắc c/ch/p/t chỉ đi với dấu sắc/nặng), báo từ lặp liền nhau.
   Bỏ qua mã hiệu (THEP, B2-B1, P9, CW2…), từ có số, và từ chuyên môn trong danh sách WL / danh sách “bỏ qua” của người dùng. */
(function(){
const ON=['ngh','ng','nh','gh','gi','kh','ch','ph','th','tr','qu','b','c','d','đ','g','h','k','l','m','n','p','r','s','t','v','x',''];
const RH=new Set(('a ai ao au ay ac ach am an ang anh ap at ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây e ec em en eng eo ep et ê êch êm ên ênh êp êt êu '+
 'i ia ich im in inh ip it iu iêc iêm iên iêng iêp iêt iêu o oa oac oach oai oam oan oang oanh oao oap oat oay oăc oăm oăn oăng oăt oc oe oem oen oeo oet oi om on ong ooc oong op ot '+
 'ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt u ua uân uâng uât uây uc uê uêch uênh ui um un ung uơ uôc uôi uôm uôn uông uôt up ut uy uya uych uyên uyêt uynh uyt uyu '+
 'ư ưa ưc ưi ưm ưn ưng ươc ươi ươm ươn ương ươp ươt ươu ưt ưu y yêm yên yêng yêt yêu').split(' '));
const TONE={'\u0300':'huyền','\u0301':'sắc','\u0303':'ngã','\u0309':'hỏi','\u0323':'nặng'};
function parts(w){const d=w.normalize('NFD');let tone='';const base=d.replace(/[\u0300\u0301\u0303\u0309\u0323]/g,m=>{tone=tone?'x':TONE[m];return''}).normalize('NFC');return{base,tone}}
function syl(w){/* true nếu là âm tiết tiếng Việt hợp lệ */
 const{base,tone}=parts(w.toLowerCase());if(tone==='x'||!base)return false;
 for(const o of ON){if(!base.startsWith(o))continue;let r=base.slice(o.length);
  if(o==='gi'&&!r)r='i';if(o==='gi'&&/^i/.test(r))continue;/* “gìn” = g+in, không phải gi+n */
  if(!RH.has(r)){if(o==='qu'&&RH.has('u'+r))r='u'+r;else continue}
  const v=r[0];
  if(o==='c'&&/[eêiy]/.test(v))continue;if(o==='k'&&!/[eêiy]/.test(v))continue;
  if((o==='gh'||o==='ngh')&&!/[eêi]/.test(v))continue;if(o==='g'&&/[eê]/.test(v))continue;if(o==='ng'&&/[eêi]/.test(v))continue;
  if(o==='q')continue;if(o==='qu'&&/^u/.test(r)&&r!=='u'&&!/^u[yâêơ]/.test(r))continue;
  if(/(c|ch|p|t)$/.test(r)&&tone&&tone!=='sắc'&&tone!=='nặng')continue;
  return true}
 return false}
const WL=new Set(('coupler kingpost king post shopdrawing shop drawing waterbar larsen bentonite mastic hdpe pe pvc bptc tcvn itp tvgs tvqlda qlda kcs bql bqlda ntp ntc gs '+
 'pit block layout check list checklist test slump stop site office camera zone level cos mm cm m m2 m3 kg tấn ok via sika epoxy grout lift top bottom core wall '+
 'linestop waterstop grout latex sika swellable bitum bitumen membrane primer shoring bulong bu-lông home catalogue coppha cofa latex taluy sl kt md bd sol e&c solenc texo olympia sun group dic negen ptc fax email www hotline vs ii iii iv vi vii viii ix xi xii').split(' '));
let IGN=new Set();try{IGN=new Set(JSON.parse(localStorage.getItem('viSpell.ign')||'[]'))}catch(e){}
const saveIgn=()=>{try{localStorage.setItem('viSpell.ign',JSON.stringify([...IGN]))}catch(e){}};
const TOK=/[A-Za-zÀ-ỹĐđ0-9&]+(?:[-'][A-Za-zÀ-ỹĐđ0-9]+)*/g;
function okWord(w){const l=w.toLowerCase();if(IGN.has(l)||WL.has(l))return true;if(!/[aăâeêioôơuưyáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i.test(w))return true;/* không có nguyên âm: viết tắt CĐT, HĐ, KT */if(/\d/.test(w))return true;if(/[-&]/.test(w))return true;
 if(w.length>1&&w===w.toUpperCase()&&/^[A-Z]+$/.test(w))return true;/* mã viết hoa không dấu: THEP, GCLD */
 if(/^[A-Z][a-z]?$/.test(w))return true;/* trục A, D', tầng B */
 if(/[A-Z]/.test(w.slice(1))&&!/^[A-ZÀ-ỸĐ]+$/.test(w))return true;/* CamelCase / mã */
 return syl(w)}
function check(text){const out=[];let prev=null,m;TOK.lastIndex=0;const s=String(text||'');
 while((m=TOK.exec(s))){const w=m[0];if(!okWord(w))out.push({w,i:m.index,why:'Không phải từ tiếng Việt hợp lệ'});
  else if(prev&&prev.toLowerCase()===w.toLowerCase()&&w.length>1&&!/\d/.test(w)&&s.slice(m.index-1,m.index)===' ')out.push({w,i:m.index,why:'Lặp từ “'+w+'”'});prev=w}
 if(/ {2,}/.test(s))out.push({w:'(2 dấu cách)',i:s.search(/ {2,}/),why:'Thừa dấu cách'});return out}
window.viSpell={check,syl,ignore:w=>{IGN.add(String(w).toLowerCase());saveIgn()},ignored:()=>[...IGN]};
})();
