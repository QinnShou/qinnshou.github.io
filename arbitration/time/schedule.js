import {calendar,renderCards,renderProgress} from './cards.js?v=2';

const {t,localClock,offsetAt,zoneTime} = window.WFWorldLocale;
const byId = id => document.getElementById(id);

function run(grid, date) {
  let rail;
  let shown;
  function tick() {
    const instant = new Date(), position = grid.position(), hour = Math.floor(position);
    const clock = byId('clock-now');
    clock.dateTime = instant.toISOString();
    clock.textContent = localClock.format(instant) + ' · ' + zoneTime + ' (' + offsetAt(+instant) + ')';
    if (shown !== hour) {
      const current = grid.at(hour), next = grid.at(hour+1);
      const valid = current && next;
      byId('schedule-status').textContent = valid ? t('资料已载入 · ','Schedule snapshot · ') + date
        : t('当前时间超出排程数据范围','The current time is outside the schedule range');
      document.querySelector('.status-lamp').classList.toggle('is-stale', !valid);
      renderCards(current,next);
      if (valid && shown !== undefined && !(globalThis.TennoMotion||matchMedia('(prefers-reduced-motion: reduce)')).matches)
        document.querySelector('.live-grid').animate([{opacity:.6},{opacity:1}],320);
      shown = hour;
      rail?.draw();
    }
    rail?.update();
    renderProgress(grid,position);
  }
  document.addEventListener('visibilitychange', tick);
  tick();
  setInterval(tick,1000);

  // A failed interactive component must not stop the live cards or clock.
  import('./timeline.js?v=7').then(({mountRail}) => {
    rail = mountRail(grid);
    rail.draw();
  }).catch(error => {
    console.error(error);
    rail = null;
    byId('timeline-loading').hidden = true;
    byId('schedule-error-message').textContent = t('时间轴未能载入，请重试。','Timeline unavailable. Please retry.');
    byId('schedule-error').hidden = false;
    retry.onclick = () => location.reload();
  });
}

const retry = byId('schedule-retry');
async function start() {
  retry.disabled = true;
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(),15000);
  try {
    const files = ['arbys.schedule.v2','arbys.nodes.zh','tierlist.default','source-meta'];
    const [table,directory,ratings,source] = await Promise.all(files.map(async file => {
      const response = await fetch(new URL('./data/' + file + '.json', import.meta.url), {signal:controller.signal});
      if (!response.ok) throw Error(file);
      return response.json();
    }));
    byId('schedule-error').hidden = true;
    document.querySelector('.status-lamp').classList.remove('is-error');
    run(calendar(table,directory.nodes,ratings.tierBuckets),source.capturedAt);
  } catch (error) {
    console.error(error);
    byId('schedule-status').textContent = t('时间表载入失败','Schedule unavailable');
    byId('schedule-error-message').textContent = t('无法读取仲裁排期，请重试。','Could not load the schedule. Please retry.');
    byId('schedule-error').hidden = false;
    document.querySelector('.status-lamp').classList.add('is-error');
  } finally {
    clearTimeout(deadline);
    retry.disabled = false;
  }
}
retry.onclick = start;
start();
