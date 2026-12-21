const dashboardWeekly = (() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
  const section = document.getElementById('dashboard-research');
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
  const done = element('span');
  icebind.parentElement.replaceChildren(icebind,done);
  counter.append(minus,bells,plus,icebind.parentElement);
  icebindStatus.parentElement.after(counter);
  let icebindWeek, remaining, previous;
  function showBells() {
    bells.textContent = t('铃 ','Cryobells ')+remaining+' / 9';
    minus.disabled = remaining===0;
    plus.disabled = remaining===9;
    icebind.checked = remaining===0;
    done.textContent = remaining===0 ? t('已完成','Completed') : t('全部完成','Finish all');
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

  function researchCard(type, row) {
    const card = element('section', '', 'dashboard-group');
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
      if (current !== selectedWeek) { selectedWeek = current; checkbox.checked = read(key) === String(current); }
    }, 1000);
    checkLabel.append(checkbox, document.createTextNode(t("本周已完成","Completed this week")));
    heading.append(checkLabel);
    hero.append(heading);
    card.append(hero);
    if (!row) {
      hero.append(element('p', t("暂时无法获取本周轮换。","This week’s rotation is unavailable."), 'dashboard-weekly-note'));
      return card;
    }
    const stages = list(row.Missions);
    const stageList = element('ol', '', 'dashboard-research-stages');
    for (const stage of stages) {
      stageList.append(element('li', term(missions[stage.missionType]) || stage.missionType || t("任务类型待确认","Mission type unconfirmed")));
    }
    hero.append(stageList);

    return card;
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
    rendered = signature;
    section.replaceChildren(...types.map((type,index) => researchCard(type, active[index])));
  }

  render();
  setInterval(() => render(), 60000);
  return { render };
})();
