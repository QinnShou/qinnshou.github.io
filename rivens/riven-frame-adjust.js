// Temporary controls for aligning the card's frame artwork.
(() => {
 const preview=document.getElementById('riven-preview');
 const controls=document.createElement('details');
 controls.className='riven-frame-adjust panel';
 controls.hidden=true;
 const defaults={'top-scale':98,'top-x':3,'top-y':0,'bottom-scale':102.5,'bottom-x':2,'bottom-y':0};
 controls.innerHTML=`<summary>临时调整卡框</summary><p>缩放保持素材原始比例。X 正数向右，Y 正数向下；数值单位为当前预览像素。</p><div class="riven-frame-adjust-grid">${['top','bottom'].map((part)=>`<fieldset><legend>${part==='top'?'上框':'下框'}</legend>${[['scale','缩放 (%)',100,50,150,0.5],['x','水平 X (px)',0,-100,100,1],['y','垂直 Y (px)',0,-100,100,1]].map(([key,label,value,min,max,step])=>`<label>${label}<input type="number" data-frame="${part}-${key}" value="${value}" min="${min}" max="${max}" step="${step}"></label>`).join('')}</fieldset>`).join('')}</div><button type="button" data-frame-reset>恢复默认</button>`;
 document.getElementById('riven-copy-controls').after(controls);
 function update(input){
  const value=Number(input.value);
  if(input.value==='' || !Number.isFinite(value))return;
  preview.style.setProperty('--frame-'+input.dataset.frame,value+(input.dataset.frame.endsWith('scale')?'%':'px'));
 }
 controls.addEventListener('input',event=>{if(event.target.matches('[data-frame]'))update(event.target);});
 function reset(){
  controls.querySelectorAll('[data-frame]').forEach(input=>{
   input.value=defaults[input.dataset.frame];
   update(input);
  });
 }
 controls.querySelector('[data-frame-reset]').addEventListener('click',reset);
 reset();
})();
