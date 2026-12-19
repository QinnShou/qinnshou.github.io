(() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
  const container = document.getElementById('dashboard-weapon-vendors');
  const duration = 4 * 86400000;
  const sets = [
    [['终幕·血肢','Coda Hema'],['终幕·孢丝感染枪','Coda Sporothrix'],['终幕·异化者','Coda Catabolyst'],['终幕·脓痘','Coda Pox'],['终幕·孢蚀双枪','Dual Coda Torxica'],['终幕·米尔','Coda Mire'],['终幕·噬轮','Coda Motovore']],
    [['终幕·低音爆囊','Coda Bassocyst'],['终幕·横痃重炮','Coda Bubonico'],['终幕·突触生化枪','Coda Synapse'],['终幕·啐沫者','Coda Tysis'],['终幕·灼蚀变体镰','Coda Caustacyst'],['终幕·蚂蟥','Coda Hirudo'],['终幕·病囊飞刃','Coda Pathocyst']]
  ];
  const tenet = [['信条·集议','Tenet Agendus'],['信条·枢密','Tenet Exec'],['信条·莉薇娅','Tenet Livia'],['信条·格里高利','Tenet Grigori'],['信条·铁晶磁轨炮','Tenet Ferrox']];
  const shops = [
    {id:'tenet', name:t("信条武器","Tenet Weapons"), start:Date.UTC(2015,11,3), url:'https://wiki.warframe.com/w/Ergo_Glast'},
    {id:'coda', name:t("1999：终幕武器","1999: Coda Weapons"), start:Date.UTC(2025,2,18), url:'https://wiki.warframe.com/w/Coda_Weapons'}
  ];
  const format = new Intl.DateTimeFormat(locale,{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const setIndex = rotation => ((rotation % sets.length) + sets.length) % sets.length;
  function shortNames(zh, en) {
    return [zh.replace(/^(信条|终幕)·/, ''), en.replace(/\b(Tenet|Coda) /, '')];
  }
  function roster(weapons) {
    const list = document.createElement('p');
    list.className = 'rotation-names';
    list.append(...window.rotationItems(weapons, en => en, shortNames));
    return list;
  }
  const timers = [];
  function updateTimers(now) {
    for (const {time, progress, end} of timers) {
      const remaining = end - now;
      const hours = Math.floor(remaining / 3600000);
      const days = Math.floor(hours / 24);
      const label = hours ? (days ? days + '天' : '') + (hours % 24 ? hours % 24 + '小时' : '')
        : remaining >= 60000 ? Math.floor(remaining / 60000) + '分钟' : '不到1分钟';
      const text = isEn ? 'Rotates in '+timeLeft(remaining) : label + '后轮换';
      if (time.textContent !== text) time.textContent = text;
      progress.value = 1 - remaining / duration;
    }
  }
  let last = '';
  function draw() {
    const now = Date.now();
    const indices = shops.map(shop => Math.floor((now-shop.start)/duration));
    const signature = indices.join(':');
    if (signature === last) return updateTimers(now);
    timers.length = 0;
    last = signature;
    container.replaceChildren();
    shops.forEach((shop,index)=>{
      const rotation = indices[index];
      const weapons = shop.id === 'tenet' ? tenet : sets[setIndex(rotation)];
      const group = document.createElement('section');
      group.className = 'dashboard-group dashboard-rotation dashboard-vendor-weapons';
      group.dataset.rotation = shop.id;
      const head = document.createElement('div');
      head.className = 'dashboard-group-head';
      const heading = document.createElement('h3');
      heading.textContent = shop.name;
      const link = document.createElement('a');
      link.href = shop.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = t("查看社区轮换","Community rotation");
      head.append(heading);
      const end = shop.start + (rotation + 1) * duration;
      const footer = document.createElement('div');
      footer.className = 'dashboard-cycle-footer';
      const countdown = document.createElement('time');
      countdown.dateTime = new Date(end).toISOString();
      const progress = document.createElement('progress');
      progress.setAttribute('aria-label', shop.name + t("本期已过时间"," rotation progress"));
      footer.append(link, countdown);
      timers.push({time: countdown, progress, end});
      const deadline = document.createElement('p');
      deadline.className = 'dashboard-weekly-note';
      group.append(head, roster(weapons), deadline);
      if (shop.id === 'coda') {
        const next = new Date(end);
        const time = document.createElement('time');
        time.dateTime = next.toISOString();
        time.textContent = format.format(next);
        deadline.append(t('下期武器 · 北京时间 ','Next weapons · UTC+8 '), time);
        group.append(roster(sets[setIndex(rotation + 1)]));
      } else {
        deadline.textContent = t("每 4 天刷新，元素和加成比例随机。","Refreshes every four days. Element and bonus percentage are random.");
      }
      group.append(footer, progress);
      container.append(group);
    });
    updateTimers(now);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
  draw();
  setInterval(draw, 1000);
})();
