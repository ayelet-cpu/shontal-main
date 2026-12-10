/* אפליקציית המשימות — התראות (cloud/functions/mc-push). לחיצה על התראה פותחת את tasks.html על המסך האדום של אותה משימה.
   tasks.html תמיד טרי מהרשת (האייפון שומר דף של אפליקציה ממסך הבית יותר מדי זמן). */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || e.request.mode !== 'navigate' || !/\/tasks\.html$/.test(u.pathname)) return;
  e.respondWith(fetch(u.href, { cache: 'no-store', credentials: 'same-origin' }).catch(function () { return fetch(e.request); }));
});
function isApp(u) { return /\/(tasks|rec)\.html/.test(u || ''); }
function taskId(url) { var m = /[?&]a=(\d+)/.exec(url || ''); return m ? m[1] : null; }
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  var url = d.url || 'tasks.html';
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'משימות', {
      body: d.body || '', tag: d.tag || 'task', renotify: true, requireInteraction: true,
      icon: 'tasks-192.png', badge: 'tasks-192.png', dir: 'rtl', lang: 'he', vibrate: [400, 150, 400, 150, 400], data: { url: url }
    }),
    /* אם האפליקציה פתוחה — המסך האדום עולה מיד, בלי ללחוץ על ההתראה */
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
      cs.forEach(function (c) { if (isApp(c.url)) c.postMessage({ type: 'task-open', id: d.task ? taskId(url) : null }); });
    })
  ]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || 'tasks.html', id = taskId(url);
  /* 10.12.2026 («הייתי צריכה ללחוץ עליה כדי להחליט»): כפתורים בתוך הודעת Windows — בוצע / נודניק 10 דקות, בלי לפתוח את החלון.
     הפעולה עצמה נעשית בדף הפתוח (הוא מחובר); אם אין דף פתוח — נפתח המסך האדום כרגיל. */
  if (e.action === 'done' || e.action === 'sn10') {
    var act = e.action;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
      var hit = cs.filter(function (c) { return isApp(c.url); });
      if (!hit.length) return self.clients.openWindow(url);
      hit[0].postMessage({ type: 'task-act', act: act, id: id });
    }));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (isApp(cs[i].url)) { cs[i].postMessage({ type: 'task-open', id: id }); return cs[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
