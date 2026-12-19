
/* Shared fixed game terminology for the world dashboard (live news is not translated here). */
globalThis.WFWorldLocale = (() => {
  const isEn = globalThis.WFI18n?.isEn ?? document.documentElement.lang.toLowerCase().startsWith('en');
  const locale = isEn ? 'en-US' : 'zh-CN';
  const t = (zh, en) => isEn ? en : zh;
  const href = path => isEn ? '/en' + (path === '/' ? '/' : path) : path;
  const timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneTime = t('本地时间', 'Local time');
  const dateParts = {month:'2-digit', day:'2-digit'};
  const clockParts = {hour:'2-digit', minute:'2-digit', hourCycle:'h23'};
  const formatter = options => new Intl.DateTimeFormat(locale, {timeZone, ...options});
  const localClock = formatter(clockParts);
  const localDate = formatter(dateParts);
  const localDateTime = formatter({...dateParts, ...clockParts});
  const offsetClock = new Intl.DateTimeFormat('en-US', {timeZone, timeZoneName:'shortOffset'});
  const offsetAt = ms => offsetClock.formatToParts(ms).find(part=>part.type==='timeZoneName')?.value.replace(/^GMT/, 'UTC');
  // Construct each spring guide time in the browser's own civil day (including DST).
  function springDaylight(ms, dayOffset = 0) {
    const day = new Date(ms);
    const timeAt = hour => new Date(day.getFullYear(), day.getMonth(), day.getDate() + dayOffset, hour).getTime();
    return {rise:timeAt(6), set:timeAt(18)};
  }
  const terms = {
    '地球':'Earth','金星':'Venus','水星':'Mercury','火星':'Mars','火卫二':'Deimos','火卫一':'Phobos','木星':'Jupiter','土星':'Saturn','海王星':'Neptune','天王星':'Uranus','冥王星':'Pluto','赛德娜':'Sedna','阋神星':'Eris','虚空':'Void','月球':'Lua','欧罗巴':'Europa','谷神星':'Ceres','赤毒要塞':'Kuva Fortress','扎里曼':'Zariman','扎里曼号':'Zariman','面纱比邻星':'Veil Proxima','面纱比邻星域':'Veil Proxima','阿尔布雷希特的实验室':"Albrecht’s Laboratories",
    '镜像防御':'Mirror Defense','防御':'Defense','生存':'Survival','联结生存':'Conjunction Survival','挖掘':'Excavation','拦截':'Interception','中断':'Disruption','叛逃':'Defection','虚空覆涌':'Void Cascade','虚空洪流':'Void Flood','虚空决战':'Void Armageddon','元素转换':'Alchemy','炼金':'Alchemy','歼灭':'Exterminate','刺杀':'Assassination','移动防御':'Mobile Defense','捕获':'Capture','救援':'Rescue','破坏':'Sabotage','间谍':'Spy','爆发':'Volatile','突击':'Sortie','强袭':'Assault','清巢':'Hive','前哨战':'Skirmish','INFESTED 资源回收':'Infested Salvage','Infested资源回收':'Infested Salvage','资源回收':'Infested Salvage','传承种收割':'Legacyte Harvest',
    '普通':'Normal','钢铁之路':'Steel Path','虚空风暴':'Void Storms',
    '古纪':'Lith','前纪':'Meso','中纪':'Neo','后纪':'Axi','全能':'Omnia','安魂':'Requiem',
    '克隆尼':'Grineer','科普斯':'Corpus','感染者':'Infested','奥罗金':'Corrupted','低语者':'Murmur',
    '希图斯':'Cetus','夜灵平原':'Plains of Eidolon','福尔图娜':'Fortuna','奥布山谷':'Orb Vallis','殁世幽都':'Necralisk','魔胎之境':'Cambion Drift',
    '白昼':'Day','夜晚':'Night','温暖':'Warm','寒冷':'Cold',
    '近战':'Melee','主武器':'Primary','副武器':'Secondary','战甲':'Warframe'
  };
  const term = value => isEn ? terms[value] || value : value;
  const timeLeft = ms => {
    const minutes=Math.max(0,Math.floor(ms/60000)), hours=Math.floor(minutes/60), days=Math.floor(hours/24);
    return isEn ? (days ? days+'d '+hours%24+'h' : hours ? hours+'h '+minutes%60+'m' : minutes ? minutes+'m' : '<1m')
      : (days ? days+' 天 '+hours%24+' 小时' : hours ? hours+' 小时 '+minutes%60+' 分钟' : minutes ? minutes+' 分钟' : '不到1分钟');
  };
  return {isEn, locale, t, href, term, zoneTime, timeZone, formatter, localClock, localDate, localDateTime, offsetAt, springDaylight, timeLeft};
})();
