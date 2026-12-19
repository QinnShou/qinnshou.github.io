const cycleWildlife = (() => {
  const cards = new WeakMap();
  // Use the same names, emoji, habitats and phase flags as the detailed list.
  const catalog = fetch('/world.html?v=20261219-wildlife').then(async response => {
    if (!response.ok) throw Error(response.status);
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    return template.content;
  }).catch(error => { console.warn('保育列表读取失败', error); });

  // Rarity of the named subspecies from the local WFCD AnimalTag records.
  const tiers = {
    'deimos-panzer-vulpaphyla':'稀有', 'deimos-medjay-predasite':'稀有',
    'deimos-pharaoh-predasite':'罕见', 'deimos-crescent-vulpaphyla':'罕见'
  };
  const subspecies = {
    'cetus-vasca-kavat':["奥斯蒂亚噬血型库娃","博奥噬血型库娃","拿非尔噬血型库娃"],
    'cetus-kuaka':["平野库阿卡","灰白库阿卡","幽灵库阿卡"],
    'cetus-condroc':["常见秃鹰","游荡秃鹰","帝王秃鹰"],
    'cetus-mergoo':["沿海秋沙鸟","林地秋沙鸟","璀璨秋沙鸟"],
    'deimos-nexifera':["紫晶悬匿兽","铬绿悬匿兽","猩红悬匿兽"],
    'venus-pobber':["阳光泡博","精巧泡博","地下泡博"],
    'venus-sawgaw':["丝绵梭歌","山地监视梭歌","蛙嘴梭歌"],
    'venus-stover':["哨兵炽托法","燃烟禁卫炽托法","火纹炽托法"],
    'venus-virmink':["白胸弗鸣克","灰首弗鸣克","红冠弗鸣克"],
    'venus-bolarola':["斑点波雷罗拉","黑条纹波雷罗拉","尖角波雷罗拉"],
    'venus-horrasque':["斑纹惑瓦斯克","游水惑瓦斯克","暴猛惑瓦斯克"],
    'venus-kubrodon':["斑纹库狛顿","山谷库狛顿","血红库狛顿"]
  };
  const habitats = {
    'cetus-kuaka':'希图斯大门外的草地，留意地面',
    'cetus-condroc':'希图斯大门外的草地，留意低空',
    'venus-pobber':'真菌林地面，常成群活动',
    'venus-sawgaw':'真菌林的巨大蘑菇顶'
  };
  const popup = document.createElement('div');
  popup.className = 'cycle-wildlife-tip';
  popup.hidden = true;
  popup.setAttribute('aria-hidden','true');
  document.body.append(popup);
  let active;
  function hide() {
    active = null;
    popup.hidden = true;
  }
  function show(link, text) {
    active = link;
    popup.textContent = text;
    popup.hidden = false;
    const rect = link.getBoundingClientRect();
    const x = rect.left + (rect.width - popup.offsetWidth) / 2;
    const y = rect.bottom + 8;
    popup.style.left = Math.max(8, Math.min(x, document.documentElement.clientWidth - popup.offsetWidth - 8)) + 'px';
    popup.style.top = (y + popup.offsetHeight < innerHeight - 8 ? y : Math.max(8, rect.top - popup.offsetHeight - 8)) + 'px';
  }
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  function icon(symbol, id, text) {
    const link = document.createElement('a');
    link.href = '/world.html?view=cycles#' + id;
    link.textContent = symbol;
    link.setAttribute('aria-label',text);
    link.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') show(link,text); });
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) show(link,text); });
    for (const type of ['pointerleave','blur','click']) {
      link.addEventListener(type, () => { if (active === link) hide(); });
    }
    return link;
  }
  function render({zone, bar, phase, source}) {
    if (!source || !phase) return;
    if (bar.contains(active)) hide();
    const available = entry => {
      const label = entry.dataset.phase;
      return label === phase || (label !== zone.active[0] && label !== zone.inactive[0]);
    };
    const links = [];
    for (const entry of source.querySelectorAll('[data-group="animals"] li')) {
      if (!available(entry)) continue;
      for (const name of entry.querySelectorAll('.wildlife-name')) {
        const id = name.id;
        const symbol = name.querySelector('.wildlife-species-icon').textContent;
        const rarity = subspecies[id]
          ? subspecies[id].map((label,i) => ['普通','罕见','稀有'][i] + ' · ' + label + (i === 2 ? ' ⭐' : '')).join('\n')
          : '稀有度 · ' + (tiers[id] || '暂无资料') + (tiers[id] === '稀有' ? ' ⭐' : '');
        const where = habitats[id] || entry.querySelector('li > span').textContent;
        links.push(icon(symbol, id, [name.textContent, rarity, zone.region + ' · ' + where].join('\n')));
      }
    }
    const now = [], later = [];
    for (const entry of source.querySelectorAll('[data-group="fish"] li')) {
      const rare = entry.querySelector('.wildlife-badge')?.textContent.includes('稀有鱼');
      for (const name of entry.querySelectorAll('.wildlife-name')) {
        (available(entry) ? now : later).push(name.textContent + (rare ? ' ⭐' : ''));
      }
    }
    const fish = [zone.region + ' · 当前可钓', ...now];
    if (later.length) fish.push('', '其他时段', ...later);
    links.push(icon('🐟',zone.id + '-fish',fish.join('\n')));
    bar.replaceChildren(...links);
  }
  function attach(zone, card, bar) {
    const state = {zone,bar};
    cards.set(card,state);
    catalog.then(root => {
      state.source = root?.getElementById(zone.id);
      render(state);
    });
  }
  function update(card, phase) {
    const state = cards.get(card);
    state.phase = phase;
    render(state);
  }
  return {attach,update};
})();
