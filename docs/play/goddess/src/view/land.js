// 地面：四季草地、廣場和四條路的鋪面、女神的圓台、淺水池。用一張俯視遮罩記住哪裡是路、哪裡是水邊。
import * as THREE from '../../vendor/three.module.min.js';
import { LANES, POOL, ROCKS, SEASONS, HALF } from '../sim/map.js';
import { U, caster, material } from './light.js';
import { ORDER, WATER } from './stage.js';

export const REACH = 74, PATH = 2.5, BRIDGE = 2.3, BED = -.95, WADE = -.62; // 地面半邊長、路的半寬、過水橋的半寬、池底高度、人站在池子裡腳有多低（水到膝蓋）
const MASK = 1024;
const len = Math.hypot;

// 在水池裡而且不在橋上。edge > 0 代表離岸邊多遠。
export function poolEdge(x, z) {
  const r = len(x, z), a = Math.abs(x - z) * .70711, b = Math.abs(x + z) * .70711, bridge = Math.min(a, b); // 到兩條對角線的距離
  return Math.min(r - POOL[0], POOL[1] - r, bridge - BRIDGE);
}
const BACK = '6.'; // 圓台的深度往後退多遠
export const ALTAR_TOP = .92;
// 腳踩的高度：圓台一階一階往上，池子裡往下一點。
export function footing(x, z) {
  const r = len(x, z);
  if (r < 5.75) return ALTAR_TOP; if (r < 6.3) return .46; if (r < 6.9) return .22;
  const e = poolEdge(x, z);
  return e > 0 ? WADE * Math.min(1, e / .55) : 0;
}

// 看得見的那一面有多高：池子裡是水面，其他地方就是腳踩的高度
export const surface = (x, z) => poolEdge(x, z) > 0 ? WATER : footing(x, z);
// 貼在地上的圖案落在哪裡：整片都在平地上，或整片都在台面上，就平平地貼；碰到台階或池邊就是 SLOPED，在著色器裡沿著斜坡貼（onSlope）
const SLOPED = 1, RAMP = [5.2, 7.1]; // 斜坡從離中心多遠開始往下、到多遠是平地
export function layOn(x, z, r) {
  const d = len(x, z); if (d - r > POOL[1] + .1) return { y: 0, how: 0 }; if (d + r < RAMP[0]) return { y: ALTAR_TOP, how: 0 }; return { y: 0, how: SLOPED };
}

// 遮罩：R 路、G 樹下與石頭旁的暗、B 踩禿的地方。
function buildMask() {
  const c = document.createElement('canvas'); c.width = c.height = MASK;
  const g = c.getContext('2d', { willReadFrequently: true }), S = MASK / (REACH * 2), X = v => (v + REACH) * S;
  g.fillStyle = '#000'; g.fillRect(0, 0, MASK, MASK); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  const line = (width, color, blur) => { g.filter = `blur(${blur * S}px)`; g.strokeStyle = color; g.lineWidth = width * S; for (const season of SEASONS) { g.beginPath(); LANES[season].forEach(([x, z], i) => i ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); g.stroke(); } };
  line(PATH * 2 - .5, '#ff0000', .32); line(PATH * 2 + 3.4, '#0000aa', 1.1);
  const dot = (x, z, r, color, blur) => { g.filter = `blur(${blur * S}px)`; g.fillStyle = color; g.beginPath(); g.arc(X(x), X(z), r * S, 0, 7); g.fill(); };
  dot(0, 0, POOL[1] + 1.5, '#ff0000', .22); dot(0, 0, POOL[1] + 3.2, '#000080', 1);
  for (const [x, z, r] of ROCKS) dot(x, z, r + .5, '#00c800', .8);
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  const px = g.getImageData(0, 0, MASK, MASK).data;
  const at = (x, z) => { const i = (Math.min(MASK - 1, Math.max(0, Math.round(X(z)))) * MASK + Math.min(MASK - 1, Math.max(0, Math.round(X(x))))) * 4; return [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]; };
  return { texture: t, at };
}

export const POND = `float poolEdge(vec2 p){ float r=length(p), b=min(abs(p.x-p.y),abs(p.x+p.y))*.70711; return min(min(r-${POOL[0].toFixed(2)},${POOL[1].toFixed(2)}-r),b-${BRIDGE.toFixed(2)}); }`;
// 這裡算不算池子（0～1）：邊緣剛好一個像素寬的柔邊，硬切會有鋸齒
export const SHORE = 'float shore(vec2 p){ float e=poolEdge(p), aa=fwidth(e)*.6+1e-4; return smoothstep(.02-aa,.02+aa,e); }';
const SIGHT = 'vec2 along(vec3 P, float h){ return P.xz+(uEye.xz-P.xz)*((h-P.y)/(uEye.y-P.y)); }';
// 台階和池邊當成一道平順的斜坡：線爬上台階時才不會在每一階斷開。onSlope：從鏡頭看過去、經過 P 的這條視線，碰到斜坡的那一點
export const SLOPE_GL = `${POND} ${SIGHT}
float slopeAt(vec2 p){ return ${ALTAR_TOP.toFixed(2)}*(1.-smoothstep(${RAMP.map(v => v.toFixed(1))},length(p)))+${WATER.toFixed(3)}*smoothstep(-.12,.30,poolEdge(p)); }
vec3 onSlope(vec3 P){ float lo=${WATER.toFixed(3)}, hi=${ALTAR_TOP.toFixed(2)}; for(int i=0;i<7;i++){ float h=(lo+hi)*.5; if(slopeAt(along(P,h))>h) lo=h; else hi=h; } vec2 g=along(P,lo); return vec3(g.x,lo,g.y); }`;
export const LAND = /* glsl */`
uniform sampler2D tSpring, tSummer, tAutumn, tWinter, tPath, tPathSpring, tPathSummer, tPathAutumn, tPathWinter, tMask, tAltar, tPool;
vec4 maskAt(vec2 p){ return texture(tMask,(p+${REACH.toFixed(1)})/${(REACH * 2).toFixed(1)}); }
// 四季的比例：春、夏、秋、冬
vec4 seasons(vec2 p){ float n=(fbm(p*.11)-.5)*9., m=(fbm(p*.11+31.)-.5)*9.; float x=smoothstep(-2.4,2.4,p.x+n), z=smoothstep(-2.4,2.4,p.y+m); return vec4(x*(1.-z),x*z,(1.-x)*z,(1.-x)*(1.-z)); }
// 地面用的比例：邊界碎成一塊一塊，不要像噴槍噴的
vec4 patches(vec2 p){ float f=(noise(p*.9+17.)-.5)*3.4+(noise(p*2.7)-.5)*2.+(noise(p*7.3+5.)-.5)*.9, n=(fbm(p*.11)-.5)*9.+f, m=(fbm(p*.11+31.)-.5)*9.+f; float x=smoothstep(-.55,.55,p.x+n), z=smoothstep(-.55,.55,p.y+m); return vec4(x*(1.-z),x*z,(1.-x)*z,(1.-x)*(1.-z)); }
vec3 tile(sampler2D t, vec2 p){ vec3 a=texture(t,p/7.3).rgb, b=texture(t,vec2(p.y*.83-p.x*.55,-p.x*.83-p.y*.55)/9.7+.37).rgb; return mix(a,b,smoothstep(.36,.64,noise(p*.17+5.))); }
// 鋪面：同一張圖轉四分之一圈再鋪一份，兩份一片一片交錯，才不會看出一直重複。石頭蓋過石縫，換的地方就落在縫上。over：石頭比縫亮是正的，雪填滿的縫比石頭亮，是負的
vec3 paving(sampler2D t, vec2 p, float s, float over){ vec3 a=texture(t,p/s).rgb, b=texture(t,vec2(-p.y,p.x)/s+.37).rgb; float m=noise(p*.21+7.)+dot(b-a,vec3(.33))*over; return mix(a,b,smoothstep(.49,.51,m)); }
vec3 turf(vec2 p, out vec4 w){ w=patches(p); vec3 c=vec3(0.);
  if(w.x>.004) c+=tile(tSpring,p)*vec3(.80,.86,.74)*w.x; if(w.y>.004) c+=tile(tSummer,p)*vec3(1.35,1.5,1.4)*w.y; if(w.z>.004) c+=tile(tAutumn,p)*vec3(1.12,1.,.86)*w.z; if(w.w>.004) c+=tile(tWinter,p)*vec3(.80,.86,.98)*w.w; float l=dot(c,vec3(.3,.59,.11)); return mix(vec3(l),c,.80)*mix(.80,.92,w.w); }
${POND} ${SIGHT}
`;
const VERTEX = 'out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const GROUND = `in vec3 vP; ${LAND} ${SHORE}
void main(){ vec2 p=vP.xz; float left=1.-shore(p); if(left<.004||length(p)<5.9) discard; vec4 m=maskAt(p), w; vec3 grass=turf(p,w);
  // 路邊不要像用尺畫的：草往路上長、雪往路上堆，雪地彎得最多
  vec2 bend=(vec2(noise(p*.46+3.),noise(p*.46+19.))-.5)*mix(1.,3.,w.w)+(vec2(noise(p*1.5+7.),noise(p*1.5+29.))-.5)*mix(.4,1.,w.w); m.rb=maskAt(p+bend*smoothstep(15.2,18.,length(p))).rb;
  float r=length(p); vec3 stone=paving(tPath,p,4.4,.35); // 廣場是淺色的石板，出了廣場，每一季有自己的路
  float lane=smoothstep(-.12,.12,r-15.1+(noise(p*1.3)-.5)*1.5); if(lane>.004){ vec3 own=vec3(0.); if(w.x>.004) own+=paving(tPathSpring,p,4.4,.35)*vec3(.93,.89,.88)*w.x; if(w.y>.004) own+=paving(tPathSummer,p,4.6,.35)*vec3(1.55,1.45,1.35)*w.y; if(w.z>.004) own+=paving(tPathAutumn,p,5.4,.35)*vec3(1.08,1.10,1.06)*w.z; if(w.w>.004) own+=paving(tPathWinter,p,4.6,-.8)*vec3(1.02,.98,.94)*w.w; float g=dot(own,vec3(.3,.59,.11)); stone=mix(stone,mix(vec3(g),own,.72),lane); }
  stone=mix(stone,max(stone,vec3(.27,.28,.33)),.55); // 石板縫淺一點，地面才不會比人還搶眼
  float lum=dot(stone,vec3(.33)), path=smoothstep(.40,.62,m.r+(lum-.52)*.75+(noise(p*1.9)-.5)*.34);
  float big=fbm(p*.055+3.); grass*=mix(.74,1.16,smoothstep(.25,.72,big)); grass=mix(grass,grass*vec3(.86,.80,.70),m.b*.55);
  vec3 cool=mix(vec3(1.),vec3(.82,.92,1.12),w.w); vec3 rock=stone*mix(vec3(.90,.84,.83),vec3(.80,.88,1.02),w.w)*mix(.86,1.08,noise(p*.4)); rock=mix(rock,grass*1.05,.16*(1.-smoothstep(.55,.9,m.r)));
  float snow=w.w*smoothstep(.56,.68,fbm(p*.42+2.)+(1.-m.r)*.4-lum*.07); rock=mix(rock,grass*1.04,snow*.92);
  vec3 c=mix(grass,rock,path);
  float h=mix(dot(grass,vec3(.33))*.5,lum,path); vec3 N=normalize(vec3(-dFdx(h)*2.2,1.,-dFdy(h)*-2.2)); N=normalize(mix(vec3(0.,1.,0.),N,.55*(1.-smoothstep(34.,52.,length(vP-uEye)))));
  c*=mix(1.,.52,m.g); c*=1.-.32*smoothstep(.0,.35,1.-abs(m.r*2.-1.))*(1.-path);
  float rim=smoothstep(-.62,-.50,poolEdge(p))*step(r,${(POOL[1] + .8).toFixed(1)}); // 池邊的收邊石
  c=mix(c,vec3(.78,.76,.78)*(.8+.3*lum),rim); c*=1.-.5*smoothstep(-.70,-.62,poolEdge(p))*(1.-rim)*step(r,${(POOL[1] + .8).toFixed(1)});
  vec3 V=normalize(uEye-vP), H=normalize(uSun+V); vec3 o=lit(c,N,vP,0.,.12); o+=uSunColor*pow(max(0.,dot(N,H)),42.)*.10*max(path,w.w*.7)*shadowAt(vP,N);
  o+=uSunColor*w.w*(1.-path)*step(.988,hash(floor(p*22.)))*pow(noise(p*3.+uTime*.6),3.)*1.8; // 雪地的亮點
  outC=vec4(foggy(o,vP),1.)*left; }`;

function loadTile(loader, name, repeat = true) { const t = loader.load(`assets/land/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

// 池底、岸壁與收邊石：四塊扇形，中間被橋隔開。
function outline(steps = 26) {
  const [r0, r1] = POOL, edge = r => Math.asin(BRIDGE / r), ring = [], a0 = Math.PI / 4;
  for (let i = 0; i <= steps; i++) { const lo = a0 + edge(r1), hi = a0 + Math.PI / 2 - edge(r1), a = lo + (hi - lo) * i / steps; ring.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
  for (let i = 0; i <= steps; i++) { const lo = a0 + edge(r0), hi = a0 + Math.PI / 2 - edge(r0), a = hi - (hi - lo) * i / steps; ring.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
  return ring;
}
export function poolGeometry(y, grow = 0) {
  const shape = outline(), pos = [], idx = [];
  for (let q = 0; q < 4; q++) {
    const c = Math.cos(q * Math.PI / 2), s = Math.sin(q * Math.PI / 2), base = pos.length / 3, half = shape.length / 2;
    for (const [x, z] of shape) pos.push((x * c - z * s) * (1 + grow), y, (x * s + z * c) * (1 + grow));
    for (let i = 0; i < half - 1; i++) { const a = base + i, b = base + i + 1, d = base + shape.length - 1 - i, e = base + shape.length - 2 - i; idx.push(a, d, b, b, d, e); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
function wallGeometry() {
  const shape = outline(), pos = [], nor = [], idx = [];
  for (let q = 0; q < 4; q++) {
    const c = Math.cos(q * Math.PI / 2), s = Math.sin(q * Math.PI / 2), pts = shape.map(([x, z]) => [x * c - z * s, x * s + z * c]);
    pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length], dx = n[0] - p[0], dz = n[1] - p[1], l = len(dx, dz) || 1, b = pos.length / 3; for (const v of [p, n]) for (const y of [.0, BED]) { pos.push(v[0], y, v[1]); nor.push(-dz / l, 0, dx / l); } idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
const CAUSTIC = 'float caustic(vec2 p){ float t=uTime*.32; vec2 q=p*.62; float a=noise(q*1.7+vec2(t,t*.6)), b=noise(q*2.1-vec2(t*.7,t)); float c=1.-abs(a-b)*3.4; return pow(max(0.,c),5.); }';
const BEDS = `in vec3 vP; ${LAND} ${CAUSTIC}
void main(){ vec2 p=vP.xz; vec3 c=texture(tPool,p/3.6).rgb; float e=poolEdge(p); c*=mix(.62,1.,smoothstep(0.,.9,e)); vec3 N=vec3(0.,1.,0.); vec3 o=lit(c*vec3(.50,.66,.78),N,vP,0.,.2); o+=c*uSunColor*caustic(p)*.9*shadowAt(vP,N); o+=c*lampLight(vP,N,.6)*caustic(p+3.)*.8; outC=vec4(o,1.); }`;
const WALL = `in vec3 vP; in vec3 vN; ${LAND} void main(){ vec3 c=texture(tPath,vec2(atan(vP.z,vP.x)*3.,vP.y)/3.1).rgb*vec3(.80,.82,.92); c*=mix(.5,1.,smoothstep(${BED.toFixed(2)},0.,vP.y)); vec3 N=normalize(vN); float thin=smoothstep(.42,.16,abs(dot(normalize(uEye-vP),N)))*smoothstep(${(WATER - .06).toFixed(2)},${WATER.toFixed(2)},vP.y); c=mix(c,vec3(.70,.68,.70),thin); outC=vec4(lit(c,normalize(mix(N,vec3(0.,1.,0.),thin)),vP,0.,.3),1.); }`; // 從側面看幾乎看不到的岸壁，顏色跟收邊石一樣，才不會在池邊留下一排黑點

// 女神的圓台：三階，最上面是大理石花紋。
function altarGeometry() {
  const pts = [], rows = [[7.05, 0], [6.98, .16], [6.9, .22], [6.34, .22], [6.32, .40], [6.26, .46], [5.80, .46], [5.79, .82], [5.72, .92], [0, .92]];
  for (const [r, y] of rows) pts.push(new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 96); const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals(); return flat;
}
const ALTAR = `in vec3 vP; in vec3 vN; ${LAND}
void main(){ vec3 N=normalize(vN); float r=length(vP.xz); vec3 marble=vec3(dot(texture(tPath,vP.xz/6.+vP.y).rgb,vec3(.33)))*vec3(1.02,1.,1.), c; float top=smoothstep(.8,.95,N.y);
  float aa=fwidth(r)*.7, face=smoothstep(5.72+aa,5.72-aa,r)*step(.8,N.y); { c=mix(vec3(.80,.77,.78),marble,.35); float gold=smoothstep(.10,.03,abs(r-5.98))*top+smoothstep(.09,.03,abs(r-6.56))*top; c=mix(c,vec3(1.,.74,.30),clamp(gold,0.,1.)*.85); c=mix(c,texture(tAltar,vec2(vP.x,-vP.z)/11.6+.5).rgb,face); }
  c*=mix(.70,1.,smoothstep(5.8,6.0,r)+step(r,5.75)); vec3 V=normalize(uEye-vP),H=normalize(uSun+V); vec3 o=lit(c,N,vP,0.,.15); o+=uSunColor*pow(max(0.,dot(N,H)),60.)*.22*shadowAt(vP,N); outC=vec4(o,1.); }`;

export function buildLand(stage, loader) {
  const mask = buildMask(), tex = {
    tSpring: loadTile(loader, 'spring'), tSummer: loadTile(loader, 'summer'), tAutumn: loadTile(loader, 'autumn'), tWinter: loadTile(loader, 'winter'), tPath: loadTile(loader, 'path'), tPathSpring: loadTile(loader, 'path-spring'), tPathSummer: loadTile(loader, 'path-summer'), tPathAutumn: loadTile(loader, 'path-autumn'), tPathWinter: loadTile(loader, 'path-winter'), tPool: loadTile(loader, 'pool'), tAltar: loadTile(loader, 'altar', false), tMask: mask.texture };
  const uniforms = Object.fromEntries(Object.entries(tex).map(([k, v]) => [k, { value: v }]));
  const vn = 'out vec3 vP; out vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }';
  // 地面不留深度：上面的東西才不會被切到腳底。圓台自己要留深度（後面的階梯不能蓋到前面來），但整個往後退 BACK 那麼遠：站在旁邊的頭目手腳很寬，不退這麼多會被台階切出一條直線
  const paint = (geometry, order, more) => { const m = stage.add(new THREE.Mesh(geometry, material({ uniforms, depthTest: false, depthWrite: false, ...more }))); m.renderOrder = order; };
  const plane = new THREE.PlaneGeometry(REACH * 2, REACH * 2, 1, 1).rotateX(-Math.PI / 2);
  const soft = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }; // 只有池邊那一圈是半透明的
  paint(plane, ORDER.land, { vertex: VERTEX, fragment: GROUND, ...soft }); paint(poolGeometry(BED), ORDER.bed, { vertex: VERTEX, fragment: BEDS, side: THREE.DoubleSide }); paint(wallGeometry(), ORDER.wall, { vertex: vn, fragment: WALL, side: THREE.DoubleSide });
  const altar = stage.add(new THREE.Mesh(altarGeometry(), material({ uniforms, vertex: vn.replace(/}$/, `gl_Position.z+=uStep*${BACK}*gl_Position.w; }`), fragment: ALTAR, side: THREE.DoubleSide })), { front: true });
  stage.cast(altar, caster({ vertex: 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }' }));
  return { mask, uniforms };
}
export { HALF, U };
