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
    ['weekly', root.querySelector('section[aria-labelledby="dashboard-weekly-title"]'), t('本周任务','This Week')],
    ['dispatch', document.getElementById('dashboard-dispatch-fold'), t('每日与每周','Daily & Weekly')],
    ['market', root.querySelector('section[aria-labelledby="dashboard-market-title"]'), t('商人','Vendors')],
    ['kuva', root.querySelector('section[aria-labelledby="dashboard-kuva-title"]'), t('本周赤毒获取源','Kuva This Week')],
    ['rotations', root.querySelector('section[aria-labelledby="dashboard-rotation-title"]'), t('武器与战甲轮换','Weapon & Warframe Rotations')],
    ['news', document.getElementById('dashboard-news-section'), t('官方公告','Official News')]
  ];
  const key = 'tenno-dashboard-order-v1';
  let saved = [];
  try { const value = JSON.parse(localStorage.getItem(key)); if (Array.isArray(value)) saved = value; } catch {}
  if (saved.includes('live') && !saved.includes('fissures')) saved.splice(saved.indexOf('live') + 1, 0, 'fissures');
  const rank = new Map(saved.map((id, index) => [id, index]));
  if (rank.has('market') && !rank.has('kuva')) rank.set('kuva', rank.get('market') + 0.25);
  if (rank.has('market') && !rank.has('rotations')) rank.set('rotations', rank.get('market') + 0.5);
  items.sort((a, b) => (rank.get(a[0]) ?? 100) - (rank.get(b[0]) ?? 100));
  const grid = document.createElement('div');
  grid.className = 'dashboard-sort-grid';
  layout.before(grid);
  const announce = document.createElement('div');
  announce.className = 'visually-hidden';
  announce.setAttribute('aria-live', 'polite');
  root.append(announce);
  // One pair of independent stacks on either side of the full-width cycles card.
  const sideKey = 'tenno-dashboard-right-v1';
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
      const defaultSplit = group.findIndex(el => el.dataset.dashboardId === 'market');
      const n = right ? (boundary < 0 ? group.length : boundary) :
        (!saved.length && defaultSplit > 0 ? defaultSplit : Math.ceil(group.length/2));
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
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(cards().map(el => el.dataset.dashboardId)));
      const right = [...stacks[1].children,...stacks[3].children];
      localStorage.setItem(sideKey, JSON.stringify(right.map(el => el.dataset.dashboardId)));
    }
    catch { announce.textContent = t('浏览器未保存排序','Could not save the dashboard order in this browser'); }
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
    const foldKey = 'tenno-dashboard-fold-'+id+'-fold';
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
      renderFold(item.open);
      item.addEventListener('toggle', () => renderFold(item.open));
    } else {
      toggle.type = 'button';
      // Match native summary clicks without intercepting links or other controls.
      heading.addEventListener('click', event => {
        if (!event.target.closest('a, button')) toggle.click();
      });
      let open = true;
      try { open = localStorage.getItem(foldKey) !== 'closed'; } catch {}
      // Automatic closure must not overwrite the user's saved preference.
      let autoClosed = false;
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
        syncCompletion();
      } else renderFold(open);
      toggle.addEventListener('click', () => {
        autoClosed = false;
        open = !open;
        renderFold(open);
        try { localStorage.setItem(foldKey,open ? 'open' : 'closed'); } catch {}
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
  let right;
  try {
    const value = JSON.parse(localStorage.getItem(sideKey));
    if (Array.isArray(value)) right = value;
  } catch {}
  arrange(cards(),right);
})();
