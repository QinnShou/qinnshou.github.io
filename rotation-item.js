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

  function describe([name, group, percent, rank, total], label = name) {
    return label + '  ' + percent.toFixed(3) + '% · '  + term(group) + ' ' + rank + '/' + total;
  }
  window.rotationItems = function (items, weaponFor, displayNames) {
    const usage = name => stats.get(name)?.[2] ?? -1;
    const sorted = [...items].sort((a, b) => usage(b[1]) - usage(a[1]));
    const rates = [...new Set(sorted.map(([, name]) => usage(name)).filter(rate => rate >= 0))];
    return sorted.map(([zh, en], index) => {
      const item = rotationItem(zh, en, weaponFor?.(en), displayNames?.(zh, en));
      const rank = rates.indexOf(usage(en));
      if (rank >= 0) {
        const weight = 1 - rank / Math.max(1, rates.length - 1);
        item.style.setProperty('--usage-weight', (100 * weight).toFixed(2) + '%');
      }
      const entry = document.createElement('span');
      entry.className = 'rotation-name';
      entry.append(item);
      if (index < sorted.length - 1) {
        const slash = document.createElement('span');
        slash.className = 'rotation-separator';
        slash.setAttribute('aria-hidden', 'true');
        slash.textContent = '/';
        entry.append(' ',slash);
      }
      return entry;
    });
  };

  window.setRotationArt = function (card, roster) {
    card.querySelector(':scope > .rotation-art')?.remove();
    const items = [...roster.querySelectorAll('[data-rotation-item]')].slice(0,3);
    if (!items.length) return;
    const layer = document.createElement('div');
    layer.className = 'rotation-art';
    layer.setAttribute('aria-hidden','true');
    for (const item of items) {
      const slot = document.createElement('span');
      const src = window.rotationArtAssets?.[item.dataset.rotationItem];
      if (src) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error',()=>img.remove(),{once:true});
        img.src = src;
        slot.append(img);
      }
      layer.append(slot);
    }
    card.prepend(layer);
  };

  function rotationItem(zh, en, weaponName, [labelZh, labelEn] = [zh, en]) {
    const item = document.createElement(weaponName ? 'a' : 'button');
    item.dataset.rotationItem = en;
    if (weaponName) item.href = href('/rivens.html?weapon=' + encodeURIComponent(weaponName));
    else item.type = 'button';
    item.textContent = isEn ? labelEn : labelZh;
    const row = stats.get(en);
    const lines = [t("2025 官方使用率 · 全段位","Official 2025 usage · All Mastery Ranks"), row ? describe(row,t(zh,en)) : t(zh,en) + t(" · 暂无数据"," · No data")];
    if (row) {
      const prime = stats.get(en + ' Prime');
      if (prime) lines.push(describe(prime,t('圣装'+zh,en+' Prime')));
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
