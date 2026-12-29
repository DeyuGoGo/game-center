// 菜單、關卡與計分：純資料與純函式，不碰畫面。
export const COMBO_DISCOUNT = 15;

export const OPTION_LABEL = { nopickle: '不要酸黃瓜', spicy: '加辣', noice: '去冰' };

export const MENU = [
  { id: 'chicken', name: '炸雞腿堡', price: 79, kind: 'main', opts: ['nopickle', 'spicy'] },
  { id: 'peanut', name: '花生牛肉堡', price: 89, kind: 'main', opts: ['nopickle', 'spicy'] },
  { id: 'mushroom', name: '鮮菇起司堡', price: 69, kind: 'main', opts: ['nopickle', 'spicy'] },
  { id: 'sweetfries', name: '地瓜薯條', price: 45, kind: 'side', opts: [] },
  { id: 'rings', name: '洋蔥圈', price: 50, kind: 'side', opts: [] },
  { id: 'popcorn', name: '雞米花', price: 55, kind: 'side', opts: [] },
  { id: 'melon', name: '冬瓜檸檬', price: 35, kind: 'drink', opts: ['noice'] },
  { id: 'tea', name: '紅茶', price: 30, kind: 'drink', opts: ['noice'] },
  { id: 'milktea', name: '鮮奶茶', price: 45, kind: 'drink', opts: ['noice'] },
  { id: 'taropie', name: '芋頭派', price: 40, kind: 'dessert', opts: [] },
  { id: 'softserve', name: '霜淇淋', price: 35, kind: 'dessert', opts: [] },
];

export const SAUCES = [
  { id: 'garlic', name: '蒜蓉醬', color: '#efe3b4' },
  { id: 'sweet', name: '酸甜醬', color: '#e58a4b' },
  { id: 'chili', name: '辣椒醬', color: '#b8322a' },
];

const byId = new Map(MENU.map((m) => [m.id, m]));
export const menuItem = (id) => byId.get(id);
const line = (id, ...opts) => ({ id, opts });

export const DAYS = [
  {
    title: '第一天・中午', mood: 'noon', budget: 200, limit: 130, mistake: 0,
    people: [
      { who: '阿嬤', say: '炸雞腿堡一個，不要酸黃瓜。', items: [line('chicken', 'nopickle')] },
      { who: '小弟', say: '地瓜薯條！還有冬瓜檸檬。', items: [line('sweetfries'), line('melon')] },
    ],
    sauces: { garlic: 1 },
  },
  {
    title: '第二天・傍晚', mood: 'dusk', budget: 260, limit: 140, mistake: 1,
    people: [
      { who: '阿嬤', say: '花生牛肉堡，酸黃瓜別放。', items: [line('peanut', 'nopickle')] },
      { who: '爸爸', say: '有菇的那個堡，要辣。', items: [line('mushroom', 'spicy')] },
      { who: '小弟', say: '雞米花，再一杯鮮奶茶去冰。', items: [line('popcorn'), line('milktea', 'noice')] },
    ],
    sauces: { sweet: 1, chili: 1 },
  },
  {
    title: '第三天・晚上', mood: 'night', budget: 350, limit: 155, mistake: 1,
    people: [
      { who: '阿嬤', say: '老樣子，第一天那個堡。', items: [line('chicken', 'nopickle')] },
      { who: '爸爸', say: '最貴的漢堡加辣，最便宜的飲料去冰。', items: [line('peanut', 'spicy'), line('tea', 'noice')] },
      { who: '小弟', say: '洋蔥圈跟霜淇淋，化掉我會哭。', items: [line('rings'), line('softserve')] },
      { who: '阿姨', say: '芋頭派兩個，謝謝。', items: [line('taropie'), line('taropie')] },
    ],
    sauces: { garlic: 1, chili: 2 },
  },
];

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

export function randomDay(rnd = Math.random) {
  const people = ['阿嬤', '爸爸', '小弟', '阿姨'].slice(0, 2 + Math.floor(rnd() * 3)).map((who) => {
    const first = pick(MENU, rnd);
    const second = pick(MENU.filter((m) => m.kind !== first.kind), rnd);
    const items = [first, second].map((m) => ({ id: m.id, opts: m.opts.filter(() => rnd() < 0.4) }));
    return { who, say: `${items.map(describe).join('，')}。`, items };
  });
  const cost = priceOf(people.flatMap((p) => p.items)).total;
  return {
    title: '加開一趟', mood: pick(['noon', 'dusk', 'night'], rnd), people,
    budget: Math.ceil((cost + 5) / 10) * 10, limit: 100 + people.length * 16,
    mistake: rnd() < 0.6 ? 1 : 0, sauces: { [pick(SAUCES, rnd).id]: 1 + Math.floor(rnd() * 2) },
  };
}

export const describe = (l) => [menuItem(l.id).name, ...l.opts.map((o) => OPTION_LABEL[o])].join(' ');
const keyOf = (l) => `${l.id}|${[...l.opts].sort().join(',')}`;
export const wantedOf = (day) => day.people.flatMap((p) => p.items);
export const isDrink = (l) => menuItem(l.id).kind === 'drink';

export function priceOf(cart) {
  const sum = cart.reduce((n, l) => n + menuItem(l.id).price, 0);
  const count = (kind) => cart.filter((l) => menuItem(l.id).kind === kind).length;
  const combos = Math.min(count('main'), count('side'), count('drink'));
  return { sum, combos, total: sum - combos * COMBO_DISCOUNT };
}

export function compare(wanted, got) {
  const rest = got.map(keyOf);
  const missing = wanted.filter((l) => {
    const i = rest.indexOf(keyOf(l));
    if (i < 0) return true;
    rest.splice(i, 1);
    return false;
  });
  return { missing, extra: rest.length, matched: wanted.length - missing.length };
}

export const DENOMS = [100, 50, 10, 5, 1];
const greedy = (amount, denoms = DENOMS) => {
  let rest = amount;
  return Object.fromEntries(DENOMS.map((d) => {
    const n = denoms.includes(d) ? Math.floor(rest / d) : 0;
    rest -= n * d;
    return [d, n];
  }));
};
export const addPurse = (a, b) => Object.fromEntries(DENOMS.map((d) => [d, (a[d] ?? 0) + (b[d] ?? 0)]));
export const subPurse = (a, b) => Object.fromEntries(DENOMS.map((d) => [d, (a[d] ?? 0) - (b[d] ?? 0)]));
export const purseSum = (p) => DENOMS.reduce((n, d) => n + d * (p[d] ?? 0), 0);
export const changeFor = (amount) => greedy(amount);
// 錢包留 50 元零錢，讓「付剛好」一定做得到。
export const makePurse = (budget) => addPurse(greedy(budget - 50), { 10: 4, 5: 1, 1: 5 });

export function packBag(foods, mistake, rnd = Math.random) {
  if (!mistake || foods.length === 0) return foods;
  const i = Math.floor(rnd() * foods.length);
  const target = foods[i];
  if (target.opts.length && rnd() < 0.6) {
    return foods.map((l, n) => (n === i ? { ...l, opts: l.opts.slice(1) } : l));
  }
  if (rnd() < 0.5 && foods.length > 1) return foods.filter((_, n) => n !== i);
  const { kind } = menuItem(target.id);
  const swap = pick(MENU.filter((m) => m.kind === kind && m.id !== target.id), rnd);
  return foods.map((l, n) => (n === i ? { id: swap.id, opts: [] } : l));
}

export function scoreRun({ day, got, sauces, pours, heat, timeLeft }) {
  const wanted = wantedOf(day);
  const diff = compare(wanted, got);
  const sauceNeed = Object.entries(day.sauces);
  const sauceOk = sauceNeed.filter(([id, n]) => (sauces[id] ?? 0) >= n).length / sauceNeed.length;
  const pour = pours.length ? pours.reduce((a, b) => a + b, 0) / pours.length : 1;
  const parts = [
    { name: '餐點', got: Math.max(0, Math.round((45 * diff.matched) / wanted.length) - diff.extra * 5), max: 45 },
    { name: '熱度', got: Math.round(20 * heat), max: 20 },
    { name: '速度', got: Math.round(15 * Math.min(1, timeLeft / (day.limit * 0.3))), max: 15 },
    { name: '沾醬', got: Math.round(10 * sauceOk), max: 10 },
    { name: '倒飲料', got: Math.round(10 * pour), max: 10 },
  ];
  const total = parts.reduce((n, p) => n + p.got, 0);
  // 餐點有錯就拿不到 S。
  const stars = Math.min([40, 65, 85].filter((t) => total >= t).length, diff.missing.length || diff.extra ? 2 : 3);
  return { parts, total, stars, missing: diff.missing, extra: diff.extra };
}
