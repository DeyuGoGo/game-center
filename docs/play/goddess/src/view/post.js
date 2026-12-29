// 後製：光暈、上下緣的淺景深、調色、暗角、去鋸齒。
import * as THREE from '../../vendor/three.module.min.js';
import { U } from './light.js';

const VERTEX = 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = 'precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D tA; uniform vec2 uPx;\n';
const pass = (body, uniforms = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, uPx: { value: new THREE.Vector2() }, ...uniforms }, vertexShader: VERTEX, fragmentShader: HEAD + body });

const DOWN = `uniform float uFirst; vec3 s(vec2 d){ vec3 c=min(texture(tA,vUv+d*uPx).rgb,vec3(40.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.9,2.2,l)/(1.+l*.12); } return c; }
void main(){ vec3 c=s(vec2(0.))*.125; c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; c+=(s(vec2(0,-2))+s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2)))*.0625; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; o=vec4(c,1.); }`;
const UP = `uniform sampler2D tB; uniform float uK; vec3 t(vec2 d){ return texture(tA,vUv+d*uPx).rgb; }
void main(){ vec3 c=t(vec2(0.))*4.+(t(vec2(-1,0))+t(vec2(1,0))+t(vec2(0,-1))+t(vec2(0,1)))*2.+t(vec2(-1,-1))+t(vec2(1,-1))+t(vec2(-1,1))+t(vec2(1,1)); o=vec4(texture(tB,vUv).rgb+c/16.*uK,1.); }`;
// 淺景深：越靠上下緣越糊，亮點會散成小圓。
const BLUR = `uniform float uAspect; void main(){ vec3 c=vec3(0.); float w=0.; float y=vUv.y, k=smoothstep(.87,1.10,y)+smoothstep(.07,-.10,y)*.8; float r=k*.0050;
for(int i=0;i<22;i++){ float a=float(i)*2.39996,q=sqrt((float(i)+.5)/22.); vec2 d=vec2(cos(a),sin(a)*uAspect)*q*r; vec3 s=min(texture(tA,vUv+d).rgb,vec3(12.)); float b=1.+max(0.,max(s.r,max(s.g,s.b))-.8)*1.6; c+=s*b; w+=b; } o=vec4(c/w,k); }`;
const FINAL = `uniform sampler2D tBloom, tBlur; uniform vec3 uLift, uGain, uShade, uGlow; uniform float uExposure, uSat, uPunch, uVignette, uTime, uHurt, uGray, uDawn; uniform vec2 uCenter; float h1(float x){ return fract(sin(x*127.1)*43758.5453); } float n1(float x){ float i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
vec3 curve(vec3 x){ x=max(vec3(0.),x); return (x*(1.9*x+.06))/(x*(1.75*x+.66)+.11); }
void main(){ vec3 c=texture(tA,vUv).rgb; vec4 b=texture(tBlur,vUv); c=mix(c,b.rgb,smoothstep(.04,.42,b.a));
c+=texture(tBloom,vUv).rgb*uGlow; c*=uExposure;
if(uDawn>0.){ vec2 p=(vUv-vec2(.06,1.18))*vec2(1.6,1.); float a=atan(p.x,-p.y)*9.; float ray=smoothstep(.38,.95,n1(a+uTime*.05)*.62+n1(a*2.7-uTime*.08)*.38); c+=vec3(1.,.74,.42)*(ray*.17+.012)*smoothstep(1.75,.15,length(p))*uDawn; } // 贏的時候，晨光從左上角照進來
float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=curve(c*uGain+uLift*(1.-smoothstep(0.,.5,l)));
c=mix(c,c*c*(3.-2.*c),uPunch); // 暗的更沉、亮的更亮
l=dot(c,vec3(.3,.59,.11)); c+=uShade*(1.-smoothstep(.0,.42,l))*(1.-c); c=mix(c,vec3(l)*vec3(.86,.93,1.1),uGray);
vec2 q=(vUv-.5)*vec2(1.12,1.); float v=dot(q,q); c*=1.-uVignette*smoothstep(.16,.62,v); c=mix(c,vec3(.62,.05,.08)*(.35+l),uHurt*smoothstep(.10,.46,v));
c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.011; o=vec4(c,dot(c,vec3(.299,.587,.114))); }`; // 一點點雜點，漸層才不會一條一條。轉成螢幕亮度之後才加，暗的地方才不會變粗
const FXAA = `void main(){ vec3 m=texture(tA,vUv).rgb; float M=texture(tA,vUv).a, a=textureLod(tA,vUv+vec2(-.5,-.5)*uPx,0.).a,b=textureLod(tA,vUv+vec2(.5,-.5)*uPx,0.).a,c=textureLod(tA,vUv+vec2(-.5,.5)*uPx,0.).a,d=textureLod(tA,vUv+vec2(.5,.5)*uPx,0.).a;
float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d))); if(hi-lo<max(.045,hi*.12)){ o=vec4(m,1.); return; }
vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float k=max((a+b+c+d)*.03125,.0078125),r=1./(min(abs(dir.x),abs(dir.y))+k); dir=clamp(dir*r,-6.,6.)*uPx;
vec3 p=.5*(texture(tA,vUv+dir*(1./3.-.5)).rgb+texture(tA,vUv+dir*(2./3.-.5)).rgb), q=p*.5+.25*(texture(tA,vUv-dir*.5).rgb+texture(tA,vUv+dir*.5).rgb); float l=dot(q,vec3(.299,.587,.114)); o=vec4(l<lo||l>hi?p:q,1.); }`;

const LEVELS = 6;
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    const rt = o => new THREE.WebGLRenderTarget(4, 4, { ...hdr, ...o });
    this.down = Array.from({ length: LEVELS }, () => rt()); this.up = Array.from({ length: LEVELS - 1 }, () => rt()); this.blurred = rt(); this.graded = rt({ type: THREE.UnsignedByteType });
    this.mDown = pass(DOWN, { uFirst: { value: 0 } }); this.mUp = pass(UP, { tB: { value: null }, uK: { value: 1 } }); this.mBlur = pass(BLUR, { uAspect: { value: 1 } });
    this.mFinal = pass(FINAL, { tBloom: { value: null }, tBlur: { value: null }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uShade: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3(.7, .7, .7) }, uExposure: { value: 1 }, uSat: { value: 1.08 }, uPunch: { value: 0 }, uVignette: { value: .5 }, uTime: U.uTime, uHurt: { value: 0 }, uGray: { value: 0 }, uDawn: { value: 0 }, uCenter: { value: new THREE.Vector2(.5, .5) } });
    this.mFxaa = pass(FXAA); this.final = this.mFinal.uniforms;
  }
  size(w, h) {
    this.w = w; this.h = h;
    this.down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.up.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.blurred.setSize(w >> 1, h >> 1); this.graded.setSize(w, h);
  }
  draw(mat, input, target, w, h) { mat.uniforms.tA.value = input; mat.uniforms.uPx.value.set(1 / w, 1 / h); this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(source, mood) {
    const d = this.down, u = this.up;
    this.mBlur.uniforms.uAspect.value = this.w / this.h; this.draw(this.mBlur, source, this.blurred, this.w, this.h);
    for (let i = 0; i < LEVELS; i++) { this.mDown.uniforms.uFirst.value = i ? 0 : 1; const from = i ? d[i - 1] : { texture: source, width: this.w, height: this.h }; this.draw(this.mDown, from.texture, d[i], from.width, from.height); }
    let top = d[LEVELS - 1];
    for (let i = LEVELS - 2; i >= 0; i--) { this.mUp.uniforms.tB.value = d[i].texture; this.mUp.uniforms.uK.value = .92; this.draw(this.mUp, top.texture, u[i], top.width, top.height); top = u[i]; }
    const f = this.final; f.tBloom.value = top.texture; f.tBlur.value = this.blurred.texture;
    if (mood) { f.uLift.value.set(...mood.lift); f.uGain.value.set(...mood.gain); f.uShade.value.set(...mood.shade); f.uExposure.value = mood.exposure; f.uSat.value = mood.sat; f.uPunch.value = mood.punch; f.uVignette.value = mood.vignette; f.uGlow.value.setScalar(mood.glow); }
    this.draw(this.mFinal, source, this.graded, this.w, this.h); this.draw(this.mFxaa, this.graded.texture, null, this.w, this.h);
  }
}
