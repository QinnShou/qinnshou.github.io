import {bookings, identity, key, toggle} from './preferences.js?v=2';

const {t,isEn,localClock,formatter,springDaylight} = window.WFWorldLocale;
const date = formatter({year:'numeric',month:isEn?'2-digit':'numeric',day:isEn?'2-digit':'numeric',weekday:isEn?'long':'short'});
const ranks = {red:'S', yellow:'A', gold:'B'};
const cell = 48;
const part = name => document.getElementById('timeline-' + name);
const clock = seconds => localClock.format(seconds * 1000);
const locationOf = item => [item.planet,item.mode,item.name].join(' · ');
function element(tag, css, text) {
  const node = document.createElement(tag);
  node.className = css;
  if (text) node.textContent = text;
  return node;
}
function range(seconds) {
  const day = moment => {
    const value = new Date(moment*1000);
    if (isEn) return date.format(value);
    return value.getFullYear()+'年'+(value.getMonth()+1)+'月'+value.getDate()+'日 周'+'日一二三四五六'[value.getDay()];
  };
  const same = day(seconds) === day(seconds+3600);
  return day(seconds) + (same?' · ':' ') + clock(seconds) + '—' +
    (same?'':day(seconds+3600)+' ') + clock(seconds+3600);
}

function details(item) {
  const panel = part('inspector'), art = part('inspector-art'), content = part('inspector-content');
  content.replaceChildren();
  if (!item) {
    art.hidden = true;
    content.textContent = t('当前时间超出排程数据范围','The current time is outside the schedule range');
    return;
  }
  panel.className = 'timeline-inspector timeline-rarity-' + item.group;
  panel.ariaLabel = t('任务详情：','Mission details: ') + locationOf(item);
  item.paint(art);
  function field(label, value, note) {
    const block = element('div','timeline-detail-block');
    block.append(element('span','timeline-detail-label',label),value);
    if (note) block.append(typeof note === 'string' ? element('small','timeline-task-meta',note) : note);
    content.append(block);
  }
  const info = element('div','timeline-task-meta-group');
  info.append(element('small','timeline-task-meta',t('派系 · ','Faction · ') + item.faction),
    element('small','timeline-task-time',range(item.startsAt)));
  field(t('任务 · ','Mission · ') + item.short,element('strong','timeline-task-name',locationOf(item)),info);
  field(t('当前评级','Current rating'),
    element('div','timeline-grade-line',ranks[item.group] + (item.adjusted?t(' · 手动调整',' · Custom'):'')),
    item.adjusted ? t('默认评级：','Default rating: ') + ranks[item.originalGroup] : '');
  const special = item.standard === 'Special';
  const none = special ? t('打法特殊','Special strategy') : t('暂无生息效率的参考值','No Vitus Essence rate reported');
  const note = special ? t('效率取决于具体打法','Efficiency depends on strategy') : t('暂无节点数据','No node data');
  field(t('平均生息效率参考','Average Vitus Essence rate'),
    element('strong','timeline-task-name timeline-efficiency-value',item.rate || none),item.rate ? '' : note);
}

// Build the daylight band in local civil time, even on 23- and 25-hour days.
function ruler(origin, count) {
  const scale = part('scale');
  const colors = ['#6d00d9','#a53186','#ff8000','#ffffbf'];
  const stops = [];
  for (let day = -1; day <= 1+Math.ceil(count/24); day++) {
    const {rise,set} = springDaylight(origin*1000,day);
    [-4,-1.5,0,1.25].forEach((hours,i) => {
      for (const time of [rise/3600000+hours,set/3600000-hours])
        stops.push({x:time-origin/3600, color:colors[i]});
    });
  }
  stops.sort((a,b) => a.x-b.x);
  scale.style.backgroundImage = 'linear-gradient(90deg in srgb,' + stops.map(s => s.color+' '+(s.x*cell)+'px').join(',') + ')';
  function ink(x) {
    const end = stops.findIndex(s => s.x >= x);
    const a = stops[end-1], b = stops[end];
    const p = (x-a.x)/(b.x-a.x);
    let luminance = 0;
    for (const [i,weight] of [.2126,.7152,.0722].entries()) {
      const channel = stop => parseInt(stop.color.slice(1+2*i,3+2*i),16)/255;
      const v = channel(a)*(1-p) + channel(b)*p;
      luminance += weight * (v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
    }
    return luminance > .179 ? 'black':'white';
  }
  scale.replaceChildren();
  for (let i=0;i<=count;i++) {
    const tick = element('span','timeline-scale-label',clock(origin+3600*i));
    tick.style.left = cell*i+'px';
    tick.style.color = ink(i === 0 ? .3 : i === count ? i - .3 : i);
    scale.append(tick);
  }
}

export function mountRail(grid) {
  const stage = part('stage'), lane = part('lane'), back = part('now');
  const announce = text => { part('announcer').textContent = text; };
  let anchor = null, preview = null, drag, suppress = false;
  const track = part('track');
  const buffer = 12;
  let first = 0, columns = 0, count = 0, pin = 0, frame = 0;
  const clamp = value => Math.max(0,Math.min(grid.length-1/3600,value));
  const position = () => anchor ?? grid.position();
  const selected = () => preview ?? Math.floor(position());
  const buttons = new Map();
  function update() {
    if (!columns) return;
    const actual = grid.position();
    const cursor = anchor === null ? actual - first : pin;
    const offset = anchor === null ? 0 : (first - anchor + cursor) * cell;
    track.style.transform = 'translate3d(' + offset + 'px,0,0)';
    part('inspection-marker').style.left = cursor * cell + 'px';
    const mark = part('actual-marker');
    const live = actual - first + offset / cell;
    mark.hidden = anchor === null || live < 0 || live > columns;
    mark.style.left = live * cell + 'px';
  }
  function show(index) {
    preview = index;
    const target = selected();
    details(grid.at(target));
    const tab = buttons.get(target) ?? buttons.get(Math.floor(position())) ?? buttons.values().next().value;
    for (const [i,button] of buttons) {
      button.tabIndex = button === tab ? 0 : -1;
      button.classList.toggle('is-previewed', i === preview);
    }
  }
  function sync() {
    const ids = new Set(bookings().flatMap(item => [identity(item),item?.id]));
    for (const [index,button] of buttons) {
      const item = grid.at(index), active = ids.has(item.id);
      button.classList.toggle('is-subscribed',active);
      button.setAttribute('aria-pressed',String(active));
      button.title = locationOf(item)+' · '+clock(item.startsAt)+(active?t(' · 已订阅',' · Subscribed'):'');
      const hint = active ? t('已订阅，按 Enter 或空格取消订阅','Subscribed, press Enter or Space to cancel')
        : index <= grid.position() ? t('任务已开始','Mission started') : t('按 Enter 或空格订阅','Press Enter or Space to subscribe');
      button.ariaLabel = [locationOf(item),range(item.startsAt),ranks[item.group],hint].join(', ');
    }
  }
  function draw() {
    if (!stage.clientWidth) { columns = 0; return; }
    const focused = document.activeElement.closest('.timeline-event');
    columns = Math.max(1,Math.floor(stage.clientWidth/cell));
    const extra = anchor === null ? 0 : buffer;
    // Keep enough hours on both sides to pan without rebuilding on every frame.
    first = Math.floor(position())-1-extra;
    count = columns+2*extra;
    back.hidden = anchor === null;
    track.style.width = cell*count+'px';
    part('loading').hidden = true;
    ruler(grid.stamp(first),count);
    const current = Math.floor(grid.position());
    buttons.clear();
    lane.replaceChildren();
    for (let index=first;index<first+count;index++) {
      const item = grid.at(index);
      if (!item) continue;
      const block = element('button','timeline-event timeline-rarity-'+item.group);
      block.style.left = (index-first)*cell+'px';
      block.classList.toggle('is-current',index === current);
      lane.append(block);
      block.dataset.eventKey = item.id;
      block.dataset.index = index;
      block.type = 'button';
      block.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight a d Enter Space');
      block.classList.toggle('is-past',index<current);
      block.append(element('span','timeline-event-label',item.short));
      buttons.set(index,block);
    }
    sync();
    update();
    show(buttons.has(preview)?preview:null);
    if (focused) (buttons.get(selected()) ?? stage).focus({preventScroll:true});
  }
  function move(value, highlight = null) {
    anchor = value == null ? null : clamp(value);
    if (anchor !== null) pin = 1 + anchor - Math.floor(anchor);
    preview = highlight;
    draw();
  }
  function subscribe(index) {
    const item = grid.at(index);
    if (!item) return announce(t('此时间位置没有可订阅的任务。','No mission to subscribe to at this time.'));
    show(index);
    const {id,nodeKey,startsAt,mission,planet,name,english,rank} = item;
    const taskLabel = [mission,planet,name].join(' · ')+' （'+english+'）';
    const entry = {id,nodeKey,startsAt,taskLabel,missionName:mission,systemName:planet,nodeName:name,
      factionName:english,recommendationLabel:rank,reminderEnabled:true};
    const result = toggle(entry,Date.now()/1000);
    if (result === 'started') return announce(t('该任务已经开始，无法再订阅开场提醒。','This mission has started. No new reminders can be set.'));
    if (result === 'failed') return announce(t('无法保存订阅，请检查浏览器的站点存储设置。','Check site storage settings to save reminders.'));
    const added = result === 'added';
    window.dispatchEvent(new CustomEvent('damer:booking', {detail:{entry,added}}));
    sync();
    announce(added ? t('已订阅 ','Reminder set for ')+taskLabel+t('；提醒仅保存在本机浏览器。','. Stored only in this browser.')
      : t('已取消订阅 ','Reminder canceled for ')+taskLabel+t('。','.'));
  }
  back.onclick = () => { move(null); stage.focus({preventScroll:true}); };
  const targetOf = event => event.target.closest('.timeline-event');
  stage.onclick = event => {
    if (suppress && event.detail) return;
    const button = targetOf(event);
    if (button) subscribe(+button.dataset.index);
    else show(null);
  };
  function hover(event) {
    const button = targetOf(event);
    if (button && event.pointerType !== 'touch' && !drag && +button.dataset.index !== preview) show(+button.dataset.index);
  }
  stage.onpointerover = event => { if (!suppress) hover(event); };
  stage.onpointerout = event => {
    if (event.pointerType !== 'touch' && !event.relatedTarget?.closest?.('.timeline-event, .timeline-inspector') &&
        !stage.querySelector(':focus-visible') && preview !== null) show(null);
  };
  part('inspector').onpointerleave = () => { if (!stage.matches(':focus-within')) show(null); };
  stage.addEventListener('focusin', event => {
    const button = targetOf(event);
    if (button?.matches(':focus-visible')) show(+button.dataset.index);
  });
  stage.addEventListener('focusout', () => queueMicrotask(() => {
    if (!stage.matches(':focus-within,:hover')) show(null);
  }));
  function pan() {
    frame = 0;
    if (!drag) return;
    const before = selected();
    const start = anchor === null;
    anchor = clamp(drag.origin + (drag.x - drag.latest)/cell);
    const left = anchor - pin;
    if (start || left < first+1 || left+columns > first+count-1) {
      preview = null;
      draw();
      return;
    }
    update();
    if (preview !== null || before !== Math.floor(anchor)) show(null);
  }
  stage.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppress = false;
    drag = {id:event.pointerId, x:event.clientX,y:event.clientY, origin:position()};
  };
  stage.onpointermove = event => {
    if (!drag) {
      if (suppress && (event.movementX || event.movementY)) {
        suppress = false;
        hover(event);
      }
      return;
    }
    if (drag?.id !== event.pointerId) return;
    if (!suppress) {
      const distance = Math.abs(drag.x-event.clientX);
      if (distance < 4 || distance <= Math.abs(drag.y-event.clientY)) return;
      suppress = true;
      if (anchor === null) pin = 1 + drag.origin - Math.floor(drag.origin);
      stage.setPointerCapture(drag.id);
      stage.classList.add('is-dragging');
      stage.focus({preventScroll:true});
    }
    drag.latest = event.clientX;
    if (!frame) frame = requestAnimationFrame(pan);
  };
  function end(event) {
    if (event.pointerId !== drag?.id) return;
    if (frame) cancelAnimationFrame(frame);
    if (suppress) {
      if (event.type === 'pointerup') drag.latest = event.clientX;
      pan();
    }
    drag = null;
    stage.classList.remove('is-dragging');
  }
  window.addEventListener('pointerup',end);
  window.addEventListener('pointercancel',end);
  stage.onlostpointercapture = end;

  stage.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const button = targetOf(event), code = event.key.toLowerCase();
    const horizontal = {arrowleft:-1,a:-1,arrowright:1,d:1}[code];
    const direction = horizontal || {arrowup:-1,arrowdown:1}[code];
    if (code === 'home') { move(null); stage.focus({preventScroll:true}); }
    else if (code === 'escape') { stage.focus(); show(null); }
    else if (horizontal && !button) move(position()+horizontal/4);
    else if (direction) {
      const index = (button ? +button.dataset.index : selected()) + direction;
      if (index<0 || index>=grid.length) announce(t('已到排程边界。','Schedule boundary reached.'));
      else {
        move(index+.5,index);
        if (button) buttons.get(index)?.focus({preventScroll:true});
        announce(t('任务预览：','Mission preview: ')+locationOf(grid.at(index)));
      }
    } else if (!button && (code === 'enter' || code === ' ')) subscribe(Math.floor(position()));
    else return;
    event.preventDefault();
  };
  window.addEventListener('storage', e => {
    if (!e.key || e.key === key('bookings')) sync();
  });
  new ResizeObserver(() => { if (Math.floor(stage.clientWidth/cell) !== columns) draw(); }).observe(stage);
  return {draw,update};
}
