const worldCycles = (() => {
  // The same offline anchors drive the landing page and the detailed cycle view.
  const plains = {start:1509371722,length:8998.8748,dayStart:2249.7187,dayEnd:8248.9686};
  const vallis = {start:1542131224,length:1600,dayStart:800,dayEnd:1200};
  const zones = [
    {id:'cetus', title:'希图斯', region:'夜灵平野', rule:plains, active:['白昼','day'], inactive:['夜晚','night']},
    {id:'deimos', title:'火卫二', region:'魔胎之境', rule:plains, active:['Fass','fass'], inactive:['Vome','vome']},
    {id:'venus', title:'金星', region:'奥布山谷', rule:vallis, active:['温暖','warm'], inactive:['寒冷','cold']}
  ];
  function phaseAt(now, {rule, active, inactive}) {
    const {start,length,dayStart,dayEnd} = rule;
    const pos = ((now-start)%length+length)%length;
    const isActive = pos >= dayStart && pos < dayEnd;
    const remaining = isActive ? dayEnd-pos : pos < dayStart ? dayStart-pos : length-pos+dayStart;
    const [name, art] = isActive ? active : inactive;
    return {name, art, remaining, duration:isActive ? dayEnd-dayStart : length-dayEnd+dayStart};
  }
  return {zones, phaseAt};
})();
