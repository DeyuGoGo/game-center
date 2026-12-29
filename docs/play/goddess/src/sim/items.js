// 裝備：名字、圖示、合成方式都沿用「誒，你等一下」。零件 → 成品 → 傳說，買的時候身上有的零件會自動折抵。
import { far2, random, toward } from './math.js';
import { alliesIn, alive, buff, foesIn, foesOnLine, fx, heal, hurt, shield, ticks } from './combat.js';
import { stats } from './stats.js';

const PROC = { kind: 'item', school: 'ad' }, BURST = { kind: 'item', school: 'ap' };
const every = (world, slot, seconds) => { if ((slot.ready ?? 0) > world.tick) return false; slot.ready = world.tick + ticks(seconds); return true; };
const nth = (slot, n) => { slot.n = (slot.n ?? 0) + 1; return slot.n % n === 0; };
const lowest = (world, u, r) => alliesIn(world, u.x, u.z, r).filter(h => h.kind === 'hero').sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp || a.id - b.id)[0];

// ── 會自己發動的效果 ── 威力只寫一份：[基本值, { 哪項能力值: 幾成 }]。shows 給說明用，跟實際算的是同一份。
export const worth = ([base, plus], s) => Object.entries(plus).reduce((n, [k, share]) => n + s[k] * share, base);
const effect = (hook, name, power, run) => ({ on: { [hook]: (world, u, ...more) => run(world, u, () => worth(power, stats(u)), ...more) }, shows: { [name]: power } });
const chained = (a, b) => a && b ? (...args) => { a(...args); b(...args); } : a ?? b;
const both = (a, b) => ({ on: Object.fromEntries([...new Set([...Object.keys(a.on), ...Object.keys(b.on)])].map(k => [k, chained(a.on[k], b.on[k])])), shows: { ...a.shows, ...b.shows } });

const wave = (n, share) => effect('onBasic', '劍氣', [0, { ad: share }], (world, u, power, f, dealt, crit, slot) => {
  if (!nth(slot, n)) return;
  const [dx, dz] = toward(u.x, u.z, f.x, f.z, u.fx, u.fz);
  fx(world, 'item.wave', u.x, u.z, { u: u.id, dx, dz, r: 5.5 });
  for (const o of foesOnLine(world, u.x, u.z, dx, dz, 5.5, 1.1)) if (o !== f) hurt(world, u, o, power(), PROC);
});
const split = (n, extra, share) => effect('onBasic', '多射的箭', [0, { ad: share }], (world, u, power, f, dealt, crit, slot) => {
  if (!nth(slot, n)) return;
  const others = foesIn(world, f.x, f.z, 4.5).filter(o => o !== f).sort((a, b) => far2(a, f.x, f.z) - far2(b, f.x, f.z) || a.id - b.id).slice(0, extra);
  for (const o of others) { fx(world, 'item.split', u.x, u.z, { u: u.id, x1: o.x, z1: o.z }); hurt(world, u, o, power(), PROC); }
});
const splash = share => effect('onBasic', '濺到旁邊', [0, { ad: share }], (world, u, power, f) => { const near = foesIn(world, f.x, f.z, 1.9).filter(o => o !== f); if (near.length) fx(world, 'item.splash', f.x, f.z, { u: u.id }); for (const o of near) hurt(world, u, o, power(), PROC); });
const burn = share => effect('onSkill', '每秒燒', [10, { ap: share }], (world, u, power, f) => { buff(world, f, { id: 'scorch', dot: power() }, 2.2, u); });
const knives = (count, share) => effect('onCast', '每把飛刀', [25, { ad: share }], (world, u, power, key, at, slot) => {
  if (!every(world, slot, 1.5)) return;
  for (const f of foesIn(world, u.x, u.z, 7).slice(0, count)) { fx(world, 'item.knife', u.x, u.z, { u: u.id, x1: f.x, z1: f.z }); hurt(world, u, f, power(), PROC); }
});
const bomb = (seconds, base, share, r) => effect('onBasic', '爆炸', [base, { ap: share, ad: .3 }], (world, u, power, f, dealt, crit, slot) => {
  if (!every(world, slot, seconds)) return;
  fx(world, 'item.bomb', f.x, f.z, { r });
  for (const o of foesIn(world, f.x, f.z, r)) hurt(world, u, o, power(), BURST);
});
const zap = (n, jumps, base, share) => effect('onBasic', '電流', [base, { ap: share }], (world, u, power, f, dealt, crit, slot) => {
  if (!nth(slot, n)) return;
  const path = [[u.x, u.z], [f.x, f.z]], seen = [f.id];
  let from = f;
  for (let i = 0; i < jumps; i++) {
    const next = foesIn(world, from.x, from.z, 4).filter(o => !seen.includes(o.id))[0];
    if (!next) break;
    path.push([next.x, next.z]); seen.push(next.id); hurt(world, u, next, power(), BURST); from = next;
  }
  hurt(world, u, f, power(), BURST);
  fx(world, 'item.zap', u.x, u.z, { u: u.id, path });
});
const strum = (base, share) => effect('onBasic', '幫隊友補', [base, { ap: share }], (world, u, power) => { const mate = lowest(world, u, 7); if (mate && mate.hp < stats(mate).hp) heal(world, u, mate, power(), { quiet: true }); });
const guard = (seconds, share) => effect('onTick', '護盾', [0, { hp: share }], (world, u, power, slot) => { if (u.hitAt > world.tick - 60 && every(world, slot, seconds)) shield(world, u, u, power(), 4, 'tower'); });
const cover = () => effect('onCast', '護盾', [60, { hp: .05 }], (world, u, power, key, at, slot) => { if (!every(world, slot, 5)) return; const mate = lowest(world, u, 7); if (mate) shield(world, u, mate, power(), 3.5, 'aegis'); });
const spring = share => effect('onTick', '每秒補血', [3, { ap: share }], (world, u, power) => { if (world.tick % 30 === u.id % 30) for (const h of alliesIn(world, u.x, u.z, 6)) heal(world, u, h, power(), { quiet: true }); });
const pierce = () => effect('onBasic', '重箭', [45, { ad: .3 }], (world, u, power, f, dealt, crit, slot) => { if (nth(slot, 4)) { fx(world, 'item.bolt', u.x, u.z, { u: u.id, x1: f.x, z1: f.z }); hurt(world, u, f, power() + Math.min(320, stats(f).hp * .05), PROC); } });
const flurry = share => effect('onBasic', '爆擊飛刀', [0, { ad: share }], (world, u, power, f, dealt, crit) => { if (!crit && random(world) > .2) return; const o = foesIn(world, u.x, u.z, 7).filter(x => x !== f)[0] ?? f; if (!alive(o)) return; fx(world, 'item.knife', u.x, u.z, { u: u.id, x1: o.x, z1: o.z }); hurt(world, u, o, power(), PROC); });

// kind：哪一類。ad 物攻、ap 魔攻、tank 防禦、help 輔助
const part = (name, kind, cost, stats, text) => ({ name, kind, tier: 1, cost, stats, text });
const make = (name, kind, from, fee, stats, text, does) => ({ name, kind, tier: 2, from, fee, stats, text, ...does });
const legend = (name, kind, from, fee, stats, text, does) => ({ name, kind, tier: 3, from, fee, stats, text, ...does });

export const ITEMS = {
  edge: part('刃', 'ad', 320, { ad: 10 }, '物攻'),
  string: part('弦', 'ad', 320, { as: .1, crit: .05 }, '攻速、爆擊'),
  crystal: part('法珠', 'ap', 340, { ap: 20 }, '魔攻'),
  iron: part('鐵', 'tank', 280, { armor: 14 }, '護甲'),
  hide: part('皮', 'tank', 280, { hp: 150 }, '生命'),
  cloth: part('布', 'help', 280, { mr: 10, mp: 80, mpr: 1.5 }, '魔抗、魔力'),

  sword: make('長劍', 'ad', ['edge', 'edge'], 420, { ad: 30 }, '每打三下，砍出一道劍氣，穿過後面的敵人。', wave(3, .8)),
  dagger: make('匕首', 'ad', ['edge', 'hide'], 420, { ad: 16, crit: .22, critDmg: .15, hp: 150 }, '容易爆擊，爆擊也更痛。'),
  axe: make('戰斧', 'ad', ['edge', 'crystal'], 440, { ad: 28, hp: 160 }, '普攻會濺到旁邊的敵人。', splash(.4)),
  bloodspear: make('血矛', 'ad', ['edge', 'cloth'], 420, { ad: 20, steal: .13, mr: 12, mp: 80, mpr: 1.5 }, '普攻吸血。'),
  longbow: make('長弓', 'ad', ['string', 'string'], 440, { as: .24, crit: .1, range: 1 }, '射得更遠，每三下多射兩個敵人。', split(3, 2, .55)),
  knives: make('飛刀', 'ad', ['edge', 'string'], 420, { ad: 15, as: .14, crit: .05, cdr: .06 }, '放招式時，順手丟出四把飛刀。', knives(4, .35)),
  crossbow: make('重弩', 'ad', ['string', 'iron'], 420, { ad: 10, as: .16, crit: .05, pen: .15, armor: 14 }, '每四下一發重箭，再加目標生命的 5%。', pierce()),
  staff: make('法杖', 'ap', ['crystal', 'crystal'], 460, { ap: 56 }, '招式打中會燒兩秒。', burn(.12)),
  bomb: make('炸彈', 'ap', ['crystal', 'string'], 420, { ap: 28, as: .12 }, '每四秒，普攻會丟一顆炸彈。', bomb(4, 70, .5, 2.2)),
  whip: make('雷鞭', 'ap', ['crystal', 'hide'], 420, { ap: 26, as: .1, hp: 150 }, '每打三下，電流跳到旁邊三個敵人。', zap(3, 3, 35, .3)),
  runeshield: make('符文盾', 'ap', ['crystal', 'iron'], 400, { ap: 32, armor: 18, mr: 12, hp: 140 }, '放招的人也耐打一點。'),
  grail: make('聖杯', 'help', ['crystal', 'cloth'], 420, { ap: 26, mr: 14, mp: 100, mpr: 4, heal: .15 }, '附近的隊友一直慢慢補血。', spring(.07)),
  tome: make('魔導書', 'help', ['cloth', 'cloth'], 400, { cdr: .16, mr: 20, mp: 220, mpr: 4 }, '招式冷卻變快。'),
  harp: make('豎琴', 'help', ['cloth', 'string'], 400, { ap: 16, as: .16, mr: 12, mp: 80, mpr: 3 }, '每次普攻，幫附近血最少的隊友補一點。', strum(9, .1)),
  aegis: make('聖盾', 'help', ['cloth', 'iron'], 400, { hp: 180, armor: 16, mr: 16, mp: 80, mpr: 2 }, '放招式時，幫血最少的隊友套護盾。', cover()),
  tower: make('塔盾', 'tank', ['iron', 'iron'], 420, { armor: 34, hp: 180 }, '被打的時候，每八秒自動套一層護盾。', guard(8, .1)),
  mail: make('鎧甲', 'tank', ['hide', 'iron'], 420, { hp: 420, armor: 16, hpr: 5 }, '血很多。'),
  thornmail: make('荊棘甲', 'tank', ['iron', 'edge'], 400, { armor: 28, hp: 180, thorns: .3 }, '打你的敵人自己也會痛。'),
  boots: make('疾風靴', 'help', ['hide', 'hide'], 180, { ms: .16, hp: 300 }, '跑得快。'),
  coinPurse: make('錢袋', 'help', ['hide', 'cloth'], 240, { gold: .1, hp: 150, mr: 10, mp: 80, mpr: 1.5 }, '賺的錢多一成。'),

  paladin: legend('聖騎劍', 'ad', ['sword', 'tower'], 620, { ad: 50, armor: 42, hp: 360 }, '劍氣更常出現，被打時自動套護盾。', both(wave(2, .9), guard(6, .14))),
  berserk: legend('狂戰巨斧', 'ad', ['axe', 'mail'], 620, { ad: 52, hp: 640, hpr: 5, steal: .1, armor: 16 }, '普攻掃一大片，還會吸血。', splash(.65)),
  bloodthorn: legend('血棘鎧', 'tank', ['bloodspear', 'thornmail'], 620, { ad: 30, hp: 460, armor: 36, mr: 24, steal: .18, thorns: .5, mp: 80, mpr: 1.5 }, '打人吸血，被打反傷。'),
  thousand: legend('千刃', 'ad', ['dagger', 'knives'], 620, { ad: 44, as: .22, crit: .32, critDmg: .3, cdr: .08, hp: 150 }, '爆擊時多飛出一把刀。', both(flurry(.45), knives(5, .45))),
  windbow: legend('風神弓', 'ad', ['longbow', 'boots'], 620, { ad: 20, as: .42, range: 1.4, ms: .18, crit: .12, hp: 300 }, '跑得快、射得遠，每兩下多射三個敵人。', split(2, 3, .65)),
  siege: legend('攻城砲', 'ap', ['bomb', 'crossbow'], 620, { ap: 52, ad: 28, as: .3, crit: .05, pen: .25, armor: 14 }, '每三秒轟出一顆大砲彈。', bomb(3, 150, .8, 3.2)),
  sagestaff: legend('賢者之杖', 'ap', ['staff', 'tome'], 620, { ap: 104, cdr: .2, pen: .15, mr: 20, mp: 220, mpr: 6 }, '招式又痛又快，打中會一直燒。', burn(.24)),
  stormlyre: legend('雷霆琴', 'ap', ['harp', 'whip'], 620, { ap: 62, as: .34, mr: 14, hp: 220, mp: 80, mpr: 5 }, '電流跳六個敵人，同時幫隊友補血。', both(zap(3, 6, 60, .4), strum(16, .14))),
  angelwing: legend('天使之翼', 'help', ['aegis', 'grail'], 620, { hp: 420, ap: 44, armor: 22, mr: 30, heal: .3, mp: 180, mpr: 6 }, '附近隊友持續補血。你倒下時馬上站起來一次（兩分鐘一次）。', both(spring(.12), cover())),
};
export const KINDS = { ad: '物攻', ap: '魔攻', tank: '防禦', help: '輔助' };
for (const [id, item] of Object.entries(ITEMS)) { item.id = id; item.parts = item.from ? item.from.flatMap(p => ITEMS[p].parts ?? [p]) : [id]; item.cost ??= item.fee + item.from.reduce((sum, p) => sum + ITEMS[p].cost, 0); }
export const ITEM_IDS = Object.keys(ITEMS);

// 每位英雄推薦的購買順序，最後六格都會是好東西。畫面上的建議和電腦隊友都照這個（advice.js）
export const BUILDS = {
  lubu: ['axe', 'boots', 'berserk', 'bloodspear', 'bloodthorn', 'paladin', 'thousand', 'windbow', 'siege'],
  zhaoyun: ['sword', 'boots', 'mail', 'bloodspear', 'paladin', 'bloodthorn', 'berserk', 'thousand', 'windbow', 'siege'],
  nobunaga: ['sword', 'boots', 'knives', 'paladin', 'thousand', 'berserk', 'bloodthorn', 'windbow', 'siege'],
  hanzo: ['dagger', 'boots', 'thousand', 'bloodspear', 'sword', 'bloodthorn', 'paladin', 'berserk', 'windbow', 'siege'],
  shangxiang: ['dagger', 'boots', 'longbow', 'windbow', 'thousand', 'bloodspear', 'siege', 'bloodthorn', 'berserk', 'paladin'],
  mira: ['staff', 'boots', 'coinPurse', 'sagestaff', 'bomb', 'siege', 'whip', 'stormlyre', 'angelwing'],
  zhuge: ['runeshield', 'boots', 'tome', 'sagestaff', 'grail', 'angelwing', 'stormlyre', 'siege'],
  zeus: ['staff', 'boots', 'sagestaff', 'whip', 'runeshield', 'stormlyre', 'siege', 'angelwing'],
  luna: ['grail', 'boots', 'aegis', 'angelwing', 'harp', 'stormlyre', 'tome', 'sagestaff', 'runeshield', 'siege'],
  renbaling: ['boots', 'mail', 'tower', 'thornmail', 'bloodthorn', 'paladin', 'aegis', 'berserk', 'angelwing', 'thousand'],
  xigua: ['boots', 'mail', 'berserk', 'thornmail', 'bloodthorn', 'tower', 'paladin', 'aegis', 'angelwing', 'thousand'],
  corgi: ['knives', 'boots', 'longbow', 'windbow', 'thousand', 'bloodspear', 'aegis', 'siege', 'angelwing', 'bloodthorn', 'paladin'],
};

// ── 買賣 ──
export const SELL = .7, POTION = 90, POTIONS = 3;
export function quote(u, id) {
  const used = [];
  const need = want => {
    const item = ITEMS[want];
    if (!item.from) return item.cost;
    return item.from.reduce((sum, p) => { const k = u.items.findIndex((s, i) => s?.id === p && !used.includes(i)); if (k >= 0) { used.push(k); return sum; } return sum + need(p); }, item.fee);
  };
  const cost = need(id);
  return { cost, used, room: used.length > 0 || u.items.some(s => !s) };
}
// 買了之後身上會有什麼：材料拿掉，換成做好的那件
export function bagAfter(u, { used }, id) { const bag = u.items.map((s, i) => used.includes(i) ? null : s), free = bag.findIndex(s => !s); return bag.map((s, i) => i === free ? { id } : s); }
export function buy(world, u, id) {
  const deal = quote(u, id), { cost, room } = deal;
  if (!room || u.gold < cost) return false;
  u.gold -= cost; u.tally.spent += cost;
  u.items = bagAfter(u, deal, id); u.stale = true;
  world.events.push({ t: 'buy', u: u.id, id });
  return true;
}
export function sell(world, u, index) {
  const slot = u.items[index];
  if (!slot) return false;
  u.gold += Math.round(ITEMS[slot.id].cost * SELL);
  u.items[index] = null; u.stale = true;
  world.events.push({ t: 'sell', u: u.id, id: slot.id });
  return true;
}
