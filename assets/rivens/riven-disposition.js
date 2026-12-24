(async()=>{
 const en=!!globalThis.WFI18n?.isEn,t=(zh,text)=>en?text:zh;
 const names={primary:t('主武器','Primary'),secondary:t('副武器','Secondary'),melee:t('近战','Melee'),archgun:t('空战枪械','Archgun'),companion:t('同伴武器','Companion')};
 const $=id=>document.getElementById(id),search=$('weapon-search'),category=$('weapon-category'),sort=$('weapon-sort');
 let rows,selected='all',order='change';
 try {
  const response=await fetch('/data/rivens/riven-disposition-data.json');
  if(!response.ok)throw Error(response.status);
  rows=await response.json();
 } catch {
  $('result-count').textContent=t('无法加载倾向数据，请刷新重试。','Disposition data could not be loaded. Refresh to retry.');
  return;
 }
 const baseline=row=>row[3];
 const escape=value=>String(value).replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]));
 const multiplier=value=>value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:3});
 function change(row){
  const percent=120/baseline(row)-100;
  if(Math.abs(percent)<0.05)return '0%';
  return (percent>0?'+':'−')+Math.abs(percent).toFixed(1)+'%';
 }
 function render(){
  const q=search.value.trim().toLowerCase();
  const found=rows.filter(([type,zh,en])=>(selected==='all'||selected===type)&&(!q||(zh+' '+en).toLowerCase().includes(q)));
  const compare=(a,b)=>order==='name'?a[2].localeCompare(b[2],'en'):order==='change-asc'?baseline(b)-baseline(a):baseline(a)-baseline(b);
  $('result-count').textContent=t(`${found.length} 把武器 · 各类别内按所选方式排列`,`${found.length} weapons · Sorted within each category`);
  $('weapon-groups').innerHTML=Object.entries(names).map(([type,label])=>{
   const group=found.filter(row=>row[0]===type).sort((a,b)=>compare(a,b)||a[2].localeCompare(b[2],'en'));if(!group.length)return '';
   return `<section class="weapon-group"><h2>${label} <small>${t('（','(')}${group.length}${t('）',')')}</small></h2><div class="table-scroll"><table class="disposition-table"><thead><tr><th scope="col">${t('武器','Weapon')}</th><th scope="col">${t('Narin 前倍率','Before Narin')}</th><th scope="col">${t('现在','Current')}</th><th scope="col">${t('词条数值变化','Attribute value change')}</th></tr></thead><tbody>${group.map(row=>{
    const [,zh,englishName,,isNew]=row;
    return `<tr><td><span class="weapon-name">${escape(t(zh,englishName))}</span>${isNew?t('<span class="new-label">Narin 新增</span>','<span class="new-label">New in Narin</span>'):''}${en?'':`<span class="weapon-en">${escape(englishName)}</span>`}</td><td>${multiplier(baseline(row))}${isNew?t(' <span class="new-label">统一前</span>',' <span class="new-label">Before unification</span>'):''}</td><td>1.20</td><td class="change">${change(row)}</td></tr>`;
   }).join('')}</tbody></table></div></section>`;
  }).join('')||t('<p class="empty">没有找到匹配的武器。</p>','<p class="empty">No matching weapons.</p>');
 }
 function bindButtons(group,select){
  group.addEventListener('click',event=>{
   const button=event.target.closest('button[data-value]');if(!button)return;
   group.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
   select(button.dataset.value);render();
  });
 }
 search.addEventListener('input',render);bindButtons(category,value=>selected=value);bindButtons(sort,value=>order=value);render();
})();
