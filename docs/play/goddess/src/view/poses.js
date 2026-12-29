// 每位主角的動作怎麼演。格子編號：0 站、1～6 跑、7～11 是出手的五張（每個人不一樣）。
// attack／q／w／e／r：[準備, 打出去, 收招]。how：身體的動法（lunge 前撲、jump 跳起來、spin 轉一圈、hop 小跳、brace 站穩、throw 甩手）。
const act = (cells, how = 'lunge') => ({ cells, how });
// 流派換掉的普攻動作；血戟是轉一圈
const SWUNG = { lionclaw: act([9, 10, 11]), chaser: act([7, 11, 8]), muskets: act([10, 8, 8], 'throw'), rock: act([11, 10, 10], 'hop') };
export const attackOf = (u, pose) => SWUNG[u.style] ?? (u.style === 'blood' && u.buffs.some(b => b.id === 'bloodring') ? pose.q : pose.attack);
export const TWO_LOOKS = new Set(['sparrow', 'mosquito', 'cricket', 'penguin']); // 有兩種造型的小兵（另一種的圖叫 代號-b）
export const POSES = {
  lubu: { size: 2.6, attack: act([7, 8, 9]), q: act([10, 8, 9], 'spin'), w: act([7, 8, 8]), e: act([10, 10, 0], 'hop'), r: act([10, 11, 9], 'jump') },
  corgi: { size: 2.25, attack: act([7, 8, 7], 'throw'), q: act([10, 8, 8], 'throw'), w: act([9, 11, 3], 'hop'), e: act([10, 11, 8], 'hop'), r: act([10, 8, 11], 'brace') },
  zhaoyun: { size: 2.5, attack: act([7, 8, 7]), q: act([7, 8, 10]), w: act([9, 10, 10]), e: act([9, 11, 7], 'spin'), r: act([9, 10, 8]) },
  nobunaga: { size: 2.5, attack: act([7, 8, 9]), q: act([10, 8, 8], 'throw'), w: act([10, 9, 9], 'hop'), e: act([11, 8, 9]), r: act([10, 10, 8], 'brace') },
  hanzo: { size: 2.4, attack: act([7, 8, 9]), q: act([7, 11, 8], 'throw'), w: act([7, 11, 11]), e: act([10, 10, 10], 'hop'), r: act([7, 8, 11]) },
  shangxiang: { size: 2.5, attack: act([7, 8, 8], 'throw'), q: act([9, 9, 10], 'jump'), w: act([10, 11, 11], 'throw'), e: act([7, 11, 8], 'throw'), r: act([10, 7, 8], 'hop') },
  mira: { size: 2.45, attack: act([7, 8, 9], 'throw'), q: act([10, 8, 11], 'throw'), w: act([10, 11, 11], 'throw'), e: act([10, 9, 9], 'hop'), r: act([10, 10, 8], 'brace') },
  zhuge: { size: 2.55, attack: act([7, 8, 8], 'throw'), q: act([7, 10, 8], 'throw'), w: act([9, 10, 11], 'throw'), e: act([9, 9, 9], 'brace'), r: act([9, 10, 10], 'brace') },
  zeus: { size: 2.75, float: .22, attack: act([7, 8, 8], 'throw'), q: act([7, 8, 8], 'throw'), w: act([11, 10, 8], 'throw'), e: act([9, 10, 10], 'brace'), r: act([9, 10, 11], 'brace') },
  luna: { size: 2.45, attack: act([7, 8, 8], 'throw'), q: act([9, 8, 11], 'throw'), w: act([9, 10, 8], 'throw'), e: act([10, 10, 11], 'hop'), r: act([9, 11, 10], 'brace') },
  renbaling: { size: 2.8, attack: act([7, 8, 9]), q: act([9, 10, 10], 'throw'), w: act([11, 11, 9], 'hop'), e: act([7, 8, 8]), r: act([9, 11, 11], 'brace') },
  xigua: { size: 2.5, slide: true, attack: act([7, 8, 9], 'throw'), q: act([7, 8, 9], 'throw'), w: act([10, 11, 11], 'hop'), e: act([7, 8, 11], 'throw'), r: act([10, 11, 11], 'brace') },
};
