const t=(zh,en)=>globalThis.WFI18n?.isEn?en:zh;
const progress = document.getElementById('riven-ocr-progress');
const indicator = document.getElementById('riven-ocr-ready');
const availability = document.getElementById('riven-ocr-availability-text');
const errorDetail = document.getElementById('riven-ocr-error-detail');
// The static builder replaces this marker with a shared payload and two script slices.
const splitScripts = [["shared-75fa0aa0c8d9347a.bin",10154696,"application/octet-stream","shared"],["sdk-f3511b7419c16343.bin",329516,"text/javascript",152682],["worker-cc5ff81a2c9de7d9.bin",1186790,"text/javascript",354021]];
const assets = [
  ...(splitScripts || [
  ['sdk.mjs', 10484212, 'text/javascript'],
  ['worker.js', 11341486, 'text/javascript'],
  ]),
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
    const url = new URL(`./ocr-v6-tiny/${name}`, import.meta.url).href;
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

const valuePattern = /(?:[+\-−]\s*\d[\d,.]*\s*%?|^[×xX]\s*\d[\d,.]*)/;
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

  let rolls = Number(labeledRolls ?? inlineCount.match(/^\d+$/)?.[0]);
  let rollsUncertain = false;
  // Tiny sometimes reads the circular arrow as a leading zero.
  // A bare number is only treated as the count when it lines up with the rank.
  if (!Number.isSafeInteger(rolls) && rankItem?.poly?.length) {
    const xs = rankItem.poly.map(point => point[0]);
    const ys = rankItem.poly.map(point => point[1]);
    const middle = (Math.min(...ys) + Math.max(...ys)) / 2;
    const counts = row.filter(({ text, poly }) => /^\d+$/.test(text) && poly?.length &&
      Math.min(...poly.map(point => point[0])) > Math.max(...xs) &&
      Math.min(...poly.map(point => point[1])) <= middle &&
      Math.max(...poly.map(point => point[1])) >= middle);
    if (counts.length === 1) {
      const count = counts[0];
      if (/^[1-9]\d{2,}$/.test(count.text) && Number.isFinite(count.score) && count.score < 0.9) rollsUncertain = true;
      else rolls = Number(count.text);
    }
  }
  return {
    rank: rank >= 8 && rank <= 16 ? rank : undefined,
    rolls: Number.isSafeInteger(rolls) && rolls >= 0 ? rolls : undefined,
    ...(rollsUncertain ? { rollsUncertain: true } : {}),
  };
}

export function readCard(items) {
  const stats = [];
  const title = [];
  const titleItems = [];
  const lines = items.map(item => ({ ...item, text: item.text.trim().normalize('NFKC') }));
  let lastStat = -1;
  let firstStat;
  for (const [index, { text: line }] of lines.entries()) {
    const itemBox = bounds(lines[index]), firstBox = bounds(firstStat || {});
    const inColumn = !firstBox || !itemBox || (itemBox.left + itemBox.right) / 2 >= firstBox.left - (firstBox.right - firstBox.left) * 0.5 && (itemBox.left + itemBox.right) / 2 <= firstBox.right + (firstBox.right - firstBox.left) * 0.5;
    if (stats.length && inColumn && /^(?:段位|MR|Mastery\s+Rank)\s*[:：]?\s*\d{1,2}(?=\s|[⟲↻↺]|$)/i.test(line)) break;
    const holstered=/^收起武器时弹匣每秒自动装填$|^Magazine (?:Reload|Refill)(?: per second)? While Holstered$/i;
    const leadingName=line.match(/^(.*?)\s+([+\-−]?\s*\d[\d,.]*%)$/)?.[1];
    const match = valuePattern.exec(line) ?? (leadingName && holstered.test(leadingName) ? /\d[\d,.]*\s*%/.exec(line) : null) ?? (/^收起武器时弹匣每秒自动装填\s*(\d[\d,.]*\s*%?)$/.test(line) ? /\d[\d,.]*\s*%?/.exec(line) : null);
    if (match) {
      firstStat ??= lines[index];
      const prefix = line.slice(0, match.index).trim();
      const name = holstered.test(prefix) ? prefix : line.slice(match.index + match[0].length).replace(/^[^\p{L}\p{N}]+/u, '').replace(/^本(?=冰冻伤害)/, '');
      const value = match[0].replace(/[\s,%]/g, '').replace('−', '-');
      stats.push({ name, value: /^[×xX]/.test(value) ? (Number(value.slice(1)) - 1) * 100 : Number(value) });
      lastStat = index;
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
  return { title, stats, footer: readFooter(lines.slice(lastStat + 1), firstStat) };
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

export function enableRivenOcr(importCard, onStart = () => {}) {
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
    const [card] = await engine.predict(prepared);
    const parsed = readCard(card.items);
    const outcome = parsed.stats.length
      ? importCard(parsed)
      : { message: t("未识别到属性，请粘贴或拖入清晰的紫卡截图。","No attributes recognized. Paste or drop a clear screenshot of the Riven card.") };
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
