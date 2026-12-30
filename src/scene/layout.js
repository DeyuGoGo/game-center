// 店裡東西擺哪裡。烤光照與網頁共用同一份，不能各寫各的。
export const CABS = 6, PITCH = 1.0;   // 擺幾台，最多八台。店的長度跟著變，改了要重烤
export const cabX = i => i * PITCH, LAST = cabX(CABS - 1);
// 有人坐過就會歪：有的往後拉、有的推到旁邊。最後一台在調整，凳子先搬到門邊牆角
export const STOOLS = [[-.04, 1.17, .2], [.03, 1.14, 1.1], [.11, 1.36, 2.3], [-.03, 1.15, .7], [.05, 1.19, 1.9], [2.42, .40, 1.5]]
  .map(([dx, z, turn], i) => ({ x: i * PITCH + dx, z, turn, color: i % 2 }));
