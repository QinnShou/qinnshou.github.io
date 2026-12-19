(() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
  const $ = id => document.getElementById(id);
  const titles = {arbitration:t("仲裁时间表","Arbitration Schedule"), cycles:t("开放世界周期","Open World Cycles"), fissures:t("虚空遗物任务表","Void Fissures")};
  const cycleHints = new Map();
  let view, refreshTimer;
  const clock = new Intl.DateTimeFormat(locale,{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const format = seconds => clock.format(seconds * 1000);
  const tiers = {Lith:'古纪',Meso:'前纪',Neo:'中纪',Axi:'后纪',Omnia:'全能',Requiem:'安魂'};
  const tierOrder = new Map(Object.keys(tiers).map((tier, index) => [tier, index]));
  const missions = {Assault:'强袭',Capture:'捕获',Defense:'防御',Disruption:'中断',Excavation:'挖掘',Exterminate:'歼灭',Extermination:'歼灭',Hive:'清巢',Interception:'拦截','Mobile Defense':'移动防御',Rescue:'救援',Sabotage:'破坏',Spy:'间谍',Survival:'生存',Skirmish:'前哨战',Volatile:'爆发',Alchemy:'炼金','Void Cascade':'虚空覆涌','Void Flood':'虚空洪流','Void Armageddon':'虚空决战',Defection:'叛逃','Infested Salvage':'资源回收'};
  const planets = {Earth:'地球',Venus:'金星',Mercury:'水星',Mars:'火星',Deimos:'火卫二',Phobos:'火卫一',Jupiter:'木星',Saturn:'土星',Neptune:'海王星',Uranus:'天王星',Pluto:'冥王星',Sedna:'赛德娜',Eris:'阋神星',Void:'虚空',Lua:'月球',Europa:'欧罗巴',Ceres:'谷神星','Kuva Fortress':'赤毒要塞'};
  let events = [], loaded = false, lastKey;
  function render() {
    if (view === 'arbitration') return;
    const now = Date.now()/1000;
    if (view !== 'fissures') {
      for (const zone of worldCycles.zones) {
        const {id, active:[day], inactive:[night]} = zone;
        const card=$(id);
        const phase=worldCycles.phaseAt(now,zone), seconds=Math.ceil(phase.remaining);
        if (!cycleHints.has(id)) cycleHints.set(id, worldCycles.addEarthTimeHint(card.querySelector('header')));
        cycleHints.get(id)(phase);
        card.querySelector('.phase').textContent=term(phase.name);
        card.querySelector('.timer').textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
        card.querySelector('progress').value=1-phase.remaining/phase.duration;
        let next=now+phase.remaining;
        const boundary=String(Math.round(next));
        if(card.dataset.boundary===boundary) continue;
        card.querySelector('.cycle-location').textContent=term(zone.title)+' · '+term(zone.region);
        card.dataset.boundary=boundary;
        card.dataset.phase=phase.name;
        card.style.setProperty('--cycle-tint',phase.tint);
        const list=card.querySelector('.upcoming');
        list.replaceChildren();
        for(let i=0;i<2;i++) {
          const upcoming=worldCycles.phaseAt(next+0.01,zone), li=document.createElement('li');
          li.textContent=format(next)+' · '+term(upcoming.name);
          list.append(li);
          next+=upcoming.duration;
        }
        const entries=[...card.querySelectorAll('li[data-phase]')]
          .sort((a,b)=>Number(b.dataset.priority||0)-Number(a.dataset.priority||0));
        for(const entry of entries) {
          entry.dataset.group ||= entry.parentElement.dataset.group;
          const available = ![day,night].includes(entry.dataset.phase) || entry.dataset.phase===phase.name;
          entry.classList.toggle('in-season',entry.dataset.phase===phase.name);
          const destination = available ? entry.dataset.group : entry.dataset.group+'-later';
          card.querySelector('ul[data-group="'+destination+'"]').append(entry);
        }
        for(const details of card.querySelectorAll('.off-season')) {
          details.hidden=!details.querySelector('li');
        }
      }
      return;
    }
    renderFissures(now);
  }

  const fissureLists = {
    '普通': 'normal-fissures',
    '钢铁之路': 'steel-fissures',
    '虚空风暴': 'voidstorms'
  };
  const relicImages = {Lith:'Lith', Meso:'Meso', Neo:'Neo', Axi:'Axi', Omnia:'Omnia', Requiem:'Immortal'};
  const extraRegions = {
    'Kuva Fortress': ['赤毒要塞', 'Kuva_Fortress'],
    Veil: ['面纱比邻星域', 'Veil'],
    Zariman: ['扎里曼', 'Zariman'],
    "Albrecht's Laboratories": ['阿尔布雷希特的实验室', 'Deimos']
  };
  let fissureClocks = [];

  function renderFissures(now) {
    const tier = $('tier').value;
    const visible = events.filter(e => e.start <= now && e.end > now && (!tier || e.tier === tier));
    const key = JSON.stringify([loaded, visible]);
    if (key !== lastKey) {
      lastKey = key;
      fissureClocks = [];
      for (const [mode, listId] of Object.entries(fissureLists)) {
        const list = $(listId);
        list.replaceChildren();
        for (const event of visible.filter(e => e.mode === mode)) {
          const row = $('fissure-row').content.firstElementChild.cloneNode(true);
          row.dataset.tier = event.tier;
          const [planet, ...node] = event.location.split('/');
          const [region, art] = extraRegions[planet] || [planets[planet] || planet, planets[planet] ? planet : ''];
          if (art) row.style.setProperty('--fissure-planet', 'url("/images/arbitration/' + art + '.webp")');
          row.querySelector('h3').textContent = t(missions[event.missionType],event.missionType) || event.missionType || t("裂缝任务","Fissure mission");
          row.querySelector('.fissure-location').textContent = [term(region), ...node].filter(Boolean).join(' · ');
          const relicArt = row.querySelector('.fissure-relic-art');
          const icon = relicImages[event.tier];
          if (icon) {
            const img = document.createElement('img');
            img.src = '/images/relics/' + icon + '.png';
            img.alt = '';
            img.loading = 'lazy';
            relicArt.append(img);
          }
          row.querySelector('.fissure-relic > span').textContent = t(tiers[event.tier],event.tier) || event.tier || '—';
          fissureClocks.push({event, progress:row.querySelector('progress'), remaining:row.querySelector('.fissure-timing')});
          list.append(row);
        }
        if (!list.childElementCount) {
          const empty = document.createElement('li');
          empty.className = 'fissure-empty';
          empty.textContent = loaded ? t("当前没有符合条件的任务","No matching missions right now") : t("等待任务数据","Waiting for mission data");
          list.append(empty);
        }
      }
    }
    for (const {event, progress, remaining} of fissureClocks) {
      const seconds = Math.ceil(event.end - now);
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor(seconds / 60) % 60;
      remaining.textContent = (hours ? hours + ':' + String(minutes).padStart(2,'0') : minutes) + ':' + String(seconds % 60).padStart(2,'0');
      progress.value = (now - event.start) / (event.end - event.start);
    }
  }
  async function query(section, signal) {
    const response=await fetch('https://api.tenno.tools/worldstate/pc/'+section,{signal:AbortSignal.any([signal, AbortSignal.timeout(12000)]),cache:'no-store'});
    if(!response.ok) throw Error(section);
    const json=await response.json(), data=json[section]?.data;
    if(!Array.isArray(data)) throw Error(section);
    return data;
  }
  async function loadFissures(signal) {
    try {
      const data=await loadPublishedWorldState();
      if(!Array.isArray(data.fissures)||!Number.isFinite(data.time))throw Error('Invalid world state');
      return {events:data.fissures,time:data.time,source:t("browse.wf 官方数据镜像","browse.wf official feed mirror")};
    } catch (error) {
      if(signal.aborted)throw error;
      const [normal,storms]=await Promise.all([query('fissures',signal),query('voidstorms',signal)]);
      return {
        source:t("Tenno Tools 备用数据","Tenno Tools fallback feed"),
        time:Date.now()/1000,
        events:[...normal.map(localizeTauFissure).map(e=>({...e,mode:e.hard?'钢铁之路':'普通'})),...storms.map(e=>({...e,mode:'虚空风暴'}))]
      };
    }
  }
  async function refresh(signal) {
    try {
      const data=await loadFissures(signal);
      if(signal.aborted)return;
      events=data.events.sort((a,b) => (tierOrder.get(a.tier) ?? tierOrder.size) - (tierOrder.get(b.tier) ?? tierOrder.size) || a.end - b.end);
      loaded=true;
      $('feed').textContent=data.source+' · '+format(data.time)+' '+zoneTime;
    } catch {
      if (signal.aborted) return;
      $('feed').textContent=loaded?t("同步失败，继续显示上次取得且仍在开放的任务。","Sync failed. Showing missions from the previous sync that are still active."):t("暂时无法获取任务，每分钟自动重试。","Mission data unavailable. Retrying every minute.");
    }
    render();
  }
  const links = [...document.querySelectorAll('.intel-nav [data-intel]')];
  let activeRequest;
  function showView() {
    const requested = new URLSearchParams(location.search).get('view');
    const next = Object.hasOwn(titles, requested) ? requested : 'arbitration';
    if (view === next) return;
    view = next;
    activeRequest?.abort();
    clearInterval(refreshTimer);
    const arbitration = view === 'arbitration';
    $('arbitration').hidden = $('arbitration-tools').hidden = !arbitration;
    $('world-state-content').hidden = $('world-state-tools').hidden = arbitration;
    $('cycles').hidden = view !== 'cycles';
    $('fissures').hidden = $('tier-filter').hidden = view !== 'fissures';
    $('fissure-sources').hidden = view !== 'fissures';
    $('page-title').textContent = titles[view];
    document.title = titles[view] + t(" · 呆萌猫战甲信息库"," · Damer Database");
    for (const link of links) {
      if (link.dataset.intel === view) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if (arbitration) {
      window.dispatchEvent(new Event('resize'));
    } else if(view==='cycles') {
      $('feed').textContent=t("本地周期计算 · 北京时间","Locally calculated cycles · UTC+8");
    } else {
      $('feed').textContent = t("正在同步世界状态…","Syncing world state…");
      activeRequest = new AbortController();
      const {signal} = activeRequest;
      refresh(signal);
      refreshTimer = setInterval(() => refresh(signal), 60000);
    }
    render();
  }
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.dataset.intel === view) return;
      history.pushState(null, '', link.href);
      showView();
      window.scrollTo(0, 0);
    });
  }
  for (const [id,name] of Object.entries(tiers)) $('tier').add(new Option(term(name),id));
  $('tier').addEventListener('change',render);
  function locateWildlife() {
    if (view !== 'cycles' || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.matches('#cycles .wildlife-name, #cycles .wildlife-section, .cycle-card')) return;
    const details = target.closest('details');
    if (details) details.open = true;
    requestAnimationFrame(() => {
      const offset = document.querySelector('.intel-header').getBoundingClientRect().bottom + 12;
      window.scrollBy(0, target.getBoundingClientRect().top - offset);
    });
  }
  window.addEventListener('popstate', () => { showView(); locateWildlife(); });
  window.addEventListener('load', locateWildlife);
  showView();
  setInterval(render,1000);
})();
