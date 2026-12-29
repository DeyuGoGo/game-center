import * as THREE from 'three';
import { buildShop } from './shop.js';
import { buildStreet, CROSS_X } from './street.js';
import { buildPark, TABLE } from './park.js';
import { buildMood } from './mood.js';
import { buildTraffic } from './traffic.js';
import { animatePerson } from './figure.js';
import { animateHero } from './hero.js';
import { makeFood, photographMenu } from './food.js';
import { createRenderer, createSky } from './gfx.js';
import { createCamera } from './camera.js';
import { createWalk, ground, STUN } from './walk.js';
import { createGuides } from './guides.js';
import { buildPigeons, setWind } from './nature.js';
import { createFx } from './fx.js';
import { createServing, TAPS } from './serving.js';
import { bake, group, canvasTexture } from './kit.js';
import { light, paint } from './toon.js';
import { bindInput, clearInput } from './input.js';
import { play, unlockAudio, toggleMute, startMusic, tuneMusic } from './audio.js';
import * as ui from './ui.js';
import { layout } from './layout.js';
import { DAYS, randomDay, isDrink, priceOf, makePurse, addPurse, subPurse, purseSum, changeFor, packBag, compare, scoreRun } from './orders.js';

const FAMILY = ['阿嬤', '爸爸', '小弟', '阿姨'];
const BAND = [0.76, 0.9];
const STATIONS = {
  kiosk: { x: -6.5, z: -4, top: 2.55, label: '點餐', prompt: '點餐' },
  drink: { x: -7.1, z: -9.55, top: 2.5, label: '飲料', prompt: '倒飲料' },
  sauce: { x: 7.1, z: -5, top: 2.2, label: '沾醬', prompt: '拿沾醬' },
  pickup: { x: 5.4, z: -8.85, top: 2.4, label: '取餐', prompt: '取餐' },
  home: { x: TABLE.x, z: TABLE.z - 2.2, top: 2.3, label: '野餐桌', prompt: '交給大家' },
};
const SAVE = { day: 'gege-run-unlocked', hero: 'gege-run-hero' };
const readSave = (key) => { try { return localStorage.getItem(SAVE[key]); } catch { return null; } };
const writeSave = (key, v) => { try { localStorage.setItem(SAVE[key], String(v)); } catch (e) { console.warn('進度無法儲存', e); } };
// 可以選的主角；模型選到才載入。
const HEROES = {
  seina: { name: '星奈', make: async () => (await import('./seina.js')).makeSeina() },
  mira: { name: '蜜拉', make: async () => (await import('./mira.js')).makeMira() },
};

/* ---------- 場景 ---------- */
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.12, 240);
const canvas = document.getElementById('world');
const gfx = createRenderer(canvas, scene, camera);
const photos = photographMenu();
const sky = createSky(scene);
const shop = buildShop(scene, photos, gfx.roomReflection());
const street = buildStreet();
const park = buildPark(scene);
scene.add(bake(group(...street.solid, ...park.solid), 22, paint));
const mood = buildMood(scene, gfx, sky);
const traffic = buildTraffic(scene);
const birds = buildPigeons(scene);
const fx = createFx(scene);
const guides = createGuides(scene, camera);
const cam = createCamera(camera, gfx);
const { look } = gfx.post;

// player 是固定的外框，換主角只換裡面的模型。
const player = new THREE.Group();
const models = {};
async function wear(id) {
  models[id] ??= await HEROES[id].make();
  Object.values(models).forEach((m) => { m.visible = m === models[id]; });
  player.add(models[id]);
  player.userData = models[id].userData;
  ui.setHero(id);
}
await wear(HEROES[readSave('hero')] ? readSave('hero') : 'seina');
const cup = makeFood('melon');
cup.scale.setScalar(0.17);
player.add(cup);
const feast = new THREE.Group();
const serving = createServing(scene, player);
// 腳下的接觸陰影，室內沒有陽光時人物才不會浮起來。
const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.8), new THREE.MeshBasicMaterial({ map: canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(24,16,44,.7)'); g.addColorStop(0.5, 'rgba(24,16,44,.42)'); g.addColorStop(1, 'rgba(24,16,44,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }).texture, transparent: true, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
scene.add(player, blob, feast);
const walk = createWalk({ player, obstacles: [...shop.obstacles, ...street.obstacles, ...park.obstacles], onStep: (p) => { play('step'); fx.dust(p); }, onLand: (p, dir) => { play('thud'); fx.land(p, dir); cam.kick(0.45); } });

let state = { phase: 'title', panel: 'title', unlocked: Number(readSave('day')) || 0 };
const set = (patch) => { state = { ...state, ...patch }; };
const freshRun = (day, dayIndex) => ({
  day, dayIndex, phase: 'order', panel: null, timeLeft: day.limit, purse: makePurse(day.budget), tray: {}, cart: [], total: 0,
  sauces: {}, sauceSeen: false, pours: [], pour: { fill: 0, holding: false, wait: 0 }, cook: 0, bag: [], fixing: 0, heat: 1, stun: 0, safe: 0, number: null, tucked: false,
});
const setTime = (name) => { const m = mood.setMood(name); shop.setGlow(m.shop); fx.tint(m.dust); };
const place = (x, z, turn) => { player.position.set(x, ground(z), z); player.rotation.set(0, turn, 0); walk.stop(); };

function startDay(arg) {
  const random = arg === 'random';
  const day = random ? randomDay() : DAYS[Number(arg)];
  ui.hush();
  play('wipe');
  ui.wipe(day.title, () => {
    set(freshRun(day, random ? 'random' : Number(arg)));
    place(0.4, 12.6, Math.PI);
    player.userData.mood = 'open';
    feast.clear();
    setTime(day.mood);
    park.party.visible = true;
    park.family.forEach((p, i) => { p.visible = day.people.some((d) => d.who === FAMILY[i]); p.userData.mood = 'open'; });
    cam.face(0); cam.snap(player.position);
    shop.setNumber(null, false);
    document.body.classList.remove('done');
    document.body.classList.add('playing');
    ui.hide();
    ui.orderSlip(day);
    clearInput();
    setTimeout(() => ui.say('好啦好啦，我去買。都別催！', 'firm'), 700);
  });
}
function goHome() {
  set({ phase: 'title', panel: 'title' });
  document.body.classList.remove('playing', 'done');
  setTime('noon');
  park.party.visible = false;
  feast.clear();
  if (layout() === 'tall') place(-1, 11.2, 0.14); else place(2.05, 11.2, -0.16);
  player.userData.mood = 'open';
  ui.hush();
  showTitle();
}
const showTitle = () => ui.titlePanel(DAYS, state.unlocked, HEROES);
async function pickHero(id) {
  const was = player.userData;
  await wear(id);
  Object.assign(player.userData, { mood: 'open', phase: was.phase });
  writeSave('hero', id); play('good'); showTitle();
}

const drinksOf = () => (state.cart ?? []).filter(isDrink);
// 正在倒的那一杯；剛倒完的一秒內還停在原本那杯。
const pouring = () => (state.panel === 'pour' ? drinksOf()[state.pours.length - (state.pour.wait > 0 ? 1 : 0)]?.id : undefined);
const poke = () => { player.userData.poke = 1; };
const closePanel = () => { set({ panel: null, pour: { fill: 0, holding: false, wait: 0 } }); ui.hide(); clearInput(); };
const openPanel = (panel) => { set({ panel }); clearInput(); redraw(); };
function redraw() {
  const { panel } = state;
  if (panel === 'kiosk') ui.kioskPanel({ cart: state.cart, budget: state.day.budget });
  if (panel === 'pay') ui.payPanel(state);
  if (panel === 'pour') ui.pourPanel({ drinks: drinksOf(), index: state.pours.length });
  if (panel === 'sauce') ui.saucePanel(state);
  if (panel === 'bag') ui.bagPanel({ bag: state.bag, fixing: state.fixing > 0 });
}

/* ---------- 每一步的動作 ---------- */
function confirmPay() {
  const change = purseSum(state.tray) - state.total;
  const number = String(100 + Math.floor(Math.random() * 899));
  set({ phase: 'cooking', purse: addPurse(state.purse, changeFor(change)), tray: {}, number, cook: 12 + state.cart.length * 1.8 - (change === 0 ? 4 : 0) });
  shop.setNumber(number, false);
  play('good');
  closePanel();
  ui.say(change === 0 ? `剛剛好！我 ${number} 號。` : `找我 ${change} 元。我 ${number} 號。`, change === 0 ? 'delight' : 'smile');
}
function complain() {
  const right = state.cart.filter((l) => !isDrink(l));
  const diff = compare(right, state.bag);
  const wrong = diff.missing.length > 0 || diff.extra > 0;
  set({ fixing: wrong ? 3 : 5, bag: right });
  ui.say(wrong ? '欸，這包不對喔。' : '呃，好像是我看錯了…', wrong ? 'puff' : 'shy');
  play(wrong ? 'good' : 'bad');
  redraw();
}
// 交餐後把食物擺上桌，讓大家做出反應。
function serve(got, stars) {
  feast.clear();
  got.slice(0, 8).forEach((l, i) => {
    const dish = makeFood(l.id);
    dish.scale.setScalar(isDrink(l) ? 0.17 : 0.18);
    dish.position.set(TABLE.x - 1.4 + (i % 4) * 0.92 + (i > 3 ? 0.34 : 0), 0.785, TABLE.z - 0.24 + (i > 3 ? 0.36 : 0));
    feast.add(dish);
  });
  const face = stars >= 2 ? 'happy' : stars ? 'open' : 'ouch';
  [...park.family, player].forEach((p) => { p.userData.mood = face; });
  place(TABLE.x - 1.85, TABLE.z + 1.75, 0.14);
  if (stars >= 2) fx.confetti({ x: TABLE.x - 1, y: 1.7, z: TABLE.z + 0.6 });
}
const QUOTES = ['靠，這包我自己都不敢吃。', '有吃就很好了啦。', '還不錯吧？謝我啊。', '完美。我就說交給我。'];
function finish(late = false) {
  const got = [...state.bag, ...drinksOf().slice(0, state.pours.length)];
  const base = scoreRun({ day: state.day, got: late ? [] : got, sauces: state.sauces, pours: state.pours, heat: late ? 0 : state.heat, timeLeft: state.timeLeft });
  const result = late ? { ...base, total: 0, stars: 0, extra: 0, parts: base.parts.map((p) => ({ ...p, got: 0 })), missing: [] } : base;
  const i = state.dayIndex; const passed = result.stars > 0;
  if (passed && i !== 'random' && i + 1 > state.unlocked) { set({ unlocked: i + 1 }); writeSave('day', i + 1); }
  const next = !passed ? null : i === 'random' || i + 1 >= DAYS.length ? '加開一趟' : DAYS[i + 1].title.split('・')[0];
  set({ phase: 'result', panel: 'result', servedAt: time });
  document.body.classList.add('done');
  ui.hush();
  serve(late ? [] : got, result.stars);
  play(passed ? 'win' : 'bad');
  ui.resultPanel({ result, quote: QUOTES[result.stars], next, late });
}

const ACTIONS = {
  start: startDay, hero: pickHero, close: closePanel, confirmPay, complain, home: goHome,
  add: (id) => { if (state.cart.length < 12) set({ cart: [...state.cart, { id, opts: [] }] }); play('tap'); poke(); redraw(); },
  remove: (i) => { set({ cart: state.cart.filter((_, n) => n !== Number(i)) }); redraw(); },
  opt: (arg) => {
    const [i, o] = arg.split(':');
    set({ cart: state.cart.map((l, n) => (n !== Number(i) ? l : { ...l, opts: l.opts.includes(o) ? l.opts.filter((x) => x !== o) : [...l.opts, o] })) });
    play('tap'); poke(); redraw();
  },
  checkout: () => { set({ total: priceOf(state.cart).total }); openPanel('pay'); },
  back: () => { set({ purse: addPurse(state.purse, state.tray), tray: {} }); openPanel('kiosk'); },
  pay: (d) => { set({ purse: subPurse(state.purse, { [d]: 1 }), tray: addPurse(state.tray, { [d]: 1 }) }); play('coin'); poke(); redraw(); },
  unpay: (d) => { set({ purse: addPurse(state.purse, { [d]: 1 }), tray: subPurse(state.tray, { [d]: 1 }) }); play('tap'); redraw(); },
  sauce: (arg) => { const [id, n] = arg.split(':'); set({ sauces: { ...state.sauces, [id]: (state.sauces[id] ?? 0) + Number(n) } }); play('tap'); poke(); redraw(); },
  take: () => { const dry = state.pours.length < drinksOf().length; set({ phase: 'carry' }); shop.setNumber(null, false); play('good'); closePanel(); ui.say(dry ? '等等，飲料還沒倒。' : '走走走，趁熱！', dry ? 'shy' : 'firm'); },
  retry: () => startDay(state.dayIndex),
  next: () => startDay(state.dayIndex === 'random' || state.dayIndex + 1 >= DAYS.length ? 'random' : state.dayIndex + 1),
};

const needsDrink = () => state.phase !== 'order' && state.pours.length < drinksOf().length;
function goal() {
  if (state.phase === 'order') return ['kiosk', '進店裡點餐'];
  if (needsDrink()) return ['drink', `去倒飲料（${state.pours.length}/${drinksOf().length}）`];
  if (!state.sauceSeen) return ['sauce', '去拿沾醬，照訂單拿'];
  if (state.phase === 'cooking') return ['pickup', `等叫號：${state.number}`];
  if (state.phase === 'ready') return ['pickup', `${state.number} 號好了，去取餐`];
  return ['home', '過馬路，把餐點送回野餐桌'];
}
const USABLE = { kiosk: () => state.phase === 'order', drink: needsDrink, sauce: () => state.phase !== 'order', pickup: () => state.phase === 'ready', home: () => state.phase === 'carry' };
const nearest = () => Object.keys(STATIONS).find((id) => USABLE[id]() && Math.hypot(STATIONS[id].x - player.position.x, STATIONS[id].z - player.position.z) < 1.55);
function interact() {
  if (state.panel || state.phase === 'title' || state.stun > 0) return;
  const id = nearest();
  if (!id) return;
  play('tap');
  if (id === 'sauce') set({ sauceSeen: true });
  if (id === 'home') finish();
  else openPanel({ kiosk: 'kiosk', drink: 'pour', sauce: 'sauce', pickup: 'bag' }[id]);
}

/* ---------- 倒飲料 ---------- */
function endPour() {
  const { fill } = state.pour; const miss = Math.max(BAND[0] - fill, fill - BAND[1], 0);
  set({ pours: [...state.pours, Math.max(0, 1 - miss * 2.2)], pour: { fill, holding: false, wait: 0.9 } });
  ui.setPour(fill, miss === 0 ? '漂亮，剛剛好' : fill < BAND[0] ? '有點少，將就吧' : '有點滿，走路小心');
  play(miss === 0 ? 'good' : 'tap');
}
const holdPour = (on) => {
  if (state.panel !== 'pour' || state.pour.wait > 0) return;
  if (on) set({ pour: { ...state.pour, holding: true } });
  else if (state.pour.holding) { if (state.pour.fill > 0.6) endPour(); else { set({ pour: { ...state.pour, holding: false } }); ui.setPour(state.pour.fill, '還不夠，繼續倒'); } }
};
function tickPour(dt) {
  const { pour } = state;
  if (pour.wait > 0) {
    const wait = pour.wait - dt;
    set({ pour: wait > 0 ? { ...pour, wait } : { fill: 0, holding: false, wait: 0 } });
    if (wait <= 0) { if (needsDrink()) redraw(); else closePanel(); }
    return;
  }
  if (!pour.holding) return;
  const fill = pour.fill + dt * (0.34 + pour.fill * 0.3);
  if (fill > 1.02) {
    set({ pour: { fill: 0, holding: false, wait: 0 }, timeLeft: state.timeLeft - 2 });
    ui.setPour(0, '滿出來了，重倒一杯');
    play('bad');
    return;
  }
  set({ pour: { ...pour, fill } });
  ui.setPour(fill, '');
}

/* ---------- 每一格 ---------- */
let time = 0; let impact = 0; let hold = 0; let steamClock = 0;
function checkHit() {
  const car = state.safe > 0 ? null : traffic.hit(player.position);
  if (!car) return;
  fx.burst(player.position);
  cam.kick(1); impact = 1; hold = 0.08;
  set({ stun: STUN, fall: walk.toss(car.dir), safe: 2.8, timeLeft: state.timeLeft - 6, heat: Math.max(0, state.heat - 0.12) });
  play('horn');
  ui.say('靠北！走路看車啦！（少 6 秒）', 'puff');
}
function tickRun(dt) {
  const cooling = state.phase === 'carry' ? 0.011 : state.phase === 'ready' ? 0.006 : 0;
  const melt = state.bag.some((l) => l.id === 'softserve') ? 1.5 : 1;
  const cook = state.phase === 'cooking' ? state.cook - dt : state.cook;
  const wasFixing = state.fixing > 0;
  set({ timeLeft: state.timeLeft - dt, heat: Math.max(0, state.heat - cooling * melt * dt), cook, stun: Math.max(0, state.stun - dt), safe: Math.max(0, state.safe - dt), fixing: Math.max(0, state.fixing - dt) });
  if (state.phase === 'cooking' && cook <= 0) {
    set({ phase: 'ready', bag: packBag(state.cart.filter((l) => !isDrink(l)), state.day.mistake) });
    shop.setNumber(state.number, true);
    play('call');
    if (!state.panel) ui.say(`${state.number} 號，是我是我！`, 'delight');
  }
  if (wasFixing && state.fixing === 0 && state.panel === 'bag') { redraw(); play('good'); }
  if (state.panel === 'pour') tickPour(dt);
  checkHit();
  if (state.timeLeft <= 0) finish(true);
}
const AT_WORK = { kiosk: 'touch', pay: 'pay', pour: 'pour', sauce: 'dip', bag: 'bag' };
const poseNow = () => AT_WORK[state.panel] ?? (cup.visible ? 'carry' : 'stand');
const tmp = new THREE.Vector3();
// 飲料杯跟著左手走，杯身永遠直立。
const holdCup = () => { player.worldToLocal(player.userData.bones.handL.getWorldPosition(tmp)); cup.position.set(tmp.x - 0.042, tmp.y - 0.05, tmp.z + 0.075); };

// 被撞倒時身體往旁邊躺平：回傳身體中心往旁邊移多少、躺平的程度。
const slump = () => { if (!(state.stun > 0)) return [0, 0]; const k = Math.min(1, state.stun * 2.4, (STUN - state.stun) * 3); return [state.fall.dir * 0.75 * k, k]; };
// 告訴場景材質主角在哪，擋住她的東西會自己變透。
const see = () => { const { x, y, z } = player.position; const [aside, flat] = slump(); tmp.set(x + aside, y + 0.85 - flat * 0.55, z).applyMatrix4(camera.matrixWorldInverse); light.see.value.set(tmp.x, tmp.y, tmp.z, 1 - cam.state.blend); };

// 接下來要走到哪：過馬路先到斑馬線，進出店先到門口。
function waypoint(to) {
  const { z } = player.position; const north = to.z < 0;
  if (z > 8.7) return north ? [CROSS_X, 9.2] : [to.x, to.z];
  if (z > 1.9) return [CROSS_X, north ? 1.5 : 9.2];
  if (z > -0.3) return north ? [0, -1.2] : [CROSS_X, 1.5];
  return north ? [to.x, to.z] : [0, 0.6];
}
function movePlayer(dt) {
  if (state.phase === 'title' || state.phase === 'result') { animateHero(player, dt, 0, state.phase === 'title' ? 'hip' : { happy: 'cheer', ouch: 'sad' }[player.userData.mood] ?? 'hip'); return; }
  const [id] = goal();
  cam.aim(id === 'home' && player.position.z > -5.5, player.position, waypoint(STATIONS[id]));
  player.userData.mood = state.stun > 0 ? 'ouch' : 'open';
  walk.update(dt, { panel: state.panel, stun: state.stun, fall: state.fall, pose: poseNow(), nudge: TAPS[pouring()] ?? 0, view: { facing: cam.state.facing + cam.state.bias, orbit: cam.state.orbit } });
  if (!state.tucked && Math.hypot(walk.velocity.x, walk.velocity.z) > 2) { set({ tucked: true }); ui.tuck(); }
  tickRun(dt);
}
function drawGuides(signal) {
  const playing = state.phase !== 'title' && state.phase !== 'result';
  guides.ring.visible = playing && !state.panel;
  if (!playing) { ui.marker(0, 0, null, null); return; }
  const [id, text] = goal(); const near = state.panel ? null : nearest(); const { z } = player.position;
  guides.point(STATIONS[id], time, Boolean(state.panel) || near === id);
  ui.hud({ timeLeft: state.timeLeft, cash: purseSum(state.purse) + purseSum(state.tray), heat: state.heat, goal: text, prompt: near ? STATIONS[near].prompt : null,
    walk: signal, carrying: state.phase === 'carry', warn: guides.warn(player, state.stun > 0 ? [] : traffic.cars), street: !state.panel && z > -1.5 && z < 12.5 });
}
function finishLook(dt) {
  impact = Math.max(0, impact - dt * 2.6);
  const hurry = state.phase !== 'title' && state.phase !== 'result' && state.timeLeft < 20 ? 0.32 + 0.16 * Math.sin(time * 7) : 0;
  look.time.value = time; look.impact.value = impact; look.danger.value = hurry;
  tuneMusic({ muffle: Boolean(state.panel) && state.phase !== 'title' && state.phase !== 'result', hurry: hurry > 0 });
}
function steam(dt) {
  steamClock += dt;
  if (steamClock < 0.2 || state.phase !== 'carry' || state.heat < 0.35) return;
  steamClock = 0;
  const { x, y, z } = player.position; const turn = player.rotation.y;
  fx.steam({ x: x - Math.sin(turn) * 0.24, y: y + 1.45, z: z - Math.cos(turn) * 0.24 });
}
function step(dt) {
  // 撞到的瞬間整個世界頓一下，力道才出得來。
  if (hold > 0) { hold -= dt; return; }
  time += dt;
  setWind(time);
  sky.uniforms.time.value = time;
  const signal = traffic.update(dt, player.position);
  street.setWalk(signal.walk);
  shop.update(dt); park.update(dt);
  park.family.forEach((p, i) => p.visible && animatePerson(p, dt, 0, state.phase === 'result' && p.userData.mood === 'happy' && time - state.servedAt > i * 0.3 ? p.userData.glad : 'table'));
  park.family[1].userData.snack.visible = state.phase === 'result' && park.family[1].userData.mood === 'happy';
  birds(dt, player.position);
  const { pack } = player.userData;
  pack.mesh.visible = state.phase === 'carry'; pack.setHeat(state.heat ?? 1);
  cup.visible = ['cooking', 'ready', 'carry'].includes(state.phase) && state.pours.length > 0 && !state.panel;
  player.userData.press = state.pour?.holding ? 1 : 0;
  serving.update({ panel: state.panel, drink: pouring(), pour: state.pour, sauces: state.sauces }, time, dt);
  movePlayer(dt);
  holdCup();
  steam(dt);
  fx.update(dt);
  blob.position.set(player.position.x, Math.min(player.position.y, ground(player.position.z)) + 0.012, player.position.z);
  const [aside, flat] = slump();
  cam.update(dt, tmp.set(player.position.x + aside, player.position.y - flat * 0.7, player.position.z), walk.velocity, state.panel, TAPS[pouring()] ?? 0);
  traffic.clear(camera.position); shop.clear(camera.position);
  see();
  mood.aimSun(cam.focus.x, cam.focus.z);
  mood.aimFill(Math.atan2(camera.position.x - player.position.x, camera.position.z - player.position.z), cam.state.inside);
  drawGuides(signal);
  finishLook(dt);
}

/* ---------- 啟動 ---------- */
addEventListener('resize', gfx.resize);
gfx.resize();
document.getElementById('panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  unlockAudio();
  startMusic();
  ACTIONS[b.dataset.act](b.dataset.arg);
});
document.getElementById('mute').addEventListener('click', (e) => { e.currentTarget.textContent = toggleMute() ? '聲音 關' : '聲音 開'; e.currentTarget.blur(); });
document.getElementById('act').addEventListener('click', interact);
cam.drag(canvas, () => !state.panel);
bindInput({
  interact, holdPour,
  escape: () => { if (state.panel === 'pay') ACTIONS.back(); else if (['kiosk', 'pour', 'sauce', 'bag'].includes(state.panel) && !state.fixing) closePanel(); },
  isPouring: () => state.panel === 'pour',
});
ui.setPhotos(photos.urls);
goHome();
// 先畫一格背包和杯子都在的畫面，拿到餐點時才不會因為編譯著色器頓一下。
step(0.001);
player.userData.pack.mesh.visible = true; cup.visible = true;
gfx.render();
document.getElementById('boot').remove();

// 測試用：分頁在背景時瀏覽器會停掉動畫，可手動推進時間。
const debug = new URLSearchParams(location.search).has('debug');
let last = performance.now();
gfx.renderer.setAnimationLoop((now) => {
  const ms = now - last; const dt = Math.min(0.05, ms / 1000);
  last = now;
  if (dt <= 0 || window.game?.frozen) return;
  if (!debug) gfx.watch(ms);
  step(dt);
  gfx.render();
});
if (debug) {
  const run = (s, fps = 30) => { for (let t = 0; t < s; t += 1 / fps) step(1 / fps); };
  window.game = { frozen: false, get state() { return state; }, set, player, STATIONS, traffic, interact, act: (a, arg) => ACTIONS[a](arg), camera, gfx, scene, cam, walk, place, mood, setTime, park, shop, step: run,
    look: (at, arm, fov = 36) => { light.see.value.w = 0; camera.fov = fov; gfx.shift(0, 0); camera.position.set(at[0] + arm[0], at[1] + arm[1], at[2] + arm[2]); camera.lookAt(...at); camera.updateMatrixWorld(); gfx.render(); },
    run: (s, fps) => { run(s, fps); gfx.render(); return { ...gfx.renderer.info.render }; } };
}
