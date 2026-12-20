import {read, gradesKey} from './preferences.js?v=2';

const {term,t,isEn,localClock,offsetAt,zoneTime} = window.WFWorldLocale;
const byId = id => document.getElementById(id);
const levels = {
  S:['SS','red',12], A:['S','red',11], B:['A','yellow',10],
  C:['B','yellow',9], D:['C','gold',0], Special:['#','gold'], unrated:['?','gold']
};
const teams = {
  FC_GRINEER:['Grineer','克隆尼'], FC_CORPUS:['Corpus','科普斯'],
  FC_INFESTATION:['Infested','感染者'], FC_MITW:['Murmur','低语者'], FC_OROKIN:['Corrupted','奥罗金']
};
const regions = {Moon:'Lua',SolarMapDeimosName:'Deimos',ZarimanRegionName:'Zariman'};
const initials = {
  火卫一:'一',火卫二:'二',中断:'断',叛逃:'逃',虚空洪流:'洪',虚空决战:'决',
  虚空覆涌:'覆',元素转换:'转','INFESTED 资源回收':'资',联结生存:'生',镜像防御:'防'
};
function describe(node, standard, custom) {
  const grade = Object.hasOwn(levels, custom) ? custom : standard;
  const [rank, group] = levels[grade];
  const [english, chinese] = teams[node.faction] ?? [node.factionNameZh,node.factionNameZh];
  const planet = term(node.systemNameZh);
  const mode = term(node.missionNameZh);
  const name = node.nameEn || node.nodeKey;
  const icon = node.systemNameKey?.split('/').at(-1);
  const region = regions[icon] || icon;
  const short = isEn ? [planet,mode].map(text => text.slice(0,2).toUpperCase()).join(' ')
    : [planet,mode].map(text => initials[text] ?? text[0]).join('');
  const rate = levels[standard][2];
  return {
    grade, rank, group, standard, short, name, planet, mode, english, faction:term(chinese),
    adjusted: Object.hasOwn(levels, custom), originalGroup:levels[standard][1],
    mission: node.missionType === 'MT_PURIFY' ? term('Infested资源回收') : mode,
    rate: rate == null ? '' : (rate ? rate + '+' : '<9') + ' VE/min',
    paint(layer) {
      layer.hidden = !(region && teams[node.faction]);
      const asset = path => 'url("/images/arbitration/' + encodeURIComponent(path) + '")';
      layer.style.setProperty('--planet-art', asset(region + '.webp'));
      layer.style.setProperty('--enemy-art', asset(node.faction + '.png'));
    }
  };
}

// Only materialize node descriptions. The sequence is a regular hourly grid.
function calendar(table, directory, ratings) {
  const {seq,stepSec,startTs,nodes} = table;
  if (stepSec !== 3600 || !Number.isFinite(startTs) || !Array.isArray(seq) || seq.length < 2 ||
      !Array.isArray(nodes) || nodes.length !== Object.keys(directory).length ||
      nodes.some(id => !directory[id]) || seq.some(index => !Number.isInteger(index) || !nodes[index])) {
    throw Error(t('仲裁排期与节点不匹配。','Invalid rotation data.'));
  }
  const defaults = nodes.map(id => Object.keys(levels).find(level => ratings[level]?.includes(id)) || 'unrated');
  let catalog;
  return {
    length:seq.length,
    position: () => (Date.now()/1000 - startTs)/stepSec,
    stamp: index => startTs + index*stepSec,
    refresh() {
      const custom = read('grades', {});
      catalog = nodes.map((id,i) => describe(directory[id], defaults[i], custom[id]));
      const counts = Object.entries(levels).map(([level,[label]]) =>
        label + '：' + catalog.filter(n => n.grade === level).length);
      byId('schedule-status').title = t('节点评级数量：','Nodes by rating: ') + counts.join(' · ');
    },
    at(index) {
      const ref = seq[index];
      if (ref == null) return null;
      const nodeKey = nodes[ref], startsAt = this.stamp(index);
      return {...catalog[ref], index, nodeKey, startsAt, id:startsAt + ':' + nodeKey};
    }
  };
}

function card(slot, task) {
  const label = byId(slot + '-task');
  const cover = label.closest('.mission-hero');
  cover.dataset.grade = task.grade.toLowerCase();
  task.paint(cover.querySelector('.mission-art'));
  const heading = document.createElement('strong');
  heading.className = 'task-label live-node-name';
  heading.textContent = task.mission + ' / ' + task.english;
  const where = document.createElement('span');
  where.className = 'live-faction';
  where.textContent = task.planet + ' · ' + task.name;
  label.replaceChildren(heading,where);
  const rating = task.grade === 'Special' ? t('特殊','Special') : task.grade === 'unrated'
    ? t('无分级','Unrated') : task.rank + t(' 级','');
  byId(slot + '-grade').textContent = t('评级 · ','Rating · ') + rating;
}

function run(grid, date) {
  grid.refresh();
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
      if (valid) {
        card('current',current);
        card('next',next);
        const start = byId('next-start');
        start.dateTime = new Date(next.startsAt*1000).toISOString();
        start.textContent = localClock.format(next.startsAt*1000);
        if (shown !== undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          document.querySelector('.live-grid').animate([{opacity:.6},{opacity:1}],320);
      }
      shown = hour;
      rail?.draw();
    }
    rail?.update();
    if (hour < 0 || hour >= grid.length-1) return;
    const left = grid.stamp(hour+1) - Math.floor(+instant/1000);
    byId('current-countdown').textContent = new Date(left*1000).toISOString().slice(left >= 3600 ? 11 : 14,19);
    const bar = byId('current-progress-fill');
    const percent = (position-hour)*100;
    bar.style.width = percent + '%';
    bar.parentElement.setAttribute('aria-valuenow', Math.round(percent));
    bar.parentElement.setAttribute('aria-valuetext', Math.round(percent) + t('%，剩余 ','%, ') + left + t(' 秒',' sec remaining'));
  }
  window.addEventListener('storage', e => {
    if (e.key === gradesKey || e.key === null) { grid.refresh(); shown = undefined; tick(); }
  });
  document.addEventListener('visibilitychange', tick);
  tick();
  setInterval(tick,1000);

  // A failed interactive component must not stop the live cards or clock.
  import('./timeline.js?v=3').then(({mountRail}) => {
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
