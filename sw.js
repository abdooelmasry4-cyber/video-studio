const C='team-v9';const SHELL=['team.html','admin.html','team/team.css','team/team.js','team/config.js','team/logo.png','team/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||/\.(mp4|m4a)$/.test(u.pathname)||e.request.headers.has('range')||/\.html$/.test(u.pathname)&&u.pathname.includes('/review/'))return;
 e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});

// ===== إشعارات الفيديوهات الجديدة =====
self.window=self;importScripts('team/config.js');
self.addEventListener('push',e=>e.waitUntil((async()=>{let d={};
 try{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);d=await(await fetch(self.TEAM.SCRIPT_URL+'?a=plast&_t='+Date.now(),{cache:'no-store',signal:c.signal})).json();clearTimeout(t)}catch(x){}
 await self.registration.showNotification('فيديو جديد للمراجعة',{body:d.title||'افتح صفحة الفريق وشوفه',icon:'team/icon-192.png',badge:'team/icon-192.png',dir:'rtl',lang:'ar',tag:'rev-'+(d.key||'x'),renotify:true,data:{id:d.id||''}})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();const id=(e.notification.data||{}).id||'';e.waitUntil((async()=>{
 const L=await self.clients.matchAll({type:'window',includeUncontrolled:true}),w=L.find(c=>/\/team\.html$/.test(new URL(c.url).pathname));
 if(w){try{await w.focus();w.postMessage({open:id});return}catch(x){}}
 await self.clients.openWindow('team.html'+(id?'?v='+encodeURIComponent(id):''))})())});
