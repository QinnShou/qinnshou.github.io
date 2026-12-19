(async()=>{
 const $=id=>document.getElementById(id),R=globalThis.RivenRules;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 try{
  const response=await fetch('/riven-data.json?v=20261218');if(!response.ok)throw Error('紫卡数据读取失败');const data=await response.json();let current;const builder=globalThis.RivenBuilder.create(data);
  const primeByBase=new Map();
  for(const weapon of data.weapons){
   if(/ Prime$/i.test(weapon.name)){
    primeByBase.set(weapon.family+'|'+weapon.name.slice(0,-6).toLowerCase(),weapon.id);
   }
  }
  const hiddenVersions=new Map();
  for(const weapon of data.weapons){
   if(globalThis.RivenBuilder.variant(weapon.name)!=='normal')continue;
   const primeId=primeByBase.get(weapon.family+'|'+weapon.name.toLowerCase());
   if(primeId)hiddenVersions.set(weapon.id,primeId);
  }
  const selectableWeapons=data.weapons.filter(weapon=>!hiddenVersions.has(weapon.id));
  let pinyinIndex={},pendingImport=null;
  $('riven-variant').insertAdjacentHTML('beforeend',Object.entries(globalThis.RivenBuilder.variantNames).map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join(''));
  $('riven-family').insertAdjacentHTML('beforeend',Object.entries(data.families).map(([k,f])=>`<option value="${esc(k)}">${esc(f.label)}</option>`).join(''));

  function rangeText(trait,layout,negative=false){const state=R.availability(trait,current,negative);return state===null?'资格待确认':state===false?'当前不可洗':R.formatRange(R.range(trait,layout,negative),trait);}
  function render(){
   current=selectableWeapons.find(w=>w.id===$('riven-weapon').value);builder.setWeapon(current);if(!current){$('riven-rows').innerHTML='';$('riven-name').textContent='没有匹配武器';$('riven-class').textContent='';$('splice-recipes').innerHTML='<p class="riven-note">请清除筛选或选择其他武器。</p>';return;}
   const family=data.families[current.family],query=$('trait-search').value.trim().toLowerCase();
   $('riven-weapon-current').textContent=current.zh+' · '+current.name;$('riven-name').textContent=current.zh;$('riven-class').textContent=family.label+' / '+current.name+' · '+(current.eligibility?'可洗资格：已匹配社区研究':'可洗资格：未匹配，待核实');
   $('riven-rows').innerHTML=family.traits.filter(t=>t.label.toLowerCase().includes(query)||t.id.toLowerCase().includes(query)).map(t=>`<tr><td>${esc(t.label)}${current.eligibility?.[t.researchId]?.vintage?'<small>旧版词条 · 当前不可重洗</small>':''}${t.tags.includes('PROJECTILE')?'<small>仅限适用投射物武器</small>':''}</td>${R.layouts.map(l=>`<td><span class="range-positive">${esc(rangeText(t,l))}</span>${l.negative?`<small>负面 ${esc(rangeText(t,l,true))}</small>`:''}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="5">没有匹配词条</td></tr>';
   const labels=new Set(family.traits.filter(t=>R.availability(t,current)||R.availability(t,current,true)).map(t=>t.label));
   $('splice-recipes').innerHTML=R.forFamily(current.family).map(([,a,b,result])=>{const available=labels.has(a)&&labels.has(b);return `<div class="splice${available?'':' unavailable'}"><span>${esc(a)} + ${esc(b)}</span><strong>↳ ${esc(result)}</strong>${available?'':'<small>当前基础词条池缺少材料</small>'}</div>`;}).join('');
   const url=new URL(location.href);url.searchParams.set('weapon',current.id);history.replaceState(null,'',url);
  }
  function filter(preferred){
   const query=$('riven-search').value.trim().toLowerCase(),family=$('riven-family').value,variant=$('riven-variant').value;
   const weapons=selectableWeapons.filter(w=>(!family||w.family===family)&&(!variant||globalThis.RivenBuilder.variant(w.name)===variant)&&(pendingImport?.candidates?pendingImport.candidates.has(w.id):(!query||(w.zh+' '+w.name).toLowerCase().includes(query)||(pinyinIndex[w.zh]||[]).some(value=>value.includes(query.replace(/[\s'’-]/g,''))))));
   $('riven-weapon').innerHTML=weapons.map(w=>`<option value="${esc(w.id)}">${esc(w.zh)} · ${esc(w.name)}</option>`).join('');
   const keep=!pendingImport&&weapons.some(w=>w.id===preferred);
   if(keep)$('riven-weapon').value=preferred;
   else if(current)$('riven-weapon').insertAdjacentHTML('afterbegin','<option value="" disabled selected>请点击搜索结果确认武器</option>');
   $('riven-status').textContent=`${weapons.length} / ${selectableWeapons.length} 把可选武器 · 满级紫卡 · 统一 1.2 倍率 · 本地离线数据`;
   if(pendingImport)$('riven-status').textContent=`请选择武器以应用已识别属性 · ${weapons.length} 个结果`;
   if(keep||!current&&!pendingImport)render();else $('riven-status').textContent+=' · 点击结果确认切换';
  }
  $('riven-search').addEventListener('input',()=>{if(pendingImport)pendingImport.candidates=null;filter(current?.id)});$('riven-family').addEventListener('change',()=>{if(pendingImport)pendingImport.candidates=null;filter(current?.id)});$('riven-variant').addEventListener('change',()=>{if(pendingImport)pendingImport.candidates=null;filter(current?.id)});$('riven-weapon').addEventListener('change',()=>{
   if(pendingImport){
    const chosen=selectableWeapons.find(w=>w.id===$('riven-weapon').value);
    const build=chosen&&builder.prepareImport(chosen,pendingImport.stats);
    if(!build){$('riven-ocr-ready').dataset.state='error';$('riven-ocr-availability-text').textContent='该武器无法匹配已识别的属性，请选择其他武器或重新识别。';$('riven-status').textContent='该武器无法匹配属性，请选择其他武器或重新识别。';return;}
    const footer=pendingImport.footer;pendingImport=null;$('riven-status').classList.add('riven-status-visually-hidden');render();builder.applyImport(build,footer);
    $('riven-ocr-ready').dataset.state='ready';$('riven-ocr-availability-text').textContent='已选择 '+chosen.zh+'，已填入 '+build.rolls.length+' 条属性。'+(footer?.rollsUncertain?'循环次数识别不确定，请核对。':'')+(build.partial?'部分属性根据文字片段匹配，请核对。':'')+(build.rolls.some(roll=>roll.approximate)?'部分品质按当前规则估算。':'');
   }else render();
   if(current&&$('riven-search').value.trim()){ $('riven-weapon-sidebar').classList.add('is-collapsed');$('riven-weapon-toggle').setAttribute('aria-expanded','false'); }
  });$('riven-weapon-toggle').addEventListener('click',()=>{const collapsed=$('riven-weapon-sidebar').classList.toggle('is-collapsed');$('riven-weapon-toggle').setAttribute('aria-expanded',String(!collapsed));});$('trait-search').addEventListener('input',render);
  $('riven-version').textContent=`规则核对：${data.checked} / ${data.version} · WFCD ${data.audit.wfcdCommit.slice(0,12)} (${data.audit.wfcdCommittedAt}) · 新增武器 WFCD ${data.audit.tauCommit.slice(0,12)} · 物理伤害已更新至 Tau · 原始基数快照 2026-10-22 · 融合基表 ${data.audit.fusion.baselineDate} · 资格表快照 ${data.audit.community.snapshotDate}（核对日期 ${data.audit.community.retrieved}） · 基数 SHA256：${data.sourceSha256}`;
  fetch('/riven-pinyin.json?v=20261218').then(response=>response.ok?response.json():{}).then(index=>{pinyinIndex=index;if($('riven-search').value.trim())filter(current?.id);}).catch(()=>{});
  const selected=new URL(location.href).searchParams.get('weapon')?.replace('/TnDoppelgangerGrimoire','/TnGrimoire');
  const requested=data.weapons.find(w=>w.name===selected)?.id||selected;
  filter(hiddenVersions.get(requested)||requested||selectableWeapons.find(w=>w.name==='Torid')?.id);
  function importCard({title,stats,footer}){
   const match=globalThis.RivenBuilder.matchOcrWeapon(title,data.weapons);
   if(!match){
    const fragment=title.map(line=>line.normalize('NFKC').match(/^\s*([\p{Script=Han}·]{2,})/u)?.[1]||'').sort((a,b)=>b.length-a.length)[0]||'';
    const candidates=globalThis.RivenBuilder.ocrWeaponCandidates(title,data.weapons);
    const ids=new Set(candidates.map(w=>hiddenVersions.get(w.id)||w.id));
    pendingImport={stats,footer,candidates:ids.size?ids:null};
    $('riven-search').value=fragment;
    $('riven-family').value='';$('riven-variant').value='';
    $('riven-weapon-sidebar').classList.remove('is-collapsed');$('riven-weapon-toggle').setAttribute('aria-expanded','true');
    $('riven-status').classList.remove('riven-status-visually-hidden');
    if(!ids.size)$('riven-search').value='';
    filter();$('riven-weapon').focus({preventScroll:true});$('riven-weapon-sidebar').scrollIntoView({block:'nearest'});
    return {success:true,message:ids.size?'武器名称不完整，请在武器选择中确认；属性已保留。':'未能确定武器，请在武器选择中搜索并确认；属性已保留。'};
   }
   const id=hiddenVersions.get(match.weapon.id)||match.weapon.id;
   const weapon=current?.id===id?current:selectableWeapons.find(item=>item.id===id);
   const build=weapon&&builder.prepareImport(weapon,stats);
   if(!build)return {message:'未能匹配整张卡的属性，请粘贴包含完整词条的清晰截图。'};
   if(current?.id!==weapon.id){
    for(const field of ['riven-search','riven-family','riven-variant'])$(field).value='';
    filter(weapon.id);
   }
   builder.applyImport(build,footer);
   const message='已识别 '+weapon.zh+'，已填入 '+build.rolls.length+' 条属性。';
   return {success:true,message:message+(footer?.rollsUncertain?'循环次数识别不确定，请核对。':'')+(match.approximate?'武器名称有一个字缺失或识别不清，请核对。':'')+(build.partial?'部分属性根据文字片段匹配，请核对。':'')+
    (build.rolls.some(roll=>roll.approximate)?'部分品质按当前规则估算。':'')};
  }
  import('./riven-ocr.mjs?v=20261218-split').then(({enableRivenOcr})=>enableRivenOcr(importCard,()=>{if(pendingImport){pendingImport=null;$('riven-status').classList.add('riven-status-visually-hidden');$('riven-search').value='';filter(current?.id);}})).catch(console.error);
 }catch(error){$('riven-status').textContent='加载失败：'+error.message;}
})();
