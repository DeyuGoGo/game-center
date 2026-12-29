// 一次畫很多份同樣的小東西：每一份的位置、顏色放在陣列裡，每一格重填，只把用到的那一段送去顯示卡。
import * as THREE from '../../vendor/three.module.min.js';

export class Herd {
  constructor(max, corners, faces, fields) {
    this.max = max; this.n = 0; this.a = {}; this.meshes = [];
    const g = this.geometry = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex(faces); g.instanceCount = 0;
    for (const [name, size] of Object.entries(fields)) { this.a[name] = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, this.a[name]); }
  }
  // 拿下一份的編號；滿了就回 -1
  next() { return this.n < this.max ? this.n++ : -1; }
  // 用這份資料的物件（主畫面、影子）。這一格沒有東西時整個不畫
  wear(mesh) { this.meshes.push(mesh); mesh.visible = false; return mesh; }
  flush() {
    const { n } = this; this.n = 0; this.geometry.instanceCount = n; for (const m of this.meshes) m.visible = n > 0; if (!n) return;
    for (const b of Object.values(this.a)) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }
  }
}
