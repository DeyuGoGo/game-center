// 從戰報統計我方每一招的貢獻：打了多少、補了多少、擋了多少（prevented 依減傷來源分開記）、
// 被動增傷多打了多少（boosted，已經算在 dealt 裡，只用來說明那一招有沒有發揮）。讓玩家看得到選擇的結果。
import { HEROES, SKILLS } from './data.js';

const HERO_IDS = new Set(HEROES.map((h) => h.id));
const EXTRA_LABEL = { basic: '普攻' };

export const EMPTY_STATS = Object.freeze({ dealt: {}, healed: {}, casts: {}, prevented: {}, boosted: {} });

const bump = (table, key, n) => ({ ...table, [key]: (table[key] ?? 0) + n });
const mergeTable = (a, b) => Object.entries(b).reduce((acc, [key, n]) => bump(acc, key, n), a);

export function battleStats(log) {
  return log.reduce((acc, entry) => {
    const onHero = HERO_IDS.has(entry.targets?.[0]);
    const byHero = HERO_IDS.has(entry.actor);
    if (entry.cast && byHero) return { ...acc, casts: bump(acc.casts, entry.source, 1) };
    if (entry.kind === 'hit') {
      return onHero
        ? { ...acc, prevented: mergeTable(acc.prevented, entry.saved) }
        : { ...acc, dealt: bump(acc.dealt, entry.source, entry.amount), boosted: mergeTable(acc.boosted, entry.boost) };
    }
    if (entry.kind === 'heal' && onHero) return { ...acc, healed: bump(acc.healed, entry.source, entry.amount) };
    return acc;
  }, EMPTY_STATS);
}

export const mergeStats = (a, b) => ({
  dealt: mergeTable(a.dealt, b.dealt),
  healed: mergeTable(a.healed, b.healed),
  casts: mergeTable(a.casts, b.casts),
  prevented: mergeTable(a.prevented, b.prevented),
  boosted: mergeTable(a.boosted, b.boosted),
});

const labelOf = (source) => SKILLS[source]?.name ?? EXTRA_LABEL[source] ?? source;

// 給長條圖用：由大到小，kind 決定顏色（dmg 傷害、heal 治療、block 擋下）。
export function statRows(stats) {
  return [
    ...Object.entries(stats.dealt).map(([source, value]) => ({ label: labelOf(source), value, kind: 'dmg' })),
    ...Object.entries(stats.healed).map(([source, value]) => ({ label: `${labelOf(source)}（治療）`, value, kind: 'heal' })),
    ...Object.entries(stats.prevented).map(([source, value]) => ({ label: `${labelOf(source)}（減傷）`, value, kind: 'block' })),
  ].filter((row) => row.value > 0).sort((a, b) => b.value - a.value);
}

// 某技能上一場做了什麼，寫成一句話放在加成卡上。
export function contributionOf(stats, skillId) {
  const casts = stats.casts[skillId] ?? 0;
  const dealt = stats.dealt[skillId] ?? 0;
  const healed = stats.healed[skillId] ?? 0;
  const prevented = stats.prevented[skillId] ?? 0;
  const boosted = stats.boosted[skillId] ?? 0;
  const parts = [
    casts > 0 && `發動 ${casts} 次`,
    dealt > 0 && `傷害 ${dealt}`,
    healed > 0 && `治療 ${healed}`,
    prevented > 0 && `減傷 ${prevented}`,
    boosted > 0 && `增傷 ${boosted}`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join('、') : '沒有發揮';
}
