// 一局遊戲在這台電腦上怎麼往前走：收到一拍一拍的指令，照順序算規則，畫面再把中間補順。
import { DT } from '../sim/math.js';
import { createWorld, digest, step } from '../sim/world.js';

const WANT = 2, RUSH = 40, SLICE = 22, MARK = 300; // 手上想留幾拍、落後幾拍就快轉、快轉一次最多算幾毫秒、幾拍核對一次
const { max, min } = Math;

export class Session {
  constructor(info, link) {
    Object.assign(this, { info, link, seat: info.seat, turns: [], acc: 0, alpha: 0, behind: 0, frozen: false });
    this.world = createWorld(info);
    if (info.log) this.replay(info);
  }
  get me() { return this.world.heroes[this.seat]; }
  // 中途接回來：把前面每一拍的指令都補上，再快轉追上去
  replay({ n, log }) { const at = new Map(log); for (let i = 1; i <= n; i++) this.turns.push(at.get(i) ?? NONE); this.behind = n; }
  feed(m) { this.turns.push(m.c ?? NONE); }
  order(c) { this.link.order(c); }

  // onTick(world, 是不是在快轉)
  advance(dt, onTick) {
    if (this.link.paused || this.frozen) return;
    if (!this.link.local && this.turns.length > RUSH) { this.rush(onTick); return; }
    this.behind = 0;
    const lean = this.link.local ? 0 : max(-.08, min(.6, (this.turns.length - WANT) * .07)); // 存太多就走快一點，快沒了就慢一點
    this.acc += dt * (1 + lean);
    while (this.acc >= DT) {
      const now = this.turns.shift() ?? (this.link.local ? this.link.next() : null);
      if (!now) { this.acc = DT; break; } // 網路慢了：停在最後一拍等
      this.acc -= DT; this.one(now, onTick, false);
    }
    this.alpha = min(1, this.acc / DT);
  }
  rush(onTick) {
    const stop = performance.now() + SLICE; this.behind = this.turns.length;
    while (this.turns.length > WANT && performance.now() < stop) this.one(this.turns.shift(), onTick, true);
    this.acc = 0; this.alpha = 1;
  }
  one(commands, onTick, fast) {
    const w = this.world; step(w, commands); onTick(w, fast);
    if (w.tick % MARK === 0) this.link.mark(w.tick, digest(w));
  }
}
const NONE = Object.freeze([]);
