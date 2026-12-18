(() => {
  const container = document.getElementById('dashboard-weapon-vendors');
  const duration = 4 * 86400000;
  const sets = [
    [['终幕·血肢','Coda Hema'],['终幕·孢丝感染枪','Coda Sporothrix'],['终幕·异化者','Coda Catabolyst'],['终幕·脓痘','Coda Pox'],['终幕·孢蚀双枪','Dual Coda Torxica'],['终幕·米尔','Coda Mire'],['终幕·噬轮','Coda Motovore']],
    [['终幕·低音爆囊','Coda Bassocyst'],['终幕·横痃重炮','Coda Bubonico'],['终幕·突触生化枪','Coda Synapse'],['终幕·啐沫者','Coda Tysis'],['终幕·灼蚀变体镰','Coda Caustacyst'],['终幕·蚂蟥','Coda Hirudo'],['终幕·病囊飞刃','Coda Pathocyst']]
  ];
  const tenet = [['信条·集议','Tenet Agendus'],['信条·枢密','Tenet Exec'],['信条·莉薇娅','Tenet Livia'],['信条·格里高利','Tenet Grigori'],['信条·铁晶磁轨炮','Tenet Ferrox']];
  const shops = [
    {id:'tenet', name:'信条武器 · 艾尔格·格拉斯特', start:Date.UTC(2015,11,3), url:'https://wiki.warframe.com/w/Ergo_Glast'},
    {id:'coda', name:'终幕武器 · 埃莉诺', start:Date.UTC(2025,2,18), url:'https://wiki.warframe.com/w/Coda_Weapons'}
  ];
  const format = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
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
      const weapons = shop.id === 'tenet' ? tenet : sets[(rotation%2+2)%2];
      const group = document.createElement('section');
      group.className = 'dashboard-group dashboard-rotation dashboard-vendor-weapons';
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
      const list = document.createElement('p');
      list.className = 'rotation-names';
      for (const [zh,en] of weapons) {
        const item = document.createElement('span');
        item.textContent = zh;
        item.title = en;
        list.append(item);
      }
      const deadline = document.createElement('p');
      deadline.className = 'dashboard-weekly-note';
      deadline.textContent = '换货 · 北京时间 ' + format.format(shop.start + (rotation + 1) * duration);
      group.append(head, list, deadline);
      container.append(group);
    });
  }
  draw();setInterval(draw,60000);
})();
