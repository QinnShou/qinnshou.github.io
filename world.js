{
const {t,isEn,locale,term} = globalThis.WFWorldLocale;
const hour = 3600;
const displayTime = new Intl.DateTimeFormat(locale, {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

const grades = {
  S: ['SS', '≥12'], A: ['S', '≥11'], B: ['A', '≥10'],
  C: ['B', '≥9'], D: ['C', '<9'],
  Special: ['#', t("打法特殊","Special strategy")], unrated: ['?', '—']
};
const storageKey = 'arsenal-arbitration-grades-v1';
const factionAliasesEn = {'堕落者':'Corrupted','低语':'Murmur'};
const fallbackNodeName = name => /\p{Script=Han}/u.test(name) ? '—' : name;

async function loadSchedule() {
  const [times, nodes, tiers] = await Promise.all(['arbys.txt', 'arbitration-nodes.json', 'arbitration-tiers.json'].map(async path => {
    const response = await fetch('/'+path);
    if (!response.ok) throw new Error(path);
    return path.endsWith('.txt') ? response.text() : response.json();
  }));
  const mainNodes = isEn ? await fetch('/arbitration/time/data/arbys.nodes.zh.json').then(r=>r.ok?r.json():null).catch(()=>null) : null;
  const byHour = new Map(times.trim().split(/\r?\n/).map(line => {
    const [time, node] = line.split(',');
    return [Number(time), node];
  }));
  const defaults = {};
  for (const tier of Object.keys(grades)) {
    for (const id of tiers.tierBuckets[tier] || []) {
      if (nodes[id]) defaults[id] ??= tier;
    }
  }
  let overrides = {};
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    overrides = Object.fromEntries(Object.entries(saved).filter(([id, grade]) =>
      Object.hasOwn(nodes, id) && Object.hasOwn(grades, grade)));
  } catch {}
  const filter = document.getElementById('grade-filter');
  let rendered;
  function redraw() {
    rendered = undefined;
    refresh();
  }
  filter.addEventListener('change', redraw);
  function refresh() {
    const now = Math.floor(Date.now() / 1000);
    const start = now - now % hour;
    const remaining = Math.ceil((start + hour - now) / 60);
    document.getElementById('status').textContent = byHour.has(start)
      ? (isEn ? remaining+' min left in this slot' : `本轮剩余 ${remaining} 分钟`) : t("当前时段暂无排期","No task scheduled for this slot");
    if (rendered === start) return;
    rendered = start;
    const body = document.getElementById('slots');
    body.replaceChildren();
    for (let offset = 0; offset < 24; offset++) {
      const time = start + offset * hour;
      const node = byHour.get(time);
      const base = defaults[node] || 'unrated';
      const selected = overrides[node] || base;
      if (filter.value === 'top' && !['S', 'A', 'B'].includes(selected)) continue;
      const row = body.insertRow();
      if (!offset) row.className = 'current';
      const label = displayTime.format(time * 1000) + (offset ? '' : t(" · 当前"," · Now"));
      const record=mainNodes?.nodes?.[node];
      const fields=nodes[node] ? (isEn ? [term(nodes[node][0]),term(nodes[node][1]),record?.nameEn || fallbackNodeName(nodes[node][2]),factionAliasesEn[nodes[node][3]] || term(nodes[node][3])] : nodes[node]) : ['—', t("暂无排期","No schedule"), node || '—', '—'];
      for (const value of [label, ...fields]) {
        row.insertCell().textContent = value;
      }
      row.insertCell().textContent = grades[base][1];
      const gradeCell = row.insertCell();
      if (!nodes[node]) {
        gradeCell.textContent = '—';
        continue;
      }
      const picker = document.createElement('select');
      picker.setAttribute('aria-label', fields[2] + t("评级"," rating"));
      picker.add(new Option(t("默认 · ","Default · ") + grades[base][0], ''));
      for (const [key, [name]] of Object.entries(grades)) {
        if (key !== base) picker.add(new Option(name, key));
      }
      picker.value = overrides[node] || '';
      picker.addEventListener('change', () => {
        if (picker.value) overrides[node] = picker.value;
        else delete overrides[node];
        try { localStorage.setItem(storageKey, JSON.stringify(overrides)); }
        catch { document.getElementById('grade-note').textContent = t("浏览器无法保存，调整仅在本页有效。","Could not save. Changes apply only to this page."); }
        redraw();
      });
      gradeCell.append(picker);
    }
    if (!body.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 7;
      cell.textContent = t("未来 24 小时内没有符合筛选的任务。","No matching missions in the next 24 hours.");
    }
  }
  refresh();
  setInterval(refresh, 1000);
  document.addEventListener('visibilitychange', refresh);
}
loadSchedule().catch(() => {
  document.getElementById('status').textContent = t("排期读取失败，请刷新页面重试。","Could not load the schedule. Reload to try again.");
});

}
