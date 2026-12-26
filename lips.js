// الوش + الشفايف: تتبّع بـ MediaPipe على الموبايل نفسه، ورسم اللون بـ WebGL.
const OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
const INN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
// شدة اللون: e0+e1*إضاءة البشرة = سطوع اللون في إضاءة المكان، sat = تشبّع، op = تغطية
export const LOOK={1:{e0:.26,e1:1.6,max:.95,sat:.96,op:.92},2:{e0:.24,e1:1.45,max:.88,sat:.9,op:.84},3:{e0:.22,e1:1.3,max:.8,sat:.84,op:.72}};
const FIN={matte:[.7,1.35,0],satin:[.8,1.5,.05],gloss:[.8,1.7,.2],clear:[1,3,.3]};
let lm=null,loading=null;
export function loadFace(){
  return loading??=(async()=>{
    const {FaceLandmarker}=await import('./lib/vision/vision_bundle.js');
    const base=new URL('lib/vision/',document.baseURI).href;
    lm=await FaceLandmarker.createFromOptions(
      {wasmLoaderPath:base+'vision_wasm_internal.js',wasmBinaryPath:base+'vision_wasm_internal.wasm'},
      {baseOptions:{modelAssetPath:base+'face_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numFaces:1});
    return lm;
  })().catch(e=>{loading=null;throw e});
}
const VS=`attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;
const FS=`precision highp float;varying vec2 v;uniform sampler2D uV,uM;uniform vec2 uS,uP,uD;uniform float uB,uL,uE,uDuo,uOn,uSat;uniform vec3 uW;
uniform vec3 cA,cB,fA,fB;uniform float oA,oB;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float mask(){float s=0.,w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i+j*j)*.35);s+=k*texture2D(uM,v+vec2(float(i),float(j))*uB/uS).r;w+=k;}return smoothstep(.12,.88,s/w);}
void main(){vec3 src=texture2D(uV,v).rgb;vec2 q=v*uS-uP;float side=uD.x*q.y-uD.y*q.x;
 float m=uOn*mask();vec3 col=src;
 if(m>.001){bool b=uDuo>.5&&side<0.;vec3 c=b?cB:cA,f=b?fB:fA;float o=b?oB:oA;
  vec3 l=lin(src);float d=dot(l,vec3(.2126,.7152,.0722))/uL;
  float t=min(pow(max(d,.02),f.x),f.y);
  vec3 k=lin(c);k=mix(vec3(dot(k,vec3(.2126,.7152,.0722))),k,uSat);vec3 p=k*uW*t*uE;vec3 r=lin(mix(src,pow(clamp(p,0.,1.),vec3(1./2.2)),m*o));
  r+=m*f.z*smoothstep(1.7,3.4,d)*vec3(.55);
  col=pow(clamp(r,0.,1.),vec3(1./2.2));}
 if(uDuo>.5&&uOn>.5){float e=abs(side)/max(length(uD),1.);col=mix(col,vec3(1.),.8*(1.-smoothstep(uS.x*.0008,uS.x*.0022,e))*(1.-smoothstep(.22,.34,length(q)/length(uD))));}
 gl_FragColor=vec4(col,1.);}`;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
export class Lips{
  constructor(canvas,video){
    this.c=canvas;this.v=video;
    const g=this.g=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});
    if(!g)throw new Error('webgl');
    this.m=document.createElement('canvas');this.mx=this.m.getContext('2d');
    this.s=document.createElement('canvas');this.sx=this.s.getContext('2d',{willReadFrequently:true});
    this.shade=[null,null];this.duo=false;this.bare=false;this.look=2;this.face=null;this.L=0;this.status='';this.ms=0;
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>this.init());
    this.init();
  }
  init(){
    const g=this.g,sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(x));return x};
    const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
    const a=g.getAttribLocation(p,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
    this.u=n=>g.getUniformLocation(p,n);const U=this.U={};for(const n of ['uV','uM','uS','uP','uD','uB','uL','uE','uDuo','uOn','cA','cB','fA','fB','oA','oB','uSat','uW'])U[n]=this.u(n);
    this.t=[0,1].map(i=>{const t=g.createTexture();g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);return t});
    g.uniform1i(U.uV,0);g.uniform1i(U.uM,1);
  }
  path(ids,W,H){const x=this.mx,P=ids.map(i=>[this.face[i].x*W,this.face[i].y*H]),n=P.length,mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    x.moveTo(...mid(P[n-1],P[0]));for(let i=0;i<n;i++)x.quadraticCurveTo(...P[i],...mid(P[i],P[(i+1)%n]));x.closePath();}
  // إضاءة الشفايف والوش من نسخة مصغرة
  light(){
    const W=this.s.width,H=this.s.height;this.sx.drawImage(this.v,0,0,W,H);const d=this.sx.getImageData(0,0,W,H).data;
    const at=(x,y)=>{const i=((Math.min(H-1,Math.max(0,y*H|0))*W)+Math.min(W-1,Math.max(0,x*W|0)))*4;return [d[i],d[i+1],d[i+2]].map(c=>(c/255)**2.2)};
    const Y=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],f=this.face;
    let s=0;for(let i=1;i<20;i++){if(i===10)continue;const a=f[OUT[i]],b=f[INN[i]];s+=Y(at((a.x+b.x)/2,(a.y+b.y)/2))}
    const lip=Math.max(.012,s/18*1.12);
    const sk=[50,280,151,205,425,199].map(i=>at(f[i].x,f[i].y)).reduce((q,c)=>q.map((v,k)=>v+c[k]/6),[0,0,0]),skin=Y(sk);
    // لون إضاءة المكان: نسبة ألوان البشرة مقابل بشرة في إضاءة محايدة، بتأثير مخفف
    const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),w=[cl((sk[0]/Math.max(sk[1],.004)/1.6)**.7,.85,1.25),1,cl((sk[2]/Math.max(sk[1],.004)/.66)**.7,.6,1.15)];
    this.W=this.W?this.W.map((v,k)=>v+(w[k]-v)*.1):w;
    this.L=this.L?this.L+(lip-this.L)*.2:lip;this.skin=this.skin?this.skin+(skin-this.skin)*.2:skin;
  }
  frame(now){
    const v=this.v,g=this.g,U=this.U;if(v.readyState<2||!v.videoWidth||g.isContextLost())return;
    const W=v.videoWidth,H=v.videoHeight;
    if(this.c.width!==W||this.c.height!==H){this.c.width=W;this.c.height=H;g.viewport(0,0,W,H);const k=640/Math.max(W,H);this.m.width=W*k|0;this.m.height=H*k|0;const j=192/Math.max(W,H);this.s.width=W*j|0;this.s.height=H*j|0;}
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.t[0]);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,v);
    if(lm){const t=performance.now();this.ts=Math.max((this.ts||0)+1,now);const r=lm.detectForVideo(v,this.ts);this.face=r.faceLandmarks?.[0]||null;this.ms=this.ms*.9+(performance.now()-t)*.1;}
    const f=this.face;let on=0;
    if(f&&!this.bare&&this.shade[0]){
      this.light();const x=this.mx,w=this.m.width,h=this.m.height;x.globalCompositeOperation='source-over';x.fillStyle='#000';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.beginPath();this.path(OUT,w,h);x.fill();x.fillStyle='#000';x.beginPath();this.path(INN,w,h);x.fill();
      g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.t[1]);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.m);
      const wide=Math.hypot((f[291].x-f[61].x)*W,(f[291].y-f[61].y)*H),c=[(f[13].x+f[14].x)/2*W,(f[13].y+f[14].y)/2*H];
      g.uniform2f(U.uP,...c);g.uniform2f(U.uD,(f[152].x-f[10].x)*W,(f[152].y-f[10].y)*H);g.uniform1f(U.uB,Math.max(.8,wide*.011));
      g.uniform1f(U.uL,this.L);const K=LOOK[this.look];g.uniform1f(U.uE,Math.min(K.max,K.e0+this.skin*K.e1));g.uniform1f(U.uSat,K.sat);g.uniform3f(U.uW,...this.W);
      const two=this.duo&&this.shade[1];[['A',this.shade[0]],['B',two||this.shade[0]]].forEach(([k,s])=>{g.uniform3f(U['c'+k],...rgb(s.c));g.uniform3f(U['f'+k],...FIN[s.f]);g.uniform1f(U['o'+k],s.f==='clear'?0:s.o*K.op)});
      g.uniform1f(U.uDuo,two?1:0);on=1;
    }
    g.uniform2f(U.uS,W,H);g.uniform1f(U.uOn,on);if(!on)g.uniform1f(U.uDuo,0);
    g.drawArrays(g.TRIANGLES,0,3);
    this.status=!lm?'load':!f?'noface':Math.hypot((f[291].x-f[61].x)*W,(f[291].y-f[61].y)*H)<W*.07?'far':this.skin&&this.skin<.045?'dark':'ok';
  }
}
