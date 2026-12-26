(function(scope){
 const R=typeof module!=='undefined'&&module.exports?require('./riven-rules.js'):scope.RivenRules;
 const en=()=>!!scope.WFI18n?.isEn,tr=(zh,text)=>en()?text:zh;
 const variantNames={normal:'普通',prime:'Prime',prisma:'Prisma',wraith:'Wraith',vandal:'Vandal',kuva:'Kuva',tenet:'Tenet',coda:'Coda',dex:'Dex',mk1:'MK1',mara:'Mara',syndicate:'集团'};
 function variant(name){for(const key of ['prime','prisma','wraith','vandal','kuva','tenet','coda','dex','mk1','mara'])if(new RegExp('(?:^|[ -])'+key+'(?:$|[ -])','i').test(name))return key;return /\b(Synoid|Sancti|Rakta|Vaykor|Telos|Secura)\b/i.test(name)?'syndicate':'normal';}
 function matchOcrWeapon(title,weapons){
  const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[\s·]/g,'');
  const lines=[...title,title.join(' ')].map(normalize);
  const names=weapons.flatMap(weapon=>[weapon.zh,weapon.name].map(name=>({weapon,name:normalize(name)})));
  const exact=names.filter(({name})=>name&&lines.some(line=>line.startsWith(name))).sort((a,b)=>b.name.length-a.name.length);
  if(exact.length){
   const matches=exact.filter(item=>item.name.length===exact[0].name.length);
   return new Set(matches.map(item=>item.weapon.id)).size===1?{weapon:matches[0].weapon,approximate:false}:null;
  }
  const candidates=weapons.filter(weapon=>{
   const name=normalize(weapon.zh), chars=Array.from(name);
   return /^[\p{Script=Han}]{4,}$/u.test(name)&&lines.some(line=>{
    const visible=Array.from(line.match(/^\p{Script=Han}+/u)?.[0]||'');
    if(visible.length===chars.length)return visible.filter((char,index)=>char!==chars[index]).length===1;
    if(visible.length===chars.length-1)return chars.some((_,index)=>chars.filter((_,i)=>i!==index).join('')===visible.join(''));
    return false;
   });
  });
  return candidates.length===1?{weapon:candidates[0],approximate:true}:null;
 }
 function ocrWeaponCandidates(title,weapons){
  const fragments=title.map(line=>line.normalize('NFKC').match(/^\s*([\p{Script=Han}·]{2,})/u)?.[1]?.replace(/·/g,'')).filter(Boolean);
  if(!fragments.length)return [];
  const fragment=fragments.reduce((a,b)=>b.length>a.length?b:a);
  // Known visual/localization variants: confirm candidates, not short-name guesses.
  const alias={'冰淞':'冰凇','冰松':'冰凇'}[fragment];
  if(alias)return weapons.filter(weapon=>weapon.zh===alias||weapon.zh===alias+' Prime');
  return weapons.filter(weapon=>{
   const name=weapon.zh.replace(/[\s·]/g,'');
   if(name.includes(fragment))return true;
   if(fragment.length>=3&&name.length===fragment.length+1&&Array.from(name).some((_,index)=>Array.from(name).filter((_,i)=>i!==index).join('')===fragment))return true;
   if(fragment.length<4||name.length!==fragment.length)return false;
   return Array.from(name).filter((char,index)=>char!==Array.from(fragment)[index]).length===1;
  });
 }
 // Affixes from the bundled WFSim Riven stat tables.
 const affixes={
 "splice:弹药效率": [
  "parci",
  "pia"
 ],
 "WeaponAmmoMaxMod": [
  "ampi",
  "bin"
 ],
 "splice:爆炸伤害": [
  "fraga",
  "tus"
 ],
 "WeaponFreezeDamageMod": [
  "geli",
  "do"
 ],
 "splice:腐蚀伤害": [
  "cori",
  "or"
 ],
 "WeaponCritChanceMod": [
  "crita",
  "cron"
 ],
 "WeaponCritDamageMod": [
  "acri",
  "tis"
 ],
 "WeaponDamageAmountMod": [
  "visi",
  "ata"
 ],
 "WeaponFactionDamageCorpus": [
  "manti",
  "tron"
 ],
 "WeaponFactionDamageGrineer": [
  "argi",
  "con"
 ],
 "WeaponFactionDamageInfested": [
  "pura",
  "ada"
 ],
 "splice:对 Orokin 伤害": [
  "effi",
  "tas"
 ],
 "splice:对 Scaldra 伤害": [
  "exsi",
  "llo"
 ],
 "splice:对 Techrot 伤害": [
  "muti",
  "gia"
 ],
 "WeaponElectricityDamageMod": [
  "vexi",
  "tio"
 ],
 "WeaponFireRateMod": [
  "croni",
  "dra"
 ],
 "splice:毒气伤害": [
  "cali",
  "fel"
 ],
 "WeaponFireDamageMod": [
  "igni",
  "pha"
 ],
 "WeaponImpactDamageMod": [
  "magna",
  "ton"
 ],
 "WeaponClipMaxMod": [
  "arma",
  "tin"
 ],
 "splice:磁力伤害": [
  "magni",
  "bra"
 ],
 "WeaponFireIterationsMod": [
  "sati",
  "can"
 ],
 "WeaponPunctureDepthMod": [
  "lexi",
  "nok"
 ],
 "WeaponArmorPiercingDamageMod": [
  "insi",
  "cak"
 ],
 "splice:辐射伤害": [
  "radi",
  "lo"
 ],
 "WeaponReloadSpeedMod": [
  "feva",
  "tak"
 ],
 "WeaponSlashDamageMod": [
  "sci",
  "sus"
 ],
 "WeaponStunChanceMod": [
  "hexa",
  "dex"
 ],
 "splice:异常状态伤害": [
  "plaga",
  "mna"
 ],
 "WeaponProcTimeMod": [
  "deci",
  "des"
 ],
 "WeaponToxinDamageMod": [
  "toxi",
  "tox"
 ],
 "splice:病毒伤害": [
  "cari",
  "sco"
 ],
 "splice:弱点暴击几率": [
  "exiti",
  "eus"
 ],
 "splice:弱点伤害": [
  "eni",
  "vo"
 ],
 "WeaponRecoilReductionMod": [
  "zeti",
  "mag"
 ],
 "WeaponZoomFovMod": [
  "hera",
  "lis"
 ],
 "WeaponMeleeComboBonusOnHitMod": [
  "laci",
  "nus"
 ],
 "ComboDurationMod": [
  "tempi",
  "nem"
 ],
 "SlideAttackCritChanceMod": [
  "pleci",
  "nent"
 ],
 "WeaponMeleeFactionDamageCorpus": [
  "manti",
  "tron"
 ],
 "WeaponMeleeFactionDamageGrineer": [
  "argi",
  "con"
 ],
 "WeaponMeleeFactionDamageInfested": [
  "pura",
  "ada"
 ],
 "WeaponMeleeFinisherDamageMod": [
  "exi",
  "cta"
 ],
 "WeaponMeleeComboEfficiencyMod": [
  "forti",
  "us"
 ],
 "splice:重击蓄力速度": [
  "veri",
  "lus"
 ],
 "WeaponMeleeComboInitialBonusMod": [
  "para",
  "um"
 ],
 "WeaponMeleeDamageMod": [
  "visi",
  "ata"
 ],
 "splice:重击伤害": [
  "robi",
  "ndo"
 ],
 "splice:格挡角度": [
  "defi",
  "so"
 ],
 "WeaponMeleeRangeIncMod": [
  "locti",
  "tor"
 ],
 "splice:震地伤害": [
  "proxi",
  "lam"
 ],
 "WeaponProjectileSpeedMod": [
  "conci",
  "nak"
 ],
 "splice:收起时装填弹匣": [
  "auxi",
  "rro"
 ]
};
 function rivenSuffix(slots,qualities){
  const parts=slots.slice(0,3).map((trait,index)=>({words:affixes[trait?.id],quality:qualities[index]})).filter(part=>part.words).sort((a,b)=>b.quality-a.quality);
  if(parts.length<2)return '';
  const stems=parts.map((part,index)=>part.words[index===parts.length-1?1:0]);
  const name=stems.length===3?stems[0]+'-'+stems[1]+stems[2]:stems.join('');
  return name[0].toUpperCase()+name.slice(1);
 }
 function layoutFor(slots){const positives=slots.slice(0,3).filter(Boolean).length,negative=!!slots[3];return {positives,negative,complete:positives>=2,layout:R.layouts[(negative?2:0)+(positives===3?1:0)]};}
 function eligible(trait,weapon,negative){return !!(negative?trait.negative:trait.positive)&&R.availability(trait,weapon,negative)===true;}
 function extremes(trait,negative=false){const values=R.layouts.flatMap(l=>R.range(trait,l,negative)||[]);return values.length?[Math.min(...values),Math.max(...values)]:null;}
 function insert(slots,index,trait,weapon){
  if(!Number.isInteger(index)||index<0||index>3)return {error:tr("请选择一个属性槽位","Select an attribute slot")};
  const fused=trait.id.startsWith('splice:');
  if(fused&&index===3)return {error:tr("融合词条只能放入正面槽位","Spliced traits can only go in positive slots")};
  if(!fused&&!eligible(trait,weapon,index===3))return {error:tr('此属性不能作为该武器的'+(index===3?'负面':'正面')+'词条','This attribute cannot be '+(index===3?'negative':'positive')+' for this weapon')};
  if(slots.some((t,i)=>i!==index&&t?.id===trait.id))return {error:tr("同一属性不能重复出现，也不能同时作为正面和负面词条","An attribute cannot be equipped twice or used as both a positive and negative")};
  if(fused&&slots.some((t,i)=>i!==index&&t?.id.startsWith('splice:')))return {error:tr("每张紫卡只能包含一个融合词条","Only one spliced trait is allowed per Riven")};
  const next=slots.slice();next[index]=trait;return {slots:next};
 }

 function fusionHints(trait,slots,weapon,traits){
  if(!trait||trait.id.startsWith('splice:'))return [];
  const negative=slots.indexOf(trait)===3,layout=layoutFor(slots).layout,blocked=slots.some(t=>t?.id.startsWith('splice:'));
  return R.forFamily(weapon.family).filter(([,a,b])=>a===trait.label||b===trait.label).map(([,a,b,result])=>{const partner=a===trait.label?b:a,candidate=traits.find(t=>t.label===partner);if(!candidate||!eligible(candidate,weapon,false)&& (negative||!eligible(candidate,weapon,true)))return null;const fused=R.spliceTrait(result,weapon.family);return {partner,result,ready:slots.some(t=>t?.label===partner),blocked,range:R.range(fused,layout),unit:fused.unit};}).filter(Boolean).sort((a,b)=>Number(b.ready)-Number(a.ready));
 }
 function communityExpression(expression,weapon,traits,negative=false,localized=false){
  const melee=/Melee/.test(weapon.family),codes={CC:'暴击几率',CD:'暴击伤害',DMG:melee?'近战伤害':'伤害',MS:'多重射击',FR:'射速 / 攻击速度',AS:'射速 / 攻击速度',RLS:'装填速度',TOX:'毒素伤害',HEAT:'火焰伤害',COLD:'冰冻伤害',ELEC:'电击伤害',DTC:'对 Corpus 伤害',DTI:'对 Infested 伤害',DTG:'对 Grineer 伤害',PUNC:'穿刺伤害',IMP:'冲击伤害',SL:'切割伤害',SLASH:'切割伤害',MC:'弹匣容量',MAG:'弹匣容量',REC:'武器后坐力',SC:'触发几率',SD:'异常状态持续时间',PT:'穿透',PFS:'投射物速度',IC:'初始连击',EFF:melee?'重击效率':'弹药效率',SLIDE:'滑行攻击暴击几率',FIN:'处决伤害',RNG:'攻击范围',RANGE:'攻击范围',Z:'变焦',ZOOM:'变焦',AMMO:'弹药最大值',CCC:'额外连击几率',CGAIN:'连击获取几率',COR:'腐蚀伤害',VIR:'病毒伤害',VIRAL:'病毒伤害',WPC:'弱点暴击几率',WPD:'弱点伤害',SDMG:'异常状态伤害',WUP:'重击蓄力速度',HDMG:'重击伤害',SLAM:'震地伤害'};
  const unavailable=[];
  const text=String(expression||'').replace(/\b[A-Z][A-Z0-9]*\b/g,code=>{if(code==='NONE')return localized?R.displayLabel('留空（两正）'):'留空（两正）';if(code==='ANY')return localized?R.displayLabel('任意'):'任意';if(code==='BANE')return localized?R.displayLabel('阵营伤害'):'阵营伤害';const label=codes[code];if(!label)return code;const t=traits.find(t=>t.label===label);const fused=R.forFamily(weapon.family).some(r=>r[3]===label);if(t?!eligible(t,weapon,negative):!fused||negative){unavailable.push(code);return (localized?R.displayLabel(label,weapon.family):label)+'†';}return localized?R.displayLabel(label,weapon.family):label;});return {text,unavailable};
 }

 function readyFusions(slots,qualities,weapon){
  const layout=layoutFor(slots).layout;return R.forFamily(weapon.family).flatMap(([,a,b,label])=>{const ai=slots.findIndex(t=>t?.label===a),bi=slots.findIndex(t=>t?.label===b);if(ai<0||bi<0)return [];const trait=R.spliceTrait(label,weapon.family),quality=Math.max(qualities[ai],qualities[bi]);return [{trait,quality,indices:[ai,bi],materials:[a,b],range:R.range(trait,layout),value:R.valueAt(trait,layout,quality)}];});
 }
 function communityLabels(expression,weapon,traits,negative,allowEmpty=false){
  const weaponVariant=variant(weapon.name);
  return [...expression.matchAll(/\b([A-Z][A-Z0-9]*)\b\**(?:\(([^)]*)\))?/g)].flatMap(([,code,condition])=>{
    if(code==='NONE'||code==='ANY')return allowEmpty?[null]:[];
    const qualifier=condition?.toLowerCase();
    if(qualifier&&Object.hasOwn(variantNames,qualifier)&&qualifier!==weaponVariant)return [];
    const choices=code==='BANE'?['DTC','DTI','DTG']:[code];
    return choices.flatMap(choice=>{
     const {text,unavailable}=communityExpression(choice,weapon,traits,negative);
     return unavailable.length||text===choice?[]:[text];
    });
  });
 }
 function communityPriorities(builds,weapon,traits){
  const points=new Map(),negatives=new Set();
  for(const build of builds){
   const best=new Map();
   for(const expression of build.positives){
    expression.split('>').slice(0,4).forEach((group,index)=>{
     for(const label of communityLabels(group,weapon,traits,false))best.set(label,Math.max(best.get(label)??0,4-index));
    });
   }
   for(const [label,score] of best)points.set(label,(points.get(label)??0)+score);
   for(const label of communityLabels(build.negative||'',weapon,traits,true))negatives.add(label);
  }
  const scores=[...new Set(points.values())].sort((a,b)=>b-a).slice(0,3);
  const positives=new Map([...points].filter(([,score])=>scores.includes(score)).map(([label,score])=>[label,scores.indexOf(score)+1]));
  return {positives,negatives};
 }
 function suggestedBuild(builds,weapon,traits){
  function fill(options,index,slots){
   if(index===options.length)return layoutFor(slots).complete?slots:null;
   for(const trait of options[index]){
    const next=trait?insert(slots,index,trait,weapon).slots:slots;
    if(!next)continue;
    const result=fill(options,index+1,next);
    if(result)return result;
   }
   return null;
  }
  for(const build of builds){
   const expressions=[...Array.from({length:3},(_,i)=>build.positives[i]||''),build.negative||''];
   const options=expressions.map((expression,index)=>{
    const labels=communityLabels(expression,weapon,traits,index===3,true);
    const choices=labels.flatMap(label=>label===null?[null]:traits.filter(trait=>trait.label===label));
    if(!expression||index===3)choices.push(null);
    return [...new Set(choices)];
   });
   const result=fill(options,0,[null,null,null,null]);
   if(result)return result;
  }
  return null;
 }
 // Interpolate the two measured layouts in 343px card coordinates.
 function cardLayout(titleRows,statRows,titleStep,statStep){
  const extra=(titleRows-1)*titleStep+(statRows-3)*statStep;
  const t=Math.max(0,Math.min(1,extra/(titleStep+3*statStep)));
  const mix=(a,b)=>Math.round((a+(b-a)*t)*10)/10;
  return {
   height:mix(462.7,466.7),fade:mix(-15,-19),text:mix(-12,-17),
   badge:mix(104,103)/100,mrX:mix(3,4),footer:mix(-4,-7),
   box:mix(-2.5,-5.5),rank:mix(-6,-8)
  };
 }
 function observeCard(heading){
  if(!heading)return;
  const card=heading.closest('.riven-preview-card'),stats=card.querySelector('ul');
  const update=()=>{
   if(!card.offsetWidth)return;
   const titleStep=parseFloat(getComputedStyle(heading).lineHeight);
   const statStep=parseFloat(getComputedStyle(stats).lineHeight);
   const layout=cardLayout(Math.max(1,Math.round(heading.offsetHeight/titleStep)),
    Math.max(1,Math.round(stats.offsetHeight/statStep)),titleStep,statStep);
   for(const [name,value] of Object.entries(layout)){
    const key='--card-'+name;
    if(card.style.getPropertyValue(key)!==String(value))card.style.setProperty(key,value);
   }
  };
  update();
  if(typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(update);
  observer.observe(heading);
  observer.observe(stats);
  return observer;
 }

 function create(data){
  let cardObserver;
  function previewLabel(label){
   if(/Melee/.test(weapon.family)){
    if(label==='暴击几率')return tr('暴击几率（重击时 x2）','Critical Chance (x2 for Heavy Attacks)');
    if(label==='射速 / 攻击速度')return tr('攻击速度','Attack Speed');
   }
   return show(label);
  }
  const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let weapon=null,slots=[null,null,null,null],active=0,pool=[],assets={},sourceId=null,community=null,communityLoaded=false,awaitingRecommendation=false,qualities=[50,50,50,50],artCatalog=null;
  const show=label=>R.displayLabel(label,weapon?.family);
  function message(text){$('riven-build-message').textContent=text;}
  let importedStats=[];
  let importedFooter;
  function traitList(selected=weapon){const ordinary=data.families[selected.family].traits;const fused=[...new Set(R.forFamily(selected.family).map(r=>r[3]))].map(label=>({...R.spliceTrait(label,selected.family),id:'splice:'+label,tags:[],positiveRestrictions:[],negativeRestrictions:[]}));return [...ordinary,...fused];}

  function prepareImport(selected, stats) {
   if(stats.length<2||stats.length>4)return null;
   const pool=traitList(selected);
   // International client strings and community/market aliases; provenance in RIVENS.md.
   const aliases={
    '触发时间':'异常状态持续时间','触发持续时间':'异常状态持续时间','秒连击持续时间':'连击持续时间',
    '暴击率':'暴击几率','暴击儿率':'暴击几率','多量射击':'多重射击','额外连击数几率':'额外连击几率','的几率获得额外连击数':'额外连击几率',
    '的几率来获得连击数':'连击获取几率','重击准备速度':'重击蓄力速度','招架角度':'格挡角度',
    '震地攻击伤害':'震地伤害','在重击时的近战伤害':'重击伤害',
    '收起武器时弹匣每秒自动装填':'收起时装填弹匣',
    '对奥罗金伤害':'对Orokin伤害','对科腐者伤害':'对Techrot伤害','对炽蛇军伤害':'对Scaldra伤害',
    '对科普斯伤害':'对Corpus伤害','对克隆尼伤害':'对Grineer伤害','对感染者伤害':'对Infested伤害'
   };
   const key=label=>label.normalize('NFKC').replace(/\s+/g,'').replace(/^(对.+)的伤(?:害)?$/i,'$1伤害').toLowerCase();
   const englishAliases={
    'Puncture Damage':'穿刺伤害','Impact Damage':'冲击伤害','Slash Damage':'切割伤害',
    'Electricity Damage':'电击伤害','Heat Damage':'火焰伤害','Cold Damage':'冰冻伤害','Toxin Damage':'毒素伤害',
    'Gas Damage':'毒气伤害','Corrosive Damage':'腐蚀伤害','Viral Damage':'病毒伤害','Radiation Damage':'辐射伤害','Blast Damage':'爆炸伤害','Magnetic Damage':'磁力伤害',
    'Critical Chance for Slide Attack':'滑行攻击暴击几率','Slide Attack Critical Chance':'滑行攻击暴击几率',
    'Chance to Gain Extra Combo Count':'额外连击几率','Chance to Gain Combo Count':'连击获取几率',
    'Projectile Flight Speed':'投射物速度','Flight Speed':'投射物速度','Maximum Ammo':'弹药最大值',
    'Heavy Attack Windup Speed':'重击蓄力速度','Heavy Attack Wind-Up Speed':'重击蓄力速度',
    'Block Angle':'格挡角度','Slam Damage':'震地伤害','Ranged Damage':'伤害','Melee Range':'攻击范围',
    'Magazine Refill While Holstered':'收起时装填弹匣','Magazine Reload While Holstered':'收起时装填弹匣',
   };
   const normalizedAliases=new Map(Object.entries({...aliases,...englishAliases}).map(([from,to])=>[key(from),key(to)]));
   const targets=trait=>[...trait.label.split('/'),R.englishLabel(trait.label,selected.family)];
   let partial=false;
   const traits=stats.map(({name})=>{
    const text=normalizedAliases.get(key(name))??key(name);
    const exact=pool.filter(trait=>targets(trait).some(label=>key(label)===text));
    if(exact.length)return exact.length===1?exact[0]:undefined;
    if([...text].length<3)return;
    const candidates=pool.filter(trait=>targets(trait).some(label=>{
     const target=key(label);
     return [...target].length>=3&&(target.includes(text)||text.includes(target));
    }));
    if(candidates.length===1){partial=true;return candidates[0];}
   });
   if(traits.some(trait=>!trait)||stats.some(stat=>!Number.isFinite(stat.value)))return null;
   const builds=[];
   for(const negative of [false,true]){
    const positiveCount=stats.length-Number(negative);
    if(positiveCount<2||positiveCount>3)continue;
    let next=[null,null,null,null];
    const indices=traits.map((_,i)=>negative&&i===positiveCount?3:i);
    for(const [i,trait] of traits.entries()){
     next=insert(next,indices[i],trait,selected).slots;
     if(!next)break;
    }
    if(!next)continue;
    const {layout}=layoutFor(next),rolls=[];
    let error=0;
    for(const [i,trait] of traits.entries()){
     const value=stats[i].value,index=indices[i];
     const middle=R.valueAt(trait,layout,50,index===3);
     if(!middle||Math.sign(value)!==Math.sign(middle))break;
     let distance=Infinity,first=0,last=0;
     for(let step=0;step<=1000;step++){
      const difference=Math.abs(value-R.valueAt(trait,layout,step/10,index===3));
      if(difference<distance-1e-8){distance=difference;first=step;last=step;}
      else if(Math.abs(difference-distance)<1e-8)last=step;
     }
     error+=distance/Math.abs(middle);
     rolls.push({index,value,quality:Math.round((first+last)/2)/10,approximate:distance>1e-8});
    }
    if(rolls.length===stats.length)builds.push({slots:next,rolls,error});
   }
   const build=builds.sort((a,b)=>a.error-b.error)[0];
   if(build)build.partial=partial;
   return build;
  }

  function applyImport(build,footer) {
   slots=build.slots;
   qualities=[50,50,50,50];
   importedStats=[];
   importedFooter=footer;
   for(const roll of build.rolls){
    qualities[roll.index]=roll.quality;
    importedStats[roll.index]=roll;
   }
   active=0;
   fusionChoosing=false;
   awaitingRecommendation=false;
   closePreview();
   message(tr("已填入截图属性，可拖动滑条调整","Screenshot stats imported. Drag the sliders to adjust."));
   paint();
  }

  function displayedValue(trait,layout,index){
   return importedStats[index]?.value??R.valueAt(trait,layout,qualities[index],index===3);
  }
   function fusionSuggestions(trait,index){
   const hints=fusionHints(trait,slots,weapon,data.families[weapon.family].traits);
   if(!hints.length)return '';
    const row=h=>{
     const partnerIndex=slots.findIndex(t=>t?.label===h.partner);
     return '<div class="riven-fusion-entry '+(h.ready?'ready':'')+'"><span>'+(h.ready?'':tr("可与 ","Combine with "))+esc(show(h.partner))+' <b>→ '+esc(show(h.result))+'</b></span><output data-fusion-value="'+esc(h.result)+'" data-fusion-slot="'+index+'" data-fusion-partner="'+partnerIndex+'"></output></div>';
    };
   return '<div class="riven-slot-fusions">'+hints.map(row).join('')+'</div>';
  }
  function artFor(trait){return trait?(artCatalog?.families?.[weapon.family]?.[trait.id]||artCatalog?.fusion?.[trait.id]):null;}
  let fusionTarget='',fusionMaterials={},fusionChoosing=false,fusionLayoutId='';
  function paintFusionPlanner(){
   if(!weapon)return;
   const recipes=R.forFamily(weapon.family),targets=[...new Set(recipes.map(recipe=>recipe[3]))];
   if(!targets.includes(fusionTarget))fusionTarget='';
   $('riven-fusion-target-label').textContent=(fusionTarget?show(fusionTarget):'')||tr("点击此处，从右侧选择组合属性","Choose a splice result from the attribute list");
   $('riven-fusion-target-card').classList?.toggle('active',fusionChoosing);
   const fusionArt=fusionTarget?artFor({id:'splice:'+fusionTarget}):null;
   const fusionCard=$('riven-fusion-target-card');
   fusionCard.classList?.toggle('has-art',!!fusionArt);
   if(fusionCard.style)fusionCard.style.backgroundImage=fusionArt?`linear-gradient(105deg,#0b1016c7,#0b101660),url("${fusionArt}")`:'';
   $('riven-fusion-target').setAttribute?.('aria-pressed',String(fusionChoosing));
   if(!fusionLayoutId)fusionLayoutId=layoutFor(slots).layout.id;
   $('riven-fusion-layout').querySelectorAll?.('[data-fusion-layout]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.fusionLayout===fusionLayoutId)));
   const layout=R.layouts.find(item=>item.id===fusionLayoutId),traits=data.families[weapon.family].traits;
   const options=recipes.filter(recipe=>recipe[3]===fusionTarget);
   $('riven-fusion-options').innerHTML=options.map((recipe,index)=>{
    const [,a,b,result]=recipe,key=recipe.join('|'),materials=[a,b].map(label=>traits.find(t=>t.label===label));
    if(!fusionMaterials[key])fusionMaterials[key]=[{quality:50,negative:false},{quality:50,negative:false}];
    const state=fusionMaterials[key],fused=R.spliceTrait(result,weapon.family);
    const controls=materials.map((trait,i)=>{
     if(!trait)return `<div class="riven-fusion-material">${esc(show(recipe[i+1]))} · ${tr('当前武器无此材料','ingredient unavailable for this weapon')}</div>`;
     const positive=eligible(trait,weapon,false),negative=!!layout.negative&&eligible(trait,weapon,true);
     if(!positive&&!negative)return `<div class="riven-fusion-material">${esc(show(trait.label))} · ${tr('当前组合不可用','unavailable for this layout')}</div>`;
     if(!negative)state[i].negative=false;
     if(!positive)state[i].negative=true;
     const isNegative=state[i].negative,quality=sliderQuality(state[i].quality,isNegative?3:0);
     const other=materials[1-i],canSwitchOther=!state[1-i].negative||(other&&eligible(other,weapon,false));
     const polarity=layout.negative?`<span class="riven-fusion-polarity" role="group" aria-label="${esc(show(trait.label))}${tr("正负属性"," — positive or negative")}"><button type="button" data-fusion-polarity="${index}" data-material="${i}" data-polarity-value="positive" aria-label="${esc(show(trait.label))}${tr("正面"," — positive")}" aria-pressed="${!isNegative}"${positive?'':' disabled'}>+</button><button type="button" data-fusion-polarity="${index}" data-material="${i}" data-polarity-value="negative" aria-label="${esc(show(trait.label))}${tr("负面"," — negative")}" aria-pressed="${isNegative}"${negative&&canSwitchOther?'':' disabled'}>−</button></span>`:`<small>${tr("正面","Positive")}</small>`;
     return `<div class="riven-fusion-material"><div class="riven-fusion-material-heading"><strong>${esc(show(trait.label))}</strong>${polarity}</div><div class="riven-fusion-values"><span>${tr('品质','Quality')} <span data-material-quality="${index}-${i}">${quality.toFixed(1)}%</span></span><output data-material-value="${index}-${i}">${esc(R.formatValue(R.valueAt(trait,layout,state[i].quality,isNegative),trait))}</output></div><input type="range" min="0" max="100" step="0.1" value="${quality}" data-fusion-material="${index}" data-material="${i}" aria-label="${esc(show(trait.label))}${tr('品质',' quality')}"><small>${tr("范围 ","Range ")}${esc(R.formatRange(R.range(trait,layout,isNegative),trait))}</small></div>`;
    }).join('');
    const available=materials.every((trait,i)=>trait&&eligible(trait,weapon,state[i].negative));
    const value=available?R.formatValue(R.valueAt(fused,layout,Math.max(...state.map(item=>item.quality))),fused):tr("材料不可用","Ingredients unavailable");
    return `<div class="riven-fusion-plan"><div class="riven-fusion-plan-content"><div class="riven-fusion-result"><strong>${tr("融合结果","Splice result")}</strong><output data-fusion-result="${index}">${esc(value)}</output></div><div class="riven-fusion-materials">${controls}</div></div></div>`;
   }).join('');
  }
  function changeFusionMaterial(event){
   const input=event.target,index=Number(input.dataset.fusionMaterial??input.dataset.fusionPolarity),material=Number(input.dataset.material);
   if(!Number.isInteger(index)||!Number.isInteger(material))return;
   const recipes=R.forFamily(weapon.family).filter(recipe=>recipe[3]===fusionTarget),recipe=recipes[index];
   if(!recipe)return;
   const state=fusionMaterials[recipe.join('|')][material];
   if(input.dataset.fusionPolarity!==undefined){state.negative=input.dataset.polarityValue==='negative';if(state.negative)fusionMaterials[recipe.join('|')][1-material].negative=false;paintFusionPlanner();return;}
   state.quality=sliderQuality(Number(input.value),state.negative?3:0);
   const layout=R.layouts.find(item=>item.id===fusionLayoutId),trait=data.families[weapon.family].traits.find(item=>item.label===recipe[material+1]),fused=R.spliceTrait(fusionTarget,weapon.family);
   const host=$('riven-fusion-options');
   host.querySelector(`[data-material-quality="${index}-${material}"]`).textContent=Number(input.value).toFixed(1)+'%';
   host.querySelector(`[data-material-value="${index}-${material}"]`).textContent=R.formatValue(R.valueAt(trait,layout,state.quality,state.negative),trait);
   const all=fusionMaterials[recipe.join('|')];
   const available=recipe.slice(1,3).every((label,i)=>{const item=data.families[weapon.family].traits.find(t=>t.label===label);return item&&eligible(item,weapon,all[i].negative)});
   host.querySelector(`[data-fusion-result="${index}"]`).textContent=available?R.formatValue(R.valueAt(fused,layout,Math.max(...all.map(item=>item.quality))),fused):tr("材料不可用","Ingredients unavailable");
  }

  // The negative slider rates penalty severity. Fusion still uses the original roll.
  const sliderQuality=(quality,index)=>index===3?100-quality:quality;
  function qualityControl(trait,i){
   if(!trait)return '';
   const quality=sliderQuality(qualities[i],i).toFixed(1);
   return '<div class="riven-quality-control"><div><label for="riven-quality-'+i+'">'+tr('品质','Quality')+' <span id="riven-quality-percent-'+i+'">'+quality+'%</span></label><output id="riven-quality-value-'+i+'" for="riven-quality-'+i+'"></output></div><input id="riven-quality-'+i+'" data-quality-slot="'+i+'" type="range" min="0" max="100" step="0.1" value="'+quality+'" aria-label="'+esc(show(trait.label))+' '+tr('品质','quality')+'"></div>';
  }
   function updateFusionValues(layout){
   document.querySelectorAll('#riven-build-slots [data-fusion-value]').forEach(output=>{
     const {fusionValue,fusionSlot,fusionPartner}=output.dataset;
     const currentQuality=qualities[fusionSlot],partnerQuality=qualities[fusionPartner];
     const fused=R.spliceTrait(fusionValue,weapon.family);
     const value=R.valueAt(fused,layout,Math.max(currentQuality,partnerQuality??currentQuality));
     const formatted=R.formatValue(value,fused);
     output.textContent=partnerQuality===undefined?tr("预览 ","Preview ")+formatted:formatted;
   });
  }
  function updateQualityOutputs(){
    const layout=layoutFor(slots).layout;slots.forEach((t,i)=>{if(!t)return;$('riven-quality-value-'+i).textContent=R.formatValue(displayedValue(t,layout,i),t);$('riven-quality-percent-'+i).textContent=(importedStats[i]?.approximate?tr("约 ","~"):'')+sliderQuality(qualities[i],i).toFixed(1)+'%';});updateFusionValues(layout);
  }
  function paintSlots(){
    $('riven-build-slots').innerHTML=slots.map((trait,i)=>{
     const image=artFor(trait),name=trait?esc(show(trait.label)):'';
     const slotLabel=i===3?tr('负面槽位','Negative slot'):tr('正面槽位 ','Positive slot ')+(i+1);
     return `<div class="riven-build-slot ${i===3?'negative ':''}${!fusionChoosing&&active===i?'active ':''}${trait?'filled ':''}${image?'has-art':''}" data-build-slot="${i}">${image?`<img class="riven-slot-art" src="${esc(image)}" alt="" aria-hidden="true" loading="lazy">`:''}<button class="riven-slot-select" data-select-slot="${i}" aria-pressed="${active===i}" aria-label="${slotLabel}${trait?tr('，',', ')+name:tr('，空槽',', empty')}">${trait?`<span class="riven-slot-name">${name}${trait.id.startsWith('splice:')?`<small>${tr('融合词条','Spliced trait')}</small>`:''}</span>`:`<span class="riven-empty-plus">${i===3?'−':'+'}</span><span class="riven-slot-empty">${tr('点击后选属性，或拖入此处','Select or drag an attribute here')}</span>`}</button>${fusionSuggestions(trait,i)}${qualityControl(trait,i)}${trait?`<button class="riven-slot-remove" data-remove-slot="${i}" aria-label="${tr('移除','Remove ')}${name}">×</button>`:''}</div>`;
    }).join('');updateQualityOutputs();
  }
  const damageIcons={'冲击伤害':'impact','穿刺伤害':'puncture','切割伤害':'slash','冰冻伤害':'cold','电击伤害':'electricity','火焰伤害':'heat','毒素伤害':'toxin','病毒伤害':'viral','腐蚀伤害':'corrosive','磁力伤害':'magnetic','爆炸伤害':'blast','辐射伤害':'radiation','毒气伤害':'gas'};
  function damageIcon(label){return damageIcons[label]?`<i class="riven-stat-icon" aria-hidden="true" style="background-image:url(/images/riven-damage/${damageIcons[label]}.webp)"></i>`:'';}
  function paintLibrary(){
   if(!weapon)return;const negative=!fusionChoosing&&active===3,kind=$('riven-attribute-kind').value;
   $('riven-library-polarity').textContent=fusionChoosing?tr("选择组合属性","Choose splice result"):negative?tr("负面属性","Negative attributes"):tr("正面属性","Positive attributes");
   pool=traitList();const candidates=pool.filter(t=>fusionChoosing?t.id.startsWith('splice:'):t.id.startsWith('splice:')?(!negative&&kind!=='ordinary'):eligible(t,weapon,negative)&&kind!=='fused');
   const shown=candidates;
   const entry=community?.entries[community.byWeapon[weapon.id]];
   const {positives,negatives}=communityPriorities(entry?.builds??[],weapon,data.families[weapon.family].traits);
   const legend=$('riven-community-legend');
   const hasPositive=candidates.some(trait=>positives.has(trait.label));
   const hasNegative=candidates.some(trait=>negatives.has(trait.label));
   const hasFused=candidates.some(trait=>trait.id.startsWith('splice:'));
   legend.hidden=!hasPositive&&!hasNegative&&!hasFused;
   legend.innerHTML=(legend.hidden?'':`<strong class="riven-legend-label">${tr('社区推荐','Community recommendations')}</strong>`)+(hasPositive?tr('<span>⭐⭐⭐ / ⭐⭐ / ⭐ 正面推荐顺序</span>','<span>⭐⭐⭐ / ⭐⭐ / ⭐ Positive recommendations</span>'):'')
    +(hasNegative?tr('<span>🟣 推荐负面</span>','<span>🟣 Recommended negative</span>'):'')+(hasFused?tr('<span>🧬 融合词条</span>','<span>🧬 Spliced trait</span>'):'');
   $('riven-attribute-count').textContent=shown.length+' / '+candidates.length;
   $('riven-attribute-list').innerHTML=shown.map(trait=>{
    const fused=trait.id.startsWith('splice:');
    const used=!fusionChoosing&&slots.some(slot=>slot?.id===trait.id);
    const rank=positives.get(trait.label);
    const recommendedNegative=negatives.has(trait.label);
    const tooltip=[show(trait.label),used?tr("已装入","Equipped"):'',rank?tr('社区正面推荐第 '+rank+' 档','Community positive tier '+rank):'',recommendedNegative?tr("社区推荐负面","Community-recommended negative"):'',fused?tr("融合词条","Spliced trait"):''].filter(Boolean).join(' · ');
    const icons=(rank?'⭐'.repeat(4-rank):'')+(recommendedNegative?'🟣':'')+(fused?'🧬':'');
    return `<button type="button" class="riven-attribute-card ${used?'equipped':''}" draggable="${!used&&!globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches}" data-trait-id="${esc(trait.id)}"${rank?' data-community-positive':''} title="${esc(tooltip)}" aria-label="${esc(tooltip)}"${used?' disabled':''}><span class="riven-attribute-name">${damageIcon(trait.label)}${esc(show(trait.label))}</span>${icons?`<span class="riven-attribute-icons" aria-hidden="true">${icons}</span>`:''}</button>`;
   }).join('')||tr('<p class="riven-note">没有匹配的可用属性。</p>','<p class="riven-note">No eligible attributes match.</p>');
   const excluded=data.families[weapon.family].traits.filter(t=>!eligible(t,weapon,negative));
   $('riven-ineligible').innerHTML=`<summary>${tr("其他词条 · 不可洗或待确认 ","Other attributes · unavailable or unverified ")}${excluded.length}</summary>`+excluded.map(t=>`<div><span>${esc(show(t.label))}</span><small>${weapon.eligibility?.[t.researchId]?.vintage?tr("旧版限定","Legacy only"):R.availability(t,weapon,negative)===null?tr("资格待确认","Eligibility unverified"):tr("当前不可洗","Cannot roll currently")}</small></div>`).join('');
  }
  function paintCommunity(){
   const host=$('riven-community-reference'),source=$('riven-community-source'),note=$('riven-community-note');
   if(!community){host.innerHTML='<p>'+(communityLoaded?tr("社区参考暂不可用。","Community reference unavailable."):tr("正在读取本地社区参考…","Loading community reference…"))+'</p>';source.hidden=true;note.textContent=tr("公开来源是社区整理建议，不能代表实际使用率或个人偏好。","Community recommendations do not reflect actual usage or individual preferences.");return;}
   const key=community.byWeapon[weapon.id],entry=community.entries[key];source.hidden=!entry;
   if(!entry){host.innerHTML=tr('<p>此武器暂无匹配的社区建议。</p>','<p>No matching community recommendation for this weapon.</p>');note.textContent=tr("不套用其他武器的偏好；当前属性仍可手动选择。","No recommendations from other weapons are substituted; choose attributes manually.");return;}
   const traits=data.families[weapon.family].traits;const build=(b,i)=>'<div class="riven-community-build"><span class="riven-community-number">'+tr('参考','Build')+' '+String(i+1).padStart(2,'0')+'</span><div class="riven-community-positives">'+b.positives.map(p=>'<span>'+esc(communityExpression(p,weapon,traits,false,true).text)+'</span>').join('')+'</div>'+(b.negative?'<p class="riven-community-negative">'+tr('负面','Negative')+' '+esc(communityExpression(b.negative,weapon,traits,true,true).text)+'</p>':'')+'</div>';
   host.innerHTML=entry.builds.slice(0,1).map(build).join('')+(entry.builds.length>1?'<details><summary>'+tr('其他 '+(entry.builds.length-1)+' 种社区方向',(entry.builds.length-1)+' more community builds')+'</summary>'+entry.builds.slice(1).map((b,i)=>build(b,i+1)).join('')+'</details>':'');
   source.href=community.source+'#gid=0&range=A'+entry.row+':K'+(entry.row+5);source.textContent=tr('查看 '+entry.name+' 原表与备注 ↗','Open source notes for '+entry.name+' ↗');
   note.textContent=tr('Megrim / Valkyrial / Lia 社区整理 · '+community.retrieved+' 获取，逐行更新时间未知。> 为优先顺序，/ 为备选；† 当前不可洗或待确认。星号及括号条件请查原表。融合词条仍在补充。','Community reference by Megrim / Valkyrial / Lia, retrieved '+community.retrieved+'. Row update times unknown. > marks priority; / marks alternatives; † cannot roll or is unverified. Check the source for notes. Spliced traits are still being documented.');
  }
  function paint(){if(!weapon)return;paintSlots();paintLibrary();paintCommunity();paintFusionPlanner();if($('riven-preview').hidden===false)previewCard(false);}
  let previewDetails,previewAnimationTimer;
  function qualityGrade(quality){
   if(quality>=95)return 'SSS';
   if(quality>=85)return 'SS';
   if(quality>=70)return 'S';
   if(quality>=55)return 'A';
   if(quality>=40)return 'B';
   return 'C';
  }
  function qualityMeter(quality,trait,layout,negative){
   const position=Math.max(0,Math.min(100,quality));
   const range=R.range(trait,layout,negative);
   if(!range)return `<span class="riven-review-quality">${tr('品质','Quality')} ${quality.toFixed(1)}%<small>${tr('范围待核实','Range unverified')}</small></span>`;
   return `<span class="riven-review-quality">${tr('品质','Quality')} ${quality.toFixed(1)}%<span class="riven-review-meter" role="meter" aria-label="${tr('品质','Quality')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${position}"><span class="riven-review-meter-track"><span class="riven-review-meter-fill" style="width:${position}%"></span><span class="riven-review-meter-dot" style="left:${position}%;--progress:${position}%"></span></span><span class="riven-review-meter-limits"><span>${esc(R.formatValue(range[0],trait))}</span><span>${esc(R.formatValue(range[1],trait))}</span></span></span></span>`;
  }
  function previewCard(){
   if(!weapon)return;
   const baseName=weapon.name.replace(/^(Kuva|Tenet|Coda|Prisma|Dex|Mara|Synoid|Sancti|Rakta|Vaykor|Telos|Secura)\s+/i,'').replace(/\s+(Prime|Wraith|Vandal|Prisma)$/i,'');
   const baseWeapon=data.weapons.find(candidate=>candidate.family===weapon.family&&candidate.name.toLowerCase()===baseName.toLowerCase());
   const previewWeaponName=en()?baseWeapon?.name||baseName:baseWeapon?.zh||weapon.zh.replace(/\s+(Prime|Wraith|Vandal)$/i,'').replace(/·(亡魂|破坏者)$/,'');
   if(!previewDetails || previewDetails.weapon!==weapon.id || $('riven-preview').hidden){
    const polarities=['madurai','vazarin','naramon'];
    previewDetails={
     weapon:weapon.id,polarity:polarities[Math.floor(Math.random()*3)],
     rank:importedFooter?.rank??(8+Math.floor(Math.random()*9)),
     rolls:importedFooter?.rolls??(importedFooter ? '?' : 9+Math.floor(Math.random()*91)),
    };
   }
   const chosen=slots.map((trait,index)=>trait?{trait,index}:null).filter(Boolean);
   const layout=layoutFor(slots),art=chosen.map(({trait})=>artFor(trait)).filter(Boolean);
   const frames=art.length?Array.from({length:4},(_,index)=>`<img src="${esc(art[index%art.length])}" alt="" style="--frame:${index}">`).join(''):'';
   const stats=chosen.map(({trait,index})=>`<li>${esc(R.formatValue(displayedValue(trait,layout.layout,index),trait))} ${damageIcon(trait.label)}${esc(previewLabel(trait.label))}</li>`).join('');
   const builds=community?.entries[community.byWeapon[weapon.id]]?.builds;
   const priorities=builds?communityPriorities(builds,weapon,traitList()):null;
   const negativeLabel=slots[3]?.label;
   const recommendedNegative=priorities?.negatives.has(negativeLabel);
   const damagePenalty=!recommendedNegative&&/^(伤害|近战伤害|暴击几率|暴击伤害|多重射击|射速 \/ 攻击速度)$/.test(negativeLabel??'');
   const acceptable=recommendedNegative||/^(变焦|武器后坐力)$/.test(negativeLabel??'');
   const negativeNote=damagePenalty?tr("影响主要输出 · 降一档","Reduces primary damage output · lowers overall grade"):acceptable?tr("可接受","Acceptable"):tr("影响视配装或攻击方式而定","Depends on loadout or attack mode");
   const ice=chosen.some(({trait})=>trait.id.startsWith('splice:'));
   const frameType=ice?'ice':'metal';
   const frameMarkup=`<riven-card-frame aria-hidden="true"><span class="riven-${frameType}-top"></span><span class="riven-${frameType}-bottom"></span></riven-card-frame>`;
   $('riven-preview-content').innerHTML=`<div class="riven-preview-card" ${ice?'data-ice':''} data-layout="${layout.layout.id}"><div class="riven-preview-texture" aria-hidden="true"></div><div class="riven-preview-art" aria-hidden="true">${frames}</div>${frameMarkup}<span class="riven-drain" aria-label="${tr("容量 18，极性 ","Drain 18, polarity ")}${previewDetails.polarity}">18<i aria-hidden="true" style="--icon:url(/images/polarities/${previewDetails.polarity}.png)"></i></span><div class="riven-preview-copy"><h3><span class="riven-title-weapon">${esc(previewWeaponName)}</span> ${esc(rivenSuffix(slots,qualities))}</h3><ul>${stats||tr('<li class="riven-preview-empty">请先选择属性</li>','<li class="riven-preview-empty">Select attributes first</li>')}</ul>${layout.complete?'':tr('<p class="riven-preview-incomplete">尚未成形 · 数值按当前组合预览</p>','<p class="riven-preview-incomplete">Incomplete · Values are a preview</p>')}</div><div class="riven-preview-footer"><span>${tr("段位 ","MR ")}${previewDetails.rank}</span><span aria-label="${tr("循环 ","Roll count ")}${previewDetails.rolls}${tr(' 次','')}">⟲ ${previewDetails.rolls}</span></div><div class="riven-preview-rank" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`;
   $('riven-quality-review').innerHTML=chosen.map(({trait,index})=>{
    const quality=Number(sliderQuality(qualities[index],index).toFixed(1));
    const negative=index===3;
    const grade=negative?(damagePenalty?'−1':acceptable?'S':'—'):qualityGrade(quality);
    const rank=priorities?.positives.get(trait.label);
    const recommendation=rank?'⭐'.repeat(4-rank):tr("暂无推荐","Not ranked");
    return `<li><span>${esc(show(trait.label))}<small>${negative?tr('负面 · ','Negative · ')+negativeNote:recommendation}</small></span>${qualityMeter(quality,trait,layout.layout,negative)}<strong class="riven-grade-${grade.toLowerCase().replace('−1','penalty').replace('—','unknown')}"${negative&&damagePenalty?tr(' aria-label="整体评级降一档"',' aria-label="Lowers overall rating by one grade"'):''}>${grade}</strong></li>`;
   }).join('')||tr('<li>请先选择属性</li>','<li>Select attributes first</li>');
   const positives=chosen.filter(({index})=>index<3);
   const overall=$('riven-quality-overall');
   overall.hidden=positives.length===0;
   if(positives.length){
    const average=Number((positives.reduce((sum,{index})=>sum+qualities[index],0)/positives.length).toFixed(1));
    const grades=['SSS','SS','S','A','B','C'];
    const grade=grades[Math.min(grades.indexOf(qualityGrade(average))+Number(damagePenalty),grades.length-1)];
    overall.innerHTML=`<span>${tr("整体评级","Overall rating")}</span><span class="riven-review-quality">${tr('品质','Quality')} ${average.toFixed(1)}%</span><strong class="riven-grade-${grade.toLowerCase()}">${grade}</strong>`;
   }
   $('riven-build-slots').hidden=true;$('riven-preview').hidden=false;$('riven-copy-controls').hidden=false;
   document.body.classList.add('riven-preview-active');$('riven-preview-open').setAttribute('aria-pressed','true');$('riven-preview-open').textContent=tr("返回编辑组合","Back to editing");
   const heading=$('riven-preview-content').querySelector?.('.riven-preview-copy h3');
   const suffix=rivenSuffix(slots,qualities);
   const dash=suffix.indexOf('-');
   if(heading&&dash>0){
    const original=heading.innerHTML;
    heading.innerHTML=`<span class="riven-title-first">${esc(previewWeaponName)} ${esc(suffix.slice(0,dash+1))}</span><wbr>${esc(suffix.slice(dash+1))}`;
    if(heading.querySelector('.riven-title-first').getBoundingClientRect().width>heading.getBoundingClientRect().width)heading.innerHTML=original;
   }
   cardObserver?.disconnect();
   cardObserver=observeCard(heading);
  }
  function closePreview(){cardObserver?.disconnect();$('riven-preview').hidden=true;$('riven-copy-controls').hidden=true;$('riven-build-slots').hidden=false;document.body.classList.remove('riven-preview-active');$('riven-preview-open').setAttribute('aria-pressed','false');$('riven-preview-open').textContent=tr("预览当前组合的裂罅卡","Preview Riven card");}
  function applyCommunityBuild(){
   const builds=community?.entries[community.byWeapon[weapon.id]]?.builds;
   if(!builds)return false;
   const recommendation=suggestedBuild(builds,weapon,traitList());
   if(!recommendation)return false;
   slots=recommendation;
   importedStats=[];
   qualities=[50,50,50,50];
   active=0;
   message(tr("已装入社区推荐组合 · 可手动调整","Community build applied · You can adjust it manually"));
   return true;
  }
  function equip(id,index=active){
   const trait=pool.find(t=>t.id===id);
   if(!trait)return;
   if(fusionChoosing){if(!trait.id.startsWith('splice:'))return;fusionTarget=trait.label;fusionChoosing=false;paint();message(tr('已选择组合属性 ','Selected splice result ')+show(trait.label));return;}
   const result=insert(slots,index,trait,weapon);
   if(result.error){message(result.error);return;}
   awaitingRecommendation=false;
   const fusion=trait.id.startsWith('splice:')?readyFusions(slots,qualities,weapon).find(r=>r.trait.label===trait.label):null;
   slots=result.slots;
   importedStats=[];
   qualities[index]=fusion?.quality??50;
   message(tr('已装入 ','Equipped ')+show(trait.label));
   if(index<3){const empty=slots.findIndex((s,i)=>i<3&&!s);if(empty>=0)active=empty;}
   paint();
  }
   $('riven-build-slots').addEventListener('input',e=>{const index=Number(e.target.dataset?.qualitySlot),value=Number(e.target.value);if(!Number.isInteger(index)||index<0||index>3||!slots[index]||!Number.isFinite(value)||value<0||value>100)return;awaitingRecommendation=false;importedStats[index]=undefined;qualities[index]=sliderQuality(value,index);updateQualityOutputs();});
  $('riven-build-slots').addEventListener('click',e=>{const remove=e.target.closest('[data-remove-slot]'),select=e.target.closest('[data-select-slot]');if(remove){awaitingRecommendation=false;importedStats=[];slots[Number(remove.dataset.removeSlot)]=null;qualities[Number(remove.dataset.removeSlot)]=50;message(tr("已移除词条，范围已更新","Attribute removed. Ranges updated."));paint();}else if(select){fusionChoosing=false;active=Number(select.dataset.selectSlot);paint();}});
  $('riven-attribute-list').addEventListener('click',e=>{const card=e.target.closest('[data-trait-id]');if(card)equip(card.dataset.traitId);});
  $('riven-attribute-list').addEventListener('dragstart',e=>{const card=e.target.closest('[data-trait-id]');if(!card||card.disabled)return;e.dataTransfer.setData('application/x-tenno-riven-trait',card.dataset.traitId);e.dataTransfer.effectAllowed='copy';sourceId=card.dataset.traitId;});
  $('riven-attribute-list').addEventListener('dragend',()=>{sourceId=null;document.querySelectorAll('.riven-build-slot.drag-over').forEach(n=>n.classList.remove('drag-over'));});
  $('riven-build-slots').addEventListener('dragover',e=>{const slot=e.target.closest('[data-build-slot]');if(!slot||!Array.from(e.dataTransfer.types).includes('application/x-tenno-riven-trait'))return;e.preventDefault();slot.classList.add('drag-over');});
  $('riven-build-slots').addEventListener('dragleave',e=>{const slot=e.target.closest('[data-build-slot]');if(slot&&!slot.contains(e.relatedTarget))slot.classList.remove('drag-over');});
  $('riven-build-slots').addEventListener('drop',e=>{const slot=e.target.closest('[data-build-slot]');if(!slot||e.dataTransfer.files?.length)return;e.preventDefault();const id=e.dataTransfer.getData('application/x-tenno-riven-trait')||sourceId;sourceId=null;equip(id,Number(slot.dataset.buildSlot));});
  $('riven-preview-open').addEventListener('click',()=>{
   const preview=$('riven-preview');
   clearTimeout(previewAnimationTimer);
   if(preview.hidden){
    previewCard();
    preview.classList?.add('riven-preview-enter');
    previewAnimationTimer=setTimeout(()=>preview.classList?.remove('riven-preview-enter'),2500);
   }else{
    preview.classList?.remove('riven-preview-enter');
    closePreview();
   }
  });
  $('riven-copy-image').addEventListener('click',async()=>{
   const button=$('riven-copy-image'),status=$('riven-copy-status');
   if(button.disabled)return;
   button.disabled=true;
   status.textContent=tr("正在生成图片…","Generating image…");
   const png=rivenPreviewPng($('riven-preview'));
   try{
    if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
     try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
      status.textContent=tr("紫卡和评级已复制，可直接粘贴。","Riven card and rating copied.");
      return;
     }catch{
      // Clipboard permission varies by browser. Save the same PNG if copying fails.
     }
    }
    const url=URL.createObjectURL(await png);
    const link=document.createElement('a');
    link.href=url;
    link.download='riven-card.png';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent=tr("无法访问图片剪贴板，已保存 PNG。","Could not access the image clipboard. Saved a PNG.");
   }catch{
    status.textContent=tr("卡片图片生成失败，请重试。","Could not generate the card image. Try again.");
   }finally{
    button.disabled=false;
   }
  });
  $('riven-fusion-layout').addEventListener('click',event=>{const button=event.target.closest('[data-fusion-layout]');if(!button)return;fusionLayoutId=button.dataset.fusionLayout;paintFusionPlanner();});
  $('riven-fusion-target').addEventListener('click',()=>{fusionChoosing=!fusionChoosing;paint();});
  $('riven-fusion-planner').addEventListener('toggle',event=>{if(!event.target.open&&fusionChoosing){fusionChoosing=false;paint();}});
  $('riven-fusion-options').addEventListener('input',event=>{if(event.target.dataset.fusionMaterial!==undefined)changeFusionMaterial(event);});
  $('riven-fusion-options').addEventListener('click',event=>{const button=event.target.closest('[data-fusion-polarity]');if(button&&!button.disabled)changeFusionMaterial({target:button});});
  $('riven-attribute-kind').addEventListener('change',paintLibrary);
  fetch('/data/rivens/riven-community.json?v=20261224').then(r=>r.ok?r.json():null).then(result=>{
   communityLoaded=true;
   community=result?.entries&&result?.byWeapon?result:null;
   if(weapon){
    if(awaitingRecommendation&&applyCommunityBuild())paintSlots();
    paintLibrary();
    paintCommunity();
    if($('riven-preview').hidden===false)previewCard(false);
   }
   awaitingRecommendation=false;
  }).catch(()=>{communityLoaded=true;awaitingRecommendation=false;if(weapon)paintCommunity();});
  fetch('/data/rivens/riven-art.json').then(r=>r.ok?r.json():null).then(result=>{artCatalog=result;if(weapon){paintSlots();paintFusionPlanner();if($('riven-preview').hidden===false)previewCard(false);}}).catch(()=>{});
  fetch('/data/common/assets.json?v=webp-1').then(r=>r.ok?r.json():{}).then(map=>{assets=map;if(weapon)paintWeapon();}).catch(()=>{});
  function paintWeapon(){const art=assets[weapon.id];$('riven-weapon-art').hidden=!art;if(art)$('riven-weapon-art').src=art;$('riven-weapon-title').textContent=en()?weapon.name:weapon.zh;$('riven-weapon-en').textContent=en()?'':weapon.name;$('riven-variant-label').textContent=show(variantNames[variant(weapon.name)]);}
  function setWeapon(next){if(!next){weapon=null;$('riven-builder-center').hidden=true;$('riven-builder-library').hidden=true;return;}const changed=weapon?.id!==next.id;weapon=next;$('riven-builder-center').hidden=false;$('riven-builder-library').hidden=false;
   if(changed){
    importedStats=[];
    importedFooter=undefined;
    awaitingRecommendation=!communityLoaded;
    if(!applyCommunityBuild()){
     const available=traitList();
     let removed=0;
     slots=slots.map((t,i)=>{if(!t)return null;const replacement=available.find(n=>n.id===t.id);if(!replacement||(!replacement.id.startsWith('splice:')&&!eligible(replacement,weapon,i===3))){removed++;return null;}return replacement;});
     message(removed?tr('已移除 '+removed+' 条不适用于当前武器的属性','Removed '+removed+' incompatible attributes'):tr("点击属性槽位，再从右侧选择属性；也可直接拖拽。","Select a slot and choose an attribute, or drag it into a slot."));
    }
   }
   paintWeapon();paint();
  }
  return {setWeapon,prepareImport,applyImport};
 }
 const api={cardLayout,readyFusions,fusionHints,communityExpression,communityPriorities,variant,variantNames,matchOcrWeapon,ocrWeaponCandidates,layoutFor,eligible,extremes,insert,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.RivenBuilder=api;
})(globalThis);
