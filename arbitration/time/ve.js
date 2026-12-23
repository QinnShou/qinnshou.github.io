// Translate the archived source once. It records thresholds, not measured averages.
const sourceRates = {S:'12+', A:'11', B:'10', C:'9', D:'9-', Special:'special'};
export const rates = ['12+', '12', '11', '10', '9', '9-'];

export function nodeRates(buckets) {
  const result = new Map();
  for (const [key, ids] of Object.entries(buckets)) {
    const rate = rates.includes(key) ? key : sourceRates[key] ?? 'unknown';
    for (const id of ids) result.set(id, rate);
  }
  return result;
}

export function rateText(rate, t, compact = false) {
  if (rate === 'special') return compact ? t('特殊','Spec') : t('特殊打法','Special strategy');
  if (!rates.includes(rate)) return compact ? '—' : t('暂无数据','No data');
  return compact ? rate : rate + ' VE/min';
}
