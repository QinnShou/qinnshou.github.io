(() => {
  const stats = new Map((window.rotationStats2025 || []).map(row => [row[0], row]));
  const tip = document.createElement('div');
  tip.className = 'rotation-usage-tip';
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  document.body.append(tip);
  let active;
  function hide() {
    active = null;
    tip.hidden = true;
  }
  function show(item) {
    active = item;
    tip.textContent = item.dataset.usage;
    tip.hidden = false;
    const rect = item.getBoundingClientRect();
    const card = item.closest('[data-rotation]').getBoundingClientRect();
    const left = rect.left + (rect.width - tip.offsetWidth) / 2;
    const fits = tip.offsetWidth <= card.width;
    const min = fits ? card.left : 8;
    const max = (fits ? card.right : document.documentElement.clientWidth - 8) - tip.offsetWidth;
    tip.style.left = Math.max(min, Math.min(left, max)) + 'px';
    const above = rect.top - tip.offsetHeight - 8;
    tip.style.top = (above >= 8 ? above : rect.bottom + 8) + 'px';
  }
  document.addEventListener('pointerdown', e => { if (!active?.contains(e.target)) hide(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);

  function describe([name, group, percent, rank, total]) {
    return name + '  ' + percent.toFixed(3) + '% · ' + group + ' ' + rank + '/' + total;
  }
  window.rotationItem = function (zh, en) {
    const item = document.createElement('button');
    item.type = 'button';
    const english = document.createElement('span');
    english.lang = 'en';
    english.textContent = en;
    item.append(zh + ' ', english);
    const row = stats.get(en);
    const lines = ['2025 官方使用率 · 全段位', row ? describe(row) : en + ' · 暂无数据'];
    if (row) {
      const fraction = row[3] / row[4];
      if (fraction <= 0.3) item.dataset.heat = fraction <= 0.1 ? 'high' : 'medium';
      const prime = stats.get(en + ' Prime');
      if (prime) lines.push(describe(prime));
    }
    item.dataset.usage = lines.join('\n');
    item.setAttribute('aria-label', zh + '，' + lines.join('，'));
    item.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(item); });
    item.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && active === item) hide(); });
    item.addEventListener('focus', () => show(item));
    item.addEventListener('click', () => show(item));
    item.addEventListener('blur', () => { if (active === item) hide(); });
    return item;
  };
})();
