// 場上站位與動作只讀戰報快照，命中、回血與死亡都由戰鬥核心決定。
import { crest } from './crest.js';
import { SKILLS } from './data.js';

const regions = [
  { name: '王國郊外', field: 'road' },
  { name: '邊境墓地', field: 'cemetery' },
  { name: '魔王城', field: 'castle' },
];

export const spriteUrl = (unit) => `art/battle/${unit.enemyType ?? unit.id}.png`;

const ranged = new Set(['priest', 'lich', 'hexer', 'archer', 'mage', 'shaman']);
const aimed = new Set(['basic', 'flurry', 'chase', 'bash', 'smash', 'snipe']);

export function combatCue(entry) {
  if (entry.actor === 'tank' && entry.kind === 'status' && entry.cast && entry.source === 'guard') {
    return { pose: 'raise', duration: 740 };
  }
  if (entry.kind !== 'hit') return null;
  const attacker = entry.units.find((u) => u.id === entry.actor);
  const target = entry.units.find((u) => u.id === entry.targets[0]);
  if (!attacker || !target || attacker.side === target.side) return null;
  const block = target.id === 'tank' && target.hp > 0;
  const bash = attacker.id === 'tank' && entry.source === 'bash';
  const pose = bash ? 'bash' : block ? 'block' : null;
  const form = attacker.enemyType ?? attacker.id;
  let attack = null;
  if (aimed.has(entry.source)) {
    if (form === 'grunt') attack = 'club';
    else if (ranged.has(form)) attack = 'bolt';
    else attack = 'lunge';
  }
  if (!pose && !attack && !entry.boost?.bash) return null;
  const duration = bash ? 820 : entry.boost?.bash ? 660 : attack === 'club' || block ? 560 : 440;
  return { pose, attack, duration };
}

export function setFieldStage(stage, total) {
  const region = regions[Math.min(Math.floor((stage - 1) / 3), regions.length - 1)];
  document.getElementById('field').style.backgroundImage = `url("art/fields/${region.field}.webp")`;
  document.getElementById('encounter').textContent = `第 ${stage} 戰 ／ 共 ${total} 戰`;
  document.getElementById('region').textContent = region.name;
}

function actor(unit, slot, entry, cue) {
  const hit = entry?.targets?.includes(unit.id) && entry.kind === 'hit';
  const healed = entry?.targets?.includes(unit.id) && entry.kind === 'heal';
  const active = entry?.actor === unit.id;
  const contact = cue && hit;
  const state = [unit.hp <= 0 && !contact && 'fallen', active && 'moves', hit && 'struck', healed && 'restored', unit.enemyType === 'boss' && 'boss']
    .filter(Boolean).join(' ');
  const pose = unit.id === 'tank' && cue?.pose;
  const settling = unit.id === 'tank' && unit.hp > 0 && entry?.kind === 'end' && entry.text === '勝利';
  const attack = active && cue?.attack;
  const goblinHurt = contact && unit.enemyType === 'grunt' && (cue.pose === 'bash' || entry.boost?.bash);
  const impact = contact && (cue.pose === 'block' ? 'guard' : cue.pose === 'bash' ? 'bash' : entry.boost?.bash ? 'opening' : 'hit');
  const detail = impact === 'guard' && entry.saved?.guard > 0 ? `擋下 ${entry.saved.guard}`
    : impact && entry.boost?.bash ? `破綻 +${entry.boost.bash}` : '';
  const floats = (entry?.floats ?? []).filter((f) => f.id === unit.id)
    .map((f) => `<b class="damage-number ${f.cls}">${f.text}${detail ? `<small>${detail}</small>` : ''}</b>`).join('');
  const marking = entry?.kind === 'status' && entry.source === 'bash';
  const skill = active && !marking && SKILLS[entry.source];
  const hp = Math.max(0, (unit.hp / unit.maxHp) * 100);
  const before = contact && cue.previousUnits?.find((u) => u.id === unit.id);
  const beforeHP = before ? (before.hp / before.maxHp) * 100 : hp;
  const mark = unit.buffs?.bash ?? (hit && unit.hp === 0 && before?.buffs?.bash);
  return `<div class="actor ${unit.side} slot-${slot} ${state}" data-unit="${unit.id}"
    ${settling ? 'data-settling' : ''} ${pose ? `data-shield-motion="${pose}"` : ''} ${attack ? `data-attack="${attack}"` : ''}
    ${impact ? `data-impact="${impact}" style="--before-hp:${beforeHP}%"` : ''}
    aria-label="${unit.name}，生命 ${unit.hp} / ${unit.maxHp}">
    <div class="model"><img src="${spriteUrl(unit)}" alt="" draggable="false">
      ${pose || settling ? '<span class="shield-frames" aria-hidden="true"></span>' : ''}
      ${attack === 'club' || goblinHurt ? '<span class="grunt-frames" aria-hidden="true"></span>' : ''}
      ${attack === 'bolt' ? '<i class="battle-bolt" aria-hidden="true"></i>' : ''}
    </div>
    <div class="plate"><span>${unit.name}</span><i><b style="width:${hp}%"></b></i>
      ${mark ? `<em class="opening">破綻 ×${mark.stacks}</em>` : ''}
    </div>${floats}
    ${skill ? `<span class="cast-label">${unit.side === 'hero' ? crest(unit.id) : ''}${skill.name}</span>` : ''}
  </div>`;
}

// 用不隨動畫位移的站位來算接觸點。兩端都用角色圖的位置，避開名牌高度的差異。
function aimAttack(formation, entry, cue) {
  const from = formation.querySelector(`[data-unit="${entry.actor}"]`);
  const to = formation.querySelector(`[data-unit="${entry.targets[0]}"]`);
  const point = (actor, x, y) => {
    const box = actor.getBoundingClientRect();
    const model = actor.querySelector('.model');
    return { x: box.left + model.offsetLeft + model.offsetWidth * x, y: box.top + model.offsetTop + model.offsetHeight * y };
  };
  const right = from.classList.contains('hero');
  const missile = cue.attack === 'bolt';
  const a = point(from, missile ? .50 : right ? .90 : cue.attack === 'club' ? -.05 : .08, missile ? .49 : .55);
  const b = point(to, cue.pose === 'block' ? .81 : right ? .34 : .64, cue.pose === 'block' ? .55 : .53);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  from.style.setProperty('--travel-x', `${dx}px`);
  from.style.setProperty('--travel-y', `${dy}px`);
  from.style.setProperty('--aim-angle', `${Math.atan2(dy, dx)}rad`);
  from.dataset.aimed = '';
}

export function drawField(units, entry, roundLabel, cue = null) {
  const heroes = units.filter((u) => u.side === 'hero');
  const enemies = units.filter((u) => u.side === 'enemy');
  const formation = document.getElementById('formation');
  if (cue) {
    formation.style.setProperty('--motion-time', `${cue.duration}ms`);
    formation.style.setProperty('--contact-delay', `${cue.duration * .38}ms`);
  }
  formation.innerHTML = heroes.map((u, i) => actor(u, i, entry, cue)).join('')
    + enemies.map((u, i) => actor(u, i, entry, cue)).join('');
  if (cue?.attack) aimAttack(formation, entry, cue);
  document.getElementById('center').textContent = roundLabel;
}
