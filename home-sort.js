(() => {
  const root = document.querySelector('.arsenal-dashboard');
  const layout = root.querySelector('.dashboard-layout');
  const columns = [...layout.querySelectorAll('.dashboard-column')];
  const items = [
    ['alerts', root.querySelector('.dashboard-alerts'), '警报'],
    ['cycles', root.querySelector('section[aria-labelledby="dashboard-cycle-title"]'), '开放世界周期', true],
    ['live', root.querySelector('section[aria-labelledby="dashboard-live-title"]'), '仲裁'],
    ['fissures', document.getElementById('dashboard-fissures-fold'), '虚空裂缝'],
    ['operations', document.getElementById('dashboard-operations-fold'), '入侵'],
    ['weekly', root.querySelector('section[aria-labelledby="dashboard-weekly-title"]'), '本周任务'],
    ['dispatch', document.getElementById('dashboard-dispatch-fold'), '每日与每周'],
    ['market', root.querySelector('section[aria-labelledby="dashboard-market-title"]'), '商人'],
    ['rotations', root.querySelector('section[aria-labelledby="dashboard-rotation-title"]'), '武器与战甲轮换'],
    ['news', document.getElementById('dashboard-news-section'), '官方公告']
  ];
  const key = 'tenno-dashboard-order-v1';
  let saved = [];
  try { const value = JSON.parse(localStorage.getItem(key)); if (Array.isArray(value)) saved = value; } catch {}
  if (saved.includes('live') && !saved.includes('fissures')) saved.splice(saved.indexOf('live') + 1, 0, 'fissures');
  const rank = new Map(saved.map((id, index) => [id, index]));
  if (rank.has('market') && !rank.has('rotations')) rank.set('rotations', rank.get('market') + 0.5);
  items.sort((a, b) => (rank.get(a[0]) ?? 100) - (rank.get(b[0]) ?? 100));
  const grid = document.createElement('div');
  grid.className = 'dashboard-sort-grid';
  layout.before(grid);
  const announce = document.createElement('div');
  announce.className = 'visually-hidden';
  announce.setAttribute('aria-live', 'polite');
  root.append(announce);
  function save() {
    try { localStorage.setItem(key, JSON.stringify([...grid.children].map(item => item.dataset.dashboardId))); }
    catch { announce.textContent = '浏览器未保存排序'; }
  }
  for (const [id, item, label, wide] of items) {
    const wrapper = document.createElement('div');
    wrapper.className = 'dashboard-sort-item';
    wrapper.dataset.dashboardId = id;
    if (wide) wrapper.classList.add('dashboard-sort-wide');
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'dashboard-sort-handle';
    handle.setAttribute('aria-label', '移动' + label + '，使用方向键调整顺序');
    handle.title = '拖动排序，或使用方向键移动';
    handle.textContent = '⠿';
    wrapper.append(handle, item);
    grid.append(wrapper);
    handle.addEventListener('keydown', event => {
      const direction = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : 0;
      if (!direction) return;
      event.preventDefault();
      const siblings = [...grid.children].filter(element => !element.firstElementChild.nextElementSibling.hidden);
      const other = siblings[siblings.indexOf(wrapper) + direction];
      if (!other) return;
      grid.insertBefore(wrapper, direction < 0 ? other : other.nextSibling);
      handle.focus(); save(); announce.textContent = label + '已移动';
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
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.dashboard-sort-item');
        if (!target || target === wrapper || target.parentElement !== grid) return;
        const rect = target.getBoundingClientRect();
        const after = e.clientY > rect.top + rect.height / 2;
        grid.insertBefore(wrapper, after ? target.nextSibling : target);
      }
      function finish(e) {
        if (e.pointerId !== pointerId) return;
        grid.removeEventListener('pointermove', move);
        grid.removeEventListener('pointerup', finish);
        grid.removeEventListener('pointercancel', finish);
        wrapper.classList.remove('is-sorting');
        if (moving) { save(); announce.textContent = label + '已移动'; }
      }
      grid.addEventListener('pointermove', move);
      grid.addEventListener('pointerup', finish);
      grid.addEventListener('pointercancel', finish);
    });
  }
  columns.forEach(column => column.remove());
  layout.remove();
})();
