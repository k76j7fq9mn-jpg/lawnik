// الوش: تتبّع بـ MediaPipe على الموبايل نفسه، وكل طبقات المكياج بـ WebGL. مفيش صورة بتتحفظ أو بتتبعت.
const LIP_O=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
const LIP_I=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
// كل عين: من الركن الخارجي للداخلي
const EYE=[
 {up:[33,246,161,160,159,158,157,173,133],lo:[33,7,163,144,145,153,154,155,133],c1:[130,247,30,29,27,28,56,190,243],c2:[226,113,225,224,223,222,221,189,244],u1:[130,25,110,24,23,22,26,112,243],u2:[226,31,228,229,230,231,232,233,244],brow:[70,63,105,66,107,55,65,52,53,46],iris:468,ch:[205,50,116,132,207,103,118]},
 {up:[263,466,388,387,386,385,384,398,362],lo:[263,249,390,373,374,380,381,382,362],c1:[359,467,260,259,257,258,286,414,463],c2:[446,342,445,444,443,442,441,413,464],u1:[359,255,339,254,253,252,256,341,463],u2:[446,261,448,449,450,451,452,453,464],brow:[300,293,334,296,336,285,295,282,283,276],iris:473,ch:[425,280,345,361,427,332,347]}];
const SKIN=[50,280,151,205,425,199];
// شدة اللون: سطوع اللون = e0+e1*إضاءة البشرة
export const LOOK={1:{e0:.26,e1:1.6,max:.95,sat:.96,op:.92},2:{e0:.24,e1:1.45,max:.88,sat:.9,op:.84},3:{e0:.22,e1:1.3,max:.8,sat:.84,op:.72}};
const FL={matte:[.7,1.35,0],satin:[.8,1.5,.05],gloss:[.8,1.7,.2],shimmer:[.8,1.7,.12],clear:[1,3,.3]};
// ترتيب الطبقات = ترتيب وضع المكياج: [الاسم, مكان القناع]
const LAY=[['foundation','m3.b'],['powder','m3.b'],['concealer','m1.b'],['bronzer','m2.g'],['blush','m2.r'],['highlight','m2.b'],['crease','m3.g'],['shadow','m3.r'],['brow','m1.r'],['eyeliner','m0.b'],['mascara','m1.g'],['lipliner','m0.g'],['lips','m0.r']];
let lm=null,loading=null;
export function loadFace(){
  return loading??=(async()=>{
    const {FaceLandmarker}=await import('./lib/vision/vision_bundle.js');
    const base=new URL('lib/vision/',document.baseURI).href;
    return lm=await FaceLandmarker.createFromOptions(
      {wasmLoaderPath:base+'vision_wasm_internal.js',wasmBinaryPath:base+'vision_wasm_internal.wasm'},
      {baseOptions:{modelAssetPath:base+'face_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numFaces:1});
  })().catch(e=>{loading=null;throw e});
}
const VS=`attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;
const N=LAY.length;
const FS=`precision highp float;varying vec2 v;uniform sampler2D uV,uM0,uM1,uM2,uM3;uniform vec2 uS,uP,uD;uniform vec4 uBox,uT;
uniform float uL,uK,uE,uEf,uSat,uDuo,uOn;uniform vec3 uW;uniform vec3 uA[${N}],uB[${N}];uniform vec4 uF[${N}],uG[${N}];uniform vec2 uO[${N}];
const vec3 LW=vec3(.2126,.7152,.0722);
vec3 lin(vec3 c){return pow(c,vec3(2.2));}vec3 gam(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 bl(sampler2D s,vec2 u,float r){vec3 a=texture2D(s,u).rgb*.2;
 a+=(texture2D(s,u+vec2(r,0.)).rgb+texture2D(s,u-vec2(r,0.)).rgb+texture2D(s,u+vec2(0.,r)).rgb+texture2D(s,u-vec2(0.,r)).rgb)*.12;
 r*=.7071;a+=(texture2D(s,u+vec2(r,r)).rgb+texture2D(s,u+vec2(-r,r)).rgb+texture2D(s,u+vec2(r,-r)).rgb+texture2D(s,u-vec2(r,r)).rgb)*.08;return a;}
// f = أس التفاصيل, السقف, اللمعة, 1=شفايف
vec3 lay(vec3 col,float m,vec3 c,vec4 f,float o,float e){float a=m*o;vec3 l=lin(col);float d=dot(l,LW)/(f.w>.5?uL:uK);
 float t=min(pow(max(d,.02),f.x),f.y);vec3 k=lin(c);k=mix(vec3(dot(k,LW)),k,uSat);
 vec3 r=mix(col,gam(k*uW*t*e),a);if(f.z>0.){float g=f.w>.5?smoothstep(1.7,3.4,d):smoothstep(.75,1.7,d);r=gam(lin(r)+m*f.z*g*(f.w>.5?vec3(.55):mix(vec3(.6),k*1.4,.6)));}return r;}
void main(){vec3 col=texture2D(uV,v).rgb;vec2 q=v*uS-uP;float side=uD.x*q.y-uD.y*q.x;bool b=uDuo>.5&&side<0.;
 vec2 u=(v-uBox.xy)/uBox.zw;
 if(uOn>.5&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec3 m0=vec3(0.),m1=m0,m2=m0,m3=m0;
  if(uT.x>.5)m0=smoothstep(.1,.9,bl(uM0,u,.0045));if(uT.y>.5)m1=bl(uM1,u,.002);if(uT.z>.5)m2=bl(uM2,u,.01);if(uT.w>.5)m3=bl(uM3,u,.014);
${LAY.map(([n,m],i)=>`  {float o=b?uO[${i}].y:uO[${i}].x;if(o>0.&&${m}>.004)col=lay(col,${m},b?uB[${i}]:uA[${i}],b?uG[${i}]:uF[${i}],o,${n==='foundation'||n==='powder'||n==='concealer'?'uEf':'uE'});}`).join('\n')}
 }
 if(uDuo>.5&&uOn>.5){float e=abs(side)/max(length(uD),1.);col=mix(col,vec3(1.),.8*(1.-smoothstep(uS.x*.0008,uS.x*.0022,e))*(1.-smoothstep(.62,.75,length(q)/length(uD))));}
 gl_FragColor=vec4(col,1.);}`;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
// تشبّع اللون لكل نوع: الخدود محتاجة أدفا عشان ماتطلعش رمادي على البشرة
const sat=(h,s)=>{const c=rgb(h).map(v=>v**2.2),y=.2126*c[0]+.7152*c[1]+.0722*c[2];return c.map(v=>Math.min(1,Math.max(0,y+(v-y)*s))**(1/2.2))};
const TS={blush:1.35,bronzer:1.3,foundation:1.2,powder:1.15,concealer:1.2,highlight:1.1},TO={blush:.85,bronzer:.85,foundation:.62,powder:.6,concealer:.7};
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],Y=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],cl=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wing=s=>/dipliner|midnight|ultra thin|gel eyeliner|graphic|duo eyeliner/i.test(s.p);
export class Face{
  constructor(canvas,video){
    this.c=canvas;this.v=video;const g=this.g=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!g)throw new Error('webgl');
    this.m=[640,640,256,256].map(n=>{const c=document.createElement('canvas');c.width=c.height=n;return c});this.x=this.m.map(c=>c.getContext('2d'));
    this.s=document.createElement('canvas');this.s.width=this.s.height=192;this.sx=this.s.getContext('2d',{willReadFrequently:true});
    this.items={};this.duo=null;this.bare=false;this.level=2;this.status='';this.ms=0;this.reset();
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',()=>this.init());this.init();
  }
  reset(){this.face=null;this.L=this.K=0;this.W=null;this.R=null;this.Rn=0;this.Es=0}
  init(){
    const g=this.g,sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(x));return x};
    const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS)&&!g.isContextLost())throw new Error(g.getProgramInfoLog(p));g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(p,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
    const U=this.U={};for(const n of ['uV','uM0','uM1','uM2','uM3','uS','uP','uD','uBox','uT','uL','uK','uE','uEf','uSat','uDuo','uOn','uW','uA','uB','uF','uG','uO'])U[n]=g.getUniformLocation(p,n);
    this.t=[0,1,2,3,4].map(i=>{const t=g.createTexture();g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);if(i)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));return t});
    ['uV','uM0','uM1','uM2','uM3'].forEach((n,i)=>g.uniform1i(U[n],i));
  }
  // مربع حوالين الوش: الأقنعة بترسم جواه عشان تفضل حادة حتى لو الوش بعيد
  box(W,H){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const i of OVAL){const p=this.face[i];a=Math.min(a,p.x*W);c=Math.max(c,p.x*W);b=Math.min(b,p.y*H);d=Math.max(d,p.y*H)}const m=.1*(d-b);this.b=[a-m,b-m,c-a+2*m,d-b+2*m];this.fw=c-a}
  light(){
    const n=192,b=this.b,f=this.face,W=this.v.videoWidth,H=this.v.videoHeight;this.sx.fillStyle='#777';this.sx.fillRect(0,0,n,n);this.sx.drawImage(this.v,b[0],b[1],b[2],b[3],0,0,n,n);const d=this.sx.getImageData(0,0,n,n).data;
    const at=(x,y)=>{const i=(cl((y*H-b[1])/b[3]*n|0,0,n-1)*n+cl((x*W-b[0])/b[2]*n|0,0,n-1))*4;return [d[i],d[i+1],d[i+2]].map(c=>(c/255)**2.2)};
    let s=0;for(let i=1;i<20;i++){if(i===10)continue;const p=f[LIP_O[i]],q=f[LIP_I[i]];s+=Y(at((p.x+q.x)/2,(p.y+q.y)/2))}const lip=Math.max(.012,s/18*1.12);
    const sk=SKIN.map(i=>at(f[i].x,f[i].y)).reduce((q,c)=>q.map((v,k)=>v+c[k]/6),[0,0,0]),kY=Math.max(.006,Y(sk));
    const w=[cl((sk[0]/Math.max(sk[1],.004)/1.6)**.7,.85,1.25),1,cl((sk[2]/Math.max(sk[1],.004)/.66)**.7,.6,1.15)],e=(o,v,k)=>o?o+(v-o)*k:v;
    this.L=e(this.L,lip,.2);this.K=e(this.K,kY,.2);this.W=this.W?this.W.map((v,k)=>v+(w[k]-v)*.1):w;
    // بياض العين = مرجع أبيض تقريبي نقدّر منه لون البشرة الحقيقي
    const wh=[];for(const E of EYE){const c=f[E.iris];if(!c)continue;const o=Math.hypot(f[E.lo[4]].x-f[E.up[4]].x,(f[E.lo[4]].y-f[E.up[4]].y)*H/W)/Math.hypot(f[E.up[0]].x-f[E.up[8]].x,(f[E.up[0]].y-f[E.up[8]].y)*H/W);if(o<.2)continue;for(const k of [E.up[0],E.up[8]])for(const t of [.52,.62])wh.push(at(c.x+(f[k].x-c.x)*t,c.y+(f[k].y-c.y)*t))}
    if(wh.length>3){wh.sort((p,q)=>Y(q)-Y(p));const t=wh.slice(0,3).reduce((q,c)=>q.map((v,k)=>v+c[k]/3),[0,0,0]);if(Y(t)>kY*.8){const r=sk.map((v,k)=>cl(v/Math.max(t[k],.01)*[.72,.68,.64][k],.02,.85));this.R=this.R?this.R.map((v,k)=>v+(r[k]-v)*.06):r;this.Rn++;this.Es=e(this.Es,cl(Y(t)/.68,.12,1),.08)}}
  }
  tone(){return this.R&&this.Rn>20?this.R:null}
  masks(on){
    const f=this.face,W=this.v.videoWidth,H=this.v.videoHeight,b=this.b,use=[0,0,0,0];
    const P=(i,n)=>[(f[i].x*W-b[0])/b[2]*n,(f[i].y*H-b[1])/b[3]*n],md=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
    const loop=(x,p)=>{const n=p.length;x.beginPath();x.moveTo(...md(p[n-1],p[0]));p.forEach((a,i)=>x.quadraticCurveTo(...a,...md(a,p[(i+1)%n])));x.closePath()};
    const poly=(x,p)=>{x.beginPath();p.forEach((a,i)=>i?x.lineTo(...a):x.moveTo(...a));x.closePath()};
    const start=i=>{const x=this.x[i];if(!use[i]){use[i]=1;x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle='#000';x.fillRect(0,0,x.canvas.width,x.canvas.width)}x.globalCompositeOperation='lighter';x.globalAlpha=1;return x};
    const cut=(x,c)=>{x.globalAlpha=1;x.globalCompositeOperation='multiply';x.fillStyle=c;x.fill();x.globalCompositeOperation='lighter'};
    // بقعة ناعمة بيضاوي
    const spot=(x,c,p,ang,r,sq,a)=>{x.save();x.translate(...p);x.rotate(ang);x.scale(1,sq);const g=x.createRadialGradient(0,0,0,0,0,r),k=v=>`rgba(${c},${v*a})`;g.addColorStop(0,k(1));g.addColorStop(.35,k(.82));g.addColorStop(.7,k(.28));g.addColorStop(1,k(0));x.fillStyle=g;x.fillRect(-r,-r,2*r,2*r);x.restore()};
    if(on.lips||on.lipliner){const x=start(0),n=640,o=LIP_O.map(i=>P(i,n)),q=LIP_I.map(i=>P(i,n));
      if(on.lips){loop(x,o);x.fillStyle='#f00';x.fill();loop(x,q);cut(x,'#0ff')}
      if(on.lipliner){loop(x,o);x.strokeStyle='#0f0';x.lineWidth=Math.hypot(o[0][0]-o[10][0],o[0][1]-o[10][1])*(on.lips?.05:.065);x.lineJoin='round';x.stroke();loop(x,q);cut(x,'#f0f')}}
    if(on.foundation||on.powder){const x=start(3),n=256;loop(x,OVAL.map(i=>P(i,n)));x.fillStyle='#00f';x.fill();loop(x,LIP_O.map(i=>P(i,n)));cut(x,'#ff0');for(const E of EYE){loop(x,E.brow.map(i=>P(i,n)));cut(x,'#ff8')}}
    for(const E of EYE){
      const ax=n=>{const o=P(E.up[0],n),i=P(E.up[8],n),w=Math.hypot(o[0]-i[0],o[1]-i[1]);const out=[(o[0]-i[0])/w,(o[1]-i[1])/w],t=P(10,n),c=P(152,n),h=Math.hypot(t[0]-c[0],t[1]-c[1]);return {w,out,up:[(t[0]-c[0])/h,(t[1]-c[1])/h]}};
      const add=(p,A,o,u)=>[p[0]+(A.out[0]*o+A.up[0]*u)*A.w,p[1]+(A.out[1]*o+A.up[1]*u)*A.w];
      const hole=(x,n)=>poly(x,[...E.up,...E.lo.slice(1,8).reverse()].map(i=>P(i,n)));
      if(on.shadow){const x=start(3),n=256,A=ax(n),up=E.up.map(i=>P(i,n)),c1=E.c1.map(i=>P(i,n)),c2=E.c2.map(i=>P(i,n)),top=c1.map((p,i)=>mix(p,c2[i],.3)),far=c1.map((p,i)=>mix(p,c2[i],i<5?.85:.6));
        poly(x,[...up,...top.slice().reverse()]);x.fillStyle='#f00';x.fill();
        poly(x,[add(up[0],A,.1,.06),...c1,...far.slice().reverse(),add(far[0],A,.04,0)]);x.fillStyle='rgba(0,255,0,.75)';x.fill()}
      if(use[3]){hole(this.x[3],256);cut(this.x[3],'#000')}
      if(on.eyeliner){const x=start(0),n=640,A=ax(n),up=E.up.map(i=>P(i,n)),wg=wing(on.eyeliner),th=i=>wg?.03+.085*(1-i/8):.04+.03*(1-i/8);
        const t=up.map((p,i)=>add(p,A,0,th(i)));
        const pts=wg?[...up,...t.slice(1).reverse(),add(up[0],A,.27,.2)]:[...up,...t.slice().reverse()];poly(x,pts);x.fillStyle='#00f';x.fill();
        if(!wg){x.strokeStyle='rgba(0,0,255,.7)';x.lineWidth=A.w*.035;x.lineCap='round';x.beginPath();E.lo.slice(0,7).map(i=>add(P(i,n),A,0,-.015)).forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke()}
        hole(x,n);cut(x,'#ff0')}
      if(on.brow){const x=start(1);loop(x,E.brow.map(i=>P(i,640)));x.shadowColor=x.fillStyle='#f00';x.shadowBlur=9;x.globalAlpha=.7;x.fill();x.shadowBlur=0}
      if(on.concealer){const x=start(1),n=640,a=E.u1.map(i=>P(i,n)),c=E.u2.map(i=>P(i,n));loop(x,[...a.slice(1),...c.slice(1).reverse()]);x.shadowColor=x.fillStyle='#00f';x.shadowBlur=22;x.globalAlpha=.6;x.fill();x.shadowBlur=0}
      if(on.mascara){const x=start(1),n=640,A=ax(n),up=E.up.map(i=>P(i,n));x.lineCap='round';x.strokeStyle='#0f0';x.lineWidth=A.w*.045;x.globalAlpha=.9;x.beginPath();up.slice(0,8).forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke();
        x.globalAlpha=1;for(let k=0;k<17;k++){const s=k/16*7,i=s|0,p=mix(up[i],up[Math.min(8,i+1)],s-i),e=1-s/8,ln=.15+.12*e,o=(e-.4)*.24;x.lineWidth=A.w*.015;x.beginPath();x.moveTo(...p);x.quadraticCurveTo(...add(p,A,o*.35,ln*.35),...add(p,A,o*1.5,ln));x.stroke()}}
      const F=this.fw/b[2]*256,C=E.ch.map(i=>P(i,256)),an=Math.atan2(C[2][1]-C[0][1],C[2][0]-C[0][0]);
      if(on.blush)spot(start(2),'255,0,0',mix(C[1],C[2],.18),an,F*.24,.68,1);
      if(on.bronzer){const x=start(2),j=Math.atan2(C[4][1]-C[3][1],C[4][0]-C[3][0]);spot(x,'0,255,0',mix(C[3],C[4],.42),j,F*.25,.36,1);spot(x,'0,255,0',C[5],0,F*.17,.7,.6)}
      if(on.highlight)spot(start(2),'0,0,255',mix(C[6],C[2],.55),an,F*.15,.4,1);
    }
    if(on.highlight){const x=start(2),n=256,F=this.fw/b[2]*n,a=P(168,n),c=P(4,n);spot(x,'0,0,255',mix(a,c,.5),Math.atan2(c[1]-a[1],c[0]-a[0]),Math.hypot(c[0]-a[0],c[1]-a[1])*.62,.16,.8);spot(x,'0,0,255',P(0,n).map((v,i)=>i?v-F*.012:v),0,F*.05,.5,.7)}
    const g=this.g;use.forEach((u,i)=>{if(!u)return;g.activeTexture(g.TEXTURE1+i);g.bindTexture(g.TEXTURE_2D,this.t[i+1]);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.m[i])});g.uniform4f(this.U.uT,...use);
  }
  frame(now){
    const v=this.v,g=this.g,U=this.U;if(v.readyState<2||!v.videoWidth||g.isContextLost())return;const W=v.videoWidth,H=v.videoHeight;
    if(this.c.width!==W||this.c.height!==H){this.c.width=W;this.c.height=H;g.viewport(0,0,W,H)}
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.t[0]);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,v);
    if(lm){const t=performance.now();this.ts=Math.max((this.ts||0)+1,now);const r=lm.detectForVideo(v,this.ts);this.face=r.faceLandmarks?.[0]||null;this.ms=this.ms*.9+(performance.now()-t)*.1}
    const f=this.face,it=this.items;let on=0;
    if(f){this.box(W,H);this.light()}
    if(f&&!this.bare&&Object.keys(it).length){
      this.masks(it);const K=LOOK[this.level],E=Math.min(K.max,K.e0+this.K*K.e1),D=this.duo,A=[],B=[],F=[],G=[],O=[];
      const get=(s,n)=>{if(!s)return [[0,0,0],[1,1,0,0],0];let c=s.c,o=s.o*K.op,fi=[...FL[s.f]],t=s.t;
        if(n==='crease'){c=s.c2||s.c;o*=s.c2?.9:.6}
        if(t==='lips'){fi.push(1);if(s.f==='clear')o=0}else{fi.push(0);if(t==='blush'||t==='bronzer')fi[0]=.95;if(t==='foundation'||t==='powder'||t==='concealer')fi=[.92,1.9,0,0];if(t==='lipliner')fi=[.7,1.3,0,1];if(t==='eyeliner'||t==='mascara')fi=[.35,1.1,0,0];if(t==='brow')fi=[.9,1.3,0,0];if(t==='highlight'){fi=[1,2,.34,0];o*=.45}}
        return [sat(c,TS[t]||K.sat),fi,t==='eyeliner'||t==='mascara'?s.o:o*(TO[t]||1)]};
      for(const [n] of LAY){const k=n==='crease'?'shadow':n,a=get(it[k],n),b=D&&D.t===k?get(D,n):a;A.push(...a[0]);F.push(...a[1]);B.push(...b[0]);G.push(...b[1]);O.push(a[2],b[2])}
      g.uniform3fv(U.uA,A);g.uniform3fv(U.uB,B);g.uniform4fv(U.uF,F);g.uniform4fv(U.uG,G);g.uniform2fv(U.uO,O);
      g.uniform4f(U.uBox,this.b[0]/W,this.b[1]/H,this.b[2]/W,this.b[3]/H);g.uniform1f(U.uL,this.L);g.uniform1f(U.uK,this.K);g.uniform1f(U.uE,E);g.uniform1f(U.uEf,this.Es?(E+Math.max(this.Es,E*.7))/2:E);g.uniform1f(U.uSat,1);g.uniform3f(U.uW,...this.W);
      const lipT=D&&(D.t==='lips'||D.t==='lipliner'),c=lipT?[(f[13].x+f[14].x)/2,(f[13].y+f[14].y)/2]:[f[168].x,f[168].y];g.uniform2f(U.uP,c[0]*W,c[1]*H);g.uniform2f(U.uD,(f[152].x-f[10].x)*W,(f[152].y-f[10].y)*H);g.uniform1f(U.uDuo,D?1:0);on=1;
    }
    g.uniform2f(U.uS,W,H);g.uniform1f(U.uOn,on);g.drawArrays(g.TRIANGLES,0,3);
    this.status=!lm?'load':!f?'noface':this.fw<W*.22?'far':this.K&&this.K<.045?'dark':'ok';
  }
}
