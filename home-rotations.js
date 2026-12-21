(() => {
  const {t, isEn, locale, href, term, zoneTime, localDate, localDateTime, timeLeft} = globalThis.WFWorldLocale;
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
    const details = element('details');
    const rows = element('div');
    head.append(element('h3', title), element('span', hint));
    const weeks = parent === circuit ? 8 : list.length - 1;
    details.append(element('summary', isEn ? 'Next '+weeks+' weeks' : '查看未来 ' + weeks + ' 周排期'), rows);
    section.append(head, current, details);
    parent.append(section);
    return i => {
      current.replaceChildren(display(at(list, i)));
      window.setRotationArt(section,current);
      rows.replaceChildren();
      for (let offset = 1; offset <= weeks; offset++) {
        const time = element('time', (offset===1 ? t('下周 · ','Next week · ') : '') + localDate.format(start(i + offset)));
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
  const offerName = ([name]) => isEn ? englishOffer[name] || name : name;
  const offerPrice = ([,price]) => price+t(' 钢铁精华',' Steel Essence');
  const steel = element('details','','dashboard-compact-entry');
  const summary = element('summary','','dashboard-compact-summary');
  const currentOffer = element('span','','compact-item');
  const currentPrice = element('span','','compact-meta compact-price');
  summary.append(element('strong',t('钢铁','Steel Path'),'compact-title'),currentOffer,currentPrice);
  const nextOffer = element('span','','compact-item');
  const nextPrice = element('span','','compact-meta');
  const nextRow = element('div','','dashboard-compact-line');
  nextRow.append(element('strong',t('下周','Next week')),nextOffer,nextPrice);
  const countdown = element('span','','compact-meta');
  const umbraRow = element('div','','dashboard-compact-line');
  umbraRow.append(element('strong',t('暗影福马','Umbra Forma')),element('span'),countdown);
  const body = element('div','','dashboard-compact-body');
  body.append(nextRow,umbraRow);
  steel.append(summary,body);
  shop.append(steel);
  function renderShop(i) {
    const fill = (item,price,offer) => {
      item.textContent = item.title = offerName(offer);
      price.textContent = offerPrice(offer);
    };
    fill(currentOffer,currentPrice,at(offers,i));
    fill(nextOffer,nextPrice,at(offers,i+1));
  }
  // Prices per purchase. See PAGE-SOURCES.md for limits and rotation evidence.
  function renderKuva(i) {
    const root = document.getElementById('dashboard-kuva');
    const rows = [
      ['palladino', t('Palladino · 钢铁守望','Palladino · Iron Wake'), t('10 裂罅碎块','10 Riven Slivers'),35000,1],
      ['yonta', t('哲士扬塔 · 羽化之穹','Archimedean Yonta · Chrysalith'), t('5 虚空羽翎','5 Voidplume Pinions'),35000,1],
      ['teshin', t('泰辛 · 中继站','Teshin · Relay'),t('15 钢铁精华','15 Steel Essence'),10000,25],
      ['hunhow', t('Hunhow · 天王星','Hunhow · Uranus'),t('翠绿天赋、猩红天赋各 35','35 Emerald and 35 Crimson Talents'),17000,3],
      ['melica', t('中枢梅利卡 · 扎里曼','Cephalon Melica · Zariman'),t('150 熵之赤毒','150 Entropic Kuva'),10500,4],
      ['flare', t('弗莱尔 · 霍瓦尼亚','Flare · Höllvania'),t('100 律动心弦','100 Beating Heartstrings'),14000,3],
      ['nightcap', t('夜帽 · 福尔图娜','Nightcap · Fortuna'),t('75 铁离石','75 Fergolyte'),14000,3],
      ['acrithis', t('言录使 · 急行蛛外壳','Acrithis · Scuttler Husks'),t('25 急行蛛外壳','25 Scuttler Husks'),14000,3],
      ['zorba', t('见习仲裁者左巴 · 中继站','Aspirant Zorba · Relay'),t('500 墨痕','500 Atramentum'),6000,7]
    ];
    const [offer, price] = at(offers,i);
    if (offer === '50,000 赤毒') rows.push(['special',t('泰辛 · 本周特供','Teshin · Weekly offer'),price+t(' 钢铁精华',' Steel Essence'),50000,1]);
    const count = element('strong');
    const header = element('div','','dashboard-group-head');
    header.append(count, element('span',t('重置于 ','Resets ')+localDateTime.format(start(i+1))+' ('+zoneTime+')'));
    const status = element('p','','dashboard-weekly-note');
    status.setAttribute('role','status');
    root.replaceChildren(header,status);
    const section = root.closest('section');
    const total = document.getElementById('dashboard-kuva-total');
    const format = n => n.toLocaleString('en-US');
    const checks = [];
    const pending = element('div');
    const acquired = element('details');
    const hidden = element('details');
    function groupCounter(group,title) {
      const summary = element('summary',title);
      const number = element('span');
      summary.append(number);
      group.append(summary);
      return size => {
        group.hidden = size===0;
        if (!size) group.open=false;
        number.textContent = String(size);
      };
    }
    const showAcquired = groupCounter(acquired,t('已获取','Collected'));
    const showHidden = groupCounter(hidden,t('已隐藏','Hidden'));
    root.append(pending,acquired,hidden);
    function progress(commit=true) {
      const active = checks.filter(c=>!c.skip);
      const done = active.filter(c=>c.times===c.limit);
      count.textContent = t('已完成 ','Completed ')+done.length+' / '+active.length;
      total.textContent = format(active.reduce((sum,c)=>sum+c.times*c.amount,0));
      if (!commit) return;
      for (const item of checks) {
        const group = item.skip ? hidden : item.times===item.limit ? acquired : pending;
        if (item.row.parentElement !== group) {
          const next = checks.find(other=>other.order>item.order && other.row.parentElement===group);
          group.insertBefore(item.row,next?.row ?? null);
        }
      }
      showAcquired(done.length);
      showHidden(checks.length-active.length);
      const complete = active.length>0 && done.length===active.length;
      if (section.hasAttribute('data-all-done') !== complete) {
        section.toggleAttribute('data-all-done', complete);
        section.dispatchEvent(new Event('kuva-completion'));
      }
    }
    function add([id,name,cost,amount,limit]) {
      const key = 'tenno-kuva-'+id;
      const row = element('div','','dashboard-row');
      const state = {times:0, amount, limit, skip:false, row, order:checks.length};
      checks.push(state);
      try {
        state.skip = localStorage.getItem(key+'-hidden')==='1';
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved===start(i)) state.times=limit; // Legacy completed checkbox
        else if (saved?.week===start(i) && Number.isInteger(saved.times))
          state.times=Math.max(0,Math.min(limit,saved.times));
      } catch {}
      const hide = element('button','','kuva-skip');
      const check = element('input');
      check.type='checkbox';
      check.setAttribute('aria-label',name+t(' · 全部完成',' · Complete all'));
      const copy = element('button','','kuva-toggle');
      const detail = element('div','','kuva-detail');
      const rotation = id==='tau'||id==='clamps' ? t('轮换商店，以游戏内为准','Rotating stock, check in game') : '';
      const caveat = id==='zorba' ? t('限购次数待确认','Limit unconfirmed') : '';
      const location = id==='acrithis' || id==='clamps' ? t('居住舱','Dormizone') : '';
      const price = cost+(limit>1 ? t(' / 次',' each')+' · '+format(amount)+' × '+limit : '');
      detail.append(hide,element('span',[location,price,rotation,caveat].filter(Boolean).join(' · ')));
      const value = element('strong');
      copy.append(name,value);
      row.append(check,copy,detail);
      const controls = element('div','','kuva-controls');
      const slider = element('input');
      const label = element('span');
      if (limit>1) {
        slider.type='range';
        slider.min=0;
        slider.max=limit;
        slider.setAttribute('aria-label',name+t(' · 已兑换次数',' · Purchases'));
        controls.append(slider,label);
        row.append(controls);
      }
      let open = false;
      function draw() {
        const {times,skip}=state;
        row.classList.toggle('is-skipped',skip);
        row.classList.toggle('is-compact',!open);
        hide.textContent=skip?'↶':'×';
        hide.title=skip?t('恢复显示','Restore'):t('我不刷这个资源，隐藏','Hide this resource');
        hide.setAttribute('aria-label',hide.title+' · '+name);
        check.checked=times===limit;
        check.indeterminate=times>0 && times<limit;
        check.disabled=skip;
        copy.title=open?t('收起详情','Collapse details'):t('展开详情','Show details');
        copy.setAttribute('aria-expanded',String(open));
        if (limit>1) {
          slider.value=times;
          label.textContent=isEn?times+' used · '+(limit-times)+' left':'已兑 '+times+' · 剩 '+(limit-times)+' 次';
          slider.setAttribute('aria-valuetext',label.textContent);
        }
        value.textContent=format(amount*(skip || !times?limit:times));
      }
      function save(k,v,commit=true) {
        try { localStorage.setItem(k,v); }
        catch { status.textContent=t('浏览器未保存修改','Could not save changes in this browser.'); }
        draw();
        progress(commit);
      }
      function change(times,commit) {
        state.times=times;
        if (commit && (times===limit || limit===1)) open=false;
        save(key,JSON.stringify({week:start(i),times}),commit);
      }
      hide.onclick=()=>{
        state.skip=!state.skip;
        open=false;
        save(key+'-hidden',state.skip?'1':'0');
      };
      check.onchange=()=>change(check.checked?limit:0,true);
      copy.onclick=()=>{
        open=!open;
        draw();
      };
      slider.oninput=()=>change(slider.valueAsNumber,false);
      slider.onchange=()=>change(slider.valueAsNumber,true);
      draw();
    }
    rows.forEach(add);
    add(['tau',t('娜塔喀萨 · Tau','Natahgasa · Tau'),t('熔城联盟 5 级 · 筹码 + Sentient 活化剂','Fornax rank 5 · Chips + Sentient Vitalizer'),20000,5]);
    add(['clamps',t('言录使 · 苦栓','Acrithis · Pathos Clamps'),t('10 苦栓','10 Pathos Clamps'),10000,1]);
    // DE WeeklyVaultBonusRewards snapshot, 2026-12-21. Never repeat expired rewards.
    const clan = new Map([[Date.UTC(2026,11,21),[2000,21000]],[Date.UTC(2026,11,28),[1000,7000]]]).get(start(i));
    if (clan) add(['clan',t('氏族每周行动','Clan Weekly Initiatives'),clan[0]+t(' 积分',' points'),clan[1],1]);
    progress();
  }
  let previous;
  function update() {
    const now = Date.now();
    const i = Math.floor((now - epoch) / week);
    if (i !== previous) {
      renderWeapons(i);
      renderFrames(i);
      renderShop(i);
      renderKuva(i);
      previous = i;
    }
    const end = start(i + 1);
    reset.textContent = t('预计刷新：','Expected reset: ')+localDateTime.format(end)+' ('+zoneTime+')'+t(' · 剩余 ',' · ') + remaining(end - now);
    const offset = offers.findIndex((_, n) => at(offers, i + n)[0] === umbra);
    const days = Math.floor((start(i + offset) - now) / 86400000);
    countdown.textContent = offset === 0 ? t('本周在售','Available this week') :
      days > 0 ? t('还有 '+days+' 天','In '+days+'d') : t('不到 1 天','In <1d');
  }
  update();
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', update);
})();
