import {Lips,loadFace} from './lips.js';
const $=i=>document.getElementById(i),FN={matte:'مط',satin:'ساتان',gloss:'لامع',clear:'جلوس شفاف'};
const norm=b=>String(b).replace(/\D/g,'').padStart(14,'0');
let all=[],by=new Map(),stream=null,run=0,lips=null,cur=[null,null],side=0,first=null,wake=null;

// كود الفرع من اللينك (?b=11) بيتحفظ على الموبايل، للعداد اللي هيتضاف بعدين
try{const b=new URLSearchParams(location.search).get('b');if(b)localStorage.setItem('branch',b.slice(0,12))}catch{}

const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const dot=s=>{const d=el('i','dot'+(s.f==='clear'?' clear':''));d.style.setProperty('--c',s.c);return d};
const title=s=>`${s.n} ${s.s}`;

/* الكاميرا */
function stop(){run++;stream?.getTracks().forEach(t=>t.stop());stream=null;$('scanVideo').srcObject=$('faceVideo').srcObject=null;wake?.release?.().catch(()=>{});wake=null}
async function open(video,face){
  stop();const me=run;
  if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error,{name:'NoCam'});
  const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:face?'user':{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
  if(me!==run){s.getTracks().forEach(t=>t.stop());return null}
  stream=s;video.srcObject=s;await video.play().catch(()=>{});navigator.wakeLock?.request('screen').then(w=>me===run?wake=w:w.release()).catch(()=>{});return me;
}
function camError(e){
  const M={NotAllowedError:['الكاميرا مقفولة','اسمح للصفحة تستخدم الكاميرا من إعدادات المتصفح، وبعدها جرّب تاني.'],NotReadableError:['الكاميرا مشغولة','اقفل أي برنامج تاني بيستخدم الكاميرا، وبعدها جرّب تاني.'],NotFoundError:['مفيش كاميرا','الجهاز ده مش لاقيين عليه كاميرا.'],NoCam:['المتصفح ده مش بيفتح الكاميرا','انسخ اللينك وافتحه من Chrome أو Safari.']};
  const [t,p]=M[e?.name]||['الشاشة ما فتحتش','اتأكد من الإنترنت وجرّب تاني.'];say(t,p,'جرّب تاني',route);
}
function say(t,p,a,fn){$('msgT').textContent=t;$('msgP').textContent=p;$('msgA').textContent=a;$('msgA').onclick=()=>{$('msg').hidden=true;fn()};$('msg').hidden=false;$('msgA').focus()}
$('msgB').onclick=()=>{$('msg').hidden=true;location.hash='#/'};

/* الباركود */
let zx=null;
const reader=()=>zx??=(async()=>{const m=await import('./lib/zxing/es/reader/index.js');await m.prepareZXingModule({overrides:{locateFile:(f,p)=>f.endsWith('.wasm')?new URL('lib/zxing/zxing_reader.wasm',document.baseURI).href:p+f},fireImmediately:true});return m})().catch(e=>{zx=null;throw e});
async function scan(){
  const v=$('scanVideo');$('scanHint').textContent='بنفتح الكاميرا…';$('torch').hidden=true;
  let me,m;try{me=await open(v,false);if(me==null)return;m=await reader()}catch(e){if(me==null||me===run)camError(e);return}
  if(me!==run)return;
  $('scanHint').textContent='حط الباركود جوه الإطار';
  const tr=stream.getVideoTracks()[0],cap=tr.getCapabilities?.()||{};
  if(cap.focusMode?.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
  if(cap.torch){let on=false;$('torch').hidden=false;$('torch').onclick=()=>tr.applyConstraints({advanced:[{torch:on=!on}]}).catch(()=>{})}
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),t0=performance.now();let last='',n=0;
  while(me===run){
    if(v.videoWidth){
      const W=v.videoWidth,H=v.videoHeight,k=Math.min(1,1280/W),h=Math.min(H,W*.75);c.width=W*k;c.height=h*k;x.drawImage(v,0,(H-h)/2,W,h,0,0,c.width,c.height);
      const r=(await m.readBarcodes(x.getImageData(0,0,c.width,c.height),{formats:['EAN13','EAN8','UPCA'],maxNumberOfSymbols:1,tryHarder:true})).find(r=>r.isValid);
      if(me!==run)return;
      // نفس القراية مرتين قبل ما نصدقها
      if(r){n=r.text===last?n+1:1;last=r.text;if(n>=2){navigator.vibrate?.(60);return found(r.text)}}
      else if(performance.now()-t0>9000)$('scanHint').textContent='قرّب شوية وخلّي الباركود مفرود، أو ارجع واكتب الرقم';
    }
    await new Promise(r=>setTimeout(r,90));
  }
}
function found(code){
  if(by.has(norm(code)))location.replace('#/try/'+by.get(norm(code)).b);
  else{stop();say('الصنف ده مش متسجل عندنا',`الباركود: ${code}\nمش هنعرض لون تقريبي. ابعت الرقم للإدارة عشان يتضاف.`,'صوّر باركود تاني',()=>location.hash==='#/scan'?scan():location.hash='#/scan')}
}

/* تجربة اللون */
async function tryOn(s){
  cur=[s,null];side=0;first=s;if(lips)lips.duo=false;paint();$('tryHint').textContent='بنفتح الكاميرا…';
  let me;const v=$('faceVideo');
  try{me=await open(v,true);if(me==null)return;lips??=new Lips($('gl'),v);lips.L=lips.skin=0;lips.W=null;lips.face=null;sync();loop(me);await loadFace()}catch(e){if(me==null||me===run)camError(e)}
}
const HINT={load:'بنجهز الشاشة… أول مرة بس بتاخد شوية',noface:'خلّي الوش كله جوه الشاشة',far:'قرّبي الموبايل شوية',dark:'الإضاءة ضعيفة، قرّبي من النور عشان اللون يبان مظبوط',ok:''};
function loop(me){
  const v=$('faceVideo');let bad=0;
  const step=t=>{if(me!==run)return;try{lips.frame(performance.now());bad=0}catch(e){if(++bad>20){camError(e);stop();return}}
    const h=HINT[lips.status]??'';if($('tryHint').textContent!==h)$('tryHint').textContent=h;next()};
  const next=()=>v.requestVideoFrameCallback?v.requestVideoFrameCallback(step):requestAnimationFrame(step);next();
}
let look=2;
function sync(){if(!lips)return;lips.look=look;lips.shade=cur;lips.duo=!!cur[1]}
function pick(s){cur[side]=s;sync();paint();try{history.replaceState(null,'','#/try/'+cur[0].b)}catch{}}
function swatch(s,near){
  const b=el('button',near?'nr':'sw');b.append(dot(s));b.setAttribute('aria-label',`${s.p} ${title(s)}`);
  if(near)b.append(el('span','t',title(s)),el('span','',s.p));else{b.append(s.n);b.setAttribute('aria-pressed',cur[side]===s)}
  b.onclick=()=>pick(s);return b;
}
function paint(){
  const s=cur[side],N=$('now');$('pname').textContent=s.p;$('duo').setAttribute('aria-pressed',!!cur[1]);
  N.className='now'+(cur[1]?' two':'');N.replaceChildren();
  (cur[1]?[0,1]:[0]).forEach(i=>{const c=cur[i],e=el(cur[1]?'button':'div');e.append(el('strong','',title(c)),el('small','',cur[1]?(i?'الشمال':'اليمين'):FN[c.f]));
    if(cur[1]){e.setAttribute('aria-pressed',i===side);e.onclick=()=>{side=i;paint()}}N.append(e)});
  if(!cur[1]&&s!==first){const b=el('button','','ارجع لـ '+first.n);b.className='back0';b.onclick=()=>pick(first);N.append(b)}
  const S=$('same');S.replaceChildren(...all.filter(x=>x.p===s.p).sort((a,b)=>a.n.localeCompare(b.n)).map(x=>swatch(x)));
  const on=S.querySelector('[aria-pressed=true]');if(on)S.scrollLeft+=on.getBoundingClientRect().left-S.getBoundingClientRect().left-S.clientWidth/2+26;
  const near=s.near.map(b=>by.get(norm(b))).filter(Boolean);$('nearBox').hidden=!near.length;$('near').replaceChildren(...near.map(x=>swatch(x,true)));
}
$('duo').onclick=()=>{if(cur[1]){cur=[cur[side],null];side=0}else{const s=cur[0],L=all.filter(x=>x.p===s.p).sort((a,b)=>a.n.localeCompare(b.n)),o=L.length>1?L[(L.indexOf(s)+1)%L.length]:all.find(x=>x!==s);cur=[s,o];side=1}sync();paint()};
{const b=$('before'),set=v=>{if(lips)lips.bare=v;b.classList.toggle('on',v)};
 b.onpointerdown=e=>{b.setPointerCapture?.(e.pointerId);set(true)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>set(false);b.oncontextmenu=e=>e.preventDefault();
 b.onkeydown=e=>{if(e.key===' '||e.key==='Enter')set(true)};b.onkeyup=b.onblur=()=>set(false)}

// الكاميرا بتقف عند بداية اللوحة عشان الشفايف ماتتغطاش
new ResizeObserver(([e])=>$('try').style.setProperty('--ph',e.target.offsetHeight+'px')).observe(document.querySelector('.panel'));

// لينك المعايرة ?cal : ثلاث شدات للون عشان نختار الأقرب للمنتج الحقيقي
if(new URLSearchParams(location.search).has('cal')){const g=el('div','cal');[1,2,3].forEach(n=>{const b=el('button','',n);b.setAttribute('aria-pressed',n===look);b.setAttribute('aria-label','شدة اللون '+n);b.onclick=()=>{look=n;sync();g.querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',i+1===n))};g.append(b)});$('before').after(g)}

/* البحث */
const fold=t=>String(t).toLowerCase().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
function search(){
  const q=fold($('q').value),R=$('results');R.replaceChildren();if(q.length<2)return;
  const w=q.split(/\s+/),hit=all.filter(s=>{const t=fold(`${s.br} ${s.p} ${s.n} ${s.s} ${s.b} ${s.i}`);return w.every(x=>t.includes(x))});
  if(!hit.length){R.append(el('p','none','مفيش درجة بالاسم أو الرقم ده.'));return}
  hit.slice(0,40).forEach(s=>{const b=el('button','row'),t=el('span','',title(s));t.append(el('small','',`${s.p} · ${FN[s.f]}`));b.append(dot(s),t);b.onclick=()=>location.hash='#/try/'+s.b;R.append(b)});
  if(hit.length>40)R.append(el('p','none',`و${hit.length-40} كمان. اكتب كلمة زيادة عشان تضيّق البحث.`));
}
$('q').oninput=search;

/* التنقل */
function route(){
  const h=location.hash,t=h.match(/^#\/try\/(\d+)/),v=t?'try':h==='#/scan'?'scan':'home';
  stop();$('msg').hidden=true;['home','scan','try'].forEach(i=>$(i).hidden=i!==v);
  if(v==='scan')scan();
  if(t){const s=by.get(norm(t[1]));s?tryOn(s):found(t[1])}
}
$('goScan').onclick=()=>location.hash='#/scan';$('rescan').onclick=()=>location.replace('#/scan');
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>location.hash='#/');
addEventListener('hashchange',route);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(!$('home').hidden===false&&$('msg').hidden)route()});

(async()=>{
  try{all=await (await fetch('data/shades.json')).json()}catch{say('الصفحة ما حمّلتش','اتأكد من الإنترنت وجرّب تاني.','جرّب تاني',()=>location.reload());return}
  all.forEach(s=>by.set(norm(s.b),s));
  const k=Math.floor(all.length/11);for(let i=0;i<11;i++){const e=el('i');e.style.setProperty('--c',all[i*k+3].c);e.style.setProperty('--d',i*45+'ms');$('smear').append(e)}
  route();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  // نجهّز ملفات الوش والباركود في الخلفية عشان الشاشة تفتح أسرع
  setTimeout(()=>{loadFace().catch(()=>{});reader().catch(()=>{})},1200);
})();
if(new URLSearchParams(location.search).has('test'))window.__t={get lips(){return lips},get cur(){return cur},all:()=>all};
