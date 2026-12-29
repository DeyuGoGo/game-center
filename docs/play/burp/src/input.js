// 鍵盤與觸控搖桿。
const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const held = new Set();
let stick = { x: 0, z: 0 };

export const clearInput = () => { held.clear(); };
export function moveVector() {
  const keys = [...held].reduce((v, k) => ({ x: v.x + DIRS[k][0], z: v.z + DIRS[k][1] }), stick);
  const len = Math.hypot(keys.x, keys.z);
  return len > 1 ? { x: keys.x / len, z: keys.z / len } : keys;
}

function bindStick() {
  const pad = document.getElementById('stick');
  const knob = pad.firstElementChild;
  const move = (e) => {
    const r = pad.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    const z = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const len = Math.max(1, Math.hypot(x, z));
    stick = { x: x / len, z: z / len };
    knob.style.transform = `translate(${stick.x * 34}px, ${stick.z * 34}px)`;
  };
  const stop = () => { stick = { x: 0, z: 0 }; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); move(e); });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) move(e); });
  pad.addEventListener('pointerup', stop);
  pad.addEventListener('pointercancel', stop);
}

export function bindInput({ interact, holdPour, escape, isPouring }) {
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { escape(); return; }
    const onClose = document.activeElement?.dataset?.act;
    if (isPouring() && !onClose && ['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); if (!e.repeat) holdPour(true); return; }
    if (document.body.classList.contains('paneled')) return;
    if (DIRS[e.code]) { held.add(e.code); e.preventDefault(); }
    if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat) { e.preventDefault(); interact(); }
  });
  addEventListener('keyup', (e) => { held.delete(e.code); if (['Space', 'Enter', 'KeyE'].includes(e.code)) holdPour(false); });
  addEventListener('blur', () => { held.clear(); holdPour(false); });
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('#pourBtn')) { e.preventDefault(); holdPour(true); } });
  addEventListener('pointerup', () => holdPour(false));
  addEventListener('pointercancel', () => holdPour(false));
  bindStick();
}
