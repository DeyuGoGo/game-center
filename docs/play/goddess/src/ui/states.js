// 自己身上的狀態：誰幫了你、為什麼變慢、還剩多久。圖示就是給這個狀態的那一招，滑過去看它加了什麼。
import { HEROES } from '../sim/heroes.js';
import { ITEMS } from '../sim/items.js';
import { DT } from '../sim/math.js';
import { PASSIVES } from '../sim/skills/index.js';
import { GIVEN, STYLE, skillFor } from '../sim/styles.js';
import { css, el, num, text } from './dom.js';
import { badgePic, glyph, itemPic, skillPic, stylePic } from './icons.js';
import { drop, tip } from './tips.js';
import { STAT, amount, prose } from './words.js';

const SKILL = {
  musou: 'lubu.p', warcry: 'lubu.e', oni: 'lubu.r', gall: 'zhaoyun.p', saved: 'zhaoyun.w', whirl: 'zhaoyun.e', seven: 'zhaoyun.r', banner: 'nobunaga.w', charge: 'nobunaga.e',
  shade: 'hanzo.p', stealth: 'hanzo.w', shadowed: 'hanzo.r', stride: 'shangxiang.p', barrage: 'shangxiang.r', static: 'zeus.p', storm: 'zeus.e', afterglow: 'luna.p', cheer: 'luna.e', encore: 'luna.r',
  pelt: 'renbaling.p', guard: 'renbaling.w', throne: 'renbaling.r', court: 'renbaling.r', lounge: 'xigua.p', clouds: 'xigua.r', chase: 'corgi.w', morning: 'corgi.e',
}, SHIELD = { lubu: 'e', zhaoyun: 'w', xigua: 'w' }; // SHIELD：叫做 shield 的護盾有三個人會給，看是誰給的
const SPILL = 'spill'; // 補滿了還多的變成護盾，看是誰補的，就用誰的流派圖示
const SAY = { bloodring: '下一下普攻砍一整圈', behind: '下一下普攻更痛', rapidfire: '站在原地，每一槍都是整隊一起開火', possessed: '每一下都電到身邊所有的敵人', solo: '音波變寬', wrathful: '下一招會自己再放一次' };
const ITEM = { tower: 'tower', aegis: 'aegis', angel: 'angelwing' }, HARM = { stun: ['crit', '暈住'], root: ['ms', '定住'], slow: ['ms', '變慢'], cold: ['ms', '變慢'], mud: ['ms', '變慢'] };
const MORE = { adMul: '物攻', apMul: '魔攻', dmg: '打出的傷害', dr: '受到的傷害' }, FLAG = { invuln: '不會受傷', undying: '不會倒下', steady: '不會暈、不會變慢', stealth: '怪看不到你', stun: '不能動', root: '不能走' };
const SHORT = 1, FOREVER = 600; // 一秒內一直續的（站在旗子旁邊那種）和一整局都在的，都不畫倒數

const skillName = (hero, key, style) => key === 'p' ? PASSIVES[hero].name : skillFor(hero, style, key).name;
// 這個狀態叫什麼、用哪張圖。同一個人的同一招給了兩種（戰吼：護盾和攻速），look 一樣，合成一格
function about(b, from) {
  if (HARM[b.id]) return { look: HARM[b.id][1], name: HARM[b.id][1], pic: () => glyph(HARM[b.id][0]), bad: true };
  if (b.id === 'potion') return { look: b.id, name: '藥水', pic: () => badgePic('potion') };
  if (ITEM[b.id]) return { look: b.id, name: ITEMS[ITEM[b.id]].name, pic: () => itemPic(ITEM[b.id]) };
  const way = GIVEN[b.id] ?? (b.id === SPILL ? from.style : ''); if (way) { const [id, key] = way.split('.'); return { look: way, name: key ? STYLE[id].skills[key].name : STYLE[id].name, pic: () => key ? skillPic(STYLE[id].hero, key, id) : stylePic(id) }; }
  const [hero, key] = (SKILL[b.id] ?? (b.id === 'shield' && SHIELD[from?.type] ? `${from.type}.${SHIELD[from.type]}` : '')).split('.');
  return hero ? { look: `${hero}.${key}`, name: skillName(hero, key, from.style), pic: () => skillPic(hero, key, from.style) } : null;
}
function effects(b) {
  const n = b.stacks ?? 1, rows = Object.entries(b.mods ?? {}).map(([k, v]) => [STAT[k] ?? MORE[k], `${v * (k === 'dr' ? -1 : 1) > 0 ? '+' : '−'}${amount(MORE[k] ? 'as' : k, Math.abs(v * n))}`]);
  if (b.shield) rows.push(['護盾', num(b.shield)]); if (b.hot) rows.push(['每秒回血', `+${num(b.hot)}`]); if (b.cleave) rows.push(['普攻打到旁邊', amount('as', b.cleave)]);
  return [...rows.map(([name, v]) => el('li', {}, el('span', {}, name), el('b', {}, v))), ...Object.keys(FLAG).filter(k => b[k]).map(k => el('li', {}, el('span', {}, FLAG[k])))];
}
export class States {
  constructor(play) { this.play = play; this.cells = new Map(); this.root = el('ul.states', { 'aria-label': '身上的狀態' }); }
  clear() { this.cells.clear(); this.root.replaceChildren(); }
  cell(a, from) {
    const c = { list: [], full: 0, veil: el('u'), num: el('b.n') };
    c.node = el(`li.state${a.bad ? '.bad' : ''}`, { 'aria-label': a.name }, el('span.cut', {}, a.pic(), c.veil), c.num);
    tip(c.node, () => [el('h3', {}, a.name, from && from !== this.play.me && HEROES[from.type] ? el('small', {}, HEROES[from.type].name) : null), ...c.list.filter(b => SAY[b.id]).map(b => prose(SAY[b.id])), el('ul.nums', {}, ...c.list.flatMap(effects))]); this.root.append(c.node); return c;
  }
  update(w, u) {
    for (const c of this.cells.values()) c.list = [];
    for (const b of u.gone ? [] : u.buffs) {
      const from = w.byId[b.source] ?? u, a = about(b, from), id = a && `${a.look}/${from.id}`; if (!a) continue; // 沒寫是誰給的，就是自己給自己的
      if (!this.cells.has(id)) this.cells.set(id, this.cell(a, from)); this.cells.get(id).list.push(b);
    }
    for (const [id, c] of this.cells) if (c.list.length) this.show(c, w); else { drop(c.node); c.node.remove(); this.cells.delete(id); }
  }
  show(c, w) {
    const left = Math.max(...c.list.map(b => b.until - w.tick)) * DT; c.full = Math.max(c.full, left); text(c.num, c.list.find(b => b.stacks > 1)?.stacks ?? '');
    css(c.veil, '--k', c.full <= SHORT || c.full > FOREVER ? '360deg' : `${Math.round(left / c.full * 360)}deg`);
  }
}
