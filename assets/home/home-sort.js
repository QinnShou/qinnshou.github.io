(() => {
  const {t}=globalThis.WFWorldLocale;
  const root = document.querySelector('.arsenal-dashboard');
  const layout = root.querySelector('.dashboard-layout');
  const columns = [...layout.querySelectorAll('.dashboard-column')];
  const items = [
    ['alerts', root.querySelector('.dashboard-alerts'), t('警报','Alerts')],
    ['cycles', root.querySelector('section[aria-labelledby="dashboard-cycle-title"]'), t('开放世界周期','Open World Cycles'), true],
    ['live', root.querySelector('section[aria-labelledby="dashboard-live-title"]'), t('仲裁','Arbitration')],
    ['fissures', document.getElementById('dashboard-fissures-fold'), t('虚空裂缝','Void Fissures')],
    ['operations', document.getElementById('dashboard-operations-fold'), t('入侵','Invasions')],
    ['weekly', root.querySelector('section[aria-labelledby="dashboard-weekly-title"]'), t('每日与每周','Daily & Weekly')],
    ['market', root.querySelector('section[aria-labelledby="dashboard-market-title"]'), t('商人','Vendors')],
    ['kuva', root.querySelector('section[aria-labelledby="dashboard-kuva-title"]'), t('本周赤毒获取源','Kuva This Week')],
    ['rotations', root.querySelector('section[aria-labelledby="dashboard-rotation-title"]'), t('武器与战甲轮换','Weapon & Warframe Rotations')],
    ['news', document.getElementById('dashboard-news-section'), t('官方公告','Official News')]
  ];
  const presets = {
    new: {
      left: ['alerts', 'weekly', 'operations', 'live', 'fissures'],
      right: ['news', 'market', 'rotations', 'kuva'],
      collapsed: ['fissures']
    },
    veteran: {
      left: ['alerts', 'weekly', 'live', 'fissures', 'operations', 'market'],
      right: ['news', 'kuva', 'rotations'],
      collapsed: ['fissures', 'operations', 'market']
    }
  };
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  function readList(key) {
    try {
      const list = JSON.parse(read(key));
      if (Array.isArray(list)) return list;
    } catch {}
  }
  const key = 'tenno-dashboard-order-v1';
  const sideKey = 'tenno-dashboard-right-v1';
  const taskKey = 'tenno-dashboard-task-order-v1';
  const modeKey = 'tenno-dashboard-mode-v1';
  const tasks = document.getElementById('dashboard-tasks');
  const order = () => [...tasks.children].map(el => el.dataset.task);
  const defaults = ['sortie','archon','icebind','temporal','deep'];
  const saved = readList(key) || [];
  const savedTasks = readList(taskKey);
  const savedMode = read(modeKey);
  const modes = ['new','veteran','custom'];
  const labels = {new:t('新玩家','New player'), veteran:t('老玩家','Veteran'), custom:t('自定义','Custom')};
  let mode = modes.includes(savedMode) ? savedMode :
    (saved.length || savedTasks?.length ? 'custom' : 'new');
  const picker = document.createElement('button');
  picker.type = 'button';
  picker.className = 'dashboard-mode';
  const nextMode = () => modes[(modes.indexOf(mode)+1) % modes.length];
  function updatePicker() {
    picker.value = mode;
    picker.textContent = labels[mode];
    picker.title = t('切换到'+labels[nextMode()]+'布局','Switch to '+labels[nextMode()]+' layout');
    picker.setAttribute('aria-label',t('首页布局：','Dashboard layout: ')+labels[mode]+' · '+picker.title);
  }
  updatePicker();
  function mountPicker() {
    const controls = document.querySelector('.site-topbar .site-controls');
    if (controls) controls.prepend(picker);
    else document.querySelector('.site-topbar nav').after(picker);
  }
  if (document.readyState === 'complete') mountPicker();
  else document.addEventListener('DOMContentLoaded',mountPicker,{once:true});
  const folds = new Map();
  const foldKey = id => 'tenno-dashboard-fold-'+id+'-fold'+(mode === 'custom' ? '' : '-'+mode);
  // Preserve the order of dashboards saved before fissures, Kuva and rotations moved out.
  if (saved.includes('live') && !saved.includes('fissures')) saved.splice(saved.indexOf('live') + 1, 0, 'fissures');
  const custom = {ids:saved, right:readList(sideKey), tasks:savedTasks};
  const grid = document.createElement('div');
  grid.className = 'dashboard-sort-grid';
  layout.before(grid);
  const announce = document.createElement('div');
  announce.className = 'visually-hidden';
  announce.setAttribute('aria-live', 'polite');
  root.append(announce);
  // One pair of independent stacks on either side of the full-width cycles card.
  const mobile = matchMedia('(max-width:780px)');
  const cards = () => [...grid.querySelectorAll('.dashboard-sort-item')];
  const stack = () => {
    const el = document.createElement('div');
    el.className = 'dashboard-stack';
    return el;
  };
  const stacks = [stack(),stack(),stack(),stack()];
  function arrange(list, right) {
    const split = list.findIndex(el => el.classList.contains('dashboard-sort-wide'));
    const groups = [list.slice(0,split),list.slice(split+1)];
    groups.forEach((group,i) => {
      // Old preferences contain only a sequence. Keep it intact, left then right.
      const boundary = right ? group.findIndex(el => right.includes(el.dataset.dashboardId)) : -1;
      const n = right ? (boundary < 0 ? group.length : boundary) : Math.ceil(group.length/2);
      stacks[2*i].replaceChildren(...group.slice(0,n));
      stacks[2*i+1].replaceChildren(...group.slice(n));
    });
    grid.replaceChildren(stacks[0],stacks[1],list[split],stacks[2],stacks[3]);
  }
  function moveCard(card, target, after) {
    if (card === target) return;
    if (card.classList.contains('dashboard-sort-wide')) {
      const list = cards().filter(el => el !== card);
      list.splice(list.indexOf(target)+Number(after),0,card);
      arrange(list);
    } else if (target.classList.contains('dashboard-sort-wide')) {
      const dest = after ? stacks[2] : stacks[1];
      if (after) dest.prepend(card);
      else (dest.childElementCount ? dest : stacks[0]).append(card);
    } else {
      target.parentElement.insertBefore(card,after ? target.nextSibling : target);
    }
  }
  function persist(name,value) {
    try { localStorage.setItem(name,value); }
    catch { announce.textContent = t('浏览器未保存布局','Could not save the layout in this browser'); }
  }
  function selectMode(next) {
    mode = next;
    updatePicker();
    persist(modeKey,next);
  }
  function save() {
    custom.ids = cards().map(el => el.dataset.dashboardId);
    custom.right = [...stacks[1].children,...stacks[3].children].map(el => el.dataset.dashboardId);
    custom.tasks = order();
    selectMode('custom');
    persist(key,JSON.stringify(custom.ids));
    persist(sideKey,JSON.stringify(custom.right));
    persist(taskKey,JSON.stringify(custom.tasks));
    for (const fold of folds.values()) fold.save();
  }
  for (const [id, item, label, wide] of items) {
    const wrapper = document.createElement('div');
    wrapper.className = 'dashboard-sort-item';
    wrapper.dataset.dashboardId = id;
    if (wide) wrapper.classList.add('dashboard-sort-wide');
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'dashboard-sort-handle';
    handle.setAttribute('aria-label', t('移动' + label + '，使用方向键调整顺序','Move '+label+' with the arrow keys'));
    handle.title = t('拖动排序，或使用方向键移动','Drag to reorder, or use the arrow keys');
    handle.innerHTML = '<svg width="12" height="16" viewBox="0 0 12 16" aria-hidden="true" fill="currentColor"><circle cx="3.5" cy="3" r="1.35"/><circle cx="8.5" cy="3" r="1.35"/><circle cx="3.5" cy="8" r="1.35"/><circle cx="8.5" cy="8" r="1.35"/><circle cx="3.5" cy="13" r="1.35"/><circle cx="8.5" cy="13" r="1.35"/></svg>';
    const native = item.tagName === 'DETAILS';
    const heading = item.firstElementChild;
    const toggle = document.createElement(native ? 'span' : 'button');
    toggle.className = 'dashboard-fold-control';
    toggle.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 10.25 8 5.75 12.5 10.25" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    heading.append(toggle);
    let open, autoClosed = false;
    function saveFold() {
      persist(foldKey(id), open || autoClosed ? 'open' : 'closed');
    }
    folds.set(id, {
      save:saveFold,
      apply(collapsed) {
        const preference = read(foldKey(id));
        open = preference === null ? !collapsed.includes(id) : preference === 'open';
        autoClosed = open && item.hasAttribute('data-all-done');
        if (autoClosed) open = false;
        if (id==='alerts' && item.hasAttribute('data-notable-open')) open=true;
        if (native) item.open = open;
        renderFold(open);
      }
    });
    function renderFold(open) {
      const action = open ? t('收起','Collapse ') : t('展开','Expand ');
      toggle.title = action + label;
      if (!native) {
        item.classList.toggle('is-folded', !open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', toggle.title);
      }
    }
    if (native) {
      item.addEventListener('toggle', () => {
        if (open === item.open) return;
        open = item.open;
        renderFold(open);
        saveFold();
      });
    } else {
      toggle.type = 'button';
      // Match native summary clicks without intercepting links or other controls.
      heading.addEventListener('click', event => {
        if (!event.target.closest('a, button, .dashboard-sync')) toggle.click();
      });
      // Automatic closure must not overwrite the user's saved preference.
      if (id === 'alerts' || id === 'kuva') {
        const syncCompletion = () => {
          if (item.hasAttribute('data-all-done')) {
            autoClosed = open;
            open = false;
          } else if (autoClosed) {
            autoClosed = false;
            open = true;
          }
          renderFold(open);
        };
        item.addEventListener(id+'-completion', syncCompletion);
      }
      if (id==='alerts') {
        const reveal=()=>{autoClosed=false;open=true;renderFold(true);};
        const fromNotice=()=>{reveal();item.scrollIntoView({block:'nearest'});};
        item.addEventListener('alerts-notable',reveal);
        item.addEventListener('alerts-open',fromNotice);
        window.addEventListener('hashchange',()=>{if (location.hash==='#dashboard-alerts-title') fromNotice();});
        if (location.hash==='#dashboard-alerts-title') item.dataset.notableOpen='';
      }
      toggle.addEventListener('click', () => {
        if (id==='alerts') delete item.dataset.notableOpen;
        autoClosed = false;
        open = !open;
        renderFold(open);
        saveFold();
      });
    }
    wrapper.append(handle, item);
    grid.append(wrapper);
    handle.addEventListener('keydown', event => {
      const direction = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : 0;
      if (!direction) return;
      event.preventDefault();
      if (!wide && !mobile.matches && ['ArrowLeft','ArrowRight'].includes(event.key)) {
        const from = stacks.indexOf(wrapper.parentElement);
        if (from%2 === Number(direction > 0)) return;
        const dest = stacks[from+direction];
        const y = wrapper.getBoundingClientRect().top;
        dest.insertBefore(wrapper,[...dest.children].find(el => el.getBoundingClientRect().top >= y) || null);
      } else {
        const siblings = cards().filter(el => !el.lastElementChild.hidden);
        const other = siblings[siblings.indexOf(wrapper) + direction];
        if (!other) return;
        moveCard(wrapper,other,direction > 0);
      }
      handle.focus(); save(); announce.textContent = t(label + '已移动',label+' moved');
    });
    handle.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      let moving = false;
      const startX = event.clientX, startY = event.clientY, pointerId = event.pointerId;
      grid.setPointerCapture(pointerId);
      function move(e) {
        if (e.pointerId !== pointerId) return;
        if (!moving && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
        moving = true;
        wrapper.classList.add('is-sorting');
        const hit = document.elementFromPoint(e.clientX,e.clientY);
        if (!hit || !grid.contains(hit)) return;
        const target = hit.closest('.dashboard-sort-item');
        if (target) {
          const rect = target.getBoundingClientRect();
          moveCard(wrapper,target,e.clientY > rect.top + rect.height / 2);
        } else if (!wide && hit.classList.contains('dashboard-stack')) {
          const next = [...hit.children].find(el => el.getBoundingClientRect().top > e.clientY);
          hit.insertBefore(wrapper,next || null);
        }
      }
      function finish(e) {
        if (e.pointerId !== pointerId) return;
        grid.removeEventListener('pointermove', move);
        grid.removeEventListener('pointerup', finish);
        grid.removeEventListener('pointercancel', finish);
        wrapper.classList.remove('is-sorting');
        if (moving) { save(); announce.textContent = t(label + '已移动',label+' moved'); }
      }
      grid.addEventListener('pointermove', move);
      grid.addEventListener('pointerup', finish);
      grid.addEventListener('pointercancel', finish);
    });
  }
  columns.forEach(column => column.remove());
  layout.remove();
  function applyLayout() {
    const preset = presets[mode] || presets.new;
    const personal = mode === 'custom';
    const useSaved = personal && custom.ids.length;
    const ids = useSaved ? custom.ids : ['cycles',...preset.left,...preset.right];
    const rank = new Map(ids.map((id,i) => [id,i]));
    if (rank.has('market') && !rank.has('kuva')) rank.set('kuva', rank.get('market') + 0.25);
    if (rank.has('market') && !rank.has('rotations')) rank.set('rotations', rank.get('market') + 0.5);
    const index = el => rank.get(el.dataset.dashboardId) ?? 100;
    arrange(cards().sort((a,b) => index(a)-index(b)),useSaved ? custom.right : preset.right);
    for (const fold of folds.values()) fold.apply(preset.collapsed);
    const taskIds = personal && custom.tasks ? custom.tasks : defaults;
    const slots = new Map([...tasks.children].map(el => [el.dataset.task,el]));
    for (const id of new Set([...taskIds,...slots.keys()])) {
      if (slots.has(id)) tasks.append(slots.get(id));
    }
  }
  applyLayout();
  picker.addEventListener('click', () => {
    const next = nextMode();
    if (next === 'custom' && !custom.ids.length) save();
    else {
      selectMode(next);
      applyLayout();
      renderGroups();
    }
  });

  const hiddenKey = 'tenno-dashboard-hidden-tasks-v1';
  const visibleTasks = () => [...tasks.children].filter(slot => !slot.hidden);
  const hiddenIds = new Set();
  try {
    const ids = JSON.parse(localStorage.getItem(hiddenKey));
    if (Array.isArray(ids)) for (const id of ids) if (defaults.includes(id)) hiddenIds.add(id);
  } catch {}
  function taskGroup(name,title) {
    const group = document.createElement('details');
    group.className = 'task-group task-'+name;
    const summary = document.createElement('summary');
    const count = document.createElement('span');
    summary.append(title,count);
    group.append(summary);
    return {group,summary,update(rows) {
      group.hidden = !rows.length;
      if (!rows.length) group.open = false;
      count.textContent = String(rows.length);
      if (rows.length !== group.childElementCount-1 || rows.some((row,i) => group.children[i+1] !== row)) {
        group.replaceChildren(summary,...rows);
      }
    }};
  }
  const completed = taskGroup('completed',t('已完成','Completed'));
  const hidden = taskGroup('hidden',t('已隐藏','Hidden'));
  tasks.after(completed.group,hidden.group);
  const restoreButtons = new Map();
  const checkFor = slot => slot.querySelector('input[type=checkbox]');
  function renderGroups() {
    const skipped = [], done = [];
    for (const slot of tasks.children) {
      const skip = hiddenIds.has(slot.dataset.task);
      slot.hidden = skip || !!checkFor(slot)?.checked;
      if (!slot.hidden) continue;
      const button = restoreButtons.get(slot);
      button.lastElementChild.textContent = skip ? t('恢复','Restore') : t('撤销完成','Undo');
      (skip ? skipped : done).push(button);
    }
    completed.update(done);
    hidden.update(skipped);
  }
  function setHidden(slot,skip) {
    if (skip) hiddenIds.add(slot.dataset.task);
    else hiddenIds.delete(slot.dataset.task);
    renderGroups();
    try { localStorage.setItem(hiddenKey,JSON.stringify([...hiddenIds])); }
    catch { announce.textContent = t('浏览器未保存隐藏设置','Could not save hidden tasks in this browser'); }
  }
  for (const slot of [...tasks.children]) {
    const label = slot.querySelector('h3').textContent;
    const handle = grid.querySelector('.dashboard-sort-handle').cloneNode(true);
    handle.className = 'task-handle';
    handle.setAttribute('aria-label',t('移动'+label+'，使用上下键调整顺序','Move '+label+' with the up and down arrows'));
    const hide = document.createElement('button');
    hide.type = 'button';
    hide.className = 'task-hide';
    hide.title = t('我不打这个，隐藏','I skip this mission. Hide it');
    hide.setAttribute('aria-label',t('隐藏'+label,'Hide '+label));
    hide.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/></svg>';
    const restore = document.createElement('button');
    restore.type = 'button';
    const action = document.createElement('span');
    restore.append(label,action);
    restoreButtons.set(slot,restore);
    hide.addEventListener('click', () => {
      const visible = visibleTasks();
      const index = visible.indexOf(slot);
      const next = visible[index+1] || visible[index-1];
      announce.textContent = t('已隐藏'+label,label+' hidden');
      setHidden(slot,true);
      (next?.querySelector('.task-hide') || hidden.summary).focus({preventScroll:true});
    });
    restore.addEventListener('click', () => {
      if (hiddenIds.has(slot.dataset.task)) setHidden(slot,false);
      else checkFor(slot).click();
      announce.textContent = t('已恢复'+label,label+' restored');
      // A previously hidden task may also have been marked complete before the split.
      (slot.hidden ? completed.summary : hide).focus();
    });
    slot.prepend(hide,handle);
    function commit(before) {
      // Reorder only visible positions, keeping hidden tasks at their saved indices.
      if (before.some(item => item.hidden)) {
        const visible = visibleTasks();
        tasks.replaceChildren(...before.map(item => item.hidden ? item : visible.shift()));
      }
      announce.textContent = t(label+'已移动',label+' moved');
      save();
    }
    handle.addEventListener('keydown', e => {
      if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const down = e.key === 'ArrowDown';
      const visible = visibleTasks();
      const target = visible[visible.indexOf(slot) + (down ? 1 : -1)];
      if (!target) return;
      const before = [...tasks.children];
      tasks.insertBefore(slot, down ? target.nextElementSibling : target);
      commit(before);
      handle.focus();
    });
    handle.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      tasks.setPointerCapture(e.pointerId);
      const original = [...tasks.children];
      // Use the initial positions so live updates and expanded details cannot move drop targets.
      const visible = visibleTasks();
      const start = visible.indexOf(slot);
      const initialScroll = window.scrollY;
      const targets = visible.map((el,index) => {
        const rect = el.getBoundingClientRect();
        return {el, threshold:index < start ? rect.bottom - 16 : rect.top + 16};
      }).filter(target => target.el !== slot);
      let y = e.clientY, frame, moving = false;
      function reorder() {
        const position = y + window.scrollY - initialScroll;
        const next = targets.find(target => position < target.threshold)?.el || null;
        const current = visibleTasks();
        if ((current[current.indexOf(slot)+1] || null) !== next) tasks.insertBefore(slot,next);
        const delta = y < 48 ? -10 : y > innerHeight-48 ? 10 : 0;
        if (delta) {
          window.scrollBy(0,delta);
          frame = requestAnimationFrame(reorder);
        }
      }
      function move(event) {
        if (event.pointerId !== e.pointerId) return;
        y = event.clientY;
        if (!moving && Math.abs(y-e.clientY)<5) return;
        moving = true;
        slot.classList.add('is-sorting');
        cancelAnimationFrame(frame);
        reorder();
      }
      function finish(event) {
        if (event.pointerId !== e.pointerId) return;
        cancelAnimationFrame(frame);
        tasks.removeEventListener('pointermove',move);
        tasks.removeEventListener('lostpointercapture',finish);
        tasks.removeEventListener('pointercancel',finish);
        slot.classList.remove('is-sorting');
        if (!moving) return;
        if (event.type === 'pointercancel') tasks.replaceChildren(...original);
        else commit(original);
      }
      tasks.addEventListener('pointermove',move);
      tasks.addEventListener('lostpointercapture',finish);
      tasks.addEventListener('pointercancel',finish);
    });
  }
  tasks.addEventListener('task-state',renderGroups);
  tasks.addEventListener('change',event => {
    if (!event.target.matches('input[type=checkbox]')) return;
    const slot = event.target.closest('[data-task]');
    const focused = slot.contains(document.activeElement);
    const visible = visibleTasks();
    const index = visible.indexOf(slot);
    renderGroups();
    if (!event.target.checked) return;
    const label = slot.querySelector('h3').textContent;
    announce.textContent = t(label+'已完成',label+' completed');
    if (focused) {
      const next = visible[index+1] || visible[index-1];
      (next && checkFor(next) || completed.summary).focus({preventScroll:true});
    }
  });
  renderGroups();
})();
