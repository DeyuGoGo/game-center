// 一局裡的聲音：規則每丟出一件事，決定要不要出聲、多大聲、從哪邊來。
import { buffOf, stats } from '../sim/stats.js';
import { FOES } from '../sim/foe-types.js';
import { ITEMS } from '../sim/items.js';
import { nextWaveIn } from '../sim/waves.js';
import { BASIC, FIT, FX, LADDER, LINES, SHOTS, SWINGS, ZONES } from './skills.js';
import { POOF, THUD } from '../view/knock.js';
import { AWAKE, HIT } from '../view/snooze.js';
import { BITES, CALLS, ENTRY, FOE_FX, FOE_SHOTS, HERO_SKIN, NOISY, SKIN, SPLATS, WINDUP } from './foes.js';

const OWNER = { zhao: 'zhaoyun', nobu: 'nobunaga', shang: 'shangxiang', ren: 'renbaling' };
const OTHERS = .42, MATE_BASIC = .3, OTHER_ZONE = .3, MATE_HIT = .14, VOICE_GAP = 1.6, SAY = { me: [4.2, .55], mate: [11, .16] }, CHAT = 22, HEART = .3, SIP = .025, THREE = 3;

export class BattleSound {
  constructor(ears, bgm, mixer) { Object.assign(this, { ears, bgm, mixer }); this.reset(); }
  reset() { this.ears.reset(); Object.assign(this, { lasting: new Map(), spoke: -9, saidBy: new Map(), bounce: { n: 0, at: -9 }, chat: 2, tickAt: 0, tock: 0, heartAt: 0, left: 99, walk: null, drank: 0 }); }
  on(e, w, me) { this.w = w; this.me = me; this[`on_${e.t}`]?.(e, w); }
  who(id) { return this.w.byId[id]; }
  mine(u) { return u === this.me || u?.owner === this.me.id; }
  // 自己的一定響；別人的太密就跳過、也小聲一點
  tone(u, lane, gap, volume = OTHERS) { return this.mine(u) ? { mine: true } : this.ears.thin(lane, gap) ? { volume } : null; }

  // 水池濺起水花（畫面那邊通知）
  wade(x, z, size) { if (this.w && this.ears.gate('wade', .3)) this.ears.layers([['splash', Math.min(.3, .08 + size * .06), 0, 1.5 - Math.min(.4, size * .12)]], x, z, { volume: 1 }); }

  // ── 打架 ──
  on_swing(e) {
    const u = this.who(e.u); if (u?.kind === 'foe') { this.bitten(u, this.who(e.b)); return; } const list = SWINGS[u?.style] ?? SWINGS[u?.look ?? u?.type]; if (!list) return;
    if (e.crit && this.mine(u)) this.ears.layers([['edge', .4, 0, .9]], u.x, u.z, { mine: true }); const tone = list.length && this.tone(u, 'mates', .13, MATE_BASIC); if (tone) this.ears.layers(list, u.x, u.z, tone);
  }
  // 怪物的普攻：打我的都聽得到，打別人的只留幾下
  bitten(u, b) { const big = u.tier > 2; if (b === this.me ? this.ears.gate(big ? 'big-bite' : 'bite', big ? .12 : .09) : this.ears.thin('far-bite', .3)) this.ears.layers(BITES[u.type], u.x, u.z, { mine: b === this.me, volume: b === this.me ? .8 : .28 }); }
  on_shot(e) {
    const u = this.who(e.src); if (!u) return;
    if (u.kind === 'foe') { if (this.ears.gate('foe-shot', .16)) this.ears.layers(FOE_SHOTS[e.k], e.x, e.z, { volume: .75 }); return; }
    if (e.k === 'note') { const tone = this.tone(u, 'mates', .13, .3); if (tone) this.ears.layers([['chime', .3, 0, LADDER[Math.floor(Math.random() * 5)]]], e.x, e.z, tone); return; }
    const list = SHOTS[e.big ? e.k + 'Big' : e.k] ?? SHOTS[e.k]; if (!list?.length) return; const basic = e.k !== 'bark' && e.k !== 'dragon' && e.k !== 'shuriken' && e.k !== 'gust', tone = this.tone(u, e.k === 'yap' ? 'yap' : basic ? 'mates' : `shot-${e.k}`, e.k === 'yap' ? .8 : .13, basic ? MATE_BASIC : OTHERS); if (tone) this.ears.layers(list, e.x, e.z, tone);
  }
  on_shotend(e) { if (SPLATS[e.k] && this.ears.gate('splat', .1)) this.ears.layers(SPLATS[e.k], e.x, e.z, { volume: .8 }); }
  on_hit(e, w) {
    const b = this.who(e.b) ?? (e.b === w.goddess.id ? w.goddess : null), a = this.who(e.a); if (!b) return;
    if (b.kind === 'goddess') { if (this.ears.gate('stir', 4.5)) this.ears.layers([['stir', .8]], b.x, b.z, { mine: true }); return; }
    if (b === this.me) { if (this.ears.gate('hurt', .13)) { const big = e.n > stats(b).hp * .1; this.ears.layers([[HERO_SKIN[b.type] ?? 'cloth', .55], ...(big ? [['heavy', .6]] : [])], b.x, b.z, { mine: true }); } return; }
    if (b.kind !== 'foe' || e.kind === 'dot' || e.kind === 'item') return; // 燒傷和裝備效果有自己的聲音
    const skin = SKIN[b.type] ?? 'fur', own = this.mine(a); if (!(own ? this.ears.gate('own-hit', .07) : this.ears.thin('hit', .12))) return;
    this.ears.layers([[skin, .5], ...(e.crit && own ? [['heavy', .4]] : [])], b.x, b.z, own ? { mine: true } : { volume: MATE_HIT });
  }
  on_die(e) {
    const u = this.who(e.u); if (e.kind === 'pet') { this.ears.layers([['poof', .4]], e.x, e.z); return; }
    if (e.kind === 'lamp') { this.ears.layers([['lampOut', 1], ['danger', .35, .1]], e.x, e.z, { mine: true }); return; }
    if (e.kind === 'hero') { if (u === this.me) this.ears.plain([['deathPlate', .8], ['heart', .8, .25]]); else this.ears.layers([['deathCloth', .7]], e.x, e.z); return; }
    const { tier } = FOES[u.type], own = e.by === this.me.id, call = CALLS[u.type];
    if (u.type === 'clock') { this.ears.plain([['slam2', .9, HIT], ['deathPlate', .4, HIT + .1]], { bus: 'battle' }); return; }
    if (tier === 4) { this.ears.plain([['slam2', .9], ['boom', .7], [call, .8, .05, .78], ['deathPlate', .6, .1], ['slam', .7, THUD], ['poof', 1, POOF, .8]], { bus: 'battle' }); if (!this.bossAlive(u)) this.bgm.cue('clear'); return; }
    if (tier === 3) { this.ears.layers([['deathFur', .9], ['poof', .6], [call, .7, .03, .82]], e.x, e.z, { mine: own, volume: .8 }); return; }
    if (!(own ? this.ears.gate('own-kill', .06) : this.ears.thin('kill', .13))) return;
    this.ears.layers([['poof', own ? .5 : .3], ...(this.ears.gate('yelp', .3) ? [[call, .3, .01, 1.22]] : [])], e.x, e.z, { mine: own });
  }
  on_miss(e) { const u = this.who(e.u); if (u === this.me && this.ears.gate('miss', .25)) this.ears.layers([['dodge', .35]], u.x, u.z, { mine: true }); }
  on_buff(e) { const u = this.who(e.u); if (e.id !== 'stun') return; if (u === this.me) this.ears.layers([['stun', .8]], u.x, u.z, { mine: true }); else if (u?.kind === 'foe' && this.ears.gate('stun', .35)) this.ears.layers([['stun', .3]], u.x, u.z); }
  on_heal(e) { const u = this.who(e.u); if (u === this.me && e.n >= 40 && this.ears.gate('heal', 1.1)) this.ears.sampler.play('heal', { volume: .3, wide: true }); }
  on_shield(e) { const u = this.who(e.u); if (u?.kind === 'hero' && this.ears.gate(u === this.me ? 'my-shield' : 'shield', .5)) this.ears.layers([['shield', u === this.me ? .4 : .2]], u.x, u.z, { mine: u === this.me }); }

  // ── 招式 ──
  on_cast(e) { const u = this.who(e.u); if (u?.kind === 'hero') this.say(u, e.key); }
  on_fx(e) {
    const list = FX[e.k], [head] = e.k.split('.'), type = OWNER[head] ?? head, foe = !list && FOE_FX[e.k];
    if (e.k === 'luna.w' || e.k === 'luna.e2') { this.ring(e, e.k === 'luna.w' ? .7 : .3); return; }
    if (foe) { if (this.ears.gate(e.k, .12)) { const boss = head === 'boss'; this.ears.layers(foe, e.x, e.z, { volume: boss ? 1 : .7, mine: boss }); if (boss) this.mixer.duck(.7, 4, 2.5); } return; }
    if (!list) return;
    const own = e.u === undefined ? type === this.me.type : e.u === this.me.id, fit = FIT[e.k]?.(e) ?? {}, basic = BASIC.has(e.k);
    if (!own && head === 'item') return; // 隊友的裝備效果不出聲
    if (!(own ? this.ears.gate(`my-${e.k}`, .03) : basic ? this.ears.thin('mates', .13) : this.ears.thin(e.k, .12) && this.ears.thin('mate-skill', .07))) return;
    this.ears.layers(fit.also ? [...list, ...fit.also] : list, e.x, e.z, { mine: own, volume: (own ? 1 : basic ? MATE_BASIC : OTHERS) * (fit.volume ?? 1), rate: fit.rate ?? 1 });
    if (own && !basic && head !== 'item') this.mixer.duck(.35, 3, e.k.includes('.r') ? 2 : 0);
  }
  // 露娜的音符：每彈一下高一階
  ring(e, volume) { const b = this.bounce, t = this.ears.now; if (t - b.at < .04) return; b.n = t - b.at > 1.2 ? 0 : b.n + 1; b.at = t; this.ears.layers([['chime', volume, 0, LADDER[b.n % LADDER.length]]], e.x1 ?? e.x, e.z1 ?? e.z, { mine: this.me.type === 'luna' }); }
  on_zone(e) {
    const spec = ZONES[e.k], own = e.src === this.me.id; if (!spec) return;
    const volume = own ? 1 : OTHER_ZONE; this.ears.layers(spec.start, e.x, e.z, { mine: own, volume });
    if (spec.loop) this.lasting.set(e.id, { spec, own, volume, x: e.x, z: e.z, next: this.ears.now + spec.loop[2] }); else if (spec.end) this.lasting.set(e.id, { spec, own, volume, x: e.x, z: e.z, next: Infinity });
  }
  on_zoneend(e) { const z = this.lasting.get(e.id); if (!z) return; this.lasting.delete(e.id); if (z.spec.end) this.ears.layers(z.spec.end, z.x, z.z, { mine: z.own, volume: z.volume }); }
  on_move(e) {
    const f = this.who(e.u); if (!f || f.kind !== 'foe') return;
    if (e.key === 'ring') { const n = 9; this.ears.layers(Array.from({ length: n }, (_, i) => [i % 2 ? 'tock1' : 'tick1', .5 + i * .05, e.wait * (1 - (1 - i / n) ** .6), 1 + i * .03]), f.x, f.z, { mine: true }); return; }
    if (WINDUP[e.key] && this.ears.gate('windup', .5)) this.ears.layers([[WINDUP[e.key], .75]], f.x, f.z, { mine: true });
  }
  // 台詞：同時只有一個人說話，同一個人隔一陣子才再說
  say(u, key) {
    const take = LINES[u.type]?.[key], own = u === this.me, [rest, chance] = own ? SAY.me : SAY.mate, t = this.ears.now; if (take === undefined) return;
    if (t < this.spoke + VOICE_GAP || t < (this.saidBy.get(u.id) ?? -99) + rest || (key !== 'r' && Math.random() > chance)) return;
    const h = this.ears.hear(u.x, u.z); if (!h || (!own && h.volume < .5)) return;
    this.spoke = t; this.saidBy.set(u.id, t); this.ears.sampler.play(`say_${u.type}`, { take, bus: 'voice', volume: (own ? .85 : .42) * h.volume, pan: h.pan * .6, delay: .03 });
  }

  // ── 場上發生的事 ──
  on_wave() { this.bgm.cue('horn', { over: true }); }
  on_boss(e) { this.bgm.cue('bossin'); this.ears.plain(ENTRY[e.type] ?? [], { volume: .8, bus: 'battle' }); }
  on_snooze(e) {
    const f = this.who(e.u), say = list => this.ears.layers(list, f.x, f.z, { mine: true }); this.tickAt = this.ears.now + AWAKE + .5;
    if (e.on) say([['snooze', 1], ['boom', .6, .2]]); else if (e.late) say([['alarm', 1], ['slam', .5]]); else say([['slam2', .8, HIT], ['snooze', 1, HIT + .03], ['alarmShort', 1, AWAKE], ['slam', .5, AWAKE]]); // 先拍到，靜一下，才又響
  }
  on_dawn(e) { const f = this.who(e.u); this.ears.layers([['snooze', 1.1, HIT + .03]], f.x, f.z, { mine: true }); }
  on_toss() { this.ears.layers([['stir', 1.1], ['gust', .8, .1, .8], ['castHoly', .7]], 0, 0, { mine: true }); }
  on_plug() { if (this.ears.gate('plug', .3)) this.ears.layers([['chipHit', .5]], 0, 0); }
  on_wake() { this.ears.plain([['stir', 1.1]]); }
  on_chest(e) { this.ears.plain([['chestLand', .5]]); this.ears.layers([['chestLand', .6]], e.x, e.z, { mine: true }); }
  on_opened(e) { this.ears.layers([['chestOpen', .9], ['loot', .6, .15]], e.x, e.z, { mine: true }); }
  on_chestgone(e) { this.ears.layers([['poof', .6]], e.x, e.z); }
  on_relit(e) { const l = this.who(e.u); this.ears.layers([['lampOn', .9]], l.x, l.z, { mine: true }); }
  on_gift() { this.ears.layers([['star2', .6], ['heal', .4, .1]], 0, 0, { mine: true }); }
  on_job(e) { const u = this.who(e.u); if (u === this.me) { this.bgm.cue('jobup', { over: true }); this.ears.plain([['star3', .6]]); } else this.ears.layers([['star2', .7]], u.x, u.z); }
  on_angel(e) { const u = this.who(e.u); this.ears.layers([['castHoly', .9], ['revive', .6, .2]], u.x, u.z, { mine: this.mine(u) }); }
  on_revive(e) { const u = this.who(e.u); if (u === this.me) this.ears.plain([['revive', .8]]); else this.ears.layers([['revive', .35]], u.x, u.z); }
  on_summon(e) { const p = this.who(e.u); if (p) this.ears.layers([['poof', .3]], p.x, p.z); }

  // ── 自己的事 ──
  on_level(e) { if (e.u === this.me.id) this.ears.plain([['levelup', .6]]); }
  on_gold(e) { if (e.u === this.me.id && this.ears.gate('gold', e.n > 40 ? .1 : .5)) this.ears.plain([['gold', e.n > 40 ? .32 : .1]]); }
  on_buy(e) { const tier = ITEMS[e.id]?.tier; if (e.u === this.me.id && tier > 1) this.ears.plain([[tier > 2 ? 'craft3' : 'craft2', .55]]); }
  on_book(e) { const u = this.who(e.u), flip = [['paper', .8], ['paper', .6, .11, 1.12]]; if (u !== this.me) { this.ears.layers(flip, u.x, u.z, { volume: .35 }); return; } this.ears.plain([...flip, ['rune', .35, .16], ...[0, 2, 4].map((n, i) => ['chime', .34 + i * .05, .2 + i * .085, LADDER[n]])]); }
  on_steal(e) { if (e.b === this.me.id && this.ears.gate('steal', .6)) this.ears.plain([['sell', .3, 0, .9]]); }
  on_style(e) { if (e.u === this.me.id) this.ears.plain([['equip', .6], ['rune', .5, .04], ['chime', .34, .1, LADDER[0]], ['chime', .4, .19, LADDER[3]]]); }
  on_drink(e) { const u = this.who(e.u); this.ears.layers([['drink', .8]], u.x, u.z, { mine: u === this.me, volume: u === this.me ? 1 : .4 }); }
  on_recall(e) {
    if (e.u !== this.me.id) return; this.ears.sampler.fade(this.walk, .15); this.walk = null;
    if (e.on === 1) this.walk = this.ears.sampler.play('recall', { volume: .7, bus: 'ui' }); if (e.on === 2) this.ears.plain([['arrive', .8]]);
  }

  // ── 每一格 ──
  bossAlive(except = null) { return this.w.foes.some(f => f.boss && !f.gone && f !== except); }
  frame(dt, w, me) {
    this.w = w; this.me = me; if (w.over) return; const t = this.ears.now;
    for (const [id, z] of this.lasting) { const at = w.zones.find(o => o.id === id); if (!at) { this.lasting.delete(id); continue; } z.x = at.x; z.z = at.z; if (t < z.next) continue; const [name, volume, every] = z.spec.loop; z.next = t + every; this.ears.layers([[name, volume]], at.x, at.z, { mine: z.own, volume: z.volume }); }
    this.chatter(dt, w); this.sip(me); this.purr(me); this.clockTick(t, w); this.heart(t, w); this.count(w);
  }
  // 吸到一口血的量才響一下，滿血時吸不到就沒聲音
  sip(me) { const more = me.tally.drank - this.drank; if (more < 0) this.drank = me.tally.drank; if (more < stats(me).hp * SIP || !this.ears.gate('sip', .42)) return; this.drank = me.tally.drank; this.ears.layers([['sip', Math.min(.75, .4 + more / stats(me).hp * 3)]], me.x, me.z, { mine: true }); }
  // 西瓜躺平的時候打呼嚕
  purr(me) { if (me.style === 'lieflat' && buffOf(me, 'lounge') && this.ears.gate('purr', 1.75)) this.ears.layers([['purr', .6]], me.x, me.z, { mine: true }); }
  // 路上的動物平常就會自己吵
  chatter(dt, w) {
    this.chat -= dt; if (this.chat > 0) return;
    const near = w.foes.filter(f => !f.gone && NOISY[f.type] && Math.hypot(f.x - this.ears.focus.x, f.z - this.ears.focus.z) < CHAT); this.chat = near.length ? .5 + Math.random() * 1.5 / (1 + near.length / 14) : .6; if (!near.length) return;
    let r = Math.random() * near.reduce((s, f) => s + NOISY[f.type], 0); const f = near.find(o => (r -= NOISY[o.type]) <= 0) ?? near[0]; this.ears.layers([[CALLS[f.type], f.boss ? .55 : .36]], f.x, f.z);
  }
  // 鬧鐘頭目走到哪滴答到哪，每一輪更快
  clockTick(t, w) { const f = w.clock && this.who(w.clock); if (!f || f.gone || f.snooze || t < this.tickAt) return; this.tickAt = t + .62 / (1 + .3 * ((f.round ?? 1) - 1)); this.ears.layers([[this.tock++ % 2 ? 'tock1' : 'tick1', .8]], f.x, f.z, { mine: true }); }
  heart(t, w) { const g = w.goddess, k = g.hp / stats(g).hp; if (k > HEART || t < this.heartAt) return; this.heartAt = t + .7 + k * 1.6; this.ears.plain([['heart', .55 + (HEART - k)]]); }
  count(w) { const left = Math.ceil(nextWaveIn(w)); if (left < this.left && left <= THREE && left > 0 && !w.clock) this.ears.plain([[left % 2 ? 'tick1' : 'tock1', .5]]); this.left = left; }
}
