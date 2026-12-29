// 水池：漣漪是真的在算（走過去、打到水面都會起波），上面映出角色、樹和月光。
import * as THREE from '../../vendor/three.module.min.js';
import { LAND, SHORE, poolGeometry } from './land.js';
import { U, material } from './light.js';
import { ORDER, WATER } from './stage.js';

const SIZE = 384, AREA = 27; // 波紋圖的格數、蓋住多大的範圍
const FULL = 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const DROPS = 28;

export class Water {
  constructor(stage, land) {
    this.stage = stage;
    const rt = () => new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.a = rt(); this.b = rt(); this.drops = Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 0, 0)); this.count = 0; this.left = 0;
    this.sim = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, uDrop: { value: this.drops }, uTime: U.uTime },
      vertexShader: FULL, fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec4 uDrop[${DROPS}]; uniform float uTime;
      void main(){ vec2 e=vec2(1./${SIZE}.,0.); vec4 c=texture(tA,vUv); float s=texture(tA,vUv+e.xy).r+texture(tA,vUv-e.xy).r+texture(tA,vUv+e.yx).r+texture(tA,vUv-e.yx).r;
      float v=c.g+(s*.25-c.r)*1.35; v*=.976; float h=(c.r+v)*.994; vec2 p=(vUv-.5)*${AREA}.; for(int i=0;i<${DROPS};i++){ float d=length(p-uDrop[i].xy)/uDrop[i].z; if(uDrop[i].w!=0.&&d<1.) h+=uDrop[i].w*(cos(d*3.14159)*.5+.5); } o=vec4(clamp(h,-2.,2.),v,0.,1.); }` });
    this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const q = new THREE.Mesh(g, this.sim); q.frustumCulled = false; this.scene.add(q); this.cam = new THREE.Camera();
    this.uniforms = { ...land.uniforms, tWave: { value: this.a.texture }, tMirror: { value: stage.reflection.texture }, uRes: { value: new THREE.Vector2() }, uNight: { value: 1 } };
    const mesh = new THREE.Mesh(poolGeometry(WATER), material({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertex: 'out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragment: `in vec3 vP; ${LAND} ${SHORE} const float RIPPLE=3.2; uniform sampler2D tWave, tMirror; uniform vec2 uRes; uniform float uNight;
      float wave(vec2 p){ return texture(tWave,p/${AREA}.+.5).r; }
      void main(){ float inside=shore(along(vP,0.)); if(inside<.004) discard; vec2 p=vP.xz; float e=.09, t=uTime; float hx=wave(p+vec2(e,0.))-wave(p-vec2(e,0.)), hz=wave(p+vec2(0.,e))-wave(p-vec2(0.,e)); hx*=RIPPLE; hz*=RIPPLE;
        vec2 n=vec2(noise(p*1.3+t*vec2(.35,.22))-noise(p*1.3+vec2(.5,0.)+t*vec2(.35,.22)),noise(p*1.3+t*vec2(.35,.22))-noise(p*1.3+vec2(0.,.5)+t*vec2(.35,.22)))*.17;
        n+=vec2(noise(p*3.7-t*vec2(.5,-.4))-.5,noise(p*3.7+9.-t*vec2(.4,.5))-.5)*.055; n+=vec2(hx,hz)*.62; vec3 N=normalize(vec3(-n.x,1.,-n.y));
        vec3 V=normalize(uEye-vP); float f=.055+.945*pow(1.-max(0.,dot(N,V)),4.2); f=clamp(f*1.7+.10,0.,.92);
        vec2 uv=gl_FragCoord.xy/uRes+vec2(N.x+(noise(vec2(p.x*.7,p.y*4.6-t*.9))-.5)*.16,-N.z)*.055; vec4 mir=vec4(0.); for(int i=0;i<9;i++) mir+=texture(tMirror,uv+vec2(0.,float(i-4)*.0085)); mir/=9.; mir.rgb*=.72; // 倒影上下拉糊、左右晃，才像映在水裡，不像水底有一張圖
        vec3 sky=mix(uSky*1.25,uFog*1.1,.35)+uSunColor*.05; vec3 r=mix(sky,mir.rgb,mir.a);
        vec3 H=normalize(uSun+V); vec3 F=normalize(vec3(-n.x*1.6,1.,-n.y*1.6)); // 月光：一道一道橫的碎光，集中在一條光路上
        float road=pow(max(0.,dot(N,H)),26.), dash=noise(vec2(p.x*1.5+t*.25,p.y*6.5-t*.9))*noise(vec2(p.x*2.6-t*.4,p.y*9.+t*.7)); float g=smoothstep(.42,.66,dash)*road*1.05+road*.04; float sh=shadowAt(vP,vec3(0.,1.,0.));
        vec3 body=vec3(.015,.115,.23)*(uSunColor*.6+uSky)*1.3+vec3(.05,.20,.26)*lampLight(vP,vec3(0.,1.,0.),.8);
        float k=poolEdge(p), rip=abs(hx)+abs(hz); float line=smoothstep(.055,.0,abs(k-.10-.05*sin(t*1.3+p.x*1.7+p.y*2.3)-noise(p*2.6+t*.3)*.08)); float foam=clamp(line*.55+smoothstep(.07,.0,k)*.6+smoothstep(.10,.42,rip)*.55,0.,1.);
        vec3 c=body*.62*(1.-f)+r*f+uSunColor*g*sh+foam*(uSunColor*.5+uSky+lampLight(vP,vec3(0.,1.,0.),.8))*.62; float a=clamp(.62*(1.-f)+f+foam*.6,0.,1.);
        for(int i=0;i<${12};i++){ vec3 L=uLamp[i].xyz-vP; float d=length(L), near=smoothstep(uLamp[i].w*1.6,uLamp[i].w*.9,d); if(near<=0.) continue; vec3 h=normalize(L/d+V); c+=uLampColor[i]*near*(pow(max(0.,dot(F,h)),120.)*(.22+.95*smoothstep(.24,.54,dash))+pow(max(0.,dot(N,h)),22.)*.04); }
        outC=vec4(c,a)*inside; }` }));
    mesh.renderOrder = ORDER.water; stage.add(mesh);
  }
  // 在水面上點一下：x、z、半徑、力道。壞掉的數字擋在這裡，進了波紋圖就會一路傳染到整個水面
  drop(x, z, r, power) {
    if (!(Math.abs(x) <= AREA / 2 && Math.abs(z) <= AREA / 2 && r > 0 && power)) return;
    this.drops[this.count % DROPS].set(x, z, r, power); this.count++;
  }
  step(dt) {
    this.uniforms.uRes.value.set(this.stage.pw, this.stage.ph); this.left = Math.min(.05, this.left + dt);
    while (this.left >= 1 / 60) {
      this.left -= 1 / 60; this.sim.uniforms.tA.value = this.a.texture; this.stage.r.setRenderTarget(this.b); this.stage.r.render(this.scene, this.cam);
      [this.a, this.b] = [this.b, this.a]; for (const d of this.drops) d.w = 0; this.count = 0;
    }
    this.uniforms.tWave.value = this.a.texture;
  }
}
