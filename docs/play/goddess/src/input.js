// 滑鼠和鍵盤 → 指令。右鍵（左鍵也行）走路和打人；QWER 按住看範圍、放開就出招。
import { skillOf } from './sim/styles.js';
import { canRank } from './sim/commands.js';

const REPEAT = 130, REACH = 46, SKILL = new Set(['q', 'w', 'e', 'r']), PING = { g: 'go', v: 'danger', c: 'help' };
const typing = e => e.target instanceof HTMLInputElement && e.target.type !== 'range';
export class Input {
  constructor(play) {
    this.play = play; this.mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false, last: 0 }; this.aiming = null; this.reach = false; this.overMap = null; this.on = false; this.mode = null;
    const { canvas } = play.app; canvas.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.off = e.target !== canvas; });
    addEventListener('pointerup', () => { this.mouse.down = false; }); addEventListener('blur', () => { this.mouse.down = this.reach = false; this.aiming = null; this.play.scores?.show(false); });
    addEventListener('contextmenu', e => { if (!typing(e)) e.preventDefault(); }); canvas.addEventListener('wheel', e => { if (this.on) play.show.stage.zoom(Math.sign(e.deltaY) * 1.6); }, { passive: true });
    addEventListener('keydown', e => this.key(e)); addEventListener('keyup', e => this.keyUp(e));
  }
  get free() { return this.on && !this.play.menu.open; }
  spot() { return this.play.show.stage.ground(this.mouse.x / innerWidth * 2 - 1, 1 - this.mouse.y / innerHeight * 2); }
  // 滑鼠底下的敵人：圖片很大，抓身體中間一帶
  foe() {
    const { show } = this.play; let best = null, low = 0;
    for (const a of show.actors.map.values()) { if (a.u.kind !== 'foe' || a.dead || a.u.gone || a.u.buffs.some(b => b.stealth)) continue; const [x, y] = show.overlay.spot(a.x, a.y + (a.def?.flies ?? 0), a.z, a.size * .5), d = Math.hypot(x - this.mouse.x, (y - this.mouse.y) * .8) - REACH * .28 - a.size * 13; if (d < low) { low = d; best = a.u; } }
    return best;
  }
  // 有沒有指著床邊的書架
  get shelf() { const { props, overlay } = this.play.show; return props.shelf.under(this.mouse, (...at) => overlay.spot(...at)); }
  down(e) {
    if (!this.free) return;
    this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (this.aiming) { this.aiming = null; return; } // 瞄準中按滑鼠：取消
    if (this.shelf && !this.foe()) { this.play.browse(); return; }
    this.mouse.down = true; this.go(true);
  }
  go(fresh) {
    const { play } = this, f = this.foe(); this.mouse.last = performance.now();
    if (f && fresh) { play.order({ k: 'attack', id: f.id }); play.show.click(f.x, f.z, 'attack'); this.chase = f.id; return; }
    if (!fresh && this.chase) return; if (fresh) this.chase = null;
    const [x, z] = this.spot(); play.order({ k: 'move', x, z }); if (fresh) play.show.click(x, z);
  }
  frame() {
    const { play } = this; if (!this.free) { this.over = play.show.actors.aimed = null; return; }
    if (this.mouse.down && performance.now() - this.mouse.last > REPEAT) this.go(false);
    const over = this.mouse.off || this.aiming ? null : this.foe(), { shelf } = play.show.props; this.over = play.show.actors.aimed = over; if (this.hover !== !!over) { this.hover = !!over; play.app.canvas.classList.toggle('on-foe', this.hover); }
    shelf.hover = !over && !this.aiming && !this.mouse.down && this.shelf;
  }

  key(e) {
    if (!this.on || typing(e)) { if (this.on && e.key === 'Escape') e.target.blur(); return; }
    const key = e.key.toLowerCase(), { play } = this;
    if (e.key === 'Tab') { e.preventDefault(); if (!e.repeat) play.scores.show(true, play.world, play.me); return; }
    if (e.key === 'Escape') { if (this.aiming) this.aiming = null; else if (play.shop.open) play.toggleShop(false); else play.menu.toggle(); return; }
    if (play.menu.open || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); play.talk(); return; }
    if (e.key === ' ') { e.preventDefault(); play.peek = null; return; }
    if (SKILL.has(key)) { this.skill(key, e.shiftKey); return; }
    if (key in PING) { const [x, z] = this.overMap ?? this.spot(); play.ping(PING[key], x, z); return; }
    const act = { a: () => { play.guide.usedA = this.reach = true; const [x, z] = this.spot(); play.order({ k: 'amove', x, z }); play.show.click(x, z, 'attack'); }, s: () => play.order({ k: 'stop' }), d: () => play.drink(), b: () => play.goHome(), t: () => play.changeJob(), p: () => play.toggleShop(), f: () => play.buyNext(), 1: () => play.way(0), 2: () => play.way(1) }[key];
    act?.();
  }
  skill(key, shift) {
    const { play } = this, me = play.me;
    if ((shift || !me.ranks[key]) && canRank(me, key)) { play.rank(key); return; }
    if (shift && me.ranks[key]) { play.deny(key, '沒有點數了'); return; }
    if (play.refuse(key)) return;
    if (play.app.prefs.cast === 'tap' || skillOf(me, key).aim === 'self') { this.fire(key); return; }
    this.aiming = key;
  }
  keyUp(e) { if (e.key === 'Tab') this.play.scores?.show(false); if (e.key.toLowerCase() === 'a') this.reach = false; if (this.aiming && e.key.toLowerCase() === this.aiming) { const key = this.aiming; this.aiming = null; if (this.free) this.fire(key); } }
  fire(key) { const [x, z] = this.spot(); this.play.order({ k: 'cast', key, x, z }); }
  // 直接點圖示：往面對的方向放
  press(key) { const { play } = this, me = play.me; if (!me.ranks[key] && canRank(me, key)) { play.rank(key); return; } if (!play.refuse(key)) play.order({ k: 'cast', key, x: me.x + me.fx * 6, z: me.z + me.fz * 6 }); }
}
