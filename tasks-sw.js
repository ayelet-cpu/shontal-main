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
/* 11.12.2026 (איילת: «במחשב לא קפץ כלום… רק כשפתחתי את האפליקציה»; «במחשב לא צריך צליל ארוך»): גם המחשב מקבל מהענן.
   במחשב: אם חלון «משימות» פתוח — הוא מטפל (מסך אדום / פס / הודעה שלו, מקום אחד בלבד), וההודעה של כאן נסגרת מיד.
   אם החלון סגור — הודעת Windows רגילה (צליל קצר של Windows) עם «בוצע» / «נודניק 10 דקות». באייפון — בלי שינוי. */
var DESK = !/iPhone|iPad|Mobi|Android/.test(self.navigator.userAgent);
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  var url = d.url || 'tasks.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var apps = cs.filter(function (c) { return isApp(c.url); });
    /* אם האפליקציה פתוחה — המסך האדום עולה מיד, בלי ללחוץ על ההתראה */
    apps.forEach(function (c) { c.postMessage({ type: 'task-open', id: d.task ? taskId(url) : null }); });
    if (DESK && d.task && apps.length) {
      return self.registration.showNotification(d.title || 'משימות', { tag: 'task-push', silent: true, body: '' })
        .then(function () { return self.registration.getNotifications({ tag: 'task-push' }); })
        .then(function (ns) { ns.forEach(function (n) { n.close(); }); });
    }
    var o = { body: d.body || '', tag: d.tag || 'task', renotify: true, requireInteraction: true,
      icon: 'tasks-192.png', badge: 'tasks-192.png', dir: 'rtl', lang: 'he', data: { url: url } };
    if (DESK) { o.silent = true;   /* במחשב בלי צליל (איילת 15.12.2026) */
      if (d.task) { o.tag = 'task-alarm'; o.actions = [{ action: 'done', title: '✓ בוצע' }, { action: 'sn10', title: 'נודניק 10 דקות' }]; } }
    else o.vibrate = [400, 150, 400, 150, 400];
    return self.registration.showNotification(d.title || 'משימות', o);
  }));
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
      if (!hit.length) return self.clients.openWindow(url + (url.indexOf('?') < 0 ? '?' : '&') + 'act=' + act);   /* 11.12: החלון סגור — הפעולה עוברת בכתובת ומתבצעת כשהדף עולה */
      hit[0].postMessage({ type: 'task-act', act: act, id: id });
    }));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (isApp(cs[i].url)) { cs[i].postMessage({ type: 'task-open', id: id }); return cs[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
