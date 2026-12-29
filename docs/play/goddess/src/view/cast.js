// 角色與怪物：一張一張的 3D 質感圖，立在真的 3D 場景裡，吃場景的光、有影子、會倒映在水裡。
import * as THREE from '../../vendor/three.module.min.js';
import { Herd } from './herd.js';
import { POND, footing } from './land.js';
import { caster, material } from './light.js';
import { Screens, outline } from './screen.js';
import { ORDER, PITCH, STAND, WATER } from './stage.js';

const SIN = Math.sin(PITCH).toFixed(4), COS = Math.cos(PITCH).toFixed(4), SEA = WATER.toFixed(3), LEAN = .3; // LEAN：鏡頭的透視讓直的東西往外倒，只留三成
export const BURN = 2; // 發亮的值超過這個：從腳往上化成光點，多出來的 0～1 是化掉多少
export const EDGE = { none: 0, hero: 1, foe: 2, aim: 3 }; // 描邊：自己人深藍、敵人暗紅、滑鼠指著的那隻亮紅
// 整張圖只用「腳踩的那一點」決定前後，兩張圖才不會在半空中互相穿過去、切出一條平線。站在水裡的用水面那一點。
// front：前後順序往前挪多少，位置不變。
export const PLACED = `vec4 placed(vec2 q, vec3 foot, float ground, float front){ mat4 M=projectionMatrix*viewMatrix; vec4 P=M*vec4(foot+vec3(q.x,max(q.y,0.)*${STAND.toFixed(4)}+.02,max(-q.y,0.)/${SIN}),1.); if(uClip>.5) return P;
  vec4 F=M*vec4(foot,1.), D=M*vec4(foot.x,max(ground,${SEA}),foot.z+front,1.); return vec4(mix(F.xy+q*vec2(projectionMatrix[0][0],projectionMatrix[1][1]),P.xy/max(P.w,F.w*.6)*F.w,${LEAN}),D.z/D.w*F.w,F.w); }`; // .6：離鏡頭很近的高樹，頂端會除到接近零，不擋一下會被撐成整個畫面
// aBox：左邊界、下邊界、寬、轉幾度　aGlow：發亮（負的是收斂顏色）、看得見多少、地面高度、描邊　aPose：朝向(±1)、前傾、壓扁、呼吸相位　aMore：格子的高、前後順序往前多少、被擋住的地方畫多濃的影子、頭髮和衣角往後飄多少
const VERTEX = `uniform vec2 uKind; in vec4 aSpot, aCell, aBox, aPose, aTone, aGlow; in vec4 aMore; out vec2 vUv; ${PLACED}
vec2 shaped(vec2 q){ if(aMore.w>0.){ float back=smoothstep(.02,.42,-q.x)*smoothstep(.16,.46,q.y); q+=vec2(.45,1.)*sin(uTime*15.-q.x*7.+aSpot.x)*.052*back*aMore.w; } // 圖都朝右，身體後面的就是頭髮和衣角
  float h=q.y, b=sin(uTime*2.3+aPose.w*6.283); float up=max(h,0.); q.x+=aPose.y*up*up*.5+sin(uTime*1.5+aPose.w*9.+up*2.)*.010*up*up*step(0.,aPose.w); float s=1.-aPose.z+b*.009*step(0.,aPose.w); return vec2(q.x*(1.+aPose.z*.65-b*.004),q.y*s); }
vec2 picture(){ float base=max(aBox.y,0.), y=position.y<0.?aBox.y:mix(base,aBox.y+aMore.x,position.y); vUv=mix(aCell.xy,aCell.zw,vec2(position.x,1.-(y-aBox.y)/aMore.x)); vec2 q=shaped(vec2(aBox.x+position.x*aBox.z,y))*aSpot.w; q.x*=aPose.x; if(aBox.w!=0.){ float c=cos(aBox.w), s=sin(aBox.w); vec2 m=vec2(0.,aSpot.w*.42); q-=m; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+m; } if(uKind.x>0.){ float up=max(0.,q.y)/aSpot.w; q.x+=(gust(aSpot.xz)*.34+sin(uTime*1.3+aSpot.x*2.)*.05)*up*up*uKind.x*aSpot.w*.16; } return q; }`;
// vLine：東西從地下冒出來時，這條線以下不畫（人和怪不裁，不然撲上台階時腳會被切平）；泡在水裡時，這條線以下染成水色；描邊的種類
const MAIN = `${VERTEX} out vec3 vP; flat out vec4 vTone; flat out float vFlip, vGlow, vSize, vSeen, vVeil; flat out vec3 vFoot, vLine; out float vH; void main(){ vec2 q=picture(); vP=vec3(aSpot.x+q.x,aSpot.y+q.y,aSpot.z+.1); vFoot=aSpot.xyz; vH=q.y; vTone=aTone; vGlow=aGlow.x; vSeen=aGlow.y; vVeil=aMore.z; vFlip=aPose.x; vSize=aSpot.w;
  vLine=vec3(aGlow.w<.5&&aSpot.y<aGlow.z-.02?(aGlow.z-aSpot.y)*${COS}:-99.,aGlow.z<${SEA}&&aSpot.y<${SEA}?(${SEA}-aSpot.y)*${COS}:-99.,aGlow.w); gl_Position=placed(q,aSpot.xyz,aGlow.z,aMore.y); }`;
const INSIDE = 'float inside(vec2 uv, float w){ vec2 x=dFdx(uv)*w, y=dFdy(uv)*w; return min(min(texture(tArt,uv+x).a,texture(tArt,uv-x).a),min(texture(tArt,uv+y).a,texture(tArt,uv-y).a)); }';
// uPart：0 實心的部分、1 半透明的部分（真的混色，不會有網點）、2 自己（在所有特效上面再畫一次）
export const SHADE = `in vec2 vUv; in vec3 vP; flat in vec4 vTone; flat in float vFlip, vGlow, vSize, vSeen; in float vH; flat in vec3 vFoot, vLine; uniform vec2 uKind; uniform float uPart, uBroad, uCrowd, uGlare, uHid; uniform sampler2D tArt, tBump; ${INSIDE} ${POND}
void main(){ if(uClip>.5&&vH<-.02||vH<vLine.x) discard; vec2 uv=vUv;
  if(uKind.x>0.){ float up=smoothstep(.20,.42,vH/vSize), g=.7+gust(vFoot.xz); vec2 w=vP.xy*vec2(1.5,1.5); uv+=vec2(noise(w+vec2(uTime*.9,3.))-.5,noise(w+vec2(7.,-uTime*.8))-.5)*.0075*up*g; } // 葉子細碎地晃
  vec4 t=texture(tArt,uv); float a=clamp((t.a-.5)/max(fwidth(t.a),.001)+.5,0.,1.); if(a<.05) discard; float burn=0., glow=vGlow>${BURN}.?0.:max(vGlow,0.);
  if(vGlow>${BURN}.){ float cut=(vGlow-${BURN}.)*1.36-.08, m=noise(vP.xy*2.3+vFoot.xz)*.52+noise(vP.xy*6.5)*.28+clamp(vH/vSize,0.,1.)*.46; if(m<cut) discard; burn=smoothstep(cut+.20,cut+.02,m); }
  vec3 n=texture(tBump,uv).xyz*2.-1.; n.x*=vFlip; n=normalize(n+vec3(0.,0.,.12)); vec3 N=normalize(vec3(n.x,n.y*${COS}+n.z*${SIN},-n.y*${SIN}+n.z*${COS}));
  vec3 sunR=normalize(vec3(uSun.z,0.,-uSun.x)); if(sunR.x<0.) sunR=-sunR; if(uBroad>.5) sunR=vec3(1.,0.,0.); float sh=shadowAt(vFoot+sunR*(vP.x-vFoot.x)+vec3(0.,max(vH,0.)*1.12,0.)+uSun*.42,vec3(0.)), d=clamp(dot(N,uSun)*.62+.48,0.,1.); vec3 c=t.rgb; if(uKind.y>0.) c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.86+min(vGlow,0.))*(.93+min(vGlow,0.)*.8); // 樹和石頭收斂一點，花草（vGlow 是負的）再多收一點，人才跳得出來
  vec3 light=uSunColor*d*mix(.35,1.,sh)*1.05+mix(uEarth,uSky,N.y*.5+.5)*1.15+vec3(.21,.215,.25); vec3 o=c*light+c*tame(lampLight(vP,N,.35),uKind.y>0.?.66:.36);
  float edge=1.-max(0.,n.z); o+=uRim*edge*edge*max(0.,dot(N,normalize(vec3(uSun.x,.4,-.8)))+.15)*.5*(c+.12);
  o*=mix(.55,1.,smoothstep(-.12*vSize,.24*vSize,vH)); // 腳邊比較暗，才像站在地上
  o+=c*c*glow*smoothstep(.42,.95,max(c.r,max(c.g,c.b))); float hit=clamp(glow-.6,0.,1.); o+=(c*.85+.02)*hit; // 挨打的那一下（發亮超過 .6）：照自己的顏色變亮，不要塗一層白，明暗才不會糊掉
  float aim=step(2.5,vLine.z), rim=vLine.z>.5&&uClip<.5?1.-smoothstep(.25,.75,inside(uv,mix(1.5,3.,aim)*uPx)):0.; o=mix(o,mix(aim>.5?vec3(2.6,.26,.12):vLine.z>1.5?vec3(.115,.010,.022):vec3(.016,.014,.045),vec3(2.1,1.15,.45),hit*(1.-aim)),rim*mix(.74,1.,aim)); // 描邊：人和怪才不會糊進背景。挨打時亮一下
  o=mix(o,vTone.rgb*(.55+2.1*dot(t.rgb,vec3(.3,.59,.11))),vTone.a); o=mix(o,vec3(3.2,1.9,.62),burn); // 染色：留著原本的明暗，才不會變成一片平的
  if(vLine.y>-9.){ float side=(vP.x-vFoot.x)/vSize, big=smoothstep(3.,5.,vSize), wet=smoothstep(-.12,mix(.06,.9,big),poolEdge(vec2(vP.x,vFoot.z))), deep=vLine.y-.05+side*side*mix(1.1,.2,big)+sin(vP.x*6.+uTime*2.7)*.016+(noise(vec2(vP.x*3.4+uTime*.9,uTime*.6))-.5)*.07-vH; // 水線兩邊高中間低、輕輕晃，像水圍著腳
    if(deep>0.){ vec3 sea=vec3(.02,.12,.24)*(uSunColor*.6+uSky)*1.5+vec3(.03,.10,.13)*lampLight(vP,vec3(0.,1.,0.),.8); o=mix(o,sea,mix(.34,mix(.80,.46,big),smoothstep(0.,.42,deep))*wet)+(uSunColor*.4+uSky)*.42*smoothstep(.055,.012,deep)*smoothstep(0.,.02,deep)*wet; } } // 越深越藍。頭目（big）一腳在水裡、一腳在石板上時，只染水裡那一腳，染淡一點、交界糊開
  vec3 col=foggy(o,vP); if(uPart<.5){ outC=vec4(col,a); return; }
  float k=a*vSeen; if(uPart>1.5){ float line=(1.-smoothstep(.25,.75,inside(uv,2.5*uPx)))*(uHid>0.?1.:uCrowd), brink=1.-smoothstep(.25,.75,inside(uv,1.*uPx)); k=a*mix(vSeen*(uHid>0.?uHid:max(mix(.40,.90,uCrowd),uGlare*.96)),min(1.,vSeen+.4),line); col=mix(col,mix(vec3(1.9,1.5,.72),vec3(.02,.012,.03),brink),line); } outC=vec4(col*k,k); }`;
// 被女神的床、燈柱擋住的人：只在擋住的地方畫，染成同一個顏色、留著臉和衣服的明暗，邊緣亮一點。敵人用偏紫的暗紅，跟地上的紅圈分得開。腳踝以下淡掉，才不會把腳邊的草染色
const BEHIND = `in vec2 vUv; flat in float vVeil; flat in vec3 vLine; in float vH; uniform sampler2D tArt; ${INSIDE}
void main(){ vec4 t=texture(tArt,vUv); if(uClip>.5||vVeil<.02||vH<.08||t.a<.5) discard; float line=1.-smoothstep(.25,.75,inside(vUv,1.7*uPx)), l=smoothstep(.04,.62,dot(t.rgb,vec3(.3,.59,.11)));
  vec3 c=vLine.z>1.5?mix(vec3(.17,.01,.07),vec3(.86,.20,.40),l):mix(vec3(.03,.10,.30),vec3(.42,.86,1.35),l); c=mix(c,vLine.z>1.5?vec3(1.05,.20,.42):vec3(.32,.76,1.42),line); float k=mix(.72,.92,line)*vVeil*smoothstep(.08,.55,vH); outC=vec4(c*k,k); }`;
// 影子：半透明的人要夠實才有影子；淡掉的樹和石頭還在那裡，影子照樣留著
const SUNWARD = `uniform float uPart, uBroad; ${VERTEX} void main(){ if(uPart>.5&&aGlow.y<.5&&uKind.y<.1){ gl_Position=vec4(2.,2.,2.,1.); return; } vec2 q=picture(); vec3 r=normalize(vec3(uSun.z,0.,-uSun.x)); if(r.x<0.) r=-r; if(uBroad>.5) r=vec3(1.,0.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vec3(aSpot.x,aSpot.y+max(q.y,0.)*1.12,aSpot.z)+r*q.x,1.); }`;
const SHADOW = 'in vec2 vUv; uniform sampler2D tArt; void main(){ if(texture(tArt,vUv).a<.5) discard; outC=vec4(1.); }';
const FIELDS = { aSpot: 4, aCell: 4, aBox: 4, aPose: 4, aTone: 4, aMore: 4, aGlow: 4 }, [QUAD, FACES] = cloth(6, 6), CLEAR = .99;
// 一張圖切成幾格幾格的布，才彎得起來。最下面多一排，是腳底以下那一點點
function cloth(cols, rows) {
  const spots = [], faces = [], wide = cols + 1;
  for (let r = -1; r <= rows; r++) for (let c = 0; c <= cols; c++) spots.push(c / cols, r < 0 ? -1 : r / rows, 0);
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) { const i = r * wide + c; faces.push(i, i + 1, i + wide, i + 1, i + wide + 1, i + wide); }
  return [spots, faces];
}
const PAINT = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false }, SOLID = { blending: THREE.NoBlending, alphaToCoverage: true };

// 立牌用的材質：排在地上的東西之後畫
export const standing = (uniforms, vertex, part = 0, fragment = SHADE) => material({ uniforms: { ...uniforms, uPart: { value: part } }, vertex, fragment, side: THREE.DoubleSide, transparent: true, ...(part ? PAINT : SOLID) });

// 圖裁得很貼，腳底、耳尖常常剛好碰到邊。四邊各多留兩個像素，描邊才畫得出來，不會像被一刀切平
const SPARE = 2, spare = ([x, y, w, h, ox, oy], [W, H]) => { const l = Math.min(SPARE, x), t = Math.min(SPARE, y), r = Math.min(SPARE, W - x - w), b = Math.min(SPARE, H - y - h); return [x - l, y - t, w + l + r, h + t + b, ox - l, oy - t]; };

class Troupe {
  // screen：樹、石頭這種會擋住人的（thin：細的，擋到也不淡掉）。sway：葉子會晃。broad：很寬的門，影子照原本的方向投；其他的轉去面對太陽，影子才不會太扁
  constructor(stage, screens, art, sheet, max, { sway = 0, screen = false, thin = false, broad = false } = {}) {
    this.stage = stage; this.sheet = sheet; this.cells = sheet.cells.map(c => spare(c, sheet.size)); this.screens = screen ? screens : null; this.thin = thin; this.textures = [art.color, art.bump]; this.uniforms = { tArt: { value: art.color }, tBump: { value: art.bump }, uKind: { value: new THREE.Vector2(sway, screen ? thin ? .5 : 1 : 0) }, uBroad: { value: +broad }, uCrowd: { value: 0 }, uGlare: { value: 0 }, uHid: { value: 0 } };
    this.solid = this.herd(max, 0, screen ? ORDER.scene : ORDER.cast); this.ghost = this.herd(max, 1, ORDER.ghost); this.self = null;
    if (screen) { const k = 1 / sheet.height, maps = outline(art.color.image, sheet.cells); this.shapes = sheet.cells.map(([, , w, h, ox, oy], i) => ({ map: maps[i], box: [ox * k, -(oy + h) * k, w * k, h * k] })); }
    else { const m = this.solid.wear(stage.add(new THREE.Mesh(this.solid.geometry, material({ uniforms: this.uniforms, vertex: MAIN, fragment: BEHIND, side: THREE.DoubleSide, transparent: true, ...PAINT, depthFunc: THREE.GreaterDepth })))); m.renderOrder = ORDER.behind; }
  }
  herd(max, part, order) {
    const herd = new Herd(max, QUAD, FACES, FIELDS), mesh = herd.wear(this.stage.add(new THREE.Mesh(herd.geometry, standing(this.uniforms, MAIN, part)), { front: part < 2 })); mesh.renderOrder = order;
    if (part < 2) this.stage.cast(mesh, caster({ uniforms: { ...this.uniforms, uPart: { value: part } }, vertex: SUNWARD, fragment: SHADOW })); return herd;
  }
  put(cell, o) {
    const { seen = 1 } = o; if (seen < .01) return;
    this.write(seen < CLEAR ? this.ghost : this.solid, cell, o); this.screens?.add(this.shapes[cell], o, this.thin);
  }
  // 自己在所有特效上面再畫一次，才不會被亮光蓋住。crowd（0～1）：旁邊越擠畫得越實，還描一圈亮邊；glare（0～1）：被亮光蓋得越多畫得越實。hid：站在大怪後面時，描在牠身上的這一張多濃（0：沒有在後面）
  // order：手上拿的東西要排在人的上面
  echo(cell, o, crowd, glare, hid, order = ORDER.echo) { this.self ??= this.herd(1, 2, order); this.uniforms.uCrowd.value = crowd; this.uniforms.uGlare.value = glare; this.uniforms.uHid.value = hid; this.write(this.self, cell, { ...o, ahead: (o.ahead ?? 0) + .02 }); }
  write(herd, cell, { x, y = 0, z, size, face = 1, lean = 0, squash = 0, breath = -1, tone = [1, 1, 1, 0], glow = 0, turn = 0, seen = 1, edge = EDGE.none, ahead = 0, veil = 0, wave = 0 }) {
    const i = herd.next(); if (i < 0) return; const { size: [W, H], height } = this.sheet, [cx, cy, w, h, ox, oy] = this.cells[cell], k = 1 / height, a = herd.a;
    a.aSpot.setXYZW(i, x, y, z, size); a.aCell.setXYZW(i, cx / W, cy / H, (cx + w) / W, (cy + h) / H); a.aBox.setXYZW(i, ox * k, -(oy + h) * k, w * k, turn); a.aMore.setXYZW(i, h * k, ahead, veil, wave); a.aPose.setXYZW(i, face, lean, squash, breath); a.aTone.setXYZW(i, ...tone); a.aGlow.setXYZW(i, glow, seen, footing(x, z), edge);
  }
  flush() { this.solid.flush(); this.ghost.flush(); this.self?.flush(); }
}

export class Cast {
  constructor(stage, loader) { this.stage = stage; this.loader = loader; this.troupes = {}; this.screens = new Screens(); }
  // 先載好一種角色的圖。max：同時最多幾隻。
  async load(name, max = 40, more = {}) {
    const image = (file, srgb) => new Promise((ok, no) => this.loader.load(file, t => { t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; ok(t); }, undefined, no));
    const [sheet, color, bump] = await Promise.all([fetch(`assets/units/${name}.json`).then(r => r.json()), image(`assets/units/${name}.webp`, true), image(`assets/units/${name}-n.webp`, false)]);
    return this.troupes[name] = new Troupe(this.stage, this.screens, { color, bump }, sheet, max, more);
  }
  flush() { for (const t of Object.values(this.troupes)) t.flush(); }
}
