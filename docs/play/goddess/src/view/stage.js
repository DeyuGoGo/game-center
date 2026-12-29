// 渲染器與鏡頭：影子 → 倒影 → 主畫面 → 後製。主畫面用四倍取樣，樹葉、角色的邊緣才不會有鋸齒。
import * as THREE from '../../vendor/three.module.min.js';
import { U, material } from './light.js';
import { Post } from './post.js';

export const PITCH = 43 * Math.PI / 180, FOV = 34, WATER = -.13; // 鏡頭往下看的角度、水面高度
export const STAND = 1 / Math.cos(PITCH); // 直立的圖片被斜看會變扁，先拉高補回來
const FRONT = 1; // 倒影裡看得到的東西放在這一層
// 畫的先後：地面 → 水 → 腳下的影子和圈 → 地上的特效 → 敵人的紅圈 → 樹、石頭、女神 → 站在床後面的人（單色）→ 人 → 半透明的 → 其他特效 → 紅圈的外框再描一次（特效再亮也看得到）→ 自己（特效太亮時再描一次）→ 花瓣
export const ORDER = { bed: -3, wall: -2, land: -1, water: 5, shade: 8, flats: 10, danger: 11, scene: 12, behind: 13, cast: 14, ghost: 15, fx: 20, edge: 21, echo: 22, struck: 23, motes: 24 };
const FOLLOW = { walk: 9, dash: 1.4 }, CUT = 16; // 鏡頭跟人跟多緊。衝刺時跟鬆一點，連衝好幾次畫面才不會左右甩。CUT：一下子差這麼遠（回城、復活、點小地圖）就直接切過去，不要整張地圖刷過去
const SHADOW = 2048, NEAR_ZOOM = 21, FAR_ZOOM = 40;
const SHAKE = { most: .07, full: .6, fade: 3.3, rest: 1.1 }; // 震動：最多晃多遠、力道多大算滿、多快停下來、多久才又能晃到滿
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.casters = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = this.casters.matrixWorldAutoUpdate = true;
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 3, 130); this.mirror = new THREE.PerspectiveCamera(FOV, 1, 3, 130); this.mirror.layers.set(FRONT); this.mirror.matrixAutoUpdate = false;
    this.top = FAR_ZOOM; this.focus = new THREE.Vector3(0, 0, 4); this.goal = new THREE.Vector3(0, 0, 4); this.dist = this.distGoal = 29; this.extra = 0; this.tilt = 0; this.trauma = 0; this.tired = 0; this.loose = 0;
    this.sunCam = new THREE.OrthographicCamera(-20, 20, 20, -20, -70, 70);
    const depth = new THREE.DepthTexture(SHADOW, SHADOW, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shadow = new THREE.WebGLRenderTarget(SHADOW, SHADOW, { depthTexture: depth, depthBuffer: true });
    U.uShadow.value = depth;
    const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4 }); this.reflection = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.post = new Post(r); this.scale = 1; this.shaking = 1; this.w = this.h = 0;
    this.ray = new THREE.Vector3();
  }
  size(w, h, ratio) {
    const pw = Math.max(2, Math.round(w * ratio)), ph = Math.max(2, Math.round(h * ratio));
    if (pw === this.pw && ph === this.ph && w === this.w) return;
    Object.assign(this, { w, h, pw, ph });
    this.r.setPixelRatio(1); this.r.setSize(pw, ph, false);
    U.uPx.value = ph / 1080; this.main.setSize(pw, ph); this.reflection.setSize(pw >> 1, ph >> 1); this.post.size(pw, ph);
    this.cam.aspect = this.mirror.aspect = w / h;
  }
  // 再重的招也只晃畫面高的百分之一以內、0.3 秒內停。連著來的越晃越小，大招接大招時畫面才不會一直抖
  shake(v) { const k = Math.min(1, v / SHAKE.full) * this.shaking / (1 + this.tired); this.tired += k; this.trauma = Math.max(this.trauma, k); }
  // 鏡頭看的那一點，畫面上一個像素是地上多遠
  get reach() { return 2 * Math.tan(FOV * Math.PI / 360) * this.dist / this.h; }
  zoom(step) { this.distGoal = clamp(this.distGoal + step, NEAR_ZOOM, FAR_ZOOM); }
  // top：最遠能拉多遠（影片拍全地圖時會改）
  look(x, z, snap = false) { this.goal.set(x, 0, z); if (snap || Math.hypot(x - this.focus.x, z - this.focus.z) > CUT) this.focus.copy(this.goal); }
  // tilt：比平常放低多少（結局推近時用）
  moveCamera(dt, t) {
    const rate = FOLLOW.walk + (FOLLOW.dash - FOLLOW.walk) * this.loose; this.focus.x = damp(this.focus.x, this.goal.x, rate, dt); this.focus.z = damp(this.focus.z, this.goal.z, rate, dt); this.dist = damp(this.dist, Math.min(this.top, this.distGoal + this.extra), 8, dt);
    this.trauma = Math.max(0, this.trauma - dt * SHAKE.fade); this.tired *= Math.exp(-dt * SHAKE.rest);
    const s = this.trauma * this.trauma * SHAKE.most, ox = (Math.sin(t * 57) + Math.sin(t * 33 + 2)) * s, oz = (Math.sin(t * 49 + 1) + Math.sin(t * 41)) * s;
    const c = this.cam, x = this.focus.x + ox, z = this.focus.z + oz, pitch = PITCH + this.tilt;
    c.position.set(x, .8 + Math.sin(pitch) * this.dist, z + Math.cos(pitch) * this.dist);
    c.up.set(0, 1, 0); c.lookAt(x, .8, z); c.far = this.dist + 75; c.updateProjectionMatrix(); c.updateMatrixWorld();
    U.uEye.value.copy(c.position); U.uFocus.value.set(x, 0, z); U.uStep.value = 2 * c.far * c.near / ((c.far - c.near) * this.dist * this.dist);
  }
  // 畫面座標（-1～1）對到地上哪一點。
  ground(nx, ny) {
    const c = this.cam.position, v = this.ray.set(nx, ny, .5).unproject(this.cam).sub(c), k = -c.y / Math.min(-.02, v.y);
    return [c.x + v.x * k, c.z + v.z * k];
  }
  project(v, x, y, z) { v.set(x, y, z).project(this.cam); return [(v.x * .5 + .5) * this.w, (.5 - v.y * .5) * this.h, v.z]; }

  // 直立圖片上「腳底往上 h」的那一點，換成世界座標；near：往鏡頭靠多少，免得被自己擋住。k 是跟著要縮的倍率。
  lift(x, z, h, near = 1.5, y = 0) { const c = this.cam.position, px = x, py = y + Math.cos(PITCH) * h, pz = z - Math.sin(PITCH) * h, d = Math.hypot(px - c.x, py - c.y, pz - c.z), k = 1 - near / d; return { x: c.x + (px - c.x) * k, y: c.y + (py - c.y) * k, z: c.z + (pz - c.z) * k, k }; }

  add(object, { front = false } = {}) { object.traverse?.(o => { o.frustumCulled = false; if (front) o.layers.enable(FRONT); }); this.scene.add(object); return object; }
  // 影子：和主畫面共用同一份形狀，只換成寫深度的材質。
  cast(source, mat) { const m = source.isInstancedMesh ? new THREE.InstancedMesh(source.geometry, mat, source.count) : new THREE.Mesh(source.geometry, mat); if (source.isInstancedMesh) m.instanceMatrix = source.instanceMatrix; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.source = source; this.casters.add(m); return m; }

  drawShadow() {
    const s = this.sunCam, dir = U.uSun.value, half = 21 * Math.max(1, this.dist / 29), texel = half * 2 / SHADOW, v = this.ray;
    Object.assign(s, { left: -half, right: half, top: half, bottom: -half });
    s.position.set(0, 0, 0).addScaledVector(dir, 1); s.up.set(0, 0, -1); s.lookAt(0, 0, 0); s.updateMatrixWorld();
    // 對齊影子貼圖的格子，鏡頭移動時影子邊緣才不會抖。
    v.set(this.focus.x, 0, this.focus.z - 4).applyMatrix4(s.matrixWorldInverse); v.x = Math.round(v.x / texel) * texel; v.y = Math.round(v.y / texel) * texel; v.applyMatrix4(s.matrixWorld);
    s.position.copy(v); s.updateMatrixWorld(); s.updateProjectionMatrix();
    U.uShadowMatrix.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse);
    for (const m of this.casters.children) { const o = m.userData.source; if (!o) continue; m.visible = o.visible; m.matrix.copy(o.matrixWorld); if (o.isInstancedMesh) m.count = o.count; }
    U.uShadow.value = null;
    this.r.setRenderTarget(this.shadow); this.r.clear(true, true, false); this.r.render(this.casters, s);
    U.uShadow.value = this.shadow.depthTexture;
  }
  drawMirror() {
    const c = this.cam, m = this.mirror;
    m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    const flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * WATER, 0, 0, 1, 0, 0, 0, 0, 1);
    m.matrixWorld.multiplyMatrices(flip, c.matrixWorld); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.matrixWorldAutoUpdate = false;
    U.uClip.value = 1; this.r.setRenderTarget(this.reflection); this.r.setClearColor(U.uFog.value, 0); this.r.clear(true, true, false); this.r.render(this.scene, m); U.uClip.value = 0;
  }
  render(dt, mood) {
    this.r.info.reset();
    this.drawShadow(); this.drawMirror();
    this.r.setRenderTarget(this.main); this.r.setClearColor(U.uFog.value, 1); this.r.clear(true, true, false); this.r.render(this.scene, this.cam);
    this.post.render(this.main.texture, mood, dt);
  }
}
export { material };
