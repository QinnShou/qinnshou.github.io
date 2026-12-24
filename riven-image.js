// Capture the card and ratings with their current artwork and layout.
async function rivenPreviewPng(preview) {
 preview.classList.add('riven-exporting');
 const {width,height}=preview.getBoundingClientRect();
 const clone=preview.cloneNode(true);
 const originals=[preview,...preview.querySelectorAll('*')];
 const copies=[clone,...clone.querySelectorAll('*')];
 const resources=new Map();
 const styles=[];
 function imageData(url){
  const absolute=new URL(url,document.baseURI).href;
  if(!resources.has(absolute))resources.set(absolute,fetch(absolute).then(response=>{
   if(!response.ok)throw Error(globalThis.WFI18n?.isEn?'Could not load card artwork':'无法读取卡面素材');
   return response.blob();
  }).then(blob=>new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=reject;
   reader.readAsDataURL(blob);
  })));
  return resources.get(absolute);
 }
 async function inlineImages(value){
  const urls=[...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
  const replacements=await Promise.all(urls.map(async match=>[match[0],await imageData(match[1])]));
  for(const [original,data] of replacements)value=value.replace(original,`url("${data}")`);
  return value;
 }
 function styleText(computed){
  return Array.from(computed,property=>`${property}:${computed.getPropertyValue(property)};`).join('');
 }
 const jobs=[];
 originals.forEach((node,index)=>{
  let copy=copies[index];
  // cloneNode does not preserve the bitmap of a live canvas.
  if(node.matches('riven-card-frame canvas')){
   if(getComputedStyle(node).display==='none'){copy.remove();return;}
   const snapshot=new Image();
   snapshot.src=node.toDataURL();
   copy.replaceWith(snapshot);
   copy=snapshot;
  }
  if(node.matches('#riven-copy-image, #riven-copy-status')){copy.remove();return;}
  const computed=getComputedStyle(node);
  if(node.tagName==='IMG'&&Number(computed.opacity)===0){copy.remove();return;}
  copy.setAttribute('data-capture',index);
  copy.removeAttribute('style');
  jobs.push(inlineImages(styleText(computed)).then(value=>{
   copy.style.cssText=value;
   copy.style.animation='none';
   copy.style.transition='none';
   if(node.closest('.riven-preview-card')&&node.tagName!=='I'&&(computed.display==='inline'||computed.display==='inline-block')){
    copy.style.width='auto';
    copy.style.height='auto';
   }
   if(node.matches('.riven-preview-footer span')){
    copy.style.whiteSpace='nowrap';
    copy.style.width='auto';
    copy.style.height='auto';
    copy.style.flexShrink='0';
   }
   if(index===0)Object.assign(copy.style,{width:width+'px',height:height+'px',margin:'0',borderRadius:'0'});
  }));
  if(node.tagName==='IMG')jobs.push(imageData(node.currentSrc||node.src).then(data=>{copy.src=data;}));
  for(const pseudo of ['::before','::after']){
   const style=getComputedStyle(node,pseudo);
   if(style.content==='none'||style.content==='normal')continue;
   jobs.push(inlineImages(styleText(style)).then(value=>{
    styles.push(`[data-capture="${index}"]${pseudo}{${value}animation:none;}`);
   }));
  }
 });
 preview.classList.remove('riven-exporting');
 await Promise.all(jobs);
 const body=new XMLSerializer().serializeToString(clone);
 const padding=0;
 const fullWidth=Math.ceil(width),fullHeight=Math.ceil(height);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${fullWidth}" height="${fullHeight}"><foreignObject x="${padding}" y="${padding}" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${styles.join('').replaceAll('&','&amp;').replaceAll('<','&lt;')}</style>${body}</div></foreignObject></svg>`;
 const image=new Image();
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 await image.decode();
 const canvas=document.createElement('canvas');
 canvas.width=fullWidth*2;
 canvas.height=fullHeight*2;
 const context=canvas.getContext('2d');
 context.fillStyle='#21162b';
 context.fillRect(0,0,canvas.width,canvas.height);
 context.drawImage(image,0,0,canvas.width,canvas.height);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error(globalThis.WFI18n?.isEn?'Could not generate PNG':'无法生成 PNG')),'image/png'));
}
