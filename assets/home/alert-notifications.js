// Delivery only. The dashboard owns mission data, completion and folding.
(() => {
  const {t,isEn}=globalThis.WFWorldLocale;
  const enabledKey='tenno-alert-notifications-v1', receiptKey='tenno-alert-notified-v1';
  const button=document.createElement('button');
  button.type='button';
  button.className='dashboard-alert-notify';
  document.getElementById('dashboard-alerts-title').after(button);
  const section=button.closest('section');
  let pending=[], active=false, busy=false, retryAt=0, memoryEnabled=false;
  const memory=new Map();
  const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
  const write=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
  const enabled=()=>{const value=read(enabledKey);return value===null?memoryEnabled:value==='on';};
  function render() {
    const perm=window.isSecureContext && window.Notification?.permission;
    const on=enabled() && perm==='granted';
    button.disabled=!perm || perm==='denied' || busy;
    button.setAttribute('aria-pressed',String(on));
    button.textContent=!perm ? t('系统通知不可用','Notifications unavailable') :
      perm==='denied' ? t('通知已被浏览器阻止','Notifications blocked') :
      on ? t('系统通知：开','System alerts: on') : t('开启系统通知','Enable system alerts');
    button.title=perm==='denied' ? t('请在浏览器的网站设置中允许通知。','Allow notifications in your browser’s site settings.') :
      t('首页打开时提醒未完成的警报和特殊入侵。','Notify about unfinished alerts and special invasions while the dashboard is open.');
  }
  button.addEventListener('click',async()=>{
    if (busy) return;
    if (enabled() && Notification.permission==='granted') {
      memoryEnabled=false; write(enabledKey,'off'); render(); return;
    }
    busy=true;
    try {
      const perm=Notification.permission==='default' ? await Notification.requestPermission() : Notification.permission;
      if (perm==='granted') { memoryEnabled=true; write(enabledKey,'on'); }
    } catch {} finally {busy=false;render();check();}
  });
  function receipts() {
    let entries={};
    try { entries=JSON.parse(read(receiptKey)) || {}; } catch {}
    const time=Date.now()/1000;
    for (const [k,end] of memory) if (end<=time) memory.delete(k);
    return Object.fromEntries([...Object.entries(entries),...memory].filter(([,end])=>end>time));
  }
  let registration;
  async function workerRegistration() {
    if (!navigator.serviceWorker) return;
    if (!registration) registration=navigator.serviceWorker.register('/assets/home/alert-worker.js').then(async reg=>{
      const worker=reg.installing || reg.waiting || reg.active;
      if (!worker) throw Error('No notification worker');
      if (worker.state!=='activated') await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>finish(false),5000);
        const changed=()=>{if (worker.state==='activated' || worker.state==='redundant') finish(worker.state==='activated');};
        function finish(ok){clearTimeout(timer);worker.removeEventListener('statechange',changed);ok?resolve():reject(Error('Worker unavailable'));}
        worker.addEventListener('statechange',changed);changed();
      });
      return reg;
    }).catch(()=>{registration=null;});
    return registration;
  }
  async function deliver(){
    if (!enabled() || window.Notification?.permission!=='granted') return;
    const reg=await workerRegistration(), shown=receipts(), now=Date.now()/1000;
    if (!enabled() || Notification.permission!=='granted') return;
    const fresh=pending.filter(item=>item.end>now && !Object.hasOwn(shown,item.id));
    if (!fresh.length) return;
    const title=t('战甲警报','Warframe alerts')+' · '+fresh.length;
    const url=(isEn?'/en/':'/')+'#dashboard-alerts-title';
    const options={body:fresh.slice(0,3).map(item=>item.text).join('\n'),icon:'/images/tenno-cat-icon-128.webp',tag:'tenno-alerts:'+fresh[0].id,data:{url}};
    let sent=false;
    if (reg) {try {await reg.showNotification(title,options);sent=true;} catch {}}
    if (!sent) {
      const notification=new Notification(title,options);
      notification.onclick=()=>{notification.close();window.focus();location.hash='dashboard-alerts-title';section.dispatchEvent(new Event('alerts-open'));};
    }
    for (const item of fresh) {shown[item.id]=item.end;memory.set(item.id,item.end);}
    write(receiptKey,JSON.stringify(shown));
  }
  function check(){
    if (active || !pending.length || !enabled() || window.Notification?.permission!=='granted' || Date.now()<retryAt) return;
    active=true;
    const run=navigator.locks?.request ? navigator.locks.request(receiptKey,deliver) : deliver();
    run.catch(()=>{retryAt=Date.now()+60000;}).finally(()=>{active=false;});
  }
  window.addEventListener('focus',()=>{render();check();});
  window.addEventListener('storage',event=>{if (event.key===enabledKey || event.key===null) {render();check();}});
  // A worker notification can focus a tab already on the same fragment.
  navigator.serviceWorker?.addEventListener('message',e=>{if (e.data==='tenno:open-alerts') section.dispatchEvent(new Event('alerts-open'));});
  // Also catches late invasion data arriving during an earlier delivery.
  setInterval(check,60000);
  render();
  globalThis.dashboardAlertNotifications={update(rows){pending=rows;check();}};
})();
