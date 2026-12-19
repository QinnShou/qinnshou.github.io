(async()=>{
 const $=id=>document.getElementById(id),R=globalThis.RivenRules;
 const en=!!globalThis.WFI18n?.isEn,t=(zh,enText)=>en?enText:zh;
 const label=(zh,family)=>R.displayLabel(zh,family);
 const weaponLabel=w=>en?w.name:w.zh+' · '+w.name;
 const weaponName=w=>en?w.name:w.zh;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 try{
  const response=await fetch('/riven-data.json?v=20261218');if(!response.ok)throw Error(t("紫卡数据读取失败","Could not load Riven data"));const data=await response.json();let current;const builder=globalThis.RivenBuilder.create(data);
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
  $('riven-variant').insertAdjacentHTML('beforeend',Object.entries(globalThis.RivenBuilder.variantNames).map(([id,variantLabel])=>`<option value="${id}">${esc(label(variantLabel))}</option>`).join(''));
  $('riven-family').insertAdjacentHTML('beforeend',Object.entries(data.families).map(([k,f])=>`<option value="${esc(k)}">${esc(label(f.label))}</option>`).join(''));

  function rangeText(trait,layout,negative=false){const state=R.availability(trait,current,negative);return state===null?t("资格待确认","Eligibility unverified"):state===false?t("当前不可洗","Cannot roll currently"):R.formatRange(R.range(trait,layout,negative),trait);}
  function render(){
   current=selectableWeapons.find(w=>w.id===$('riven-weapon').value);builder.setWeapon(current);if(!current){$('riven-rows').innerHTML='';$('riven-name').textContent=t("没有匹配武器","No matching weapons");$('riven-class').textContent='';$('splice-recipes').innerHTML=t('<p class="riven-note">请清除筛选或选择其他武器。</p>','<p class="riven-note">Clear the filters or choose another weapon.</p>');return;}
   const family=data.families[current.family],query=$('trait-search').value.trim().toLowerCase();
   $('riven-weapon-current').textContent=weaponLabel(current);$('riven-name').textContent=weaponName(current);$('riven-class').textContent=label(family.label)+(en?'':' / '+current.name)+' · '+(current.eligibility?t("可洗资格：已匹配社区研究","Roll eligibility: matched to community research"):t("可洗资格：未匹配，待核实","Roll eligibility: unverified"));
   $('riven-rows').innerHTML=family.traits.filter(t=>[t.label,R.englishLabel(t.label,current.family)].some(name=>name.toLowerCase().includes(query))||t.id.toLowerCase().includes(query)).map(trait=>`<tr><td>${esc(label(trait.label,current.family))}${current.eligibility?.[trait.researchId]?.vintage?t('<small>旧版词条 · 当前不可重洗</small>','<small>Legacy attribute · no longer rerollable</small>'):''}${trait.tags.includes('PROJECTILE')?t('<small>仅限适用投射物武器</small>','<small>Eligible projectile weapons only</small>'):''}</td>${R.layouts.map(l=>`<td><span class="range-positive">${esc(rangeText(trait,l))}</span>${l.negative?`<small>${t('负面','Negative')} ${esc(rangeText(trait,l,true))}</small>`:''}</td>`).join('')}</tr>`).join('')||t('<tr><td colspan="5">没有匹配词条</td></tr>','<tr><td colspan="5">No matching attributes</td></tr>');
   const labels=new Set(family.traits.filter(t=>R.availability(t,current)||R.availability(t,current,true)).map(t=>t.label));
   $('splice-recipes').innerHTML=R.forFamily(current.family).map(([,a,b,result])=>{const available=labels.has(a)&&labels.has(b);return `<div class="splice${available?'':' unavailable'}"><span>${esc(label(a,current.family))} + ${esc(label(b,current.family))}</span><strong>↳ ${esc(label(result,current.family))}</strong>${available?'':t('<small>当前基础词条池缺少材料</small>','<small>Required base attributes unavailable</small>')}</div>`;}).join('');
   const url=new URL(location.href);url.searchParams.set('weapon',current.id);history.replaceState(null,'',url);
  }
  function filter(preferred){
   const query=$('riven-search').value.trim().toLowerCase(),family=$('riven-family').value,variant=$('riven-variant').value;
   const weapons=selectableWeapons.filter(w=>(!family||w.family===family)&&(!variant||globalThis.RivenBuilder.variant(w.name)===variant)&&(pendingImport?.candidates?pendingImport.candidates.has(w.id):(!query||(w.zh+' '+w.name).toLowerCase().includes(query)||(pinyinIndex[w.zh]||[]).some(value=>value.includes(query.replace(/[\s'’-]/g,''))))));
   $('riven-weapon').innerHTML=weapons.map(w=>`<option value="${esc(w.id)}">${esc(weaponLabel(w))}</option>`).join('');
   const keep=!pendingImport&&weapons.some(w=>w.id===preferred);
   if(keep)$('riven-weapon').value=preferred;
   else if(current)$('riven-weapon').insertAdjacentHTML('afterbegin',t('<option value="" disabled selected>请点击搜索结果确认武器</option>','<option value="" disabled selected>Select a result to confirm</option>'));
   $('riven-status').textContent=t(`${weapons.length} / ${selectableWeapons.length} 把可选武器 · 满级紫卡 · 统一 1.2 倍率 · 本地离线数据`,`${weapons.length} / ${selectableWeapons.length} weapons · Max rank · Unified 1.2× multiplier · Local snapshot`);
   if(pendingImport)$('riven-status').textContent=t(`请选择武器以应用已识别属性 · ${weapons.length} 个结果`,`Choose a weapon to apply the recognized stats · ${weapons.length} results`);
   if(keep||!current&&!pendingImport)render();else $('riven-status').textContent+=t(" · 点击结果确认切换"," · Select a result to confirm");
  }
  $('riven-search').addEventListener('input',()=>{if(pendingImport)pendingImport.candidates=null;filter(current?.id)});$('riven-family').addEventListener('change',()=>{if(pendingImport)pendingImport.candidates=null;filter(current?.id)});$('riven-variant').addEventListener('change',()=>{if(pendingImport)pendingImport.candidates=null;filter(current?.id)});$('riven-weapon').addEventListener('change',()=>{
   if(pendingImport){
    const chosen=selectableWeapons.find(w=>w.id===$('riven-weapon').value);
    const build=chosen&&builder.prepareImport(chosen,pendingImport.stats);
    if(!build){$('riven-ocr-ready').dataset.state='error';$('riven-ocr-availability-text').textContent=t("该武器无法匹配已识别的属性，请选择其他武器或重新识别。","The recognized attributes do not match this weapon. Choose another weapon or scan again.");$('riven-status').textContent=t("该武器无法匹配属性，请选择其他武器或重新识别。","Attributes could not be matched. Choose another weapon or scan again.");return;}
    const footer=pendingImport.footer;pendingImport=null;$('riven-status').classList.add('riven-status-visually-hidden');render();builder.applyImport(build,footer);
    $('riven-ocr-ready').dataset.state='ready';$('riven-ocr-availability-text').textContent=t('已选择 '+chosen.zh+'，已填入 '+build.rolls.length+' 条属性。', 'Selected '+chosen.name+' and imported '+build.rolls.length+' attributes.')+(footer?.rollsUncertain?t("循环次数识别不确定，请核对。"," The reroll count is uncertain; please verify."):'')+(build.partial?t("部分属性根据文字片段匹配，请核对。"," Some attributes were matched from partial text; please verify."):'')+(build.rolls.some(roll=>roll.approximate)?t("部分品质按当前规则估算。"," Some roll qualities were estimated."):'');
   }else render();
   if(current&&$('riven-search').value.trim()){ $('riven-weapon-sidebar').classList.add('is-collapsed');$('riven-weapon-toggle').setAttribute('aria-expanded','false'); }
  });$('riven-weapon-toggle').addEventListener('click',()=>{const collapsed=$('riven-weapon-sidebar').classList.toggle('is-collapsed');$('riven-weapon-toggle').setAttribute('aria-expanded',String(!collapsed));});$('trait-search').addEventListener('input',render);
  $('riven-version').textContent=t(`规则核对：${data.checked} / ${data.version} · WFCD ${data.audit.wfcdCommit.slice(0,12)} (${data.audit.wfcdCommittedAt}) · 新增武器 WFCD ${data.audit.tauCommit.slice(0,12)} · 物理伤害已更新至 Tau · 原始基数快照 2026-10-22 · 融合基表 ${data.audit.fusion.baselineDate} · 资格表快照 ${data.audit.community.snapshotDate}（核对日期 ${data.audit.community.retrieved}） · 基数 SHA256：${data.sourceSha256}`,`Rules checked: ${data.checked} / ${data.version} · WFCD ${data.audit.wfcdCommit.slice(0,12)} (${data.audit.wfcdCommittedAt}) · New weapons WFCD ${data.audit.tauCommit.slice(0,12)} · Physical damage updated for Tau · Base snapshot 2026-10-22 · Splicing baseline ${data.audit.fusion.baselineDate} · Eligibility snapshot ${data.audit.community.snapshotDate} (checked ${data.audit.community.retrieved} ) · Base SHA256: ${data.sourceSha256}`);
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
    return {success:true,message:ids.size?t("武器名称不完整，请在武器选择中确认；属性已保留。","The weapon name is incomplete. Confirm it in the weapon selector; the recognized stats were kept."):t("未能确定武器，请在武器选择中搜索并确认；属性已保留。","Weapon not identified. Search and confirm it in the weapon selector; the recognized stats were kept.")};
   }
   const id=hiddenVersions.get(match.weapon.id)||match.weapon.id;
   const weapon=current?.id===id?current:selectableWeapons.find(item=>item.id===id);
   const build=weapon&&builder.prepareImport(weapon,stats);
   if(!build)return {message:t("未能匹配整张卡的属性，请粘贴包含完整词条的清晰截图。","Could not match all card attributes. Paste a clear screenshot showing every attribute.")};
   if(current?.id!==weapon.id){
    for(const field of ['riven-search','riven-family','riven-variant'])$(field).value='';
    filter(weapon.id);
   }
   builder.applyImport(build,footer);
   const message=t('已识别 '+weapon.zh+'，已填入 '+build.rolls.length+' 条属性。','Recognized '+weapon.name+' and imported '+build.rolls.length+' attributes.');
   return {success:true,message:message+(footer?.rollsUncertain?t("循环次数识别不确定，请核对。"," The reroll count is uncertain; please verify."):'')+(match.approximate?t("武器名称有一个字缺失或识别不清，请核对。"," The weapon name was partially recognized; please verify."):'')+(build.partial?t("部分属性根据文字片段匹配，请核对。"," Some attributes were matched from partial text; please verify."):'')+
    (build.rolls.some(roll=>roll.approximate)?t("部分品质按当前规则估算。"," Some roll qualities were estimated."):'')};
  }
  import('./riven-ocr.mjs?v=20261219-bilingual').then(({enableRivenOcr})=>enableRivenOcr(importCard,()=>{if(pendingImport){pendingImport=null;$('riven-status').classList.add('riven-status-visually-hidden');$('riven-search').value='';filter(current?.id);}})).catch(console.error);
 }catch(error){$('riven-status').textContent=t("加载失败：","Load failed: ")+error.message;}
})();
