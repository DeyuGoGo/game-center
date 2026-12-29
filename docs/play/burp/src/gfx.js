// 渲染器、天空與環境反射，並依效能自動降級。
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { createPost } from './post.js';

// 動畫感的雲：邊緣乾脆，只有亮、暗兩個顏色。
const skyShader = {
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 cloud; uniform vec3 dim; uniform vec3 sun; uniform float cover; uniform float time; uniform float stars;
    float h(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.13+3.7; a*=.5; } return s; }
    float pile(vec3 d){ return fbm(vec3(d.x,d.y*1.9,d.z)*3.4+vec3(time*.005,0.,time*.002)) + .13 - abs(d.y-.13)*.62; }
    void main(){ vec3 d=normalize(vDir); float y=clamp(d.y,0.,1.); vec3 c=mix(low,mid,smoothstep(0.,.2,y)); c=mix(c,top,smoothstep(.14,.7,y));
      vec3 s=floor(d*170.); float twinkle=step(.9972,h(s))*stars*smoothstep(.06,.4,y); c+=twinkle*(.5+.5*h(s+3.));
      float p=pile(d); float m=smoothstep(.5,.522,p)*cover; float lit=smoothstep(-.012,.02,p-pile(normalize(d+sun*.07)));
      float wisp=smoothstep(.6,.66,fbm(vec3(d.x*1.6,d.y*13.,d.z*1.6)+7.))*smoothstep(.25,.5,y)*cover*.4;
      c=mix(c,cloud,wisp); c=mix(c,mix(dim,cloud,lit),m*smoothstep(-.01,.05,d.y)); gl_FragColor=vec4(c,1.); }`,
};

export function createSky(scene) {
  const color = () => ({ value: new THREE.Color() });
  const uniforms = { top: color(), mid: color(), low: color(), cloud: color(), dim: color(), sun: { value: new THREE.Vector3(0, 1, 0) }, cover: { value: 1 }, time: { value: 0 }, stars: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), new THREE.ShaderMaterial({ ...skyShader, uniforms, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);
  return { dome, uniforms };
}

function occlusion(scene, camera) {
  const ao = new GTAOPass(scene, camera, 4, 4);
  ao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.6, thickness: 0.4, scale: 1.25, samples: 6, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
  // 直接拿主畫面的深度算遮蔽，不必把整個場景再畫一次。
  ao._renderGBuffer = false;
  ao.output = GTAOPass.OUTPUT.Off;
  [ao.gtaoMaterial, ao.pdMaterial].forEach((m) => { m.defines.NORMAL_VECTOR_TYPE = 0; m.needsUpdate = true; });
  return ao;
}

export function createRenderer(canvas, scene, camera) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const ao = occlusion(scene, camera);
  const post = createPost(renderer, scene, camera, ao);

  let level = 0;
  const RATIOS = [Math.min(devicePixelRatio, 1.5), Math.min(devicePixelRatio, 1.2), 1];
  const resize = () => {
    const ratio = RATIOS[Math.min(level, 2)];
    const [w, h] = [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    post.resize(w, h);
    ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    ao.enabled = level < 3;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  // 連續掉到 40 幀以下就降一級；分頁切走造成的長停頓不算。
  let slow = 0;
  const watch = (ms) => {
    if (ms > 1000 || level >= 3 || document.hidden) return;
    slow = Math.max(0, slow + (ms > 24 ? Math.min(3, ms / 24) : -0.7));
    if (slow > 60) { level += 1; slow = 0; resize(); }
  };
  // 把畫面中心移到面板沒蓋住的地方（比例，正值代表內容往左、往上）。
  const shift = (x, y) => camera.setViewOffset(innerWidth, innerHeight, Math.round(x * innerWidth), Math.round(y * innerHeight), innerWidth, innerHeight);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env = null;
  const setEnvironment = (sky, ground, intensity) => {
    const s = new THREE.Scene();
    const dome = new THREE.Mesh(sky.dome.geometry, sky.dome.material);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 32), new THREE.MeshBasicMaterial({ color: ground }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3;
    s.add(dome, floor);
    env?.dispose();
    env = pmrem.fromScene(s, 0.02, 0.1, 200);
    scene.environment = env.texture;
    scene.environmentIntensity = intensity;
  };
  // 店裡的倒影：暖色的房間加幾排燈管，地板才有光澤。
  const roomReflection = () => {
    const s = new THREE.Scene();
    const slab = (color, power, size, at, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side })); m.position.set(...at); s.add(m); };
    slab('#7a5d4e', 0.5, [18, 3.6, 14], [0, 0.6, 0], THREE.BackSide);
    [-6.4, 0.3, 4.6].forEach((x) => [3.6, -0.4].forEach((z) => slab('#fff0d4', 7, [0.3, 0.06, 2.6], [x, 2.0, z])));
    slab('#ffd9a0', 2.6, [13, 1.5, 0.1], [1.9, 1.3, -6.6]); slab('#bfe0ff', 1.5, [16, 1.9, 0.1], [0, 0.6, 6.8]);
    return pmrem.fromScene(s, 0.012, 0.1, 40).texture;
  };
  return { renderer, resize, watch, shift, post, ao, setEnvironment, roomReflection, get level() { return level; }, render: () => { renderer.info.reset(); post.render(); } };
}
