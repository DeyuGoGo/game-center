// 一個房間：誰坐哪個位子、選了誰、準備好沒。伺服器和自己玩共用同一份，這裡不碰連線。
import { ORDERS } from '../sim/commands.js';
import { HERO_IDS, HEROES } from '../sim/heroes.js';
import { STYLES } from '../sim/styles.js';
import { HARD } from '../sim/world.js';

export const SEATS = 8, NAME_MAX = 10, FOUR = 4;
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);
export const cleanName = v => text(v, NAME_MAX), cleanSay = v => text(v, 60);

export class Room {
  constructor(code = '', dice = Math.random) { this.code = code; this.dice = dice; this.seats = Array(SEATS).fill(null); this.hard = 'normal'; this.host = null; this.state = 'lobby'; }
  seatOf(id) { return this.seats.findIndex(s => s?.id === id); }
  get people() { return this.seats.filter(s => s && !s.bot); }
  get empty() { return !this.people.some(s => s.here); }

  join(id, name) {
    const i = this.seats.findIndex(s => !s), spare = i >= 0 ? i : this.seats.findIndex(s => s?.bot);
    if (spare < 0 || this.state !== 'lobby') return -1;
    this.seats[spare] = { id, name: cleanName(name) || `玩家${spare + 1}`, hero: null, style: null, ready: false, bot: false, here: true };
    this.host ??= id;
    return spare;
  }
  leave(id) {
    const i = this.seatOf(id);
    if (i < 0) return;
    if (this.state === 'lobby') this.seats[i] = null; else this.seats[i].here = false;
    if (this.host === id) this.host = this.people.find(s => s.here)?.id ?? null;
  }
  back(id) { const s = this.seats[this.seatOf(id)]; if (s) s.here = true; this.host ??= id; return !!s; }

  // style 沒給或不是他的，就用第一條
  pick(id, hero, style) {
    const me = this.seats[this.seatOf(id)];
    if (!me || !HERO_IDS.includes(hero) || this.state !== 'lobby') return;
    const other = this.seats.find(s => s && s !== me && s.hero === hero);
    if (other && !other.bot) return; // 別人先選了
    me.hero = hero; me.style = (STYLES[hero].find(s => s.id === style) ?? STYLES[hero][0]).id;
    if (other) Object.assign(other, this.robot()); // 電腦讓出來，換一個角色也換名字
  }
  any(list) { return list[Math.floor(this.dice() * list.length)]; }
  // 電腦隊友：挑一個沒人用的角色，兩條流派隨便走一條
  robot() { const used = new Set(this.seats.map(s => s?.hero)), hero = this.any(HERO_IDS.filter(h => !used.has(h))); return { hero, style: this.any(STYLES[hero]).id, name: HEROES[hero].name }; }
  ready(id, on) { const s = this.seats[this.seatOf(id)]; if (s && this.state === 'lobby') s.ready = !!on && !!s.hero; }
  setHard(id, hard) { if (id === this.host && Object.hasOwn(HARD, hard) && this.state === 'lobby') this.hard = hard; }
  addBot(id) { const i = this.seats.findIndex(s => !s); if (id !== this.host || i < 0 || this.state !== 'lobby') return; this.seats[i] = { id: `bot${i}`, ready: true, bot: true, here: true, ...this.robot() }; }
  // 房主移走一個位子：電腦隨時可以；真人只有還沒準備好的（掛在結算頁不回來，大家就開不了下一局）。回傳被請走的是誰
  remove(id, i) {
    const s = Number.isInteger(i) ? this.seats[i] : null; if (!s || id !== this.host || s.id === id || this.state !== 'lobby' || !s.bot && s.ready) return null;
    this.seats[i] = null; return s.bot ? null : s.id;
  }
  // 湊滿四個人：一開房間就能直接開打
  fill(id, count = FOUR) { while (this.seats.filter(Boolean).length < count) this.addBot(id); }

  canStart(id) { return id === this.host && this.state === 'lobby' && this.people.every(s => s.hero && (s.ready || s.id === this.host)); }
  start(id) {
    if (!this.canStart(id)) return null;
    this.state = 'play';
    const taken = this.seats.map((s, i) => s && i).filter(i => i !== null);
    for (const i of taken) if (this.seats[i].bot) this.seats[i].name = HEROES[this.seats[i].hero].name;
    this.order = taken.map(i => this.seats[i].id);
    return { seed: Math.floor(this.dice() * 2 ** 31), hard: this.hard, players: taken.map(i => { const { hero, style, name, bot } = this.seats[i]; return { hero, style, name, bot }; }) };
  }
  playerOf(id) { return this.order?.indexOf(id) ?? -1; }
  // 打完一局：人留著、角色留著，重新準備
  reset() { this.state = 'lobby'; this.order = null; this.seats = this.seats.map(s => s && (s.bot || s.here) ? { ...s, ready: s.bot } : null); }
  view() { return { code: this.code, host: this.host, hard: this.hard, state: this.state, seats: this.seats.map(s => s && { ...s }) }; }
}

// ── 一拍一拍的指令 ──
const KINDS = new Set(ORDERS), WORD = /^[a-zA-Z]{1,12}$/;
const near = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1000 ? Math.round(v * 100) / 100 : undefined;
// 只留下認得的欄位；其餘一律丟掉。真正合不合規則由 src/sim/commands.js 再查一次。
export function tidy(c) {
  if (!c || typeof c !== 'object' || !KINDS.has(c.k)) return null;
  const out = { k: c.k };
  for (const axis of ['x', 'z']) if (near(c[axis]) !== undefined) out[axis] = near(c[axis]);
  if (Number.isInteger(c.id) && c.id >= 0 || typeof c.id === 'string' && WORD.test(c.id)) out.id = c.id;
  if (Number.isInteger(c.i) && c.i >= 0 && c.i < 16) out.i = c.i;
  for (const word of ['key', 'type']) if (typeof c[word] === 'string' && WORD.test(c[word])) out[word] = c[word];
  return out;
}
const PER_TURN = 12; // 一個人一拍最多幾個指令
export class Turns {
  constructor() { this.n = 0; this.box = []; this.log = []; }
  put(seat, c) { if (this.box.filter(b => b[0] === seat).length < PER_TURN) this.box.push([seat, c]); }
  next() { const now = this.box; this.box = []; this.n++; if (now.length) this.log.push([this.n, now]); return now; }
}
