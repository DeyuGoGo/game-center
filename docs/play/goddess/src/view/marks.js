// 貼在地上的記號：腳下的陰影、選取圈、招式範圍、點地板的回饋。形狀都在著色器裡畫，放多大都清楚。
// 分兩層：平常的在下面；敵人要砸下來的紅圈在上面，外框還會在所有特效之後再描一次，自己人的特效蓋不住它。擋住紅圈的樹和石頭會淡掉（screen.js）。
import * as THREE from '../../vendor/three.module.min.js';
import { Herd } from './herd.js';
import { SLOPE_GL, layOn, surface } from './land.js';
import { material } from './light.js';
import { ORDER } from './stage.js';

const MAX = 420, OVER = 170;
// 敵人的範圍裡面畫什麼：0 筆刷、1 一圈圈往外的聲波、2 鐘面刻度與指針、3 粗繩、4 爪痕
export const MOTIF = { rooster: 1, frogking: 1, goose: 1, clock: 2, beetle: 3, tiger: 4, boar: 4 };
export const MARK = { shade: 0, ring: 1, disc: 2, cone: 3, lane: 4, click: 5, donut: 6, wave: 7 };
export const HIT = 1.3; // 進度給這個數字：剛打中，整片亮一下；再加 0～1：亮完以後從中間往外被衝散
// aSize：半寬、半長、種類（十位數是要不要沿著斜坡貼、百位數是裡面畫什麼）、進度（0～1，倒數用）
// 沿著斜坡貼的：先鋪一塊大一點的板子（多 SPARE），每個像素再算自己落在地上哪裡
const SPARE = '1.9', LIFT = '.8'; // LIFT：描在特效上面的外框，前後順序往鏡頭靠多少
const VERTEX = `uniform float uTop; in vec4 aAt, aSize, aTint; out vec2 vQ; out vec3 vP; flat out vec4 vTint, vSize, vAt; flat out vec2 vHalf, vDeep; flat out float vSloped, vMotif; void main(){ float kind=mod(aSize.z,10.); vSloped=mod(floor(aSize.z/10.),10.); vMotif=floor(aSize.z/100.); vHalf=kind>2.5&&kind<3.5||kind>5.5?aSize.xx:aSize.xy; vec2 q=position.xz*(vHalf*1.12+vSloped*${SPARE}); float c=cos(aAt.w),s=sin(aAt.w); vec3 w=aAt.xyz+vec3(q.x*c-q.y*s,0.,q.x*s+q.y*c); vQ=q/vHalf; vP=w; vAt=vec4(aAt.xz,c,s); vTint=aTint; vSize=vec4(aSize.xy,kind,aSize.w); vDeep=vec2(projectionMatrix[2][2],projectionMatrix[3][2]); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z+=uTop*${LIFT}*uStep*gl_Position.w; }`;
const FRAGMENT = `in vec2 vQ; in vec3 vP; flat in vec4 vTint, vSize, vAt; flat in vec2 vHalf, vDeep; flat in float vSloped, vMotif; uniform float uTop; vec2 Q; vec3 P; ${SLOPE_GL} float band(float d,float w,float px){ return smoothstep(w+px,w-px,abs(d)); }
const vec3 INK=vec3(1.20,.010,.042); // 危險的紅：偏深紅，跟自己人的火（橘、金）分得開
vec4 over(vec4 a, vec4 b){ return a+b*(1.-a.a); }
// 沿著邊走的紋路，繞一圈回到起點要接得起來。r：走到哪、一圈多長、離接縫多近
float lap(vec3 r, float a, float b){ float n=noise(vec2(r.x*a,b)); return r.z>0.?mix(n,noise(vec2((r.x+r.y)*a,b)),r.z):n; }
// 範圍裡面的花樣。far：離起點多遠，r：沿著邊走多遠（同上），q：-1～1 的位置，h：半寬（直條用）
float motif(float far, vec3 r, vec2 q, float w, float h, bool lane){
  if(vMotif<.5){ float s=lane?far*.62-uTime*1.7+abs(q.y)*h*.5:(P.x+P.z)*.46-uTime*.55; return smoothstep(.56,.74,abs(fract(s)-.5)*2.+(noise(P.xz*vec2(2.1,2.1))-.5)*.62); } // 直條：一格格往前的箭頭；其他：斜斜的刷痕
  if(vMotif<1.5) return smoothstep(.25,.95,sin(far*2.5-uTime*7.+(lap(r,.5,1.)-.5)*1.4))*(.75+.25*lap(r,.7,far*.4))*smoothstep(.5,2.,far); // 圈是完整的，只有濃淡和一點點歪
  if(vMotif<2.5){ if(lane){ float tip=clamp((far-w*2.+1.7)/1.5,0.,1.), body=step(far,w*2.-1.7)*smoothstep(.17,.11,abs(q.y*h)), head=step(w*2.-1.7,far)*smoothstep(.04,-.04,abs(q.y*h)-(1.-tip)*h*.62); return max(body,head)*1.4; }
    float a=r.x/r.y*12., n=abs(fract(a+.5)-.5)*w*.5236, m=abs(fract(a*5.+.5)-.5)*w*.1047; return max(smoothstep(.20,.13,n)*smoothstep(w-1.95,w-1.85,far),smoothstep(.07,.03,m)*smoothstep(w-1.2,w-1.1,far))*smoothstep(w-.42,w-.52,far)*1.5; }
  if(vMotif<3.5){ float side=lane?h-abs(q.y*h):w-far, twist=fract(r.x*(lane?.95:floor(.95*r.y+.5)/r.y)+side*1.1*(q.y>0.?1.:-1.)); return smoothstep(.95,.85,side)*smoothstep(.22,.32,side)*(.35+.9*smoothstep(.30,.5,abs(twist-.5)*1.4)); }
  vec2 c=mat2(.77,.64,-.64,.77)*q; float g=0.; for(int i=-1;i<2;i++){ float y=c.y-float(i)*.40+c.x*c.x*.16*float(i)-.06, t=(1.-c.x*c.x*1.5)*.085; g=max(g,smoothstep(.03,-.02,abs(y)-t+noise(P.xz*5.)*.03)); } return g*1.3;
}
// 敵人要砸下來的範圍。全場只有它會把地面壓得很暗，其他特效都是亮的，自己人的火再多也分得開：
// 裡面是快要發黑的深紅，斜斜的刷痕往外走；邊緣一筆亮紅，有粗有細；最外面再壓一道黑，放在哪種地面上都看得到
vec4 paint(float d, float grow, float p, float far, float run, vec2 q, float w, float h, bool lane){
  vec3 r=vec3(run,6.2832*w,lane?0.:smoothstep(.12,.0,run/(6.2832*w)+.5)); float e=d+(noise(P.xz*1.5)-.5)*.18+(noise(P.xz*4.4+5.)-.5)*.10, inn=smoothstep(.05,-.05,e), hit=step(1.01,p);
  float thick=.15+.22*lap(r,.45,3.), rim=smoothstep(.05,-.04,e)*smoothstep(-thick-.12,-thick,e)*smoothstep(.10,.44,lap(r,.62,e*6.5+11.)+.52*smoothstep(-.22,-.02,e)), core=rim*smoothstep(-.17,-.05,e);
  vec3 edge=mix(INK,vec3(1.80,.30,.26),core*.5); if(uTop>0.) return vec4(edge,1.)*rim*.92; // 描在特效上面的那一次只要外框
  float t=clamp(p-1.3,0.,1.), left=1.; if(hit>0.){ left=smoothstep(t*1.5-.35,t*1.5-.12,(noise(P.xz*1.2+3.)*.6+noise(P.xz*3.6)*.4)*.55+grow*.75); inn*=left; } // 打中以後：從中間往外、一塊一塊被衝散
  float ray=hit*smoothstep(.34,.80,lap(r,1.2,far*.24-t*2.4))*smoothstep(.0,1.6,far); grow+=(noise(P.xz*2.3+9.)-.5)*.42/w;
  float full=step(grow,p), front=smoothstep(p-.15,p,grow)*full, art=inn*motif(far,r,q,w,h,lane)*(1.-hit), red=inn*clamp(.10+.16*full+.36*front+.36*art+(.30+.40*ray)*hit,0.,1.);
  vec4 o=vec4(.026,.0,.003,1.)*inn*(.60+.12*full); o=over(vec4(mix(mix(vec3(.34,.0,.004),INK,clamp(front*.55+art*.5+hit,0.,1.)),vec3(1.7,.20,.15),ray*.6),1.)*red,o);
  o=over(vec4(edge,1.)*rim,o); float dark=smoothstep(.13,.03,e)*smoothstep(-.03,.03,e)*.55; return o+vec4(.006,.0,.002,1.)*dark*(1.-o.a); }
// 往外推的震波：最前面一條亮線，後面拖著一段深紅。hole：從離中心多遠開始；vMotif：只推一個扇形時，左右各張開幾個百分之一弧度（0 是一整圈）
vec4 wave(float r, float w, float hole, float p){ float run=atan(Q.y,Q.x)*w; vec3 q=vec3(run,6.2832*w,smoothstep(.12,.0,run/(6.2832*w)+.5)); float d=r*w-mix(hole,w,p)+(lap(q,.45,uTime*2.)-.5)*.13, left=1.-p*p*p, core=smoothstep(.17,.06,abs(d)), tail=smoothstep(-2.8,-.05,d)*step(d,0.)*(.30+.70*lap(q,1.5,d*.4)); if(vMotif>.5) left*=smoothstep(-.05,.25,(vMotif*.01-abs(atan(Q.y,Q.x)))*r*w);
  if(uTop>0.) return vec4(1.90,.58,.46,1.)*core*left*.85; float a=max(core,tail*.62)*left; return vec4(mix(INK*.9,vec3(1.90,.58,.46),core)*a,a*.95); }
void main(){ /*DEPTH*/ Q=vQ; P=vP; if(vSloped>.5){ P=onSlope(vP); vec2 g=P.xz-vAt.xy; Q=vec2(g.x*vAt.z+g.y*vAt.w,g.y*vAt.z-g.x*vAt.w)/vHalf; } if(uClip>.5) discard; float r=length(Q), k=vSize.z, p=vSize.w, px=fwidth(r)*1.2, a=0., glow=.6; vec3 c=vTint.rgb;
  if(k<.5){ a=smoothstep(1.,mix(.30,.12,p),r); a=mix(a,a*a,p); glow=0.; } // 影子：樹和石頭的邊緣很柔；人腳下的（進度填 0）紮實一點，才看得出踩在地上
  else if(k<1.5){ float t=atan(Q.y,Q.x)+uTime*.5, me=1.-p, thin=band(r-.93,.012+.016*me,px); a=thin*(.5+.4*me)+band(r-.93,.042+.022*me,px)*smoothstep(.05,.4,cos(t*4.)); c=mix(c,vec3(.86,.95,1.),thin*.55*p); glow=.22; float dark=band(r-.93,.085,px*2.)*.62*step(.5,me); if(dark>a){ c=mix(vec3(.01,.01,.03),c,a/dark); a=dark; glow=0.; } } // 細細一圈，四段加粗，慢慢轉；中間一條淡藍白線，跟敵人的紅圈分得開。自己的（進度填 0）整圈加粗、不混白，外面再壓一條深色
  else if(k>4.5&&k<5.5){ float e=1.-p; a=band(r-mix(.95,.18,p),.09*e+.01,px)*e+smoothstep(.22,.0,r)*e; }
  else if(k>6.5){ vec4 o=wave(r,vSize.x,vSize.y,p)*vTint.a; if(o.a<.004) discard; outC=o; return; }
  else { // 範圍：d 是離邊界多遠（負的在裡面），grow 是倒數走到哪裡。敵人是紅的，自己瞄準是藍的
    float w=vSize.x, d, grow; bool own=c.b>c.r, lane=k>3.5&&k<4.5;
    if(k<2.5){ d=(r-1.)*w; grow=r; }
    else if(k<3.5){ float th=abs(atan(Q.y,Q.x)); d=max((r-1.)*w,(th-vSize.y/w)*r*w); grow=r; }
    else if(k<4.5){ vec2 q=abs(Q)-1.; d=max(q.x*w,q.y*vSize.y); grow=Q.x*.5+.5; }
    else { float hole=vSize.y/w; d=max((r-1.)*w,(hole-r)*w); grow=(r-hole)/(1.-hole); }
    float aa=fwidth(d)*.8+.001, inn=smoothstep(aa,-aa,d), line=smoothstep(aa,-aa,abs(d+.045)-.045), dark=smoothstep(aa,-aa,abs(d-.03)-.03);
    if(!own&&vTint.g<.3){ float far=lane?(Q.x+1.)*w:r*w, run=lane?far:atan(Q.y,Q.x)*w; vec4 o=paint(d,grow,p,far,run,Q,w,vSize.y,lane)*vTint.a; if(o.a<.004) discard; outC=o; return; }
    float fill=inn*(own?.14+.14*smoothstep(-1.1,0.,d):.25+.21*step(grow,p)+.14*smoothstep(p-.12,p,grow)*step(grow,p));
    a=max(fill,line*(own?.95:1.)); c=mix(c,own?vec3(.80,.94,1.05):vec3(1.,.15,.06),line); if(dark*.6>a){ a=dark*.6; c=vec3(.01,.01,.02); } glow=.12; // 亮線外面再壓一條深色，放在哪種地面上都看得清楚
  }
  a=min(a,1.)*vTint.a; if(uTop>0.||a<.004) discard; c*=k<.5?1.:1.25; outC=vec4(c*a,a*(1.-glow)); }`;

// 沿著斜坡貼的外框要自己寫前後順序：照真正碰到地面的那一點算，不是照那塊板子
const DEPTH = `gl_FragDepth=gl_FragCoord.z; if(vSloped>.5){ vec3 G=onSlope(vP); float far=(1.-(G.y-vP.y)/(uEye.y-vP.y))/gl_FragCoord.w; gl_FragDepth=(vDeep.y/far-vDeep.x+${LIFT}*uStep)*.5+.5; }`;

export class Marks {
  constructor(stage) { this.low = this.layer(stage, MAX, ORDER.shade); this.high = this.layer(stage, OVER, ORDER.danger); this.mesh(stage, this.high, ORDER.edge, true); }
  layer(stage, max, order) {
    const herd = new Herd(max, [-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], [0, 1, 2, 0, 2, 3], { aAt: 4, aSize: 4, aTint: 4 });
    this.mesh(stage, herd, order, false); return herd;
  }
  // top：在特效上面再描一次的外框。前後順序往後退一點，踩在框上的人整隻腳都在它前面，不會被切出一條直線
  mesh(stage, herd, order, top) {
    const paint = material({ uniforms: { uTop: { value: +top } }, vertex: VERTEX, fragment: FRAGMENT.replace('/*DEPTH*/', top ? DEPTH : ''), transparent: true, depthTest: top, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    herd.wear(stage.add(new THREE.Mesh(herd.geometry, paint))).renderOrder = order;
  }
  // over：畫在自己人的特效上面。motif：敵人的範圍裡面畫什麼
  put(kind, x, y, z, w, h, turn, [r, g, b], alpha, progress = 1, over = false, motif = 0) {
    const herd = over ? this.high : this.low, { aAt, aSize, aTint } = herd.a, up = Math.max(.02, y + .03 - surface(x, z)), reach = (kind === MARK.lane ? Math.hypot(w, h) : Math.max(w, h)) * 1.12;
    const { y: base, how } = layOn(x, z, reach), i = herd.next(); if (i < 0) return; aAt.setXYZW(i, x, how ? 0 : base + up, z, turn); aSize.setXYZW(i, w, h, kind + how * 10 + motif * 100, progress); aTint.setXYZW(i, r, g, b, alpha);
  }
  flush() { this.low.flush(); this.high.flush(); }
}
