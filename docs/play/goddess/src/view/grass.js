// 草叢：真的一根一根的草，圍著鏡頭鋪，會隨風倒、角色走過去會被撥開。顏色跟腳下的草地一致。
import * as THREE from '../../vendor/three.module.min.js';
import { LAND } from './land.js';
import { material } from './light.js';
import { dice } from './trees.js';

const COUNT = 15000, AREA = 60, BLADES = 7, FEET = 14;
function tuft() {
  const rand = dice(31), pos = [], look = [], idx = [];
  for (let b = 0; b < BLADES; b++) {
    const turn = b / BLADES * Math.PI * 2 + rand() * .8, out = .04 + rand() * .10, tall = .46 + rand() * .42, wide = .026 + rand() * .018, base = pos.length / 3;
    for (const [x, y] of [[-1, 0], [1, 0], [-.72, .5], [.72, .5], [0, 1]]) { pos.push(x * wide, y, out); look.push(turn, tall, .22 + rand() * .10); }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 3)); g.setIndex(idx);
  const seed = new Float32Array(COUNT * 4); for (let i = 0; i < COUNT; i++) seed.set([rand() * AREA, rand() * AREA, rand(), rand()], i * 4);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = COUNT; return g;
}
const VERTEX = `in vec4 aSeed; in vec3 aLook; out vec3 vC; out vec3 vP; ${LAND} uniform vec4 uFeet[${FEET}];
void main(){ vec2 c=uFocus.xz+vec2(0.,-6.), r=mod(aSeed.xy-c+${AREA / 2}.,${AREA}.)-${AREA / 2}.+c; vec4 m=maskAt(r), w=patches(r); float clump=noise(r*.23+3.)*.6+noise(r*.9)*.4, edge=smoothstep(.05,.30,m.r)*smoothstep(.62,.42,m.r);
  float grow=(smoothstep(.44,.62,clump)*.9+edge*.75)*(1.-smoothstep(.40,.58,m.r))*(1.-m.g*.35); grow*=dot(w,vec4(1.,1.18,.80,.34)); grow*=.55+aSeed.z*.75; if(length(r)<14.2||grow<.12){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=position.y, a=aLook.x+aSeed.w*6.283, cs=cos(a), sn=sin(a), tall=aLook.y*grow*.98; vec3 q=vec3(position.x*(1.+grow*.4),0.,position.z*grow+aLook.z*h*h*grow); q=vec3(q.x*cs-q.z*sn,h*tall,q.x*sn+q.z*cs);
  float g=gust(r); vec2 bend=vec2(g*.30+sin(uTime*2.3+aSeed.w*20.)*.03,g*.10)*tall; for(int i=0;i<${FEET};i++){ vec2 d=r-uFeet[i].xy; float l=length(d), k=smoothstep(uFeet[i].z,0.,l)*uFeet[i].w; bend+=d/max(l,.05)*k*.55*tall; q.y*=1.-k*.45*h; }
  q.xz+=bend*h*h; vP=vec3(r.x,0.,r.y)+q; vec3 base=vec3(.135,.270,.050)*w.x+vec3(.045,.190,.050)*w.y+vec3(.250,.120,.035)*w.z+vec3(.46,.56,.72)*w.w;
  vec3 tip=mix(vec3(1.35,1.5,1.1),vec3(1.2),w.w), alb=base*mix(vec3(.66),tip,h)*(.80+aSeed.z*.40); vec3 N=normalize(vec3(sn*-.35,1.,.25+cs*.2)); vec3 P=vec3(r.x,.12,r.y); float sh=shadowAt(P,vec3(0.,1.,0.));
  vC=alb*(uSunColor*(.82+.35*h)*sh*cloudShade(r)+mix(uEarth,uSky,.72))+alb*lampLight(vP,N,.6)*(.75+.5*h); mat4 M=projectionMatrix*viewMatrix; vec4 R=M*vec4(r.x,0.,r.y,1.); gl_Position=M*vec4(vP,1.); gl_Position.z=R.z/R.w*gl_Position.w; }`; // 整根草只用根部決定前後

export class Grass {
  constructor(stage, land) {
    this.feet = Array.from({ length: FEET }, () => new THREE.Vector4(0, 0, 1, 0)); this.n = 0;
    stage.add(new THREE.Mesh(tuft(), material({ uniforms: { ...land.uniforms, uFeet: { value: this.feet } }, vertex: VERTEX, fragment: 'in vec3 vC, vP; void main(){ if(uClip>.5) discard; outC=vec4(foggy(vC,vP),1.); }', side: THREE.DoubleSide })));
  }
  // 誰踩在草上：每一格重新報一次
  tread(x, z, r = 1) { if (this.n < FEET) this.feet[this.n++].set(x, z, r, 1); }
  flush() { for (let i = this.n; i < FEET; i++) this.feet[i].w = 0; this.n = 0; }
}
