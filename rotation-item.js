(() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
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
    return name + '  ' + percent.toFixed(3) + '% · '  + term(group) + ' ' + rank + '/' + total;
  }
  window.rotationItems = function (items, weaponFor, displayNames) {
    const usage = name => stats.get(name)?.[2] ?? -1;
    const sorted = [...items].sort((a, b) => usage(b[1]) - usage(a[1]));
    const rates = [...new Set(sorted.map(([, name]) => usage(name)).filter(rate => rate >= 0))];
    return sorted.map(([zh, en]) => {
      const item = rotationItem(zh, en, weaponFor?.(en), displayNames?.(zh, en));
      const rank = rates.indexOf(usage(en));
      if (rank >= 0) {
        const weight = 1 - rank / Math.max(1, rates.length - 1);
        item.style.setProperty('--usage-weight', (100 * weight).toFixed(2) + '%');
      }
      return item;
    });
  };

  function rotationItem(zh, en, weaponName, [labelZh, labelEn] = [zh, en]) {
    const item = document.createElement(weaponName ? 'a' : 'button');
    if (weaponName) item.href = href('/rivens.html?weapon=' + encodeURIComponent(weaponName));
    else item.type = 'button';
    const english = document.createElement('span');
    english.lang = 'en';
    english.textContent = labelEn;
    item.append(...(isEn ? [english] : [labelZh + ' ', english]));
    const row = stats.get(en);
    const lines = [t("2025 官方使用率 · 全段位","Official 2025 usage · All Mastery Ranks"), row ? describe(row) : en + t(" · 暂无数据"," · No data")];
    if (row) {
      const prime = stats.get(en + ' Prime');
      if (prime) lines.push(describe(prime));
    }
    item.dataset.usage = lines.join('\n');
    item.setAttribute('aria-label', t(zh,en) + (weaponName ? t("，查看裂罅推荐，",", view Riven suggestions, ") : t("，",", ")) + lines.join(t("，",", ")));
    item.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(item); });
    item.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && active === item) hide(); });
    item.addEventListener('focus', () => show(item));
    if (!weaponName) item.addEventListener('click', () => show(item));
    item.addEventListener('blur', () => { if (active === item) hide(); });
    return item;
  }
})();
