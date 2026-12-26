import {Face,loadFace,worn,css} from './face.js';
const $=i=>document.getElementById(i),FN={matte:'مط',satin:'ساتان',gloss:'لامع',shimmer:'شيمر',clear:'شفاف'};
const TN={foundation:'فاونديشن',powder:'بودرة',concealer:'كونسيلر',bronzer:'برونزر',blush:'بلاشر',highlight:'هايلايتر',shadow:'آيشادو',brow:'حواجب',eyeliner:'آيلاينر',mascara:'ماسكرا',lipliner:'محدد',lips:'روج'},SKIN=['foundation','powder','concealer'];
const norm=b=>String(b).replace(/\D/g,'').padStart(14,'0');
let all=[],by=new Map(),skip=new Map(),stream=null,run=0,face=null,wake=null;
// اللوك: صنف واحد من كل نوع. act = النوع المفتوح دلوقتي، duo = الدرجة التانية للمقارنة
let look={},act=null,duo=null,side=0,first={},touched=0;

// كود الفرع من اللينك (?b=11) بيتحفظ على الموبايل، للعداد اللي هيتضاف بعدين
try{const b=new URLSearchParams(location.search).get('b');if(b)localStorage.setItem('branch',b.slice(0,12))}catch{}

const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const dot=s=>{const d=el('i','dot'+(s.f==='clear'?' clear':''));d.style.setProperty('--c',s.t==='lips'||s.t==='lipliner'?css(worn(s.c)):s.c);return d};
const ttl=s=>{const e=el('span'),b=el('bdi','',title(s));b.dir='ltr';e.append(b);return e};
const title=s=>`${s.n} ${s.s}`.trim()||s.p;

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
  const k=norm(code);
  if(by.has(k))return location.replace('#/try/'+by.get(k).b);
  stop();const again=()=>location.hash==='#/scan'?scan():location.hash='#/scan';
  if(skip.has(k))say('المنتج ده مش بيتجرب على الكاميرا',`${skip.get(k)}\nمفيهوش لون يبان على الوش.`,'صوّر باركود تاني',again);
  else say('الصنف ده مش متسجل عندنا',`الباركود: ${code}\nمش هنعرض لون تقريبي. ابعت الرقم للإدارة عشان يتضاف.`,'صوّر باركود تاني',again);
}

/* اللوك */
const pieces=()=>Object.keys(TN).filter(t=>look[t]).map(t=>look[t]);
// الباليتة: اللون المختار على الجفن، وأغمق لون في الثنية
const prep=(s,c)=>{if(!s.pal)return s;const L=h=>[1,3,5].reduce((q,i,k)=>q+parseInt(h.slice(i,i+2),16)*[.3,.59,.11][k],0),d=[...s.pal].sort((a,b)=>L(a)-L(b));const m=c||d[d.length>>1];return {...s,c:m,c2:d[0]===m?null:d[0]}};
function add(s){look[s.t]=prep(s);first[s.t]=s;act=s.t;duo=null;side=0;tab=null;touched=Date.now()}
function clearLook(){look={};first={};act=duo=null;side=0}
function sync(){if(!face)return;face.items={...look};face.duo=duo;face.level=level}
function pick(s){touched=Date.now();s=prep(s);if(duo&&side)duo=s;else look[act]=s;sync();paint();try{history.replaceState(null,'','#/try/'+look[act].b)}catch{}}
function drop(t){delete look[t];if(act===t){duo=null;side=0;tab=null;act=pieces()[0]?.t||null}sync();if(!act)return location.hash='#/';paint();try{history.replaceState(null,'','#/try/'+look[act].b)}catch{}}

/* التجربة */
let level=2;
async function tryOn(s){
  if(look[s.t]?.b!==s.b||act!==s.t)add(s);paint();$('tryHint').textContent='بنفتح الكاميرا…';
  let me;const v=$('faceVideo');
  try{me=await open(v,true);if(me==null)return;face??=new Face($('gl'),v);face.reset();toned=false;sync();loop(me);await loadFace()}catch(e){if(me==null||me===run)camError(e)}
}
const HINT={load:'بنجهز الشاشة… أول مرة بس بتاخد شوية',noface:'خلّي الوش كله جوه الشاشة',far:'قرّبي الموبايل شوية',dark:'الإضاءة ضعيفة، قرّبي من النور عشان اللون يبان مظبوط',ok:''};
let toned=false;
function loop(me){
  const v=$('faceVideo');let bad=0;
  const step=()=>{if(me!==run)return;try{face.frame(performance.now());bad=0}catch(e){if(++bad>20){camError(e);stop();return}}
    const h=HINT[face.status]??'';if($('tryHint').textContent!==h)$('tryHint').textContent=h;
    if(!toned&&face.tone()){toned=true;paintNear(shown())}next()};
  const next=()=>v.requestVideoFrameCallback?v.requestVideoFrameCallback(step):requestAnimationFrame(step);next();
}
const shown=()=>duo&&side?duo:look[act];
const lab=l=>{const f=v=>v>.008856?Math.cbrt(v):7.787*v+16/116,[r,g,b]=l,x=f((.4124*r+.3576*g+.1805*b)/.95047),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)]};
const lin=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2);
const byTone=(type,a)=>all.filter(x=>x.t===type).map(x=>{const b=lab(lin(x.c));return [Math.hypot((a[0]-b[0])*1.1,(a[1]-b[1])*.7,(a[2]-b[2])*.5),x]}).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
const match=type=>byTone(type,lab(face.tone())).slice(0,4);

/* يكمّل اللوك: كل نوع بيجرّ الأنواع اللي بتتلبس معاه، واللون بيتحسب من اللي على الوش */
const LINK={lips:['lipliner','blush','mascara','eyeliner'],lipliner:['lips','blush','mascara','eyeliner'],blush:['lips','highlight','bronzer','mascara'],bronzer:['blush','highlight','lips','foundation'],highlight:['blush','bronzer','lips','shadow'],shadow:['eyeliner','mascara','brow','lips'],eyeliner:['mascara','shadow','brow','lips'],mascara:['eyeliner','brow','shadow','lips'],brow:['mascara','eyeliner','shadow','lips'],foundation:['concealer','powder','blush','lips'],concealer:['foundation','powder','blush','lips'],powder:['foundation','concealer','blush','lips']};
const REST=['lips','lipliner','blush','mascara','eyeliner','shadow','brow','highlight','bronzer','foundation','concealer','powder'];
const hx=h=>lab(lin(h)),hue=a=>Math.atan2(a[2],a[1])*180/Math.PI,turn=(a,b)=>Math.abs((a-b+540)%360-180);
// كل أصناف النوع مترتبة من الأنسب للوك الحالي. null = مفيش حاجة نقيس عليها
function rank(type){
  const o=t=>look[t]&&look[t].f!=='clear'?hx(look[t].c):null,L=o('lips')||o('lipliner'),near=(a,w=1)=>x=>{const b=hx(x.c);return Math.hypot((a[0]-b[0])*w,a[1]-b[1],a[2]-b[2])};
  if(SKIN.includes(type)){const b=o('foundation')||o('concealer')||o('powder'),t=face?.tone();return b?byTone(type,b):t?byTone(type,lab(t)):null}
  let f;
  if(type==='lipliner'){if(!L)return null;f=near([L[0]-4,L[1],L[2]])}
  else if(type==='lips'){const a=o('lipliner'),b=o('blush');f=a?near([a[0]+4,a[1],a[2]]):b?x=>{const c=hx(x.c);return turn(hue(b),hue(c))+Math.abs(c[0]-46)*.6+Math.abs(Math.hypot(c[1],c[2])-40)*.3}:near(hx('#b5615c'))}
  else if(type==='blush'){const h=L?hue(L):28;f=x=>{const c=hx(x.c);return turn(h,hue(c))+Math.abs(c[0]-64)*.5+Math.abs(Math.hypot(c[1],c[2])-34)*.3}}
  else if(type==='eyeliner'||type==='mascara')f=near(hx('#1c1b1c'));
  else if(type==='brow')f=near(hx('#5b4336'));
  else if(type==='shadow')f=near(hx((L||o('blush'))&&hue(L||o('blush'))<18?'#8d6460':'#96694e'));
  else if(type==='bronzer')f=near(hx('#a87350'));
  else f=near(hx('#e0c0a2'));
  return all.filter(x=>x.t===type&&x.f!=='clear').map(x=>[f(x),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
}
// r=0 في الأصناف = رصيدها شبه خلصان، بتتجرب عادي بس مابنرشحهاش
const best=type=>(rank(type)||[]).find(x=>x.r!==0);
const mix=n=>[...new Set([...(LINK[act]||[]),...REST])].filter(t=>!look[t]).map(best).filter(Boolean).slice(0,n);
function swatch(s,near){
  const b=el('button',near?'nr':'sw'),on=shown();b.append(dot(prep(s)));b.setAttribute('aria-label',`${s.p} ${title(s)}`);
  if(near)b.append(el('span','t',title(s)),el('span','',s.p));else{b.append(s.n||'');b.setAttribute('aria-pressed',on.b===s.b)}
  b.onclick=()=>pick(s);return b;
}
let tab=null; // اختيار البياع للتبويب: mix أو near، وnull = الافتراضي
function paintNear(s){
  const ok=SKIN.includes(s.t)&&face?.tone(),n=ok?match(s.t):s.near.map(b=>by.get(norm(b))).filter(Boolean),m=mix(4);
  let v=tab||(duo||SKIN.includes(s.t)?'near':'mix');if(!m.length)v='near';else if(!n.length)v='mix';
  $('nearT').textContent=ok?'الأقرب لبشرتك (تقريبي)':'درجات قريبة';$('nearT').hidden=!n.length;$('mixT').hidden=!m.length;
  $('mixT').setAttribute('aria-pressed',v==='mix');$('nearT').setAttribute('aria-pressed',v==='near');$('nearBox').hidden=!n.length&&!m.length;
  $('near').replaceChildren(...(v==='near'?n.map(x=>swatch(x,true)):m.map(x=>{const b=el('button','nr mix');b.setAttribute('aria-label',`ضيف ${TN[x.t]} ${title(x)}`);b.append(dot(prep(x)),el('b','','+ '+TN[x.t]),el('span','',x.s||x.n?`${title(x)} · ${x.p}`:x.p));b.onclick=()=>addLive(x);return b})));
}
$('mixT').onclick=()=>{tab='mix';paintNear(shown())};$('nearT').onclick=()=>{tab='near';paintNear(shown())};
// إضافة على الوش والكاميرا شغالة
function addLive(s){add(s);sync();paint();$('add').hidden=true;try{history.replaceState(null,'','#/try/'+s.b)}catch{}}
const series=s=>all.filter(x=>x.p===s.p&&x.t===s.t).sort((a,b)=>a.n.localeCompare(b.n)||a.s.localeCompare(b.s));
function paint(){
  const s=shown(),N=$('now'),P=pieces();$('pname').textContent=s.p;$('duo').setAttribute('aria-pressed',!!duo);$('listN').textContent=P.length;
  const plus=el('button','plus','+ ضيف منتج');plus.onclick=openAdd;
  $('look').replaceChildren(plus,...P.map(x=>{const b=el('button','piece');b.append(dot(x),TN[x.t]);b.setAttribute('aria-pressed',x.t===act);b.onclick=()=>{act=x.t;duo=null;side=0;tab=null;sync();paint();try{history.replaceState(null,'','#/try/'+x.b)}catch{}};return b}));
  $('look').querySelector('[aria-pressed=true]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  N.className='now'+(duo?' two':'');N.replaceChildren();
  (duo?[look[act],duo]:[look[act]]).forEach((c,i)=>{const e=el(duo?'button':'div');e.append(el('strong','',title(c)),el('small','',duo?(i?'الشمال':'اليمين'):FN[c.f]));if(duo){e.setAttribute('aria-pressed',i===side);e.onclick=()=>{side=i;paint()}}N.append(e)});
  if(!duo){const f=first[act];if(f&&f.b!==s.b){const b=el('button','back0','ارجع لـ '+(f.n||'الأول'));b.onclick=()=>pick(f);N.append(b)}
    const x=el('button','back0','شيل');x.setAttribute('aria-label','شيل '+TN[act]+' من اللوك');x.onclick=()=>drop(act);N.append(x)}
  const R=$('pans');R.hidden=!s.pal;if(s.pal)R.replaceChildren(...s.pal.map((c,i)=>{const b=el('button');b.append(dot({c,f:s.f}));b.setAttribute('aria-label','لون '+(i+1));b.setAttribute('aria-pressed',c===s.c);b.onclick=()=>{const q=prep(by.get(norm(s.b)),c);if(duo&&side)duo=q;else look[act]=q;sync();paint()};return b}));
  const S=$('same');S.replaceChildren(...series(s).map(x=>swatch(x)));S.hidden=S.children.length<2;
  const on=S.querySelector('[aria-pressed=true]');if(on)S.scrollLeft+=on.getBoundingClientRect().left-S.getBoundingClientRect().left-S.clientWidth/2+26;
  paintNear(s);
}
$('duo').onclick=()=>{if(duo){if(side)look[act]=duo;duo=null;side=0}else{const s=look[act],L=series(s),o=L.length>1?L[(L.findIndex(x=>x.b===s.b)+1)%L.length]:by.get(norm(s.near[0]||''));if(!o)return;duo=prep(o);side=1}sync();paint()};
{const b=$('before'),set=v=>{if(face)face.bare=v;b.classList.toggle('on',v)};
 b.onpointerdown=e=>{try{b.setPointerCapture(e.pointerId)}catch{}set(true)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>set(false);b.oncontextmenu=e=>e.preventDefault();
 b.onkeydown=e=>{if(e.key===' '||e.key==='Enter')set(true)};b.onkeyup=b.onblur=()=>set(false)}
// القايمة: اللي البياع يجيبه من الرف
$('listBtn').onclick=()=>{$('listR').replaceChildren(...pieces().map(s=>{const d=el('div','row'),t=ttl(s);t.append(el('small','',`${TN[s.t]} · ${s.p}`),el('small','',`كود ${s.i}`));d.append(dot(s),t);return d}));$('list').hidden=false;$('listGo').focus()};
$('listGo').onclick=()=>$('list').hidden=true;
$('listNew').onclick=()=>{$('list').hidden=true;clearLook();location.hash='#/'};
// الكاميرا بتقف عند بداية اللوحة عشان الوش مايتغطاش
new ResizeObserver(([e])=>$('try').style.setProperty('--ph',e.target.offsetHeight+'px')).observe(document.querySelector('.panel'));
// لينك المعايرة ?cal : ثلاث شدات للون عشان نختار الأقرب للمنتج الحقيقي
if(new URLSearchParams(location.search).has('cal')){const g=el('div','cal');[1,2,3].forEach(n=>{const b=el('button','',n);b.setAttribute('aria-pressed',n===level);b.setAttribute('aria-label','شدة اللون '+n);b.onclick=()=>{level=n;sync();g.querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',i+1===n))};g.append(b)});$('before').after(g)}

/* البحث */
const fold=t=>String(t).toLowerCase().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
function rows(R,hit,go,max=40){
  R.replaceChildren(...hit.slice(0,max).map(s=>{const b=el('button','row'),t=ttl(s);t.append(el('small','',title(s)===s.p?TN[s.t]:`${TN[s.t]} · ${s.p}`));b.append(dot(prep(s)),t);b.onclick=()=>go(s);return b}));
  if(hit.length>max)R.append(el('p','none',`و${hit.length-max} كمان. اكتب كلمة زيادة عشان تضيّق البحث.`));
}
function lookup(q,R,go){
  const w=q.split(/\s+/),hit=all.filter(s=>{const t=fold(`${s.br} ${TN[s.t]} ${s.p} ${s.n} ${s.s} ${s.b} ${s.i}`);return w.every(x=>t.includes(x))});
  if(hit.length)return rows(R,hit,go);
  const k=/^\d{8,14}$/.test(q)&&skip.get(norm(q));R.replaceChildren(el('p','none',k?`${k}: مفيهوش لون يبان على الوش.`:'مفيش درجة بالاسم أو الرقم ده.'));
}
$('q').oninput=()=>{const q=fold($('q').value);q.length<2?$('results').replaceChildren():lookup(q,$('results'),s=>location.hash='#/try/'+s.b)};

/* ضيف منتج: فوق الكاميرا وهي شغالة */
let kind=null;
function openAdd(){kind=null;$('aq').value='';$('add').hidden=false;$('add').scrollTop=0;paintAdd();$('addX').focus()}
function paintAdd(){
  const q=fold($('aq').value),R=$('addR'),typing=q.length>1;$('chips').hidden=typing;
  $('chips').replaceChildren(...REST.map(t=>{const b=el('button','',TN[t]);b.setAttribute('aria-pressed',t===kind);b.onclick=()=>{kind=kind===t?null:t;paintAdd()};return b}));
  if(typing){$('addH').textContent='';return lookup(q,R,addLive)}
  if(!kind){$('addH').textContent='مقترح مع اللوك ده';return rows(R,mix(6),addLive)}
  const r=rank(kind),L=all.filter(s=>s.t===kind);$('addH').textContent=r?'الأنسب للوك الأول':'';rows(R,r?[...r,...L.filter(s=>!r.includes(s))]:L,addLive);
}
$('aq').oninput=paintAdd;$('addX').onclick=()=>$('add').hidden=true;$('addScan').onclick=()=>location.hash='#/scan';

/* التنقل */
function route(){
  const h=location.hash,t=h.match(/^#\/try\/(\d+)/),v=t?'try':h==='#/scan'?'scan':'home';
  stop();$('msg').hidden=true;['home','scan','try'].forEach(i=>$(i).hidden=i!==v);
  $('list').hidden=$('add').hidden=true;festive(v==='home');
  if(v==='home'){if(Date.now()-touched>6e5)clearLook();const P=pieces();$('lookBar').hidden=!P.length;$('lookDots').replaceChildren(...P.map(dot));$('lookN').textContent=P.length===1?'منتج واحد في اللوك':P.length===2?'منتجين في اللوك':`${P.length} منتجات في اللوك`}
  if(v==='scan')scan();
  if(t){const s=by.get(norm(t[1]));s?tryOn(s):found(t[1])}
}
$('goScan').onclick=()=>location.hash='#/scan';$('lookGo').onclick=()=>location.hash='#/try/'+look[act].b;$('lookNew').onclick=()=>{clearLook();route()};
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>location.hash=location.hash==='#/scan'&&act?'#/try/'+look[act].b:'#/');
addEventListener('hashchange',route);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(!$('home').hidden===false&&$('msg').hidden)route()});

/* بريق ذهبي خفيف في الصفحة الرئيسية بس */
let snowRun=0;
function festive(on){
  const c=$('snow'),me=++snowRun;if(!on||document.documentElement.dataset.theme!=='fest'||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const x=c.getContext('2d'),k=Math.min(2,devicePixelRatio||1),W=c.width=c.clientWidth*k,H=c.height=c.clientHeight*k;if(!W)return;
  const f=Array.from({length:46},()=>({x:Math.random()*W,y:Math.random()*H,r:(.6+Math.random()**3*2.6)*k,v:(.12+Math.random()*.4)*k,p:Math.random()*6.3,g:Math.random()<.6}));let last=0;
  const step=t=>{if(me!==snowRun||document.hidden)return;requestAnimationFrame(step);if(t-last<32)return;last=t;x.clearRect(0,0,W,H);for(const s of f){s.y+=s.v;s.x+=Math.sin(t/1700+s.p)*.25*k;if(s.y>H){s.y=-6;s.x=Math.random()*W}x.globalAlpha=(.35+.5*Math.abs(Math.sin(t/900+s.p)))*(1-s.y/H*.6);x.fillStyle=s.g?'#ffd99a':'#fff';x.beginPath();x.arc(s.x,s.y,s.r,0,6.3);x.fill()}};requestAnimationFrame(step);
}

(async()=>{
  try{all=await (await fetch('data/shades.json')).json()}catch{say('الصفحة ما حمّلتش','اتأكد من الإنترنت وجرّب تاني.','جرّب تاني',()=>location.reload());return}
  all.forEach(s=>by.set(norm(s.b),s));
  fetch('data/skip.json').then(r=>r.json()).then(o=>Object.entries(o).forEach(([b,n])=>skip.set(norm(b),n))).catch(()=>{});
  // كور الزينة بألوان أرواج حقيقية من الأصناف
  const R=all.filter(s=>s.t==='lips'),pickC=['#9f0005','#cd6161','#d38465','#832a29','#f4aac9'];pickC.forEach((c,i)=>{const e=el('i','ball ball'+i);e.style.setProperty('--c',R.find(s=>s.c===c)?.c||R[i*20].c);$('smear').append(e)});
  for(let i=0;i<13;i++){const e=el('i');e.style.setProperty('--d',-(i*.37%2.4)+'s');$('bulbs').append(e)}
  route();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  // نجهّز ملفات الوش والباركود في الخلفية عشان الشاشة تفتح أسرع
  setTimeout(()=>{loadFace().catch(()=>{});reader().catch(()=>{})},1200);
})();
if(new URLSearchParams(location.search).has('test'))window.__t={get lips(){return face},get look(){return look},get duo(){return duo},all:()=>all,add:b=>{add(by.get(norm(b)));sync();paint()},match:t=>match(t),mix:n=>mix(n),rank:t=>rank(t)};
