// This narrowly scoped worker displays notifications; it never fetches or caches site data.
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const path=event.notification.data?.url==='/en/#dashboard-alerts-title' ? '/en/' : '/';
  const target=path+'#dashboard-alerts-title';
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const tab=tabs.find(client=>{
      const url=new URL(client.url);
      return url.origin===self.location.origin && (url.pathname===path || url.pathname===path+'index.html');
    });
    if (tab) {
      await tab.focus();
      tab.postMessage('tenno:open-alerts');
    } else await self.clients.openWindow(target);
  })());
});
