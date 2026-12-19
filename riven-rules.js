(function(scope){
 const t=(zh,en)=>scope.WFI18n?.isEn?en:zh;
 const englishLabels=Object.freeze({
 "伤害": "Damage",
 "近战伤害": "Melee Damage",
 "穿刺伤害": "Puncture",
 "冲击伤害": "Impact",
 "切割伤害": "Slash",
 "暴击几率": "Critical Chance",
 "暴击伤害": "Critical Damage",
 "电击伤害": "Electricity",
 "火焰伤害": "Heat",
 "冰冻伤害": "Cold",
 "毒素伤害": "Toxin",
 "异常状态持续时间": "Status Duration",
 "射速 / 攻击速度": "Fire Rate / Attack Speed",
 "触发几率": "Status Chance",
 "弹药最大值": "Ammo Maximum",
 "弹匣容量": "Magazine Capacity",
 "多重射击": "Multishot",
 "投射物速度": "Projectile Speed",
 "穿透": "Punch Through",
 "武器后坐力": "Weapon Recoil",
 "装填速度": "Reload Speed",
 "变焦": "Zoom",
 "连击持续时间": "Combo Duration",
 "滑行攻击暴击几率": "Slide Attack Critical Chance",
 "攻击范围": "Range",
 "处决伤害": "Finisher Damage",
 "重击效率": "Heavy Attack Efficiency",
 "初始连击": "Initial Combo",
 "连击获取几率": "Chance to Gain Combo Count",
 "额外连击几率": "Additional Combo Count Chance",
 "毒气伤害": "Gas",
 "腐蚀伤害": "Corrosive",
 "病毒伤害": "Viral",
 "辐射伤害": "Radiation",
 "爆炸伤害": "Blast",
 "磁力伤害": "Magnetic",
 "弱点伤害": "Weak Point Damage",
 "弱点暴击几率": "Weak Point Critical Chance",
 "弹药效率": "Ammo Efficiency",
 "收起时装填弹匣": "Magazine Reload per Second While Holstered",
 "异常状态伤害": "Status Damage",
 "重击伤害": "Heavy Attack Damage",
 "重击蓄力速度": "Heavy Attack Wind Up Speed",
 "格挡角度": "Parry Angle",
 "震地伤害": "Slam Attack Damage",
 "空战枪械": "Archgun",
 "手枪": "Pistol",
 "步枪": "Rifle",
 "霰弹枪": "Shotgun",
 "近战": "Melee",
 "普通": "Standard",
 "集团": "Syndicate",
 "留空（两正）": "Leave Empty (Two Positives)",
 "任意": "Any",
 "阵营伤害": "Faction Damage"
});
 function englishLabel(label,family=''){
  if(label==='射速 / 攻击速度'&&family)return /Melee/.test(family)?'Attack Speed':'Fire Rate';
  const faction=/^对 (.+) 伤害$/.exec(label);
  return faction?'Damage to '+faction[1]:englishLabels[label]??label;
 }
 function displayLabel(label,family){return t(label,englishLabel(label,family));}
 function round(value,trait){const step=trait.roundStep;if(!step)return value;const scaled=value/step;const n=trait.rounding==='RM_FLOOR'?Math.floor(scaled+1e-8):Math.sign(scaled)*Math.floor(Math.abs(scaled)+.5+1e-8);return Number((n*step).toFixed(Math.max(0,-Math.round(Math.log10(step)))));}
 const layouts=[{id:'2+',positive:.99,negative:0},{id:'3+',positive:.75,negative:0},{id:'2+1-',positive:1.2375,negative:-.495},{id:'3+1-',positive:.9375,negative:-.75}];
 function range(trait,layout,negative=false){
  if(!Number.isFinite(trait.base))return null;
  const weight=negative?layout.negative:layout.positive;
  if(!(negative?trait.negative:trait.positive)||!weight)return null;
  const center=trait.base*1.2*weight;
  return [round(center*.9,trait),round(center*1.1,trait)].sort((a,b)=>a-b);
 }
 function isFactionDamage(label){return /^对 .+ 伤害$/.test(label);}
 function formatNumber(value){return (value>0?'+':'')+value.toLocaleString((scope.WFI18n?.locale||'zh-CN'),{minimumFractionDigits:1,maximumFractionDigits:1});}
 function formatUnit(unit){
  return t(unit,unit==='米'?' m':unit==='秒'?' s':unit);
 }
 function formatValue(value,trait){
  if(value===null)return t('基数待核实','Base value unverified');
  return isFactionDamage(trait.label)?'x'+(1+value/100).toFixed(2):formatNumber(value)+formatUnit(trait.unit);
 }
 function formatRange(values,trait){
  if(!values)return '—';
  if(isFactionDamage(trait.label))return values.map(value=>formatValue(value,trait)).join(t(' ～ ',' – '));
  return values.map(formatNumber).join(t(' ～ ',' – '))+formatUnit(trait.unit);
 }
 const recipes=[
 ['all','毒素伤害','火焰伤害','毒气伤害'],['all','毒素伤害','电击伤害','腐蚀伤害'],['all','毒素伤害','冰冻伤害','病毒伤害'],['all','火焰伤害','电击伤害','辐射伤害'],['all','火焰伤害','冰冻伤害','爆炸伤害'],['all','电击伤害','冰冻伤害','磁力伤害'],
 ['all','对 Corpus 伤害','对 Grineer 伤害','对 Orokin 伤害'],['all','对 Corpus 伤害','对 Infested 伤害','对 Techrot 伤害'],['all','对 Infested 伤害','对 Grineer 伤害','对 Scaldra 伤害'],
 ['ranged','伤害','变焦','弱点伤害'],['ranged','伤害','多重射击','弱点伤害'],['ranged','暴击几率','变焦','弱点暴击几率'],['ranged','暴击几率','多重射击','弱点暴击几率'],['ranged','弹匣容量','装填速度','弹药效率'],['ranged','武器后坐力','弹药最大值','弹药效率'],['ranged','弹药最大值','装填速度','收起时装填弹匣'],['ranged','弹药最大值','弹匣容量','收起时装填弹匣'],['ranged','伤害','触发几率','异常状态伤害'],
 ['melee','重击效率','额外连击几率','重击伤害'],['melee','重击效率','连击持续时间','重击蓄力速度'],['melee','射速 / 攻击速度','攻击范围','格挡角度'],['melee','近战伤害','射速 / 攻击速度','震地伤害'],['melee','近战伤害','触发几率','异常状态伤害']];
 function forFamily(family){return recipes.filter(r=>r[0]==='all'||r[0]===(/Melee/.test(family)?'melee':'ranged'));}
 function availability(trait,weapon,negative=false){
  const eligibility=weapon.eligibility?.[trait.researchId];
  if(eligibility){const state=eligibility[negative?'negative':'positive'];return state==='unresolved'?null:state==='allowed';}
  const restrictions=negative?trait.negativeRestrictions:trait.positiveRestrictions;
  if(weapon.sentinel&&restrictions.includes('NotSentinel'))return false;
  const type={WeaponImpactDamageMod:'impact',WeaponArmorPiercingDamageMod:'puncture',WeaponSlashDamageMod:'slash'}[trait.id];
  if(type&&restrictions.includes('DamageTypes')&&!weapon.damageTypes.includes(type))return false;
  return true;
 }

 // Base magnitudes independently transcribed from arbi.guide/rivens/catalog.mjs,
 // baseline 2026-10-07, retrieved 2026-10-26. Faction bonuses use percent here.
 const spliceBases={'毒气伤害':90,'腐蚀伤害':90,'病毒伤害':90,'辐射伤害':90,'爆炸伤害':90,'磁力伤害':90,'对 Orokin 伤害':45,'对 Techrot 伤害':45,'对 Scaldra 伤害':45,'弱点伤害':225,'弱点暴击几率':247.5,'弹药效率':45,'收起时装填弹匣':90,'异常状态伤害':90,'重击伤害':119.7,'重击蓄力速度':119.7,'格挡角度':81,'震地伤害':119.7};
 function spliceTrait(label,family){const base=label==='收起时装填弹匣'&&/Archgun/.test(family)?null:spliceBases[label];return {label,base,unit:label==='格挡角度'?'':'%',roundStep:isFactionDamage(label)?1:.1,rounding:'RM_ROUND',positive:true,negative:false};}
 function valueAt(trait,layout,quality,negative=false){if(!Number.isFinite(trait.base)||!Number.isFinite(quality)||quality<0||quality>100)return null;return round(trait.base*1.2*(negative?layout.negative:layout.positive)*(.9+.002*quality),trait);}
 function linkQualities(a,b,source,target){
  if(![a,b,target].every(v=>Number.isFinite(v)&&v>=0&&v<=100))throw Error(t('品质必须在 0–100 之间','Quality must be between 0 and 100'));
  if(source==='a')a=target;else if(source==='b')b=target;
  else if(source==='result'){const strongest=a>=b?'a':'b';a=Math.min(a,target);b=Math.min(b,target);if(strongest==='a')a=target;else b=target;}
  return {a,b,result:Math.max(a,b)};
 }
 const api={englishLabel,displayLabel,round,layouts,range,formatValue,formatRange,recipes,forFamily,availability,spliceTrait,valueAt,linkQualities};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.RivenRules=api;
})(globalThis);
