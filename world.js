const hour = 3600;
const displayTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

const grades = {
  S: ['SS', '≥12'], A: ['S', '≥11'], B: ['A', '≥10'],
  C: ['B', '≥9'], D: ['C', '<9'],
  Special: ['#', '打法特殊'], unrated: ['?', '—']
};
const storageKey = 'arsenal-arbitration-grades-v1';

async function loadSchedule() {
  const [times, nodes, tiers] = await Promise.all(['arbys.txt', 'arbitration-nodes.json', 'arbitration-tiers.json'].map(async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path);
    return path.endsWith('.txt') ? response.text() : response.json();
  }));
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
      ? `本轮剩余 ${remaining} 分钟` : '当前时段暂无排期';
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
      const label = displayTime.format(time * 1000) + (offset ? '' : ' · 当前');
      for (const value of [label, ...(nodes[node] || ['—', '暂无排期', node || '—', '—'])]) {
        row.insertCell().textContent = value;
      }
      row.insertCell().textContent = grades[base][1];
      const gradeCell = row.insertCell();
      if (!nodes[node]) {
        gradeCell.textContent = '—';
        continue;
      }
      const picker = document.createElement('select');
      picker.setAttribute('aria-label', nodes[node][2] + '评级');
      picker.add(new Option('默认 · ' + grades[base][0], ''));
      for (const [key, [name]] of Object.entries(grades)) {
        if (key !== base) picker.add(new Option(name, key));
      }
      picker.value = overrides[node] || '';
      picker.addEventListener('change', () => {
        if (picker.value) overrides[node] = picker.value;
        else delete overrides[node];
        try { localStorage.setItem(storageKey, JSON.stringify(overrides)); }
        catch { document.getElementById('grade-note').textContent = '浏览器无法保存，调整仅在本页有效。'; }
        redraw();
      });
      gradeCell.append(picker);
    }
    if (!body.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 7;
      cell.textContent = '未来 24 小时内没有符合筛选的任务。';
    }
  }
  refresh();
  setInterval(refresh, 1000);
  document.addEventListener('visibilitychange', refresh);
}
loadSchedule().catch(() => {
  document.getElementById('status').textContent = '排期读取失败，请刷新页面重试。';
});
