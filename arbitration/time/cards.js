import {nodeRates, rateText} from './ve.js?v=1';

const {term,t,isEn,localClock} = window.WFWorldLocale;
const byId = id => document.getElementById(id);
const teams = {
  FC_GRINEER:['Grineer','克隆尼'], FC_CORPUS:['Corpus','科普斯'],
  FC_INFESTATION:['Infested','感染者'], FC_MITW:['Murmur','低语者'], FC_OROKIN:['Corrupted','奥罗金']
};
const regions = {Moon:'Lua',SolarMapDeimosName:'Deimos',ZarimanRegionName:'Zariman'};
// Only the timeline tiles use compact labels. Details retain the full names.
const places = {
  金星:['金星','Ven'], 火卫一:['火一','Phob'], 土星:['土星','Sat'], 赛德娜:['赛德','Sed'],
  天王星:['天王','Ura'], 阋神星:['阋神','Eris'], 地球:['地球','Ear'], 海王星:['海王','Nep'],
  谷神星:['谷神','Cer'], 冥王星:['冥王','Plu'], 木星:['木星','Jup'], 欧罗巴:['欧罗','Eur'],
  火星:['火星','Mars'], 水星:['水星','Merc'], 扎里曼号:['扎里','Zar'], 月球:['月球','Lua'],
  虚空:['虚空','Void'], 火卫二:['火二','Deim']
};
const missions = {
  防御:['防御','Def'], 生存:['生存','Surv'], 叛逃:['叛逃','Dfct'], 中断:['中断','Disr'],
  挖掘:['挖掘','Exc'], 拦截:['拦截','Int'], 'INFESTED 资源回收':['回收','Salv'],
  虚空洪流:['洪流','Fld'], 虚空覆涌:['覆涌','Casc'], 虚空决战:['决战','Arm'],
  联结生存:['联结','CSur'], 镜像防御:['镜防','MDef'], 元素转换:['炼金','Alch']
};
function tileLabel(labels, key, full) {
  return labels[key]?.[isEn ? 1 : 0] ?? full.slice(0,isEn ? 4 : 2);
}
function describe(node, rate) {
  const [english, chinese] = teams[node.faction] ?? [node.factionNameZh,node.factionNameZh];
  const planet = term(node.systemNameZh);
  const mode = term(node.missionNameZh);
  const name = node.nameEn || node.nodeKey;
  const icon = node.systemNameKey?.split('/').at(-1);
  const region = regions[icon] || icon;
  return {
    rate, name, planet, mode, english, faction:term(chinese),
    tilePlace: tileLabel(places,node.systemNameZh,planet),
    tileMission: tileLabel(missions,node.missionNameZh,mode),
    mission: node.missionType === 'MT_PURIFY' ? term('Infested资源回收') : mode,
    paint(layer) {
      layer.hidden = !(region && teams[node.faction]);
      const asset = path => 'url("/images/arbitration/' + encodeURIComponent(path) + '")';
      layer.style.setProperty('--planet-art', asset(region + '.webp'));
      layer.style.setProperty('--enemy-art', asset(node.faction + '.png'));
    }
  };
}

// Only materialize node descriptions. The sequence is a regular hourly grid.
export function calendar(table, directory, ratings) {
  const {seq,stepSec,startTs,nodes} = table;
  if (stepSec !== 3600 || !Number.isFinite(startTs) || !Array.isArray(seq) || seq.length < 2 ||
      !Array.isArray(nodes) || nodes.length !== Object.keys(directory).length ||
      nodes.some(id => !directory[id]) || seq.some(index => !Number.isInteger(index) || !nodes[index])) {
    throw Error(t('仲裁排期与节点不匹配。','Invalid rotation data.'));
  }
  const byNode = nodeRates(ratings);
  const catalog = nodes.map(id => describe(directory[id],byNode.get(id) ?? 'unknown'));
  return {
    length:seq.length,
    position: () => (Date.now()/1000 - startTs)/stepSec,
    stamp: index => startTs + index*stepSec,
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
  cover.dataset.ve = task.rate;
  task.paint(cover.querySelector('.mission-art'));
  const heading = document.createElement('strong');
  heading.className = 'task-label live-node-name';
  heading.textContent = task.mission + ' / ' + task.english;
  const where = document.createElement('span');
  where.className = 'live-faction';
  where.textContent = task.planet + ' · ' + task.name;
  label.replaceChildren(heading,where);
  const rate = byId(slot + '-rate');
  rate.textContent = rateText(task.rate,t);
}

export function renderCards(current,next) {
  for (const [slot,task] of [['current',current],['next',next]]) {
    if (task) card(slot,task);
    else {
      const heading = byId(slot+'-task');
      heading.textContent = t('当前时段暂无排期','No mission scheduled');
      const cover = heading.closest('.mission-hero');
      delete cover.dataset.ve;
      cover.querySelector('.mission-art').hidden = true;
      byId(slot+'-rate').textContent = '';
    }
  }
  const start = byId('next-start');
  if (next) {
    start.dateTime = new Date(next.startsAt*1000).toISOString();
    start.textContent = localClock.format(next.startsAt*1000);
  } else {
    start.removeAttribute('datetime');
    start.textContent = '--:--';
  }
}

export function renderProgress(grid,position) {
  const hour = Math.floor(position);
  if (hour < 0 || hour >= grid.length) {
    byId('current-countdown').textContent = '--:--';
    byId('current-progress-fill').parentElement.hidden = true;
    return;
  }
  byId('current-progress-fill').parentElement.hidden = false;
  const left = Math.ceil((hour+1-position)*3600);
  byId('current-countdown').textContent = new Date(left*1000).toISOString().slice(left >= 3600 ? 11 : 14,19);
  const bar = byId('current-progress-fill');
  const percent = (position-hour)*100;
  bar.style.width = percent + '%';
  bar.parentElement.setAttribute('aria-valuenow', Math.round(percent));
  bar.parentElement.setAttribute('aria-valuetext', Math.round(percent) + t('%，剩余 ','%, ') + left + t(' 秒',' sec remaining'));
}
