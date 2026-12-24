const worldCycles = (() => {
  const {t, isEn, locale, href, term, zoneTime, timeLeft} = globalThis.WFWorldLocale;
  // The same offline anchors drive the landing page and the detailed cycle view.
  const plains = {start:1509371722,length:8998.8748,dayStart:2249.7187,dayEnd:8248.9686};
  const vallis = {start:1542131224,length:1600,dayStart:800,dayEnd:1200};
  const zones = [
    {id:'cetus', title:'希图斯', region:'夜灵平原', rule:plains, active:['白昼','day','#ffe6a5'], inactive:['夜晚','night','#9ce8ff']},
    {id:'venus', title:'福尔图娜', region:'奥布山谷', rule:vallis, active:['温暖','warm','#ffd2a6'], inactive:['寒冷','cold','#b6e6ff']},
    {id:'deimos', title:'殁世幽都', region:'魔胎之境', rule:plains, active:['Fass','fass','#ffb795'], inactive:['Vome','vome','#9ff4e5']}
  ];
  function phaseAt(now, {rule, active, inactive}) {
    const {start,length,dayStart,dayEnd} = rule;
    const pos = ((now-start)%length+length)%length;
    const isActive = pos >= dayStart && pos < dayEnd;
    const remaining = isActive ? dayEnd-pos : pos < dayStart ? dayStart-pos : length-pos+dayStart;
    const [name, art, tint] = isActive ? active : inactive;
    return {name, art, tint, isActive, remaining, duration:isActive ? dayEnd-dayStart : length-dayEnd+dayStart};
  }

  // During night, preload the same artwork that will be used at sunrise.
  const daylight = ['mawfish','grineer-fishing'];
  const artKey = 'tenno-cetus-day-art';
  let choice;
  function artUrl(zone, art, now) {
    const base = '/images/cycles/'+zone.id+'-'+art;
    if (zone.id==='deimos') return base+(art==='fass' ? '-infested.webp' : '-voidrig-v2.webp');
    if (zone.id==='venus') return base+(art==='warm' ? '-mites.webp' : '-coolant.webp');
    if (zone.id==='cetus' && art==='night') return base+'-vomvalyst.webp';
    if (zone.id!=='cetus' || art!=='day') return base+'.jpg';
    const cycle = Math.floor((now-plains.start-plains.dayEnd)/plains.length);
    if (choice?.cycle!==cycle) {
      try { choice=JSON.parse(localStorage.getItem(artKey)); } catch {}
      if (choice?.cycle!==cycle || !daylight.includes(choice.name)) {
        choice={cycle,name:daylight[Math.floor(Math.random()*daylight.length)]};
        try { localStorage.setItem(artKey,JSON.stringify(choice)); } catch {}
      }
    }
    return base+'-'+choice.name+'.webp';
  }

  function earthTime({isActive, remaining, duration}) {
    // Use an idealized equinox with local sunrise at 06:00 and sunset at 18:00.
    const start = isActive ? 6 * 60 : 18 * 60;
    const elapsed = 1 - Math.min(1, Math.max(0, remaining / duration));
    const minute = Math.floor(start + elapsed * 12 * 60) % (24 * 60);
    return [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, '0')).join(':');
  }

  function addEarthTimeHint(card) {
    const hint = document.createElement('span');
    hint.className = 'cycle-earth-time';
    hint.hidden = true;
    card.append(hint);
    let timer, phase;
    function update(next) {
      phase = next;
      if (!hint.hidden) hint.textContent = t("我猜这里是类似地球时间 ","Estimated local time ") + earthTime(phase);
    }
    card.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      timer = setTimeout(() => {
        if (!phase) return;
        hint.hidden = false;
        update(phase);
      }, 3000);
    });
    card.addEventListener('pointerleave', () => {
      clearTimeout(timer);
      hint.hidden = true;
    });
    return update;
  }
  return {zones, phaseAt, artUrl, earthTime, addEarthTimeHint};
})();
