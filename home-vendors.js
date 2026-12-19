(() => {
  const container = document.getElementById('dashboard-weapon-vendors');
  const duration = 4 * 86400000;
  const sets = [
    [['终幕·血肢','Coda Hema'],['终幕·孢丝感染枪','Coda Sporothrix'],['终幕·异化者','Coda Catabolyst'],['终幕·脓痘','Coda Pox'],['终幕·孢蚀双枪','Dual Coda Torxica'],['终幕·米尔','Coda Mire'],['终幕·噬轮','Coda Motovore']],
    [['终幕·低音爆囊','Coda Bassocyst'],['终幕·横痃重炮','Coda Bubonico'],['终幕·突触生化枪','Coda Synapse'],['终幕·啐沫者','Coda Tysis'],['终幕·灼蚀变体镰','Coda Caustacyst'],['终幕·蚂蟥','Coda Hirudo'],['终幕·病囊飞刃','Coda Pathocyst']]
  ];
  const tenet = [['信条·集议','Tenet Agendus'],['信条·枢密','Tenet Exec'],['信条·莉薇娅','Tenet Livia'],['信条·格里高利','Tenet Grigori'],['信条·铁晶磁轨炮','Tenet Ferrox']];
  const shops = [
    {id:'tenet', name:'信条武器', start:Date.UTC(2015,11,3), url:'https://wiki.warframe.com/w/Ergo_Glast'},
    {id:'coda', name:'1999：终幕武器', start:Date.UTC(2025,2,18), url:'https://wiki.warframe.com/w/Coda_Weapons'}
  ];
  const format = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const scheduleLength = 8 * 7 * 86400000 / duration;
  const setIndex = rotation => ((rotation % sets.length) + sets.length) % sets.length;
  function roster(weapons) {
    const list = document.createElement('p');
    list.className = 'rotation-names';
    for (const [zh,en] of weapons) {
      list.append(window.rotationItem(zh, en));
    }
    return list;
  }
  function schedule(shop, rotation) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '查看未来 8 周排期';
    const rows = document.createElement('div');
    const note = document.createElement('p');
    const coda = shop.id === 'coda';
    const labels = ['A 组', 'B 组'];
    note.textContent = coda
      ? '北京时间 · 本期为' + labels[setIndex(rotation)] + '，下期为' + labels[setIndex(rotation + 1)]
      : '北京时间 · 每 4 天换货，武器名单不变';
    rows.append(note);
    if (coda) rows.append(roster(sets[setIndex(rotation + 1)]));
    for (let offset = 1; offset <= scheduleLength; offset++) {
      const date = new Date(shop.start + (rotation + offset) * duration);
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = format.format(date);
      const row = document.createElement('div');
      row.className = 'dashboard-row';
      row.append(time, coda ? labels[setIndex(rotation + offset)] : '信条武器换货');
      rows.append(row);
    }
    details.append(summary, rows);
    return details;
  }
  let last = '';
  function draw() {
    const now = Date.now();
    const indices = shops.map(shop => Math.floor((now-shop.start)/duration));
    const signature = indices.join(':');
    if (signature === last) return;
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
      link.textContent = '查看社区轮换';
      head.append(heading, link);
      const deadline = document.createElement('p');
      deadline.className = 'dashboard-weekly-note';
      deadline.textContent = '换货 · 北京时间 ' + format.format(shop.start + (rotation + 1) * duration);
      group.append(head, roster(weapons), deadline, schedule(shop, rotation));
      container.append(group);
    });
  }
  draw();setInterval(draw,60000);
})();
