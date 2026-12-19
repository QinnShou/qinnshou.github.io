(() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
  // Monday 00:00 UTC. Circuit groups anchored to DE's EndlessXpSchedule on 2026-12-14.
  // https://warframerelics.com/incarnon-rotation
  // https://warframe.today/steel-path-guide/
  const epoch = Date.UTC(2026, 11, 14);
  const week = 7 * 86400000;
  const weapons = [
    [['席尔火枪', 'Zylok'], ['西伯利亚冰锤', 'Sibear'], ['恐惧', 'Dread'], ['绝望', 'Despair'], ['憎恨', 'Hate']],
    [['德拉', 'Dera'], ['席芭莉丝', 'Sybaris'], ['锡斯特', 'Cestra'], ['暗杀者', 'Sicarus'], ['翁', 'Okina']],
    [['守望者', 'Vectis'], ['史特克', 'Stug'], ['布里斯提卡', 'Ballistica'], ['技巧之剑', 'Destreza'], ['奥比克斯', 'Obex']],
    [['布莱顿', 'Braton'], ['拉托', 'Lato'], ['空刃', 'Skana'], ['帕里斯', 'Paris'], ['苦无', 'Kunai']],
    [['野猪', 'Boar'], ['咖玛腕甲枪', 'Gammacor'], ['安格斯壮', 'Angstrum'], ['蛇发女妖', 'Gorgon'], ['夺魂死神', 'Anku']],
    [['玻之武杖', 'Bo'], ['拉特昂', 'Latron'], ['盗贼', 'Furis'], ['弗拉克斯', 'Furax'], ['斯特朗', 'Strun']],
    [['雷克斯', 'Lex'], ['执法者', 'Magistar'], ['螺钉步枪', 'Boltor'], ['野马', 'Bronco'], ['陶瓷匕首', 'Ceramic Dagger']],
    [['托里德', 'Torid'], ['毒囊双枪', 'Dual Toxocyst'], ['恶脓双斧', 'Dual Ichor'], ['米特尔', 'Miter'], ['原子矿融炮', 'Atomos']],
    [['认知 & 冲击', 'Ack & Brunt'], ['月神', 'Soma'], ['瓦斯托', 'Vasto'], ['海波单剑', 'Nami Solo'], ['伯斯顿', 'Burston']]
  ];
  const frames = [
    [['灰烬之刃', 'Ash'], ['冰雪寒霜', 'Frost'], ['冥河夜神', 'Nyx']],
    [['剧毒之触', 'Saryn'], ['工程统帅', 'Vauban'], ['超能新星', 'Nova']],
    [['御魂主宰', 'Nekros'], ['瓦尔基里', 'Valkyr'], ['龙王奥伯', 'Oberon']],
    [['惊涛骇浪', 'Hydroid'], ['魅影精灵', 'Mirage'], ['灵薄狱', 'Limbo']],
    [['圣枪弥撒', 'Mesa'], ['怒炎龙骑', 'Chroma'], ['撼天刑者', 'Atlas']],
    [['神弓游侠', 'Ivara'], ['沙海怒涛', 'Inaros'], ['幻蝶仙灵', 'Titania']],
    [['异变之巢', 'Nidus'], ['吟游歌者', 'Octavia'], ['驱魔使者', 'Harrow']],
    [['琉璃仕女', 'Gara'], ['荒野猎手', 'Khora'], ['徘徊夜灵', 'Revenant']],
    [['迦楼罗', 'Garuda'], ['圣拳武僧', 'Baruuk'], ['重装武神', 'Hildryn']],
    [['圣剑', 'Excalibur'], ['三位一体', 'Trinity'], ['永恒烈焰', 'Ember']],
    [['邪神洛基', 'Loki'], ['磁力', 'Mag'], ['狂野犀牛', 'Rhino']]
  ];
  const umbra = '暗影福马蓝图';
  const offers = [
    ['30,000 内融核心',150], ['步枪裂罅 MOD',75], ['霰弹枪裂罅 MOD',75],
    [umbra,150], ['50,000 赤毒',55], ['组合枪裂罅 MOD',75],
    ['福马 × 3',75], ['Zaw 裂罅 MOD',75]
  ];
  const date = new Intl.DateTimeFormat(locale, {timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit'});
  const at = (list, i) => list[((i % list.length) + list.length) % list.length];
  function remaining(ms) {
    const minutes = Math.ceil(ms / 60000);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor(minutes / 60) % 24;
    return isEn ? timeLeft(ms) : days ? days + ' 天 ' + hours + ' 小时' : (hours ? hours + ' 小时 ' : '') + minutes % 60 + ' 分钟';
  }
  function element(tag, text, style) {
    const el = document.createElement(tag);
    if (style) el.className = style;
    if (text) el.textContent = text;
    return el;
  }
  const start = i => epoch + i * week;
  // Prime selection is handled by the Riven page. Keep non-Prime upgrades explicit.
  const upgrades = {
    Dera: 'Dera Vandal', Obex: 'Prisma Obex', Gammacor: 'Synoid Gammacor',
    Angstrum: 'Prisma Angstrum', Gorgon: 'Prisma Gorgon',
    Furax: 'Furax Wraith', Magistar: 'Sancti Magistar'
  };
  function roster(items, weaponsOnly = false) {
    const list = element('span', '', 'rotation-names');
    list.append(...window.rotationItems(items, weaponsOnly ? en => upgrades[en] || en : undefined));
    return list;
  }
  function rotation(parent, title, list, hint, theme, display = roster) {
    const section = element('div', '', 'dashboard-rotation dashboard-group');
    if (theme) section.dataset.rotation = theme;
    const head = element('div', '', 'dashboard-group-head');
    const current = element('p');
    const next = element('p', '', 'dashboard-weekly-note');
    const details = element('details');
    const rows = element('div');
    head.append(element('h3', title), element('span', hint));
    const weeks = parent === circuit ? 8 : list.length - 1;
    details.append(element('summary', isEn ? 'Next '+weeks+' weeks' : '查看未来 ' + weeks + ' 周排期'), rows);
    section.append(head, current, next, details);
    parent.append(section);
    return i => {
      current.replaceChildren(display(at(list, i)));
      next.replaceChildren(t("下周 · ","Next week · "), display(at(list, i + 1)));
      rows.replaceChildren();
      for (let offset = 1; offset <= weeks; offset++) {
        const time = element('time', date.format(start(i + offset)));
        time.dateTime = new Date(start(i + offset)).toISOString();
        const row = element('div', '', 'dashboard-row');
        row.append(time, display(at(list, i + offset)));
        rows.append(row);
      }
    };
  }
  const circuit = document.getElementById('dashboard-circuit');
  const shop = document.getElementById('dashboard-teshin');
  const reset = element('p', '', 'dashboard-weekly-note');
  circuit.append(reset);
  const renderFrames = rotation(circuit, t("普通回廊战甲","The Circuit: Warframes"), frames, t("三选一","Choose one of three"), 'circuit');
  const renderWeapons = rotation(circuit, t("钢铁回廊灵化武器","Steel Path Circuit: Incarnon Genesis Adapters"), weapons, t("五选二","Choose two of five"), 'steel', items => roster(items, true));
  const englishOffer = {[umbra]:'Umbra Forma Blueprint','30,000 内融核心':'30,000 Endo','步枪裂罅 MOD':'Rifle Riven Mod','霰弹枪裂罅 MOD':'Shotgun Riven Mod','50,000 赤毒':'50,000 Kuva','组合枪裂罅 MOD':'Kitgun Riven Mod','福马 × 3':'Forma × 3','Zaw 裂罅 MOD':'Zaw Riven Mod'};
  const renderShop = rotation(shop, t("泰辛 · 每周特供","Teshin: Weekly Offer"), offers, t("钢铁之路荣誉","Steel Path Honors"), null,
    ([name, price]) => (isEn ? englishOffer[name] || name : name) + ' · ' + price + t(" 钢铁精华"," Steel Essence"));
  const countdown = element('p', '', 'dashboard-weekly-note rotation-focus');
  shop.querySelector('details').before(countdown);
  let previous;
  function update() {
    const now = Date.now();
    const i = Math.floor((now - epoch) / week);
    if (i !== previous) {
      renderWeapons(i);
      renderFrames(i);
      renderShop(i);
      previous = i;
    }
    const end = start(i + 1);
    reset.textContent = (isEn ? 'Expected reset: '+date.format(end)+' 08:00 (UTC+8) · ' : '预计北京时间 ' + date.format(end) + ' 08:00 刷新 · 剩余 ') + remaining(end - now);
    const offset = offers.findIndex((_, n) => at(offers, i + n)[0] === umbra);
    countdown.textContent = offset === 0
      ? t("暗影福马本周在售 · 剩余 ","Umbra Forma available this week · ") + remaining(end - now)
      : t("暗影福马预计 ","Umbra Forma expected ") + date.format(start(i + offset)) + t(" 上架 · 还有 "," · in ") + remaining(start(i + offset) - now);
  }
  update();
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', update);
})();
