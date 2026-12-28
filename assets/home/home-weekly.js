const dashboardWeekly = (() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
  const icebind = document.getElementById('dashboard-icebind-done');
  const icebindStatus = document.getElementById('dashboard-icebind-status');
  const icebindKey = 'tenno-icebind-week';
  const researchKey = 'tenno-research-cache-v1';
  const weekLength = 7 * 86400 * 1000;
  const firstMonday = Date.UTC(1970, 0, 5);
  const types = [
    {id:'CT_LAB', name:t("深层科研","Deep Archimedea")},
    {id:'CT_HEX', name:t("时光科研","Temporal Archimedea")}
  ];
  const missions = {
    MT_EXTERMINATION:'歼灭', MT_ARTIFACT:'中断', MT_ALCHEMY:'炼金',
    MT_SURVIVAL:'生存', MT_ENDLESS_CAPTURE:'传承种收割', MT_DEFENSE:'防御',
    MT_MOBILE_DEFENSE:'移动防御', MT_ASSASSINATION:'刺杀', MT_VOID_CASCADE:'虚空覆涌',
    MT_VOID_FLOOD:'虚空洪流', MT_VOID_ARMAGEDDON:'虚空决战', MT_CORRUPTION:'虚空洪流',
    MT_MIRROR_DEFENSE:'镜像防御', MT_DUAL_DEFENSE:'镜像防御', MT_DISRUPTION:'中断'
  };
  const timestamp = value => Number(value?.$date?.$numberLong);
  const week = () => Math.floor((Date.now() - firstMonday) / weekLength);
  const list = value => Array.isArray(value) ? value : [];
  let rendered;

  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  }

  const bellKey = 'tenno-icebind-bells';
  const minus = element('button','−');
  const plus = element('button','+');
  minus.setAttribute('aria-label',t('减少一个铃','Remove one Cryobell'));
  plus.setAttribute('aria-label',t('增加一个铃','Add one Cryobell'));
  const bells = element('output');
  const counter = element('div','','icebind-counter');
  counter.append(minus,bells,plus);
  icebindStatus.after(counter);
  let icebindWeek, remaining, previous;
  function showBells() {
    bells.textContent = t('铃 ','Cryobells ')+remaining+' / 9';
    minus.disabled = remaining===0;
    plus.disabled = remaining===9;
    if (icebind.checked !== (remaining===0)) {
      icebind.checked = remaining===0;
      icebind.dispatchEvent(new Event('task-state',{bubbles:true}));
    }
  }
  function setBells(n) {
    if (n===0 && remaining>0) previous=remaining;
    remaining=Math.min(9,Math.max(0,n));
    const saved=write(bellKey,JSON.stringify({week:icebindWeek,remaining,previous}));
    icebindStatus.textContent=saved?'':t('浏览器未保存修改','Could not save changes in this browser.');
    showBells();
  }
  function syncIcebind() {
    const current=week();
    if (current===icebindWeek) return;
    icebindWeek=current;
    let saved;
    try { saved=JSON.parse(read(bellKey)); } catch {}
    if (!Number.isInteger(saved?.week) || !Number.isInteger(saved.remaining)) {
      saved={week:current,remaining:read(icebindKey)===String(current)?0:3};
    }
    previous=saved.week===current && saved.previous || 3;
    remaining=saved.remaining;
    if (current!==saved.week || !read(bellKey)) setBells(remaining+3*Math.max(0,current-saved.week));
    else showBells();
  }
  minus.onclick=()=>setBells(remaining-1);
  plus.onclick=()=>setBells(remaining+1);
  icebind.addEventListener('change',()=>setBells(icebind.checked?0:previous));
  window.addEventListener('storage', event => {
    if (event.key === bellKey || event.key === null) {
      icebindWeek = undefined;
      syncIcebind();
    }
  });
  syncIcebind();
  setInterval(syncIcebind, 1000);

  // IDs match the game's StickerNN textures. Reserve mission-specific picks before fallbacks.
  const pix = {
    20: [t('爆发四散！','Fly, Fly!'),t('敌人有机会掉落手雷。投向地狱净化器可立即清除感染。','Enemies can drop grenades. Throw one at a Hell-Scrubber to clear the infection instantly.')],
    11: [t('氩套餐 #2','Argon Combo #2'),t('弱点击杀提高费洛蒙腺体的掉落几率。交给卡利莫斯可加快搜寻。','Weak point kills improve Pherogland drops. Bring them to Kalymos to speed up the search.')],
    15: [t('汉堡节','Burgerfest'),t('拾取敌人掉落的氩汉堡盒，为附近的队友和防御目标回血。','Pick up dropped Argon Burger boxes near the defense target to heal it and nearby allies.')],
    14: [t('叫醒服务','Wakeup Call'),t('从装备轮盘取出装好弹药的热熔火箭炮，攻击坦克。','Deploy a loaded Thermian RPG from the Gear Wheel to attack the tank.')],
    21: [t('屏息凝神','Breathless'),t('抵抗浓雾中的毒气和毒素。拾取生命球可延长抗性时间。','Resist Gas and Toxin in Dense Fog. Collect Health Orbs to extend the protection.')],
    17: [t('高分','Hi-Score'),t('击杀累积分数，达到分数目标可获得额外复活次数。弱点击杀得分更高。','Earn extra revives by scoring kills. Weak point kills give more points.')],
    16: [t('众星捧月', "Spinnin' Around"),t('弱点击杀生成环绕你的粒子，减少受到的伤害。','Weak point kills build up orbiting particles that reduce incoming damage.')],
    12: [t('千里冰封','XL Frosty'),t('为主要和次要武器增加冰冻伤害。','Adds Cold damage to primary and secondary weapons.')]
  };
  function recommendPix(stages) {
    const byMission = {MT_SURVIVAL:20, MT_ENDLESS_CAPTURE:11, MT_DEFENSE:15, MT_ASSASSINATION:14, MT_EXTERMINATION:17};
    const used = new Set();
    const general = [17,16,12];
    const primary = stages.map(stage => {
      const fog = list(stage.difficulties).some(d => d.deviation==='EfervonFog' || list(d.risks).includes('EfervonFog'));
      const id = fog && !used.has(21) ? 21 : byMission[stage.missionType];
      if (!id || used.has(id)) return null;
      used.add(id);
      return id;
    });
    return primary.map((id,index) => {
      const first = id || general.find(key => !used.has(key));
      used.add(first);
      const mission = byMission[stages[index].missionType];
      const alternatives = {
        MT_SURVIVAL:[16,17], MT_ENDLESS_CAPTURE:[16,12],
        MT_DEFENSE:[12,17], MT_ASSASSINATION:[16,17]
      }[stages[index].missionType] || [];
      return [...new Set([first,mission,...alternatives,...general].filter(Boolean))].slice(0,3);
    });
  }

  const tip = element('div','','pix-tip');
  tip.id = 'pix-tip';
  tip.setAttribute('role','tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let activePix;
  function closePix() {
    activePix?.removeAttribute('aria-describedby');
    activePix = null;
    tip.hidden = true;
  }
  document.addEventListener('pointerdown',e => {
    if (activePix && !activePix.contains(e.target)) closePix();
  });
  document.addEventListener('keydown',e => { if (e.key==='Escape') closePix(); });
  function positionPix() {
    if (!activePix) return;
    const rect = activePix.getBoundingClientRect();
    if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) return closePix();
    const x = rect.left + (rect.width-tip.offsetWidth)/2;
    tip.style.left = Math.max(8,Math.min(x,innerWidth-tip.offsetWidth-8))+'px';
    tip.style.top = (rect.top > tip.offsetHeight+12 ? rect.top-tip.offsetHeight-8 : rect.bottom+8)+'px';
  }
  window.addEventListener('scroll',positionPix,{passive:true});
  window.addEventListener('resize',closePix);

  function sticker(id,mission,rank) {
    const label = t(["首选","次选","第三推荐"][rank],["Top pick","Second pick","Third pick"][rank]);
    const [name,description] = pix[id];
    const button = element('button','','pix-sticker');
    button.type = 'button';
    button.setAttribute('aria-label',t(mission+'，'+label+'，'+name,mission+', '+label+', '+name));
    const img = element('img');
    img.alt = '';
    img.draggable = false;
    img.src = '/images/peely-pix/'+id+'.webp';
    button.append(img);
    function show() {
      closePix();
      activePix = button;
      tip.replaceChildren(element('strong',label+' · '+name),element('span',description));
      tip.hidden = false;
      button.setAttribute('aria-describedby',tip.id);
      positionPix();
    }
    button.onpointerenter = e => { if (e.pointerType==='mouse') show(); };
    button.onpointerleave = e => { if (e.pointerType==='mouse' && activePix===button) closePix(); };
    button.onfocus = () => { if (button.matches(':focus-visible')) show(); };
    button.onblur = () => { if (activePix===button) closePix(); };
    button.onclick = e => { if (e.pointerType==='touch' && activePix===button) closePix(); else show(); };
    return button;
  }

  function researchCard(type, row) {
    const hero = element('div', '', 'dashboard-weekly-hero ' + (type.id === 'CT_LAB' ? 'weekly-deep' : 'weekly-temporal'));
    const heading = element('div', '', 'dashboard-weekly-heading');
    heading.append(element('h3', type.name));
    const checkLabel = element('label', '', 'dashboard-alert-check');
    const checkbox = element('input');
    checkbox.type = 'checkbox';
    const key = 'tenno-research-done-' + type.id;
    let selectedWeek = week();
    checkbox.checked = read(key) === String(selectedWeek);
    checkbox.addEventListener('change', () => {
      selectedWeek = week();
      if (!write(key, checkbox.checked ? String(selectedWeek) : '')) checkLabel.title = t("浏览器未保存勾选状态","Could not save this selection in your browser");
    });
    const timer = setInterval(() => {
      if (!checkbox.isConnected) { clearInterval(timer); return; }
      const current = week();
      if (current !== selectedWeek) {
        selectedWeek = current;
        checkbox.checked = read(key) === String(current);
        checkbox.dispatchEvent(new Event('task-state',{bubbles:true}));
      }
    }, 1000);
    checkLabel.append(checkbox, document.createTextNode(t("完成","Done")));
    heading.append(checkLabel);
    hero.append(heading);
    if (!row) {
      hero.append(element('p', t("暂时无法获取本周轮换。","This week’s rotation is unavailable."), 'dashboard-weekly-note'));
      return hero;
    }
    const stages = list(row.Missions);
    const stageList = element('ol', '', 'dashboard-research-stages');
    const picks = type.id==='CT_HEX' ? recommendPix(stages) : null;
    stages.forEach((stage,index) => {
      const mission = term(missions[stage.missionType]) || stage.missionType || t("任务类型待确认","Mission type unconfirmed");
      const item = element('li',mission);
      if (mission==='传承种收割') {
        const words = element('span');
        words.append(element('span','传承种','pix-word'),element('span','收割','pix-word'));
        item.replaceChildren(words);
      }
      if (picks) {
        const stack = element('span','','pix-stack');
        picks[index].forEach((id,rank) => stack.append(sticker(id,mission,rank)));
        item.append(stack);
      }
      stageList.append(item);
    });
    hero.append(stageList);

    return hero;
  }

  function validRows(conquests) {
    const now = Date.now();
    return types.map(type => list(conquests).find(row =>
      row.Type === type.id && timestamp(row.Activation) <= now && now < timestamp(row.Expiry) &&
      Array.isArray(row.Missions) && row.Missions.length === 3));
  }

  function cachedRows() {
    try { return validRows(JSON.parse(read(researchKey))); } catch { return validRows([]); }
  }

  function render(conquests) {
    const fresh = validRows(conquests);
    const cached = cachedRows();
    const active = types.map((_, index) => fresh[index] || cached[index]);
    if (fresh.some(Boolean)) write(researchKey, JSON.stringify(active.filter(Boolean)));
    const signature = JSON.stringify(active);
    if (signature === rendered) return;
    closePix();
    rendered = signature;
    types.forEach((type,index) => {
      document.getElementById('dashboard-'+type.id).replaceChildren(researchCard(type, active[index]));
    });
    document.getElementById('dashboard-tasks').dispatchEvent(new Event('task-state'));
  }

  render();
  setInterval(() => render(), 60000);
  return { render };
})();
