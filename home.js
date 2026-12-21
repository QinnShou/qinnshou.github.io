(() => {
  const {t, isEn, locale, href, term, zoneTime, localDateTime, offsetAt, timeLeft} = globalThis.WFWorldLocale;
  const $ = id => document.getElementById('dashboard-'+id);
  const clock = seconds => localDateTime.format(seconds*1000);
  const now = () => Date.now()/1000;
  const missions = {
    Assault:'强袭',Assassination:'刺杀',Capture:'捕获',Defense:'防御',Disruption:'中断',Excavation:'挖掘',
    Exterminate:'歼灭',Extermination:'歼灭',Hive:'清巢',Interception:'拦截','Mobile Defense':'移动防御',
    Rescue:'救援',Sabotage:'破坏',Spy:'间谍',Survival:'生存',Skirmish:'前哨战',Volatile:'爆发',
    Alchemy:'炼金','Void Cascade':'虚空覆涌','Void Flood':'虚空洪流','Void Armageddon':'虚空决战',
    Defection:'叛逃','Legacyte Harvest':'旧日传承者收割',Arena:'竞技场'
  };
  const regions = {
    Earth:'地球',Venus:'金星',Mercury:'水星',Mars:'火星',Deimos:'火卫二',Phobos:'火卫一',Jupiter:'木星',
    Saturn:'土星',Neptune:'海王星',Uranus:'天王星',Pluto:'冥王星',Sedna:'赛德娜',Eris:'阋神星',
    Void:'虚空',Lua:'月球',Europa:'欧罗巴',Ceres:'谷神星','Kuva Fortress':'赤毒要塞',
    Zariman:'扎里曼',Veil:'面纱比邻星域'
  };
  const relics = {Lith:'古纪',Meso:'前纪',Neo:'中纪',Axi:'后纪',Omnia:'全能',Requiem:'安魂'};
  const grades = {S:'SS', A:'S', B:'A', C:'B', D:'C', Special:t("特殊","Special"), unrated:t("未分级","Unrated")};
  const regionArt = {Moon:'Lua', ZarimanRegionName:'Zariman', SolarMapDeimosName:'Deimos'};
  const factionNames = {FC_GRINEER:'Grineer',FC_CORPUS:'Corpus',FC_INFESTATION:'Infested',FC_OROKIN:'Corrupted',FC_MITW:'Murmur'};

  function node(tag, className='', contents=[]) {
    const element=document.createElement(tag);
    if (className) element.className=className;
    element.append(...(Array.isArray(contents) ? contents : [contents]));
    return element;
  }
  function countdown(seconds) {
    const value=Math.max(0,Math.ceil(seconds));
    return [Math.floor(value/3600),Math.floor(value/60)%60,value%60]
      .map(n => String(n).padStart(2,'0')).join(':');
  }
  function endTime(seconds) {
    const time=node('time','dashboard-tabular',isEn ? 'Ends '+clock(seconds) : clock(seconds)+' 结束');
    time.dateTime=new Date(seconds*1000).toISOString();
    return time;
  }
  function empty(text) {
    return node('p','dashboard-empty',text);
  }
  function group(title, meta, rows, emptyText) {
    const heading=node('div','dashboard-group-head',[node('h3','',title)]);
    if (meta) heading.append(meta);
    return node('div','dashboard-group',[heading,...(rows.length ? rows : [empty(emptyText)])]);
  }
  function row(title, detail, meta) {
    const copy=node('p','dashboard-row-copy',[node('strong','',title)]);
    if (detail) copy.append(node('span','',detail));
    return node('div','dashboard-row',meta ? [copy,meta] : [copy]);
  }
  function place(text='') {
    const match=text.match(/^(.*?) \(([^()]*)\)$/);
    return match ? [term(regions[match[2]] || match[2]),match[1]].join(' · ') : text;
  }
  const missionName = type => t(missions[type],type) || type || t("任务","Mission");
  const rewards = (items, credits) => [
    ...(credits ? [credits.toLocaleString(locale)+t(' 现金',' Credits')] : []),
    ...items.map(([name,count]) => count>1 ? name+' ×'+count : name)
  ].join(t('、',', '));

  function cycleReminder(zone) {
    const region=term(zone.region);
    const key='tenno-cycle-reminder-'+zone.id;
    const badge=node('small');
    const button=node('button','cycle-bell',[node('span','','🔔'),badge]);
    button.type='button';
    cycleWildlife.attachHint(button);
    const tip=node('span','cycle-bell-tip');
    tip.setAttribute('role','status');
    const choices=[5,2,1,0];
    let alarm, errorTimer;
    function read() {
      try {
        const saved=JSON.parse(localStorage.getItem(key));
        return saved?.end>now() && [5,2,1].includes(saved.minutes) ? saved : null;
      } catch { return alarm; }
    }
    function render() {
      const minutes=alarm?.minutes;
      const text=minutes
        ? t(region+'切换前 '+minutes+' 分钟提醒 · '+(minutes===1?'点击取消':'点击改为 '+(minutes===5?2:1)+' 分钟'),
            region+' · '+minutes+' min before change · '+(minutes===1?'Click to cancel':'Click for '+(minutes===5?2:1)+' min'))
        : t('点击我来提醒你下次'+region+'状态切换','Remind me before the next phase change in '+region);
      button.setAttribute('aria-label',text);
      button.setAttribute('aria-pressed',String(!!alarm));
      badge.textContent=minutes ? minutes+'m' : '';
      tip.textContent='';
      tip.classList.remove('is-error');
    }
    function save(value) {
      alarm=value;
      try {
        if (value) localStorage.setItem(key,JSON.stringify(value));
        else localStorage.removeItem(key);
      } catch { /* The current tab can still notify. */ }
      render();
    }
    function unavailable() {
      save(null);
      tip.textContent=t('无法发送通知，请检查浏览器支持和网站通知权限。','Notifications unavailable. Check browser support and site permissions.');
      tip.classList.add('is-error');
      clearTimeout(errorTimer);
      errorTimer=setTimeout(render,5000);
    }
    button.onclick=async()=>{
      const minutes=choices[choices.indexOf(alarm?.minutes)+1];
      if (!minutes) return save(null);
      try {
        if (window.Notification?.permission==='default') await Notification.requestPermission();
        if (window.Notification?.permission!=='granted') return unavailable();
        const time=now();
        const state=worldCycles.phaseAt(time,zone);
        save({minutes,end:time+state.remaining,created:time});
      } catch { unavailable(); }
    };
    function notify() {
      const time=now();
      alarm=read();
      if (!alarm) return render();
      const left=alarm.end-time;
      if (left<=0) return save(null);
      if (left>alarm.minutes*60) return;
      const next=term(worldCycles.phaseAt(alarm.end+1,zone).name);
      try {
        const notice=new Notification(region+' · '+next,{
          body:t('还有 '+countdown(left)+' 切换至'+next,'Changes to '+next+' in '+countdown(left)),
          tag:key+'-'+Math.round(alarm.end),icon:'/images/tenno-cat-icon-128.webp'
        });
        notice.onerror=unavailable;
        save(null);
      } catch { unavailable(); }
    }
    function check(time) {
      if (!alarm) return;
      if (time>=alarm.end) return save(null);
      // Allow rapid clicks to finish selecting the lead time.
      if (alarm.end-time>alarm.minutes*60 || (time-alarm.created<2 && alarm.end-time>1)) return;
      if (navigator.locks) navigator.locks.request(key,notify);
      else notify();
    }
    window.addEventListener('storage',event=>{
      if (event.key===key || event.key===null) { alarm=read(); render(); }
    });
    alarm=read();
    render();
    return {button,tip,check};
  }

  const cycleCards=worldCycles.zones.map(zone => {
    const phase=node('h3','dashboard-cycle-current');
    const time=node('time');
    const progress=node('div','cycle-progress',node('span'));
    progress.setAttribute('role','progressbar');
    progress.setAttribute('aria-label',term(zone.region)+t('当前阶段进度',' phase progress'));
    const title=node('a','cycle-zone-link',term(zone.region));
    title.href=href('/world.html?view=cycles#'+zone.id);
    const wildlife=node('div','cycle-wildlife');
    const reminder=cycleReminder(zone);
    const card=node('article','dashboard-cycle dashboard-art',[
      node('div','cycle-top',[title,node('div','cycle-actions',[wildlife,reminder.button,reminder.tip])]),
      node('div','',[node('div','dashboard-cycle-footer',[phase,time]),progress])
    ]);
    cycleWildlife.attach(zone,card,wildlife);
    $('cycles').append(card);
    return {zone,card,phase,time,progress,reminder,updateEarthTime:worldCycles.addEarthTimeHint(card)};
  });

  let schedule, scheduleError=false, renderedArbitration;
  async function readJson(url) {
    const response=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(12000)});
    if (!response.ok) throw Error(response.status);
    return response.json();
  }
  async function loadArbitration() {
    try {
      const base='/arbitration/time/data/';
      const [table,directory,ratings]=await Promise.all(
        ['arbys.schedule.v2.json','arbys.nodes.zh.json','tierlist.default.json'].map(file => readJson(base+file))
      );
      schedule={table,nodes:directory.nodes,ratings:ratings.tierBuckets};
    } catch {
      scheduleError=true;
    }
    tick();
  }
  function renderArbitration(time) {
    if (!schedule) {
      if (scheduleError) $('arbitration-title').textContent=t("本地排期暂不可用","Local schedule unavailable");
      return;
    }
    const {table,nodes,ratings}=schedule;
    const index=Math.floor((time-table.startTs)/table.stepSec);
    const current=nodes[table.nodes[table.seq[index]]];
    const next=nodes[table.nodes[table.seq[index+1]]];
    const boundary=table.startTs+(index+1)*table.stepSec;
    const timer=$('arbitration-countdown');
    timer.textContent=current ? countdown(boundary-time).replace(/^00:/,'') : '';
    $('arbitration-progress').value=current ? 1-(boundary-time)/table.stepSec : 0;
    if (current) timer.dateTime=new Date(boundary*1000).toISOString();
    else timer.removeAttribute('datetime');
    if (renderedArbitration===index) return;
    renderedArbitration=index;
    let override;
    try { override=JSON.parse(localStorage.getItem('arsenal-arbitration-grades-v1'))?.[current?.nodeKey]; } catch {}
    const rating=Object.hasOwn(grades,override) ? override :
      Object.keys(grades).find(grade => ratings[grade]?.includes(current?.nodeKey));
    const regionKey=current?.systemNameKey?.split('/').at(-1);
    const art=regionArt[regionKey] || regionKey;
    const faction=current?.faction;
    const card=$('arbitration-title').closest('.dashboard-art');
    card.dataset.grade=(rating || 'unrated').toLowerCase();
    if (art && /^[\w ]+$/.test(art)) {
      card.style.setProperty('--dashboard-art','url("/images/arbitration/'+art.replaceAll(' ','_')+'.webp")');
    } else {
      card.style.removeProperty('--dashboard-art');
    }
    if (Object.hasOwn(factionNames,faction)) {
      card.style.setProperty('--dashboard-enemy','url("/images/arbitration/'+faction+'.png")');
    } else {
      card.style.removeProperty('--dashboard-enemy');
    }
    $('arbitration-title').textContent=current ?
      [term(current.missionNameZh),factionNames[current.faction]].filter(Boolean).join(' / ') : t("当前时段暂无排期","No task scheduled for this slot");
    $('arbitration-state').textContent=current ? (grades[rating] || grades.unrated) : '';
    $('arbitration-place').replaceChildren(...(current ? [
      [term(current.systemNameZh),current.nameEn || current.nameZh].filter(Boolean).join(' · ')
] : []));
    $('arbitration-next').replaceChildren(...(next ? [node('span','',t("下一场","Next")), node('strong','',[term(next.missionNameZh),next.nameEn || next.nameZh].filter(Boolean).join(' · '))] : []));
  }

  const alertStorage='tenno-completed-alerts-v1';
  let completedAlerts={};
  try { completedAlerts=JSON.parse(localStorage.getItem(alertStorage)) || {}; } catch {}
  function saveCompletedAlerts() {
    try { localStorage.setItem(alertStorage,JSON.stringify(completedAlerts)); } catch {}
  }
  let alertKey;
  let currentAlerts=[];
  const reminder=document.createElement('aside');
  reminder.className='dashboard-reminder';
  reminder.setAttribute('aria-label',t("待完成的警报和特殊入侵","Unfinished alerts and special invasions"));
  reminder.hidden=true;
  document.body.append(reminder);
  function specialInvasions(invasions,time) {
    const wanted=/^(?:Orokin\s*(?:Catalyst|Reactor)(?:\s*Blueprint)?|(?:Forma)(?:\s*Blueprint)?|奥罗金\s*(?:催化剂|反应堆)(?:蓝图)?|Orokin\s*(?:催化剂|反应堆)(?:蓝图)?|福马(?:蓝图)?)$/i;
    return (invasions || []).flatMap(task => {
      const sides=[[task.attacker,task.attackRewards],[task.defender,task.defendRewards]];
      const findNotable = rows => rows.map(([faction,items])=>[faction,(items || []).filter(([name])=>name && wanted.test(name.trim()))])
        .filter(([,items])=>items.length);
      const notable=findNotable(sides), keyNotable=task.keySides ? findNotable(task.keySides) : notable;
      if (!notable.length) return [];
      const details=notable.map(([faction,items])=>faction+' · '+rewards(items)).join(' / ');
      return [{
        id:'invasion:'+JSON.stringify([task.id || task.place,task.start || '',keyNotable.length ? keyNotable : notable]),
        start:task.start || 0,end:time+30*86400,place:task.place,
        name:t("特殊入侵","Special invasion"),type:t("入侵","Invasion"),rewards:[],invasionDetail:details
      }];
    });
  }
  function renderAlerts(alerts,time) {
    currentAlerts=alerts;
    const active=[...alerts,...specialInvasions(snapshot?.invasions,time)].filter(task => task.end>time).map(task => {
      const id=task.id || JSON.stringify([task.start,task.end,task.place,task.type,task.name,task.rewards]);
      return {task,id,completed:Object.hasOwn(completedAlerts,id)};
    });
    const key=JSON.stringify(active.map(({task,id,completed})=>[id,completed,task.invasionDetail]));
    if (key===alertKey) return;
    alertKey=key;
    const recent=Object.fromEntries(Object.entries(completedAlerts).filter(([,end])=>end>time));
    if (Object.keys(recent).length!==Object.keys(completedAlerts).length) {
      completedAlerts=recent;
      saveCompletedAlerts();
    }
    const pending=active.filter(item=>!item.completed);
    const done=active.length>0 && !pending.length;
    const section=$('alerts').closest('section');
    if (section.hasAttribute('data-all-done')!==done) {
      section.toggleAttribute('data-all-done',done);
      section.dispatchEvent(new Event('alerts-completion'));
    }
    $('alerts').replaceChildren(...(active.length ? active.map(({task,id,completed},index) => {
      const title=task.name || missionName(task.type);
      const destination=place(task.place);
      const toggle=node('input');
      toggle.type='checkbox';
      toggle.checked=completed;
      toggle.setAttribute('aria-label',[title,destination,t("已完成","Completed")].filter(Boolean).join(' · '));
      const label=node('label','dashboard-alert-check',[toggle,t("已完成","Completed")]);
      const detail=node('div','dashboard-alert-detail',[
        node('span','',task.invasionDetail || [missionName(task.type),rewards(task.rewards,task.credits)].filter(Boolean).join(' · ')),
        task.invasionDetail ? node('span','',t("进行中","Active")) : endTime(task.end)
      ]);
      const header=node('div','dashboard-alert-header',[
        node('strong','',[title,destination].filter(Boolean).join(' · ')),label
      ]);
      const alert=node('div','dashboard-alert-row',[header,detail]);
      alert.classList.toggle('is-complete',completed);
      toggle.addEventListener('change',()=>{
        if (toggle.checked) completedAlerts[id]=task.end;
        else delete completedAlerts[id];
        saveCompletedAlerts();
        renderAlerts(alerts,now());
        const focus=section.classList.contains('is-folded') ? section.querySelector('.dashboard-fold-control') : $('alerts').querySelectorAll('input')[index];
        focus?.focus({preventScroll:true});
      });
      return alert;
    }) : [empty(t("当前无警报","No current alerts"))]));
    reminder.hidden=!pending.length;
    reminder.replaceChildren();
    if (pending.length) {
      reminder.append(node('strong','',t('待完成','To do')+' · '+pending.length+t(' 项','')));
      for (const {task,id} of pending) {
        const checkbox=node('input');checkbox.type='checkbox';
        checkbox.setAttribute('aria-label', [task.name || missionName(task.type),place(task.place),t("已完成","Completed")].join(' · '));
        checkbox.addEventListener('change',()=>{
          completedAlerts[id]=task.end;
          saveCompletedAlerts();
          renderAlerts(currentAlerts,now());
        });
        reminder.append(node('label','dashboard-reminder-item',[checkbox,node('span','',
          [task.name || missionName(task.type),place(task.place),task.invasionDetail || rewards(task.rewards,task.credits)].filter(Boolean).join(' · '))]));
      }
    }
  }

  let snapshot, pending=false, fissureKey, fissureTimers=[];
  function renderFissures(data, time) {
    const active=data?.filter(event => event.start<=time && event.end>time);
    const key=JSON.stringify(active ?? null);
    if (key===fissureKey) return;
    fissureKey=key;
    fissureTimers=[];
    if (!active) {
      $('fissures').replaceChildren(empty(t("官方裂缝数据暂不可用，可在任务页查看备用数据。","Official fissure data unavailable. See the Fissures page for the fallback feed.")));
      return;
    }
    $('fissures').replaceChildren(...['普通','钢铁之路','虚空风暴'].map(mode => {
      const events=active.filter(event => event.mode===mode)
        .sort((a,b) => Object.keys(relics).indexOf(a.tier)-Object.keys(relics).indexOf(b.tier) || a.end-b.end);
      const rows=events.slice(0,3).map(event => {
        const tier=t(relics[event.tier],event.tier) || event.tier;
        const [region,...name]=event.location.split('/');
        const copy=node('div','dashboard-relic-copy');
        const art=node('img','dashboard-relic-icon');
        art.src='/images/relics/'+(event.tier==='Requiem'?'Immortal':event.tier)+'.png';
        art.alt='';
        copy.append(art);
        copy.append(node('strong','',tier),node('p','',region.startsWith('Tau · ') ? [missionName(event.missionType), region, ...name].join(' · ') : missionName(event.missionType)+' · '+(name.join('/') || term(regions[region] || region))));
        const timer=node('time');
        timer.dateTime=new Date(event.end*1000).toISOString();
        fissureTimers.push([timer,event.end]);
        return node('div','dashboard-row dashboard-relic-row',[copy,timer]);
      });
      return group(term(mode),node('span','',events.length+t(' 项开放',' open')),rows,t("当前无任务","No current missions"));
    }));
  }
  function renderInvasions(data, failed=false) {
    if (!data.invasions) {
      $('operations').replaceChildren(empty(failed ? t("入侵数据暂不可用","Invasion data unavailable") : t("正在读取入侵…","Loading invasions…")));
      return;
    }
    const invasions=(data.invasions || []).map(task => row(place(task.place),
      [task.attacker+' '+rewards(task.attackRewards),task.defender+' '+rewards(task.defendRewards)].join('  /  ')));
    $('operations').replaceChildren(node('div','dashboard-group',invasions.length ? invasions : [empty(t("当前无入侵","No current invasions"))]));
  }
  async function supplementInvasions(data) {
    try {
      const rows=await data.loadInvasions();
      if (snapshot!==data) return;
      data.invasions=rows;
    } catch {
      if (snapshot!==data) return;
      renderInvasions(data,true);
      if (data.invasions) $('operations').prepend(empty(t("入侵同步失败，暂时显示上次结果","Invasion sync failed. Showing previous results.")));
      return;
    }
    renderInvasions(data);
    renderAlerts(data.alerts,now());
  }
  function compactEntry(id, title, item, meta, rows) {
    const entry=node('details','dashboard-compact-entry',[
      node('summary','dashboard-compact-summary',[
        node('strong','compact-title',title), node('span','compact-item',item),
        node('span','compact-meta',meta || '')
      ]),
      node('div','dashboard-compact-body',rows)
    ]);
    entry.id='dashboard-'+id;
    return entry;
  }
  function replaceEntries(container, entries) {
    const open=new Set([...container.querySelectorAll('details[open]')].map(entry=>entry.id));
    const focused=document.activeElement?.closest('.dashboard-compact-entry');
    for (const entry of entries) entry.open=open.has(entry.id);
    container.replaceChildren(...entries);
    if (focused && entries.some(entry=>entry.id===focused.id)) {
      document.getElementById(focused.id).firstElementChild.focus({preventScroll:true});
    }
  }
  let dispatchKey, marketKey, marketTimers=[];
  function renderDispatch(sortie, archon) {
    const key=JSON.stringify([sortie,archon]);
    if (key===dispatchKey) return;
    dispatchKey=key;
    const chain=(id,title,event)=>compactEntry(id,title,event?.boss || '',
      event ? endTime(event.end) : t('暂无任务','No missions'),
      event?.maps?.length ? event.maps.map((task,i)=>row(
        (i+1)+'. '+missionName(task.type),[place(task.place),task.modifier].filter(Boolean).join(' · ')
      )) : [empty(t('当前无任务','No current missions'))]);
    replaceEntries($('dispatch'),[
      chain('sortie',t('每日突击','Daily Sortie'),sortie),
      chain('archon',t('执刑官猎杀','Archon Hunt'),archon)
    ]);
  }
  function renderMarket(trader, deal, time) {
    const key=JSON.stringify([trader,deal,trader && trader.start<=time]);
    if (key===marketKey) return;
    marketKey=key;
    marketTimers=[];
    const timed=(label,when)=>{
      const el=node('time','',[label,clock(when)].join(' '));
      el.dateTime=new Date(when*1000).toISOString();
      return el;
    };
    const arrival=node('time');
    const expiry=node('time');
    if (trader) marketTimers.push(now=>{
      const next=trader.start>now, when=next?trader.start:trader.end;
      const days=Math.floor((when-now)/86400);
      const left=days>0 ? days+t(' 天','d') : timeLeft((when-now)*1000);
      arrival.dateTime=new Date(when*1000).toISOString();
      arrival.textContent=next ? t(left+'后到访','Arrives in '+left) :
        when>now ? t('在访 · '+left+'后离开','Here · leaves in '+left) : t('已离开','Departed');
    });
    if (deal) marketTimers.push(now=>{
      expiry.dateTime=new Date(deal.end*1000).toISOString();
      const left=countdown(deal.end-now);
      expiry.textContent=deal.end>now ? t(left+' 结束','Ends in '+left) : t('已结束','Ended');
    });
    const platinum = n => isEn ? n+'p' : n+' 白金';
    replaceEntries($('market'),[
      compactEntry('void-trader',t('虚空商人','Void Trader'),'',
        trader ? arrival : t('暂无到访信息','No visit data'),
        trader ? [
          row(place(trader.place),'',timed(t('到访','Arrives'),trader.start)),
          ...(trader.start<=time ? [row(t('离开时间','Departure'),'',endTime(trader.end)),
            ...(trader.stock ? [row(t('在售商品','Items on sale'),'',node('span','',String(trader.stock)))] : [])] : [])
        ] : [empty(t('暂无到访信息','No visit data'))]),
      compactEntry('darvo',t('达尔沃交易','Darvo Deal'),deal?.name || '',
        deal ? [node('span','compact-price',platinum(deal.price)),expiry] : t('暂无交易','No deal'),
        deal ? [row(deal.name,t('原价 ','Regular ')+platinum(deal.original)),
          row(t('库存','Stock'),'',node('span','',String(deal.stock))),
          row(t('截止时间','Deadline'),'',endTime(deal.end))] : [empty(t('当前无交易','No current deal'))])
    ]);
  }
  function renderOfficial(data, time) {
    renderDispatch(data.sortie,data.archon);
    renderInvasions(data);
    renderMarket(data.trader,data.deal,time);

    $('news-section').hidden=!data.news.length;
    $('news').replaceChildren(node('div','dashboard-group',data.news.map(news => {
      const link=node('a','',news.title);
      link.href=news.link;
      if (news.lang) link.lang=news.lang;
      return node('div','dashboard-row',[link,node('span','dashboard-tabular',clock(news.date))]);
    })));
  }
  async function refresh() {
    if (pending) return;
    pending=true;
    $('refresh').disabled=true;
    try {
      const data=await loadPublishedWorldState();
      if (data.loadInvasions) data.invasions=snapshot?.invasions ?? null;
      renderOfficial(data,now());
      dashboardWeekly.render(data.conquests);
      snapshot=data;
      if (data.loadInvasions) void supplementInvasions(data);
      $('status').textContent=t('官方镜像','Official feed mirror')+' · '+clock(data.time)+' · '+zoneTime+' ('+offsetAt(data.time*1000)+')';
    } catch {
      dashboardWeekly.render(snapshot?.conquests);
      $('status').textContent=snapshot ? t('同步失败 · 保留 ','Sync failed · Showing data from ')+clock(snapshot.time)+t(' 的数据','') : t("官方数据暂不可用 · 每分钟重试","Official data unavailable. Retrying every minute.");
      if (!snapshot) {
        for (const id of ['alerts','dispatch','operations','market']) $(id).replaceChildren(empty(t("暂时无法获取官方数据","Could not fetch official data")));
      }
    } finally {
      pending=false;
      $('refresh').disabled=false;
      tick();
    }
  }
  function tick() {
    const time=now();
    if (snapshot) renderAlerts(snapshot.alerts,time);
    for (const update of marketTimers) update(time);
    for (const {zone,card,phase,time:timer,progress,reminder,updateEarthTime} of cycleCards) {
      const state=worldCycles.phaseAt(time,zone);
      reminder.check(time);
      updateEarthTime(state);
      const art=worldCycles.artUrl(zone,state.art,time);
      if (card.dataset.art!==art) {
        if (card.dataset.phase && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const old=node('div','cycle-previous');
          old.style.backgroundImage=card.style.getPropertyValue('--dashboard-art');
          card.prepend(old);
          old.addEventListener('animationend',()=>old.remove(),{once:true});
        }
        card.dataset.phase=state.art;
        card.dataset.art=art;
        card.style.setProperty('--dashboard-art','url("'+art+'")');
        const opposite=state.isActive ? zone.inactive : zone.active;
        new Image().src=worldCycles.artUrl(zone,opposite[1],time);
        card.style.setProperty('--cycle-tint',state.tint);
        phase.textContent=term(state.name);
        cycleWildlife.update(card,state.name);
      }
      timer.textContent=countdown(state.remaining);
      timer.dateTime=new Date((time+state.remaining)*1000).toISOString();
      const fraction=1-state.remaining/state.duration;
      progress.setAttribute('aria-valuenow',String(Math.round(100*fraction)));
      progress.firstChild.style.transform='scaleX('+fraction+')';
    }
    renderArbitration(time);
    if (snapshot || !$('refresh').disabled) renderFissures(snapshot?.fissures,time);
    for (const [timer,end] of fissureTimers) timer.textContent=countdown(end-time);
  }
  for (const id of ['dispatch-fold','fissures-fold','operations-fold']) {
    const details=$(id);
    const key='tenno-dashboard-fold-'+id;
    try {
      const saved=localStorage.getItem(key);
      if (saved !== null) details.open=saved === 'open';
    } catch {}
    details.addEventListener('toggle',()=>{
      try { localStorage.setItem(key,details.open ? 'open' : 'closed'); } catch {}
    });
  }
  $('refresh').addEventListener('click',refresh);
  refresh();
  loadArbitration();
  setInterval(tick,1000);
  setInterval(refresh,60000);
  tick();
})();
