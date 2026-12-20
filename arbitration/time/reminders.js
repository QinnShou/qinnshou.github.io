import {bookings, identity, key, read, save} from './preferences.js?v=2';

const {t, term, isEn} = window.WFWorldLocale;

const destination = (isEn ? '/en' : '') + '/world.html#rotation-timeline';

function deliver(entry, seconds) {
  const minutes = Math.ceil(seconds / 60);
  const title = seconds <= 0 ? t('仲裁任务已开始','Arbitration started')
    : t('仲裁任务将在 ' + minutes + ' 分钟后开始','Arbitration in ' + minutes + ' min');
  const place = [term(entry.missionName), term(entry.systemName), entry.nodeName].filter(Boolean).join(' · ');
  const body = place ? place + (entry.factionName ? ' （' + entry.factionName + '）' : '')
    : entry.taskLabel || entry.nodeKey || t('仲裁任务','Arbitration');
  function fallback() {
    const line = document.createElement('div');
    line.className = 'arbitration-notice';
    line.setAttribute('role','status');
    document.body.append(line);
    line.innerText = [title,body].join('\n');
    setTimeout(() => line.remove(), 8000);
  }
  if (window.Notification?.permission !== 'granted') return fallback();
  const options = {body, tag:key(identity(entry)), icon:'/images/tenno-cat-icon-v1.png'};
  try {
    const notice = new Notification(title,options);
    notice.onerror = fallback;
    notice.onclick = () => {
      notice.close();
      window.focus();
      location.href = destination;
    };
  } catch { fallback(); }
}

// A short exclusive claim per check lets any open page take over from a sleeping tab.
let asking = false;
let asked = false;
const seen = new Set();
function inspect() {
  if (asking) return;
  const now = Date.now();
  const options = read('audio', {});
  const lead = Number(options.leadMinutes ?? 30);
  const threshold = Math.max(0, Math.min(60, Number.isFinite(lead) ? lead : 30)) * 60;
  const candidates = bookings().filter(item => item && item.reminderEnabled !== false &&
    item.startsAt > now / 1000 - 3600 && item.startsAt <= now / 1000 + threshold);
  const entry = candidates.sort((a,b) => b.startsAt - a.startsAt)[0];
  if (!entry) return;
  const id = identity(entry);
  const receipt = read('receipt', {});
  if (!id || seen.has(id) || receipt.id === id || (entry.id && receipt.id === entry.id)) return;
  seen.add(id);
  save('receipt', {id, shownAt:now});
  deliver(entry, entry.startsAt - now / 1000);
}

function claim() {
  if (!navigator.locks?.request) return inspect();
  navigator.locks.request(key('delivery'), inspect).catch(() => inspect());
}

// Prefer a visible page for in-page notices when possible. Background
// tabs still deliver if there is no active page to handle the reminder.
let deferred;
function check() {
  clearTimeout(deferred);
  if (document.hidden) deferred = setTimeout(claim, 1200);
  else claim();
}

// Existing subscriptions may predate the browser permission request.
function renderPermission() {
  const heading = document.querySelector('.rotation-heading');
  if (!heading) return;
  let control = document.getElementById('arbitration-permission');
  const permission = window.Notification?.permission;
  if (permission === 'granted') { control?.remove(); return; }
  const canAsk = permission === 'default' && typeof Notification.requestPermission === 'function';
  if (control && (control.tagName === 'BUTTON') !== canAsk) {
    control.remove();
    control = null;
  }
  if (!control) {
    control = document.createElement(canAsk ? 'button' : 'span');
    control.id = 'arbitration-permission';
    heading.append(control);
  }
  if (canAsk) {
    control.type = 'button';
    control.disabled = asking;
    control.textContent = t('开启浏览器通知','Enable notifications');
    control.onclick = requestAccess;
  } else {
    control.textContent = permission === 'denied'
      ? t('仅页面提醒。可在浏览器的网站设置中允许通知。','In-page only. Allow notifications in site settings.')
      : t('此浏览器当前仅支持页面提醒。','Only in-page reminders are available here.');
  }
}

async function requestAccess() {
  if (asking || window.Notification?.permission !== 'default') return;
  asking = asked = true;
  renderPermission();
  try { await Notification.requestPermission(); } catch { /* inline only */ }
  finally {
    asking = false;
    renderPermission();
    check();
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',renderPermission,{once:true});
else renderPermission();
window.addEventListener('focus',renderPermission);
window.addEventListener('damer:booking', ({detail:{entry,added}}) => {
  if (!added) seen.delete(entry.id);
  if (added && !asked && window.Notification?.permission === 'default') requestAccess();
  else check();
});

window.addEventListener('storage', event => {
  if (event.key === key('receipt') && !read('receipt', {}).id) seen.clear();
  if ([null,key('bookings'),key('audio')].includes(event.key)) check();
});
window.addEventListener('pageshow', check);
document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
setInterval(check, 15000);
check();
