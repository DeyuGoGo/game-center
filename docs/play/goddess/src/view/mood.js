// 一整晚的光線：傍晚 → 入夜 → 月夜 → 快天亮 → 日出。t 是 0～1。晚上也要亮、要看得清楚。
import { U } from './light.js';

const KEYS = [
  { at: 0, sun: [-.72, .50, -.30], sunColor: [1.10, .58, .32], sky: [.19, .16, .30], earth: [.15, .10, .13], rim: [1.0, .62, .38], fog: [.24, .15, .22], lamp: .8, lift: [.010, .004, .012], gain: [1.04, 1, .98], shade: [.018, .008, .034], exposure: 1.0, sat: 1.08, punch: .34, vignette: .42, glow: .5 },
  { at: .14, sun: [-.66, .60, -.38], sunColor: [.42, .30, .46], sky: [.13, .125, .30], earth: [.09, .07, .15], rim: [.85, .62, .90], fog: [.10, .085, .21], lamp: 1.2, lift: [.006, .004, .014], gain: [1.0, .99, 1.03], shade: [.014, .010, .046], exposure: 1.04, sat: 1.08, punch: .42, vignette: .46, glow: .55 },
  { at: .3, sun: [-.46, .78, -.42], sunColor: [.21, .32, .64], sky: [.070, .105, .27], earth: [.040, .055, .15], rim: [.55, .82, 1.4], fog: [.018, .036, .115], lamp: 1.5, lift: [.001, .003, .012], gain: [.98, 1.0, 1.06], shade: [.004, .010, .05], exposure: 1.10, sat: 1.06, punch: .5, vignette: .5, glow: .6 },
  { at: .74, sun: [.30, .82, -.46], sunColor: [.20, .33, .66], sky: [.066, .105, .28], earth: [.038, .055, .155], rim: [.50, .84, 1.4], fog: [.016, .036, .115], lamp: 1.5, lift: [.001, .003, .012], gain: [.98, 1.0, 1.06], shade: [.004, .010, .05], exposure: 1.10, sat: 1.06, punch: .5, vignette: .5, glow: .6 },
  { at: .9, sun: [.62, .62, -.42], sunColor: [.46, .36, .54], sky: [.15, .15, .34], earth: [.10, .085, .18], rim: [.95, .72, .95], fog: [.13, .12, .26], lamp: 1.1, lift: [.008, .004, .014], gain: [1.02, .99, 1.02], shade: [.014, .010, .044], exposure: 1.06, sat: 1.08, punch: .44, vignette: .44, glow: .55 },
  { at: 1, sun: [.74, .50, -.34], sunColor: [1.45, .94, .58], sky: [.30, .28, .42], earth: [.22, .17, .19], rim: [1.2, .86, .56], fog: [.50, .37, .35], lamp: .4, lift: [.010, .006, .008], gain: [1.05, 1.01, .96], shade: [.014, .010, .024], exposure: .84, sat: 1.12, punch: .44, vignette: .34, glow: .42 },
];
// 女神被吵醒：光收掉、顏色變冷，只剩她身上一點紅光
const GLOOM = { sunColor: [.105, .155, .37], sky: [.042, .064, .185], earth: [.026, .038, .105], rim: [.40, .62, 1.2], fog: [.010, .020, .075], lamp: .5, her: [1.75, .62, .50], lift: [0, .001, .012], gain: [.95, .99, 1.09], shade: [.003, .008, .05], exposure: 1.0, sat: .82, punch: .54, vignette: .78, glow: .6 };
const HER = [.95, .74, .50]; // 女神自己發的淡光
const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;

export function moodAt(t, gloom = 0) {
  const hi = KEYS.findIndex(k => k.at >= t), b = KEYS[Math.max(1, hi < 0 ? KEYS.length - 1 : hi)], a = KEYS[KEYS.indexOf(b) - 1], k = Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))), s = k * k * (3 - 2 * k);
  const now = Object.fromEntries(Object.keys(a).map(key => [key, mix(a[key], b[key], s)])); now.her = HER.map(v => v * now.lamp);
  return gloom ? { ...now, ...Object.fromEntries(Object.keys(GLOOM).map(key => [key, mix(now[key], GLOOM[key], gloom)])) } : now;
}
export function applyMood(mood) {
  U.uSun.value.set(...mood.sun).normalize(); U.uSunColor.value.setRGB(...mood.sunColor); U.uSky.value.setRGB(...mood.sky); U.uEarth.value.setRGB(...mood.earth); U.uRim.value.setRGB(...mood.rim); U.uFog.value.setRGB(...mood.fog);
}
