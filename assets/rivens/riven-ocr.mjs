const t=(zh,en)=>globalThis.WFI18n?.isEn?en:zh;
const progress = document.getElementById('riven-ocr-progress');
const indicator = document.getElementById('riven-ocr-ready');
const availability = document.getElementById('riven-ocr-availability-text');
const errorDetail = document.getElementById('riven-ocr-error-detail');
const assets = [
  // Shared WebAssembly and script slices, identical on localhost and Pages.
  ["shared-75fa0aa0c8d9347a.bin",10154696,"application/octet-stream","shared"],
  ["sdk-f3511b7419c16343.bin",329516,"text/javascript",152682],
  ["worker-cc5ff81a2c9de7d9.bin",1186790,"text/javascript",354021],
  ['det-model.txt', 1792000, 'application/octet-stream'],
  ['rec-model.txt', 4526080, 'application/octet-stream'],
  ['ort-wasm-simd-threaded.mjs', 24274, 'text/javascript'],
  ['ort-wasm-simd-threaded.wasm', 12361745, 'application/wasm'],
];
let engine;
let busy = false;

function setStatus(state, label) {
  indicator.dataset.state = state;
  availability.textContent = label;
  errorDetail.hidden = true;
  errorDetail.textContent = '';
}

function setProgress(label, value) {
  setStatus('busy', label);
  progress.hidden = false;
  if (value === undefined) progress.removeAttribute('value');
  else progress.value = value;
}

const openCache = () => globalThis.caches?.open('tenno-riven-ocr-0.4.2-v1').catch(() => null);

function readAssets(cache) {
  return Promise.all(assets.map(async ([name, size, type, offset]) => {
    const url = new URL(`/ocr-v6-tiny/${name}`, import.meta.url).href;
    const cached = await cache?.match(url).catch(() => undefined);
    if (cached && Number(cached.headers.get('Content-Length')) !== size) {
      await cache.delete(url).catch(() => {});
      return { url, size, type, offset };
    }
    return { url, size, type, cached, offset };
  }));
}

async function updateIndicator() {
  const entries = await readAssets(await openCache());
  const cached = entries.every(entry => entry.cached);
  if (!busy) setStatus(cached ? 'ready' : 'missing',
    engine ? t("OCR 已就绪","OCR ready") : cached ? t("OCR 组件已缓存，将在识别时启动","OCR files cached; the engine will start on the first scan") :
      t('首次使用需要下载 OCR 组件（约 ','First use downloads OCR files (about ') + (entries.reduce((sum,e)=>sum+(e.cached ? 0 : e.size),0)/1e6).toFixed(1) + t(' MB）',' MB)'));
}

async function loadEngine() {
  const cache = await openCache();
  const entries = await readAssets(cache);
  const missing = entries.reduce((total, entry) => total + (entry.cached ? 0 : entry.size), 0);
  const label = t(`首次识别需下载 OCR 组件（约 ${(missing / 1e6).toFixed(1)} MB 文件）`,`First scan downloads about ${(missing / 1e6).toFixed(1)} MB of OCR files`);
  if (missing) setProgress(label, 0);
  else setProgress(t("正在加载 OCR","Loading OCR"));

  let loaded = 0;
  let stage = t("读取 OCR 组件","Reading OCR files");
  let code = 'OCR-CACHE';
  const urls = [];
  try {
    let shared;
    for (const { url, size, type, cached, offset } of entries) {
      stage = `${cached ? t("读取缓存","Reading cache") : t("下载组件","Downloading file")} ${new URL(url).pathname.split('/').pop()}`;
      code = cached ? 'OCR-CACHE' : 'OCR-DOWNLOAD';
      let response = cached;
      if (!response) {
        const download = await fetch(url, { cache: 'no-store' });
        if (!download.ok) throw new Error(t("OCR 组件下载失败","OCR file download failed"));
        const chunks = [];
        let received = 0;
        for await (const chunk of download.body) {
          chunks.push(chunk);
          received += chunk.byteLength;
          loaded += chunk.byteLength;
          progress.value = Math.min(1, loaded / missing);
        }
        if (received !== size) throw new Error(t("OCR 组件下载不完整","Incomplete OCR download"));
        response = new Response(new Blob(chunks, { type }), {
          headers: { 'Content-Type': type, 'Content-Length': String(size) },
        });
        await cache?.put(url, response.clone()).catch(() => {});
      }
      let blob = await response.blob();
      if (offset === 'shared') {
        shared = blob;
        continue;
      }
      if (Number.isInteger(offset)) {
        blob = new Blob([blob.slice(0, offset), shared, blob.slice(offset)], { type });
      }
      urls.push(URL.createObjectURL(blob));
    }
    setProgress(t("正在加载 OCR","Loading OCR"));
    const [sdk, worker, det, rec, mjs, wasm] = urls;
    stage = t("加载 OCR 脚本","Loading OCR scripts");
    code = 'OCR-SCRIPT';
    const { PaddleOCR } = await import(sdk);
    stage = t("启动 OCR 引擎","Starting OCR engine");
    code = 'OCR-INIT';
    return await PaddleOCR.create({
      worker: { createWorker: () => new Worker(worker, { type: 'module' }) },
      textDetectionModelName: 'PP-OCRv6_tiny_det',
      textRecognitionModelName: 'PP-OCRv6_tiny_rec',
      textDetectionModelAsset: { url: det },
      textRecognitionModelAsset: { url: rec },
      ortOptions: { backend: 'wasm', numThreads: 1, wasmPaths: { mjs, wasm } },
    });
  } catch (error) {
    const failure = new Error(`${stage}：${error?.name || 'Error'}: ${error?.message || String(error)}`);
    failure.code = code;
    throw failure;
  } finally {
    urls.forEach(url => URL.revokeObjectURL(url));
  }
}

const signedPattern=/[+\-−]\s*\d+(?:[.,]\d+)?\s*%?/g;
function readStat(line){
 const holstered=/^收起武器时弹匣每秒自动装填$|^Magazine (?:Reload|Refill)(?: per second)? While Holstered$/i;
 const matches=[...line.matchAll(signedPattern)];
 let m,preview=false,suspect=false;
 if(matches.length>1){
  // Level-up preview explicitly displays old and new signed percentages on
  // the same row; the rightmost value is the target (largest magnitude).
  if(matches.length!==2||!matches.every(x=>x[0].includes('%'))||
     matches[0][0][0].replace('−','-')!==matches[1][0][0].replace('−','-')||
     Math.abs(parseValue(matches[1][0]))<Math.abs(parseValue(matches[0][0])))return {suspect:true};
  m=matches[1];preview=true;
 }else m=matches[0];
 if(!m){
  const faction=line.match(/^(?:[0-9○〇Ooθ]\s*)?([×xX]\s*\d+(?:[.,]\d+)?)(?=\s*对|\s*Damage)/i);
  if(faction){m=[faction[1]];m.index=faction[0].indexOf(faction[1]);}
  else{
   const leading=line.match(/^(.*?)\s+(\d+(?:[.,]\d+)?\s*%)$/);
   if(leading&&holstered.test(leading[1])){m=[leading[2]];m.index=leading[0].lastIndexOf(leading[2]);}
   else if(/^收起武器时弹匣每秒自动装填\s*\d/.test(line))m=/\d+(?:[.,]\d+)?\s*%?/.exec(line);
   else return null;
  }
 }
 const prefix=line.slice(0,m.index).trim();
 const name=holstered.test(prefix)?prefix:line.slice(m.index+m[0].length).replace(/^[^\p{L}\p{N}]+/u,'').replace(/^本(?=冰冻伤害)/,'');
 const value=parseValue(m[0]);
 return {name,value,preview,suspect:!Number.isFinite(value)};
}
function parseValue(s){
 const value=s.replace(/[\s%]/g,'').replace('−','-').replace(',','.');
 return /^[×xX]/.test(value)?Math.round((Number(value.slice(1))-1)*10000)/100:Number(value);
}
const bounds = item => {
  if (!item.poly?.length) return null;
  const xs = item.poly.map(point => point[0]), ys = item.poly.map(point => point[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

function readFooter(items, firstStat) {
  const rankPattern = /^(?:段位|MR|Mastery\s+Rank)\s*[:：]?\s*(\d{1,2})(?=\s|[⟲↻↺]|$)/i;
  const rollPattern = /^(?:循环(?:次数)?\s*[：:]?|(?:Rolls?|Rerolls?)\s*[：:]?|[⟲↻↺○〇Oo])\s*(\d+)\s*次?$/i;
  const statBox = bounds(firstStat || {});
  const rankItem = items.find(item => {
    if (!rankPattern.test(item.text)) return false;
    const box = bounds(item);
    if (!statBox || !box) return true;
    const center = (box.left + box.right) / 2, width = statBox.right - statBox.left;
    return center >= statBox.left - width * 0.5 && center <= statBox.right + width * 0.5;
  });
  const rankMatch = rankItem?.text.match(rankPattern);
  if(rankItem&&Object.prototype.hasOwnProperty.call(rankItem,'rollDigits')){
    const rank=Number(rankMatch?.[1]),rolls=rankItem.rollDigits===null?undefined:Number(rankItem.rollDigits);
    return {rank:rank>=8&&rank<=16?rank:undefined,rolls:Number.isSafeInteger(rolls)&&rolls>=0?rolls:undefined,...(rolls===undefined?{rollsUncertain:true}:{})};
  }
  const rank = Number(rankMatch?.[1]);
  const inlineCount = rankMatch ? rankItem.text.slice(rankMatch[0].length).trim() : '';
  const rankBox = bounds(rankItem || {});
  const row = rankBox ? items.filter(item => {
    const box = bounds(item);
    if (!box) return false;
    const middle = (rankBox.top + rankBox.bottom) / 2;
    const width = rankBox.right - rankBox.left;
    return box.top <= middle && box.bottom >= middle && box.left >= rankBox.left && box.left <= rankBox.right + width * 6;
  }) : (statBox ? [] : items);
  const labeledRolls = [inlineCount, ...row.map(item => item.text)]
    .map(text => text?.match(rollPattern)?.[1]).find(value => value !== undefined);

  // Do not guess a naked number from the footer. The circular glyph can
  // look like a digit; the pixel recrop above or an explicit label is needed.
  const rolls=labeledRolls===undefined?undefined:Number(labeledRolls);
  return {rank:rank>=8&&rank<=16?rank:undefined,
    rolls:Number.isSafeInteger(rolls)&&rolls>=0?rolls:undefined,
    ...(rolls===undefined?{rollsUncertain:true}:{})};
}

export function readCard(items) {
  const stats = [];
  const title = [];
  const titleItems = [];
  const lines = items.map(item => ({ ...item, text: item.text.trim().normalize('NFKC') }));
  let lastStat = -1;
  let firstStat, incomplete=false, preview=false;
  for (const [index, { text: line }] of lines.entries()) {
    const itemBox = bounds(lines[index]), firstBox = bounds(firstStat || {});
    const inColumn = !firstBox || !itemBox || (itemBox.left + itemBox.right) / 2 >= firstBox.left - (firstBox.right - firstBox.left) * 0.5 && (itemBox.left + itemBox.right) / 2 <= firstBox.right + (firstBox.right - firstBox.left) * 0.5;
    if (stats.length && inColumn && /^(?:段位|MR|Mastery\s+Rank)\s*[:：]?\s*\d{1,2}(?=\s|[⟲↻↺]|$)/i.test(line)) break;
    const matched=inColumn&&readStat(line);
    if(matched?.suspect){incomplete=true;continue;}
    if(matched){
      firstStat ??= lines[index];
      stats.push({name:matched.name,value:matched.value});
      preview ||= matched.preview;
      lastStat=index;
    } else if(stats.length&&inColumn&&(/^[^\p{L}]{0,3}\d+(?:[.,]\d+)?\s*%/.test(line)||/^[A-Za-z]\.\d+.*对/.test(line))){
      // A stat-like row with a damaged sign/multiplier must not silently vanish.
      incomplete=true;
    } else if (stats.length && inColumn && (/^\p{Script=Han}{1,3}$/u.test(line) || /^时\s*[×xX]\s*2\s*\)$/.test(line) || /^[\p{Script=Latin} ]{2,32}$/u.test(line) && /^(?:damage|chance|duration|count|speed|reload|while holstered|per second while holstered|for bows)\b/i.test(line)) &&
      (!itemBox || !bounds(lines[lastStat]) || itemBox.top - bounds(lines[lastStat]).bottom <= (bounds(lines[lastStat]).bottom - bounds(lines[lastStat]).top) * 1.5)) {
      stats.at(-1).name += (/^[\p{Script=Latin} ]{2,}$/u.test(line) ? ' ' : '') + line;
    } else if (!stats.length) { title.push(line); titleItems.push(lines[index]); }
  }
  for (const stat of stats) stat.name = stat.name.replace(/\s*\((?:重击时\s*[×xX]\s*2|弓类武器效果加倍|[×x]\s*2\s+(?:for Bows|on Heavy Attacks?)|doubled for Bows)\s*\)\s*$/i, '');
  if (firstStat?.poly?.length && titleItems.some(item => item.poly?.length)) {
    const xs = firstStat.poly.map(point => point[0]), ys = firstStat.poly.map(point => point[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys);
    const height = Math.max(...ys) - top;
    const nearby = titleItems.filter(item => {
      if (!item.poly?.length) return false;
      const x = item.poly.map(point => point[0]), y = item.poly.map(point => point[1]);
      const center = (Math.min(...x) + Math.max(...x)) / 2, bottom = Math.max(...y);
      const middleY = (Math.min(...y) + bottom) / 2;
      return center >= left && center <= right && middleY < top && bottom <= top + height * 0.6 && bottom >= top - height * 7;
    });
    title.splice(0, title.length, ...nearby.map(item => item.text));
    for (let i = 0; i < nearby.length; i++) for (let j = i + 1; j < nearby.length; j++) {
      const a = bounds(nearby[i]), b = bounds(nearby[j]);
      const height = Math.max(a.bottom - a.top, b.bottom - b.top);
      if (Math.abs(a.top - b.top) <= height * 0.5 && b.left >= a.right && b.left - a.right <= height * 1.5)
        title.unshift(nearby[i].text + nearby[j].text);
    }
  }
  let region;
  if(firstStat?.poly?.length){
    const first=bounds(firstStat),h=first.bottom-first.top;
    const nearby=lines.filter(item=>{
      const box=bounds(item);if(!box)return false;
      const middle=(box.left+box.right)/2;
      return Math.abs(middle-(first.left+first.right)/2)<(first.right-first.left)*.6&&
       box.top>=first.top-h*4.2&&box.top<=first.top+h*7.5;
    }).map(bounds);
    const main=nearby.filter(box=>box.right-box.left>h*2.2);
    const xs=main.map(box=>(box.left+box.right)/2).sort((a,b)=>a-b);
    const center=xs.length?xs[Math.floor(xs.length/2)]:(first.left+first.right)/2;
    const width=Math.max(first.right-first.left,...main.map(box=>box.right-box.left));
    const last=bounds(lines[lastStat]||firstStat);
    region={l:center-width*.72,r:center+width*.72,t:Math.min(first.top-h*1.5,...main.map(box=>box.top))-h*.45,
      b:Math.max(last.bottom+h*3.5,first.top+h*5.8)};
  }
  const footer=readFooter(lines.slice(lastStat+1),firstStat);
  return {title,stats,footer,incomplete,preview,region};
}


const rankText=/^(?:段位|MR|Mastery\s+Rank)\s*[:：]?\s*\d{1,2}(?=\s|[⟲↻↺]|$)/i;
function cropCanvas(image,{l,t,r,b},scale=1,padding=0){
 l=Math.max(0,l);t=Math.max(0,t);r=Math.min(image.width,r);b=Math.min(image.height,b);
 const width=Math.max(1,Math.ceil(r-l)),height=Math.max(1,Math.ceil(b-t)),canvas=document.createElement('canvas');
 canvas.width=width*scale+padding*2;canvas.height=height*scale+padding*2;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#17131e';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(image,l,t,r-l,b-t,padding,padding,width*scale,height*scale);
 return canvas;
}
async function canvasFile(canvas){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 canvas.width=canvas.height=0;
 if(!blob)throw Error(t("局部图片处理失败","Could not prepare the crop"));
 return new File([blob],'riven-crop.png',{type:blob.type});
}
// Recover the real roll digits independently from the circular-arrow glyph.
// The website uses a different detector/recognizer than the mini-program;
// split the footer using the visible glyph's ink and re-scan with the same WASM SDK.
async function recoverFooter(image,items){
 const rank=items.find(item=>rankText.test(item.text)&&item.poly?.length);
 const stat=items.find(item=>readStat(item.text)?.name&&item.poly?.length);
 if(!rank||!stat)return;
 const rb=bounds(rank),sb=bounds(stat),mid=(rb.top+rb.bottom)/2,h=rb.bottom-rb.top,center=(sb.left+sb.right)/2;
 const candidates=items.filter(item=>{
  if(item===rank||!item.poly?.length)return false;
  const q=bounds(item);
  return q.left>rb.right&&q.top<=mid+h*.27&&q.bottom>=mid-h*.27&&/^[⟲↻↺○〇Oo]?\s*\d+\s*$/.test(item.text);
 });
 if(candidates.length>1){rank.rollDigits=null;return;}
 const candidate=candidates[0],box=candidate&&bounds(candidate);
 let {l,t,r,b}=box?{l:box.left,t:box.top,r:box.right,b:box.bottom}:{l:center+(center-rb.left)*.15,t:rb.top-h*.15,r:2*center-rb.left+h*.4,b:rb.bottom+h*.15};
 l=Math.max(0,l);t=Math.max(0,t);r=Math.min(image.width,r);b=Math.min(image.height,b);
 if(r-l<4||b-t<4){rank.rollDigits=null;return;}
 const canvas=cropCanvas(image,{l,t,r,b}),pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,runs=[];
 for(let x=0;x<canvas.width;x++){
  let n=0;
  for(let y=Math.floor(canvas.height*.23);y<canvas.height*.77;y++){
   const i=(y*canvas.width+x)*4;
   if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>160)n++;
  }
  if(n>=Math.max(2,canvas.height*.07)){
   if(runs.length&&x-runs.at(-1)[1]<3)runs.at(-1)[1]=x;else runs.push([x,x]);
  }
 }
 canvas.width=canvas.height=0;
 if(runs.length<2){rank.rollDigits=null;return;}
 let markerEnd=runs[0][1],j=1;
 const glyphHeight=Math.min(h,b-t);
 while(j<runs.length&&runs[j][0]-markerEnd<glyphHeight*.4&&runs[j][1]-runs[0][0]<glyphHeight*.95)markerEnd=runs[j++][1];
 if(!runs[j]){rank.rollDigits=null;return;}
 const gap=runs[j][0]-markerEnd;
 if(gap<2){rank.rollDigits=null;return;}
 async function digits(left){
  const file=await canvasFile(cropCanvas(image,{l:Math.min(r-4,left),t,r,b},Math.max(2,Math.ceil(90/(b-t))),12));
  const [read]=await engine.predict(file);
  return read.items.map(item=>item.text).join(' ').trim();
 }
 const raw=candidate?candidate.text:await digits(l);
 const original=raw.match(/\d+/)?.[0];
 const votes=new Map();
 const cuts=[...new Set([.2,.45,.7].map(k=>l+markerEnd+Math.max(1,Math.floor(gap*k))))];
 for(const cut of cuts){
  const text=await digits(cut),value=text.match(/^[()\s⟲↻↺○〇Oo]*(0|[1-9]\d*)$/)?.[1];
  if(value&&(original===value||original?.length===value.length+1&&original.endsWith(value))){
   votes.set(value,(votes.get(value)||0)+1);
  }
 }
 const agreed=[...votes].filter(([,count])=>count>=2);
 rank.rollDigits=agreed.length===1?agreed[0][0]:null;
}
async function scanCard(file){
 const [card]=await engine.predict(file);
 try{
  const bitmap=await createImageBitmap(file);
  try{await recoverFooter(bitmap,card.items);card.width=bitmap.width;card.height=bitmap.height;}
  finally{bitmap.close();}
 }catch{
  // The optional number recrop failed. Leave unknown rather than fabricate it.
  for(const item of card.items)if(rankText.test(item.text))item.rollDigits=null;
 }
 return card;
}
async function scanRegion(file,region){
 const bitmap=await createImageBitmap(file);
 try{return await scanCard(await canvasFile(cropCanvas(bitmap,region)));}
 finally{bitmap.close();}
}

export async function prepareOcrImage(image) {
  const bitmap = await createImageBitmap(image);
  try {
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1) return image;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    canvas.width = canvas.height = 0;
    if (!blob) throw new Error(t("图片缩放失败","Could not resize image"));
    return new File([blob], 'riven-ocr.jpg', { type: blob.type });
  } finally {
    bitmap.close();
  }
}

export function enableRivenOcr(importCard, onStart = () => {}, inspect = () => ({valid:true,error:0})) {
 void updateIndicator();
 async function recognize(image) {
  if (busy) return;
  busy = true;
  onStart();
  let preparing = true;
  try {
    setProgress(t("正在处理图片…","Preparing image…"));
    const prepared = await prepareOcrImage(image);
    preparing = false;
    engine ??= await loadEngine();
    setProgress(t("正在识别紫卡…","Recognizing Riven…"));
    let card = await scanCard(prepared);
    let parsed = readCard(card.items);
    let assessment=inspect(parsed);
    // Retry the text panel at a larger effective detection scale when a
    // line is visibly damaged, the footer was missed, or numbers do not
    // fit the selected card's known max-rank range.
    if(parsed.region&&(parsed.incomplete||!assessment.valid||assessment.error>.035||
        parsed.footer.rank===undefined||parsed.footer.rolls===undefined)){
      setProgress(t("局部复读紫卡…","Re-scanning the card panel…"));
      const retry=await scanRegion(prepared,parsed.region);
      const alternative=readCard(retry.items),a=inspect(alternative);
      const oldUsable=assessment.valid&&!parsed.incomplete,newUsable=a.valid&&!alternative.incomplete;
      const sameCount=alternative.stats.length===parsed.stats.length;
      const better= newUsable&&(!oldUsable || alternative.stats.length>parsed.stats.length ||
        sameCount&&a.error+0.015<assessment.error);
      if(better){
        if(oldUsable&&sameCount&&alternative.stats.some((stat,i)=>stat.value!==parsed.stats[i]?.value))alternative.review=true;
        card=retry;parsed=alternative;assessment=a;
      }
      else if(newUsable&&oldUsable&&sameCount){
        // Keep the original if equally plausible; flag disagreement rather than
        // treating a range fit as proof of what the screenshot actually says.
        if(alternative.stats.some((stat,i)=>stat.value!==parsed.stats[i]?.value))parsed.review=true;
        if(parsed.footer.rank===undefined&&alternative.footer.rank!==undefined)parsed.footer.rank=alternative.footer.rank;
        if(parsed.footer.rolls===undefined&&alternative.footer.rolls!==undefined){
          parsed.footer.rolls=alternative.footer.rolls;delete parsed.footer.rollsUncertain;
        }
      }
    }
    if(parsed.stats.length<4&&parsed.footer.rank===undefined)parsed.incomplete=true;
    const outcome=parsed.incomplete
      ? {message:t("词条或底栏未读全，未导入以免算错品质。请提供包含所有词条和段位的单张卡。","An attribute was not read completely. Crop a single card and try again.")}
      : parsed.stats.length ? importCard(parsed) : { message: t("未识别到属性，请粘贴或拖入清晰的紫卡截图。","No attributes recognized. Paste or drop a clear screenshot of the Riven card.") };
    setStatus(outcome.success ? 'ready' : 'error', outcome.message);
  } catch (error) {
    console.error(error);
    const code = preparing ? 'OCR-IMAGE' : error?.code || (engine ? 'OCR-RECOGNIZE' : 'OCR-INIT');
    const detail = String(error?.message || error).slice(0, 500);
    setStatus('error', `${preparing ? t("图片处理失败","Image processing failed") : engine ? t("识别失败","Recognition failed") : t("OCR 组件启动失败","OCR startup failed")}（${code}）`);
    errorDetail.textContent = detail;
    errorDetail.hidden = false;
  } finally {
    progress.hidden = true;
    busy = false;
  }
 }

 function importImage(event, transfer) {
  const image = [...(transfer?.files ?? [])].find(file => file.type.startsWith('image/'));
  if (!image) return;
  event.preventDefault();
  void recognize(image);
 }

 document.addEventListener('paste', event => importImage(event, event.clipboardData));
 const cameraInput = document.getElementById('riven-camera-input');
 document.getElementById('riven-camera-button').addEventListener('click', () => cameraInput.click());
 cameraInput.addEventListener('change', () => {
  const image = cameraInput.files?.[0];
  cameraInput.value = '';
  if (image) void recognize(image);
 });
 document.addEventListener('dragover', event => {
  if (![...(event.dataTransfer?.items ?? [])].some(item => item.kind === 'file' && item.type.startsWith('image/'))) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
 });
 document.addEventListener('drop', event => importImage(event, event.dataTransfer));
}
