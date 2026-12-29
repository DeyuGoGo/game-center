// 所有面板的 HTML。只負責畫，動作以 data-act 回傳給 main.js。
import { layout } from './layout.js';
import { MENU, SAUCES, OPTION_LABEL, COMBO_DISCOUNT, DENOMS, menuItem, describe, priceOf, purseSum } from './orders.js';

const $ = (id) => document.getElementById(id);
let hero = 'seina';
const face = (name) => new URL(`../assets/${hero}-${name}.webp`, import.meta.url).href;
// 換主角：左上角和插話的頭像都跟著換。
export const setHero = (id) => { hero = id; $('clock').querySelector('img').src = face('firm'); };
const btn = (act, arg, label, { cls = '', off = false } = {}) => `<button data-act="${act}" data-arg="${arg}" class="${cls}" ${off ? 'disabled' : ''}>${label}</button>`;
// 數量和單位黏在一起，換行時不會被拆開。
const tie = (text) => text.replaceAll(' ', '\u00a0');
const head = (title, sub = '') => `<header><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</header>`;

// 手機畫面小：走起來時把訂單收成一條，點一下再展開。
export const tuck = () => { if (layout() !== 'wide') $('slip').open = false; };
export const slipFoot = () => $('slip').getBoundingClientRect().bottom;

let photos = {};
export const setPhotos = (p) => { photos = p; };

function show(html, cls = '') {
  const el = document.activeElement;
  const focusKey = el?.dataset?.act ? `[data-act="${el.dataset.act}"][data-arg="${el.dataset.arg}"]` : null;
  const scroll = $('panel').querySelector('.menu')?.scrollTop ?? 0;
  const same = $('panel').dataset.kind === cls && !$('veil').hidden;
  // 手機上付錢、倒飲料用不到訂單，先收起來讓出畫面。
  if (!same) { hush(); $('slip').open = layout() === 'wide' || (layout() === 'short' && !['pay', 'pour'].includes(cls)); }
  $('panel').className = `${cls}${same ? '' : ' enter'}`;
  $('panel').dataset.kind = cls;
  $('panel').innerHTML = html;
  $('veil').hidden = false;
  document.body.classList.add('paneled');
  const menu = $('panel').querySelector('.menu');
  if (menu) menu.scrollTop = scroll;
  const next = focusKey && $('panel').querySelector(focusKey);
  (next && !next.disabled ? next : $('panel')).focus({ preventScroll: true });
}
export function hide() {
  $('veil').hidden = true;
  document.body.classList.remove('paneled');
  $('slip').open = layout() === 'wide';
  document.activeElement?.blur();
}

const MOOD = { noon: '中午', dusk: '傍晚', night: '晚上' };
export function titlePanel(days, unlocked, heroes) {
  const card = (i, name, when, cls, off) => `<button data-act="start" data-arg="${i}" class="day ${cls} ${i === unlocked || (i === 'random' && !off) ? 'now' : ''}" ${off ? 'disabled' : ''}><small>${when}</small><b>${name}</b>${off ? '<em>未開放</em>' : ''}</button>`;
  show(`<h1><span>嗝嗝堡</span><span>跑腿</span></h1>
    <p class="lead">一家人在公園等開飯。<br>記好每個人要什麼，趁熱送回來。</p>
    <div class="heroes" role="group" aria-label="誰去買">${Object.entries(heroes).map(([id, { name }]) => `<button data-act="hero" data-arg="${id}" aria-pressed="${id === hero}"><img src="${new URL(`../assets/${id}-smile.webp`, import.meta.url).href}" alt=""><b>${name}</b></button>`).join('')}</div>
    <div class="days">${days.map((d, i) => card(i, d.title.split('・')[0], MOOD[d.mood], d.mood, i > unlocked)).join('')}${card('random', '加開一趟', '隨機', 'random', unlocked < days.length)}</div>
    <p class="keys"><kbd>WASD</kbd>走路<kbd>E</kbd>互動<kbd>拖曳</kbd>轉鏡頭</p>`, 'title');
}

export function kioskPanel({ cart, budget }) {
  const { sum, combos, total } = priceOf(cart);
  const items = MENU.map((m) => btn('add', m.id, `<img src="${photos[m.id]}" alt=""><b>${m.name}</b><span>${m.price}</span>`, { cls: `dish is-${m.kind}` })).join('');
  const lines = cart.map((l, i) => `<li><div><b>${menuItem(l.id).name}</b><button data-act="remove" data-arg="${i}" aria-label="拿掉${menuItem(l.id).name}">拿掉</button></div>
    ${menuItem(l.id).opts.map((o) => `<button data-act="opt" data-arg="${i}:${o}" class="chip" aria-pressed="${l.opts.includes(o)}">${OPTION_LABEL[o]}</button>`).join('')}</li>`).join('');
  const over = total > budget;
  show(`<div class="menu">${items}</div><div class="cart"><h2>點了什麼</h2>
    <ul>${lines || '<li class="empty">還沒點，選幾樣加進來</li>'}</ul>
    <p class="combo ${combos ? 'on' : ''}">${combos ? tie(`套餐折扣 ${combos} 組，省 ${sum - total} 元`) : tie(`主餐＋點心＋飲料一組，省 ${COMBO_DISCOUNT} 元`)}</p>
    <p class="sum ${over ? 'over' : ''}"><b>${total}</b><small>${over ? `超過 ${total - budget} 元` : `預算 ${budget} 元`}</small></p>
    <div class="row">${btn('close', '', '先離開')}${btn('checkout', '', '去付錢', { cls: 'main', off: !cart.length || over })}</div></div>`, 'kiosk');
}

const moneyClass = (d) => (d >= 100 ? 'note' : `coin c${d}`);
export function payPanel({ total, purse, tray }) {
  const paid = purseSum(tray); const diff = paid - total;
  const status = diff < 0 ? `還差 ${-diff} 元` : diff ? `會找 ${diff} 元` : '剛剛好，出餐會快一點';
  const pile = (p, act) => DENOMS.filter((d) => p[d]).map((d) => btn(act, d, `<b>${d}</b><small>×${p[d]}</small>`, { cls: `money ${moneyClass(d)}` })).join('') || '<i>空的</i>';
  show(`${head('付錢', `總共 ${total} 元`)}<p class="status ${diff === 0 ? 'good' : ''}">已放 ${paid} 元，${status}</p>
    <h3>付款盤</h3><div class="pile tray">${pile(tray, 'unpay')}</div><h3>錢包</h3><div class="pile">${pile(purse, 'pay')}</div>
    <div class="row">${btn('back', '', '改餐點')}${btn('confirmPay', '', '付款', { cls: 'main', off: diff < 0 })}</div>`, 'pay');
}

export function pourPanel({ drinks, index }) {
  const d = drinks[index];
  show(`${head(describe(d), `第 ${index + 1} 杯，共 ${drinks.length} 杯`)}<p>按住倒，到兩條線中間就放開。</p>
    <div class="cup"><div id="liquid" class="${d.id}"></div><i class="band"></i></div><p id="pourMsg" class="status" aria-live="polite"></p>
    <div class="row">${btn('close', '', '先離開')}<button id="pourBtn" class="main">按住倒飲料</button></div>`, 'pour');
}
export function setPour(fill, message) {
  if ($('liquid')) $('liquid').style.height = `${Math.min(100, fill * 100)}%`;
  if (message !== undefined && $('pourMsg')) $('pourMsg').textContent = message;
}

export function saucePanel({ sauces }) {
  show(`${head('沾醬自己拿', '照訂單拿，拿多不扣分')}<div class="sauces">${SAUCES.map((s) => `<div><i style="background:${s.color}"></i><b>${s.name}</b>
    <span>${btn('sauce', `${s.id}:-1`, '−', { off: !sauces[s.id] })}<output>${sauces[s.id] ?? 0}</output>${btn('sauce', `${s.id}:1`, '＋', { off: (sauces[s.id] ?? 0) >= 4 })}</span></div>`).join('')}</div>
    <div class="row">${btn('close', '', '拿好了', { cls: 'main' })}</div>`, 'sauce');
}

export function bagPanel({ bag, fixing }) {
  const list = bag.map((l) => `<li><img src="${photos[l.id]}" alt=""><b>${menuItem(l.id).name}</b><span>${l.opts.map((o) => OPTION_LABEL[o]).join('、') || '一般'}</span></li>`).join('');
  show(`${head('先看袋子裡對不對')}<ul class="bag">${list || '<li>袋子是空的</li>'}</ul>
    <p class="status">${fixing ? '店員正在重新確認…' : '飲料是你自己倒的，不在袋子裡。'}</p>
    <div class="row">${btn('complain', '', '餐點有錯', { off: fixing })}${btn('take', '', '沒問題，拿走', { cls: 'main', off: fixing })}</div>`, 'bagcheck');
}

const RANK = ['C', 'B', 'A', 'S'];
const RESULT_FACE = ['sleepy', 'puff', 'smile', 'delight'];
export function resultPanel({ result, quote, next, late }) {
  const wrong = [...result.missing.map((l) => `少了 ${describe(l)}`), ...(result.extra ? [`多出 ${result.extra} 份沒人點的`] : [])].map(tie);
  show(`<div class="rank r${result.stars}"><b role="img" aria-label="評價 ${RANK[result.stars]}">${RANK[result.stars]}</b><img src="${face(late ? 'puff' : RESULT_FACE[result.stars])}" alt=""><p>${late ? '太晚了，大家餓扁了' : quote}</p></div>
    <dl>${result.parts.map((p) => `<div><dt>${p.name}</dt><dd><i style="--v:${p.got / p.max}"></i><b>${p.got}</b></dd></div>`).join('')}<div class="all"><dt>總分</dt><dd>${result.total}</dd></div></dl>
    ${wrong.length ? `<p class="wrong">${wrong.join('、')}</p>` : ''}
    <div class="row">${btn('home', '', '首頁')}${btn('retry', '', '再跑一次', { cls: next ? '' : 'main' })}${next ? btn('next', '', next, { cls: 'main' }) : ''}</div>`, 'result');
}

export function orderSlip(day) {
  const need = SAUCES.filter((s) => day.sauces[s.id]).map((s) => tie(`${s.name} ${day.sauces[s.id]} 份`)).join('、');
  $('slip').innerHTML = `<summary>訂單</summary>${day.people.map((p) => `<p><b>${p.who}</b><span>${p.say}</span></p>`).join('')}<p class="need"><b>沾醬</b><span>${need}</span></p>`;
  $('slip').open = true;
}

/* ---------- 走路時的畫面 ---------- */
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
export function hud({ timeLeft, cash, heat, goal, prompt, walk, carrying, warn, street }) {
  put($('time'), clock(Math.max(0, timeLeft)));
  $('clock').classList.toggle('low', timeLeft < 25);
  put($('cash'), `${cash} 元`);
  $('heat').hidden = !carrying;
  [...$('heat').querySelectorAll('i')].forEach((el, i) => el.classList.toggle('on', heat * 5 > i + 0.05));
  put($('goal'), goal);
  $('act').hidden = !prompt;
  put($('act').lastElementChild, prompt ?? '');
  $('light').hidden = !street;
  $('light').classList.toggle('go', walk.walk);
  put($('light').lastElementChild, `${walk.walk ? '可以走' : '等一下'} ${walk.left}`);
  document.querySelectorAll('.warn').forEach((el) => { const v = warn[el.classList.contains('left') ? 'left' : 'right']; el.style.opacity = v > 0 ? 0.35 + v * 0.65 : 0; });
}
export function marker(x, y, label, angle) {
  const el = $('marker');
  el.hidden = label === null;
  if (label === null) return;
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  put(el.lastElementChild, label);
  el.classList.toggle('off', angle !== null);
  el.firstElementChild.style.transform = angle === null ? '' : `rotate(${angle - Math.PI / 2}rad)`;
}

let sayTimer = 0;
export function say(text, look = 'smile', ms = 3000) {
  const el = $('say');
  el.querySelector('img').src = face(look);
  el.querySelector('p').textContent = tie(text);
  // 插話避開訂單和面板：寬畫面疊在左下角的訂單上面，直拿放在訂單下面或面板上面，橫拿固定在上方中間。
  const form = layout(); const paneled = document.body.classList.contains('paneled');
  const lift = { wide: () => $('slip').offsetHeight + 36, tall: () => innerHeight - $('panel').getBoundingClientRect().top + 8 }[form];
  el.style.top = form === 'tall' && !paneled ? `${slipFoot() + 8}px` : '';
  el.style.bottom = paneled && lift ? `${lift()}px` : '';
  el.hidden = true; void el.offsetWidth; el.hidden = false;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { el.hidden = true; }, ms);
}
export const saying = () => !$('say').hidden;
export const hush = () => { clearTimeout(sayTimer); $('say').hidden = true; };

// 換日轉場：斜條蓋滿畫面，換好場景再抽走。
export function wipe(title, change) {
  const el = $('wipe'); const [day, when] = title.split('・');
  el.innerHTML = `${'<i></i>'.repeat(5)}<div><small>${when ?? '隨機'}</small><b>${day}</b></div>`;
  el.hidden = false; el.className = 'in';
  setTimeout(() => { change(); el.className = 'out'; }, 620);
  setTimeout(() => { el.hidden = true; }, 1450);
}
