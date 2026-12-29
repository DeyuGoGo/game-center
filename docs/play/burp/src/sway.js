// 會晃的東西：馬尾、緞帶與側髮用彈簧骨鏈，裙襬用一圈彈簧瓣。
import * as THREE from 'three';

const [A, B, C, D, E] = Array.from({ length: 5 }, () => new THREE.Vector3());
const [Q, R] = [new THREE.Quaternion(), new THREE.Quaternion()];
const STILL = new THREE.Quaternion();
// 根部移動或轉身時，整條鏈直接跟上的比例；剩下的才拿來甩，急轉身時馬尾才不會繞到臉前。
const CARRY = 0.8;
// 一格移動超過這個距離就是換場，頭髮直接回原位，不要整條飛過去。
const JUMP = 0.6;

// bones 依序串接；tip 是最後一節末端相對於它自己的位置。bend 是每節最多彎多少（弧度），長馬尾急停才不會折成刺。回傳的函式每格呼叫，balls 是要避開的球 [位置, 半徑]。
export function springChain(bones, tip, { stiff = 34, drag = 4.5, gravity = 2.2, bend = Math.PI } = {}) {
  const joints = bones.map((bone, i) => {
    const rest = i + 1 < bones.length ? bones[i + 1].position.clone() : new THREE.Vector3(...tip);
    return { bone, len: rest.length(), axis: rest.normalize(), now: null, was: new THREE.Vector3() };
  });
  const root = { at: null, turn: new THREE.Quaternion() };
  const follow = () => {
    bones[0].updateWorldMatrix(true, false); A.setFromMatrixPosition(bones[0].matrixWorld); bones[0].parent.getWorldQuaternion(Q);
    if (root.at?.distanceTo(A) > JUMP) joints.forEach((j) => { j.now = null; });
    else if (root.at) {
      R.copy(root.turn).invert().premultiply(Q).slerp(STILL, 1 - CARRY); E.copy(A).sub(root.at).multiplyScalar(CARRY);
      joints.forEach((j) => j.now && [j.now, j.was].forEach((v) => v.sub(root.at).applyQuaternion(R).add(root.at).add(E)));
    }
    root.at = (root.at ?? new THREE.Vector3()).copy(A); root.turn.copy(Q);
  };
  // 碰到頭或肩膀就貼住，速度歸零；留著速度會一直繞著球打轉。
  const push = (j, len, [at, r]) => {
    C.copy(j.now).sub(at);
    if (C.lengthSq() >= r * r) return;
    j.now.copy(C.setLength(r).add(at)).sub(A).setLength(len).add(A); j.was.copy(j.now);
  };
  const limit = (j, len) => {
    C.copy(j.now).sub(A).divideScalar(len); const along = C.dot(B);
    if (along >= Math.cos(bend)) return;
    D.copy(C).addScaledVector(B, -along).normalize();
    j.now.copy(A).addScaledVector(B, Math.cos(bend) * len).addScaledVector(D, Math.sin(bend) * len);
  };
  return (dt, balls = []) => {
    const n = Math.max(1, Math.round(dt * 60)); const h = dt / n;
    follow();
    joints.forEach((j) => {
      j.bone.quaternion.identity();
      j.bone.updateWorldMatrix(false, false);
      A.setFromMatrixPosition(j.bone.matrixWorld);
      j.bone.parent.getWorldQuaternion(Q);
      const len = j.len * j.bone.matrixWorld.getMaxScaleOnAxis();
      B.copy(j.axis).applyQuaternion(Q);
      if (!j.now) { j.now = A.clone().addScaledVector(B, len); j.was.copy(j.now); }
      for (let i = 0; i < n; i += 1) {
        C.copy(j.now).sub(j.was).multiplyScalar(Math.exp(-drag * h));
        j.was.copy(j.now);
        j.now.add(C).addScaledVector(B, stiff * len * h * h * 10).addScaledVector(D.set(0, -1, 0), gravity * h * h);
        j.now.sub(A).setLength(len).add(A);
        balls.forEach((ball) => push(j, len, ball));
        limit(j, len);
      }
      C.copy(j.now).sub(A).normalize().applyQuaternion(Q.invert());
      j.bone.quaternion.copy(R.setFromUnitVectors(j.axis, C));
      j.bone.updateWorldMatrix(false, false);
    });
  };
}

// 裙襬一圈瓣片：大腿往哪推就往哪掀，再加上加速度的慣性。
export function skirtSprings(bones) {
  const petals = bones.map((bone, i) => ({ bone, a: (i / bones.length) * Math.PI * 2, open: 0, v: 0, turn: 0, w: 0 }));
  const last = new THREE.Vector3(); const speed = new THREE.Vector3(); let yaw = 0;
  return (dt, root, stride) => {
    if (dt <= 0) return;
    A.copy(root.position).sub(last).divideScalar(dt); last.copy(root.position);
    if (A.length() > 12) A.set(0, 0, 0);
    B.copy(A).sub(speed).clampLength(0, 40 * dt); speed.copy(A);
    const [s, c] = [Math.sin(root.rotation.y), Math.cos(root.rotation.y)];
    const back = -(B.x * s + B.z * c) * 0.09; const flow = -(speed.x * s + speed.z * c) * 0.018;
    const spin = THREE.MathUtils.euclideanModulo(root.rotation.y - yaw + Math.PI, Math.PI * 2) - Math.PI; yaw = root.rotation.y;
    petals.forEach((p) => {
      const [front, side] = [Math.cos(p.a), Math.sin(p.a)];
      const push = Math.max(0, ...stride.map((t, i) => t * front * 0.62 * (0.55 + 0.45 * Math.max(0, side * (i ? -1 : 1) + 0.6))));
      const goal = push + (flow + back) * front + 0.03;
      p.v += ((goal - p.open) * 210 - p.v * 15) * dt; p.open = Math.min(0.95, Math.max(-0.05 + push * 0.8, p.open + p.v * dt));
      p.w += ((-spin / dt) * 0.03 - p.turn) * 120 * dt - p.w * 11 * dt; p.turn = Math.max(-0.4, Math.min(0.4, p.turn + p.w * dt));
      // 繞著切線往外掀，再沿圓周甩。
      p.bone.quaternion.setFromAxisAngle(A.set(front, 0, -side), -p.open).multiply(Q.setFromAxisAngle(B.set(side, 0, front), p.turn));
    });
  };
}
