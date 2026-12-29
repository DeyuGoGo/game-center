// 流派：同一個人可以走兩條路。在房間挑英雄的時候一起選，開打之後回到女神身邊、或倒下等復活的時候還能換。
// 第一條都是靠普攻打的，第二條把原本的招式玩得更極端。每一條可以換掉這幾樣：
//   skills 換掉哪一招    passive 換掉被動的說明    strike 普攻怎麼打中    scale 普攻多痛（吃哪項能力）    range／shot／wind／pace 普攻多遠、射什麼、多久、多快
//   meter 圖示下面那條計數（[幾成, 分幾格, 滿了沒]）
//   mods／jobMods 多哪些能力    sure 什麼時候一定爆擊    stretch 可以從多遠撲上去    strolls 邊走邊打    on 遇到事情時的反應    order 電腦先練哪招    steady 電腦血剩幾成才肯往後退
import { HEROES } from './heroes.js';
import { SKILLS } from './skills/index.js';
import { lubu, renbaling, xigua, corgi } from './skills/styles-brawl.js';
import { zhaoyun, nobunaga, hanzo } from './skills/styles-blade.js';
import { shangxiang, mira, zhuge } from './skills/styles-shoot.js';
import { zeus, luna } from './skills/styles-song.js';

export const STYLES = { lubu, zhaoyun, nobunaga, hanzo, shangxiang, mira, zhuge, zeus, luna, renbaling, xigua, corgi };
export const STYLE = Object.fromEntries(Object.entries(STYLES).flatMap(([hero, pair]) => pair.map((style, i) => [style.id, Object.assign(style, { hero, basic: i === 0 })])));
export const styleOf = u => STYLE[u.style] ?? null;
// 這個人的這一招：流派換掉的就用換過的
export const skillFor = (type, style, key) => STYLE[style]?.skills?.[key] ?? SKILLS[type][key];
export const skillOf = (u, key) => skillFor(u.type, u.style, key);
// 普攻的樣子：射程、射什麼、揮多久
export function bodyFor(type, id) { const hero = HEROES[type], style = STYLE[id]; return { range: style?.range ?? hero.base.range, shot: style?.shot === undefined ? hero.shot : style.shot, wind: style?.wind ?? hero.wind, pace: style?.pace ?? 1 }; }
export const bodyOf = u => bodyFor(u.type, u.style);
export const meterOf = (u, world) => styleOf(u)?.meter?.(u, world) ?? null;
export const FAR = 4, farOf = u => bodyOf(u).range > FAR; // 是不是站遠遠打的
export const grade = u => u.job ? 2 : 1; // 流派的數字有兩份：轉職前、轉職後

// 哪個狀態是哪一條流派（的哪一招）給的。換流派時拿掉，圖示也照這份找
export const GIVEN = { bloodlust: 'blood', bloodring: 'blood.q', rush: 'onslaught.q', birds: 'phoenix', rapidfire: 'muskets.q', behind: 'backstab.q', vanish: 'backstab.q', grudge: 'unmoved', flat: 'lieflat', hotnews: 'special', cheat: 'dealer.q', possessed: 'thunder.q', wrathful: 'twice', solo: 'rock.q' };
export function choose(world, u, id) {
  if (u.again) u.cd[u.again.key] = Math.max(u.cd[u.again.key], u.again.cd); // 連按到一半換掉，照樣要等
  u.buffs = u.buffs.filter(b => b.source !== u.id || GIVEN[b.id]?.split('.')[0] !== u.style); u.style = id; u.stale = true; Object.assign(u, { again: null }, fresh());
  world.events.push({ t: 'style', u: u.id, id });
}
// 流派自己要記的數：換流派、站起來的時候歸零
export const fresh = () => ({ claw: 0, nest: null, hand: [], deck: 0, bet: 0, suit: 0, rigged: 0, bolts: 0, miles: 0, grudge: 0, fury: 0, huntUntil: 0, slapAt: 0 });
