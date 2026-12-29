// 空氣裡飄的東西：春天的花瓣、夏天的螢火蟲、秋天的落葉、冬天的雪。花瓣和落葉是畫好的小碎片（paint.webp）。圍著鏡頭循環，跨到哪一季就變成哪一季的。
import * as THREE from '../../vendor/three.module.min.js';
import { LAND } from './land.js';
import { material } from './light.js';
import { ORDER } from './stage.js';
import { dice } from './trees.js';

const COUNT = 420, WIDE = 48, TALL = 11;
const VERTEX = `in vec4 aSeed; out vec2 vQ, vUv; out vec3 vC; flat out float vKind; out float vA; uniform vec4 uBit[3], uFace; ${LAND}
void main(){ vec3 s=vec3(aSeed.x*${WIDE}.,aSeed.y*${TALL}.,aSeed.z*${WIDE}.); vec2 home=mod(s.xz-uFocus.xz,${WIDE}.)-${WIDE / 2}.+uFocus.xz+vec2(0.,-3.); vec4 w=seasons(home); float k=w.x>.5?0.:w.y>.5?1.:w.z>.5?2.:3., t=uTime, f=aSeed.w*6.283;
  float fall=k<.5?.62:k<1.5?0.:k<2.5?.80:.95, y=mod(s.y-t*fall*(.7+aSeed.w*.6),${TALL}.); vec3 p=vec3(home.x,y,home.y); p.x+=sin(t*.8+f)*.7+gust(home)*1.2; p.z+=cos(t*.6+f*1.7)*.6; if(k>.5&&k<1.5){ y=.5+aSeed.y*1.9; p=vec3(home.x+sin(t*.37+f)*1.6+sin(t*.9+f*2.)*.5,y+sin(t*.7+f*3.)*.45,home.y+cos(t*.31+f*1.3)*1.5); }
  float size=k<.5?.155:k<1.5?.17:k<2.5?.20:.06; size*=.7+aSeed.w*.6; float r=t*(1.+aSeed.x*1.6)+f, flipy=k<1.5&&k>.5||k>2.5?1.:abs(cos(t*(1.4+aSeed.z)+f))*.85+.15; vec2 q=position.xy, e=vec2(q.x*cos(r)-q.y*flipy*sin(r),q.x*sin(r)+q.y*flipy*cos(r)); vQ=q; vKind=k;
  float blink=pow(max(0.,sin(t*(1.1+aSeed.x)+f*4.)),2.); vec3 light=uSunColor*.8+uSky*1.4+vec3(.10); vec3 P=p; light+=lampLight(P,vec3(0.,1.,0.),.9);
  vC=k<.5||k>1.5&&k<2.5?light:k<1.5?vec3(1.1,1.35,.32)*blink*2.2:vec3(.82,.92,1.1)*light*1.25; vec4 bit=uBit[k<.5?0:aSeed.x<.45?1:2]; vUv=mix(bit.xy,bit.zw,vec2(q.x*.5+.5,.5-q.y*.5)); vA=smoothstep(0.,1.2,y)*smoothstep(${TALL}.,${TALL - 2}.,y); if(k>.5&&k<1.5) vA=blink*step(aSeed.x,.55); if(k<2.5&&aSeed.y>.62&&!(k>.5&&k<1.5)) vA=0.;
  vec4 V=viewMatrix*vec4(p,1.); if(uFace.w>0.){ vec4 F=viewMatrix*vec4(uFace.xyz,1.); vA*=smoothstep(uFace.w*.7,uFace.w,length(V.xy/V.z-F.xy/F.z)*-F.z); } V.xy+=e*size; gl_Position=projectionMatrix*V; }`;
const FRAGMENT = `in vec2 vQ, vUv; in vec3 vC; flat in float vKind; in float vA; uniform sampler2D tPaint; void main(){ if(uClip>.5) discard; float a, r=length(vQ), glow=0.; vec3 c=vC;
  if(vKind<.5||vKind>1.5&&vKind<2.5){ vec4 t=texture(tPaint,vUv); a=t.a; c*=t.rgb; }
  else if(vKind<1.5){ a=pow(max(0.,1.-r),2.6)+smoothstep(.20,.08,r)*1.5; glow=1.; }
  else a=smoothstep(1.,.25,r);
  a*=vA; if(a<.01) discard; outC=vec4(c*a,a*(1.-glow)); }`;

const PIECES = ['blossom', 'maple', 'ginkgo']; // 春天一種、秋天兩種

export class Motes {
  constructor(stage, land, vfx) {
    this.vfx = vfx; this.bits = { value: PIECES.map(() => new THREE.Vector4()) }; this.face = { value: new THREE.Vector4() }; // face：這附近不要飄東西（位置、多大），大小 0 就是沒有
    const rand = dice(808), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(COUNT * 4); for (let i = 0; i < seed.length; i++) seed[i] = rand();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = COUNT;
    const mesh = stage.add(new THREE.Mesh(g, material({ uniforms: { ...land.uniforms, tPaint: vfx.uniforms.tPaint, uBit: this.bits, uFace: this.face }, vertex: VERTEX, fragment: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))); mesh.renderOrder = ORDER.motes;
  }
  ready() { PIECES.forEach((name, i) => this.bits.value[i].set(...this.vfx.rect(name).slice(0, 4))); }
}
