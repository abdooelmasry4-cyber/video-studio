(function(){
const T = window.TEAM, $ = id => document.getElementById(id);
const st = { get(k){ try { return localStorage.getItem(k) } catch(e){ return null } }, set(k,v){ try { localStorage.setItem(k,v) } catch(e){} } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api = async (params) => {
  if (!T.SCRIPT_URL) return { ok:false, nourl:true, feedback:[], videos:{} };
  const r = await fetch(T.SCRIPT_URL + '?' + new URLSearchParams(Object.assign({ _t: Date.now() }, params)), { redirect:'follow', cache:'no-store' });
  return r.json();
};
// قايمة الملفات المترندرة: ملف جاهز في المشروع (من غير حد أقصى)، وجيت هاب المباشر كل 6 دقايق بس، وآخر نسخة ناجحة محفوظة على الجهاز
let IDX = null, IDXT = 0;
const idx = async () => { if (IDX && Date.now() - IDXT < 45000) return IDX;
  for (const u of [`https://raw.githubusercontent.com/${T.REPO}/main/team/assets.json`, 'team/assets.json']) {
    try { const r = await fetch(u + '?' + Math.floor(Date.now() / 60000), { cache:'no-store' }); if (r.ok) { IDX = await r.json(); IDXT = Date.now(); return IDX; } } catch(e){} }
  return IDX || {}; };
const rel = async (tag = 'videos') => {
  const K = 'rel_' + tag; let old = null; try { old = JSON.parse(st.get(K)); } catch(e){}
  const base = (await idx())[tag] || [], live = old && Array.isArray(old.a) ? old : { t:0, a:[] };
  if (Date.now() - live.t > 360000) { let a = null;
    try { const r = await fetch(`https://api.github.com/repos/${T.REPO}/releases/tags/${tag}`, { cache:'no-store' }); if (r.ok) { const j = await r.json(); if (Array.isArray(j.assets)) a = j.assets.map(x => ({ name:x.name, created_at:x.created_at })); } } catch(e){}
    if (a) live.a = a; live.t = Date.now(); st.set(K, JSON.stringify(live)); }
  const m = new Map(live.a.map(x => [x.name, x])); base.forEach(x => m.set(x.name, x)); return [...m.values()];
};
const dl = n => `https://github.com/${T.REPO}/releases/download/videos/${encodeURIComponent(n)}`;
// الآيفون بيرفض روابط ملفات جيت هاب (بتتبعت كملف تحميل)، فالفيديو بيتشغل من الموقع نفسه (مجلد pv) والرابط القديم احتياطي
const srcs = n => { const pv = (IDX && IDX.pv) || [], tag = n.endsWith('.pv.mp4') ? 'review' : 'videos', c = tag === 'review' ? [n] : [n.replace(/\.mp4$/, '.preview.mp4'), n];
  const L = c.filter(x => pv.includes(x)).map(x => 'pv/' + encodeURIComponent(x)); L.push(`https://github.com/${T.REPO}/releases/download/${tag}/${encodeURIComponent(n)}`); return L; };
const mount = (v, n, fail) => { const L = srcs(n); let i = 0; v.playsInline = true; v.onerror = () => { if (++i < L.length) { v.src = L[i]; v.load(); v.play().catch(()=>{}); } else if (fail) { v.onerror = null; fail(); } }; v.src = L[0]; v.play().catch(()=>{}); };
const nice = n => n.replace(/\.mp4$/,'').replace(/_edit_\d{12}$|_\d{12}$/,'').replace(/[_]+/g,' ').trim();
// اترندر خلاص = الملف النهائي موجود في المكتبة وأحدث من نسخة المراجعة (لو اتحدّثت النسخة بعد الرندر بيرجع للمراجعة تاني)
const rendered = (v, A) => { const a = A.find(x => x.name === v.id + '.mp4'); return !!a && new Date(a.created_at) >= new Date(v.date); };
// جوه الفولدر: الحلقات مترتبة 1، 2، 3… وأي فيديو من غير رقم بييجي بعدهم
const epOf = t => { const m = String(t || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/الحلق[ةه]\s*(\d+)/); return m ? +m[1] : 1e9; };
const byEp = (L, f) => L.map((x, i) => [x, i]).sort((a, b) => epOf(f(a[0])) - epOf(f(b[0])) || a[1] - b[1]).map(x => x[0]);
const fmt = d => { try { return new Date(d).toLocaleDateString('ar-EG',{day:'numeric',month:'long'}) } catch(e){ return '' } };
// ===== كفر الفيديو: أي حد يختار صورة، تتظبط 9:16، ويتحط عليها لوجو أحمد لو حب =====
const pickOf = (S, id, k) => (((S.picks || {})[id] || {})[k]) || null;
// فيديو جديد لسه عبده ما راجعوش: بيفضل مخفي عن الفريق لحد ما يضغط «اظهره للفريق» في صفحة الإعدادات
const isDraft = (S, v) => !!v.draft && (pickOf(S, v.id + '.pub', 'theme') || {}).v !== 'shown';
// فيديو رجع من المكتبة للمراجعة: تاريخه بيبقى وقت الرجوع، فبيظهر في المراجعة لحد ما يترندر أو كفره يتغير تاني
const backAt = (S, id) => +((pickOf(S, id, 'back') || {}).v || 0);
const isBack = (S, A, n) => { const b = backAt(S, n.replace(/\.mp4$/, '')), a = A.find(x => x.name === n); return !!(b && a && new Date(a.created_at) < b); };
const applyBack = (R, S, A) => { R = R.filter(v => !v.lib); R.forEach(v => { v.date0 = v.date0 || v.date; const b = backAt(S, v.id); v.date = b > +new Date(v.date0) ? new Date(b).toISOString() : v.date0; });
  Object.keys(S.picks || {}).forEach(id => { const n = id + '.mp4', x = (S.videos || {})[n] || {}; if (R.some(v => v.id === id) || !isBack(S, A, n)) return;
    const j = A.find(a => a.name === id + '.jpg'); R.push({ id, lib: true, title: x.title || nice(n), series: x.series || 'أخرى', date: new Date(backAt(S, id)).toISOString(), cover: j ? dl(j.name) : '' }); });
  return R.sort((x, y) => new Date(x.date) - new Date(y.date)); };
const LOCAL = {}; // الكفر اللي لسه مرفوع بيبان على طول
const coverOf = (S, id) => LOCAL[id] || (pickOf(S, id, 'cover') ? `https://raw.githubusercontent.com/${T.REPO}/main/covers/${encodeURIComponent(id)}.jpg?v=${pickOf(S, id, 'cover').v}` : '');
const loadImg = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('الصورة ما اتفتحتش')); i.src = u; });
function askCover(id, kind, name, done){
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.style.display = 'none'; document.body.appendChild(f);
  f.onchange = async () => { const file = f.files[0]; f.remove(); if (!file) return;
    const url = URL.createObjectURL(file); let im; try { im = await loadImg(url); } catch(e){ alert('الصورة ما اتفتحتش، جرّب صورة JPG أو PNG'); return; }
    const w = document.createElement('div'); w.className = 'cvbox';
    w.innerHTML = '<div class="cvin"><h2>كفر الفيديو</h2><canvas width="1080" height="1920"></canvas><label class="cvl"><input type="checkbox"> ضيف لوجو أحمد فوق</label><div class="row"><button class="btn b-g" data-ok>✅ حطه على الفيديو</button><button class="btn b-d" data-no>إلغاء</button></div><div class="meta" data-m></div></div>';
    document.body.appendChild(w); const c = w.querySelector('canvas'), x = c.getContext('2d'), ck = w.querySelector('input'); let logo = null;
    const paint = async () => { const k = Math.max(1080 / im.naturalWidth, 1920 / im.naturalHeight), a = im.naturalWidth * k, b = im.naturalHeight * k; x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1920); x.drawImage(im, (1080 - a) / 2, (1920 - b) / 2, a, b);
      if (ck.checked) { logo = logo || await loadImg('team/logo_w.png'); const lw = 270; x.drawImage(logo, 540 - lw / 2, 50, lw, lw * logo.naturalHeight / logo.naturalWidth); } };
    await paint(); ck.onchange = paint; const close = () => { w.remove(); URL.revokeObjectURL(url); };
    w.querySelector('[data-no]').onclick = close;
    w.querySelector('[data-ok]').onclick = async e => { e.target.disabled = true; const M = w.querySelector('[data-m]'); M.textContent = '⏳ بيترفع…';
      try { const d = c.toDataURL('image/jpeg', .9);
        const r = await (await fetch(T.SCRIPT_URL, { method:'POST', body: JSON.stringify({ a:'cover', id, kind, name, img: d.split(',')[1] }) })).json();
        if (!r.ok) throw new Error(r.err || 'x'); LOCAL[id] = d; close(); done && done(true); }
      catch(err){ M.textContent = '❌ ما اترفعش (' + err.message + ')، جرّب تاني'; e.target.disabled = false; } }; };
  f.click();
}
// ===== الموسيقى أثناء المراجعة: الفيديو بيتكتم، والصوت الصافي + الموسيقى المختارة بيشتغلوا مكانه بالتزامن =====
let MUSIC = null, AC = null; const BUF = {};
const musicList = async () => MUSIC || (MUSIC = await (await fetch('team/music.json?5')).json());
// cleanUrl = null: الفيديو نفسه من غير موسيقى، فصوته بيفضل شغال والموسيقى بتتحط فوقه
function mixer(v, cleanUrl){
  let cur = 'orig', src = null, gen = 0, dead = false; const own = !cleanUrl, a = own ? null : new Audio(); if (a) { a.preload = 'auto'; a.src = cleanUrl; }
  const stopBed = () => { gen++; if (src) { try { src.stop(); } catch(e){} src = null; } };
  const bed = async () => { stopBed(); if (cur === 'orig' || cur === 'none' || v.paused || dead) return; const g = gen, id = cur;
    if (!BUF[id]) { const b = await (await fetch(`team/music/${id}.mp3`)).arrayBuffer(); BUF[id] = await new Promise((ok, no) => AC.decodeAudioData(b, ok, no)); }
    if (g !== gen || v.paused || dead) return; src = AC.createBufferSource(); src.buffer = BUF[id]; src.loop = true; src.connect(AC.destination); src.start(0, v.currentTime % BUF[id].duration); };
  const sync = () => { if (a && cur !== 'orig' && Math.abs(a.currentTime - v.currentTime) > .12) a.currentTime = v.currentTime; };
  const go = () => { if (cur === 'orig') return; sync(); if (a) a.play().catch(() => {}); bed(); }, halt = () => { if (a) a.pause(); stopBed(); };
  const H = { playing: go, pause: halt, waiting: halt, seeked: () => { sync(); if (!v.paused) go(); }, timeupdate: sync, ended: halt };
  for (const k in H) v.addEventListener(k, H[k]);
  if (a) a.onerror = () => { if (cur !== 'orig') api_.set('orig'); };
  const api_ = { own, get cur(){ return cur; }, set(id){ cur = id; if (id !== 'orig') { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume && AC.resume(); }
      v.muted = !own && id !== 'orig'; if (id === 'orig') { halt(); return; } if (v.paused) { if (a) a.load(); return; } go(); },
    kill(){ dead = true; halt(); if (a) a.removeAttribute('src'); for (const k in H) v.removeEventListener(k, H[k]); } };
  return api_;
}
// ===== إشعارات الموبايل: زرار 🔔 في صفحة الفريق =====
const pushUI = async (box, name, toast) => {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const show = (t, f) => { box.innerHTML = ''; if (!t) return; const b = document.createElement('button'); b.className = 'btn b-y'; b.textContent = t; b.onclick = () => f(b); box.appendChild(b); };
  const help = h => { const w = document.createElement('div'); w.className = 'cvbox'; w.innerHTML = `<div class="cvin"><h2>🔔 تفعيل الإشعارات</h2><div style="line-height:2;text-align:right">${h}</div><button class="btn b-y">تمام</button></div>`; w.querySelector('button').onclick = () => w.remove(); document.body.appendChild(w); };
  let key = ''; const getKey = async () => key = key || (await api({ a:'pkey' })).key || '';
  if (!await getKey()) return; // كود الجدول لسه ما اتحدّثش: الزرار بيفضل مخفي
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    if (ios && !app) show('🔔 فعّل الإشعارات', () => help('على الآيفون لازم الصفحة تبقى على الشاشة الرئيسية الأول:<br>1. افتح الصفحة دي في Safari.<br>2. دوس زرار المشاركة (المربع اللي طالع منه سهم).<br>3. اختار «إضافة إلى الشاشة الرئيسية».<br>4. افتح الصفحة من الأيقونة الجديدة، ودوس «فعّل الإشعارات».'));
    else if (ios) show('🔔 فعّل الإشعارات', () => help('الآيفون محتاج تحديث: الإشعارات بتشتغل من iOS 16.4 وطالع.'));
    return; }
  const reg = await navigator.serviceWorker.ready, save = async s => { const r = await api({ a:'psub', ep: s.endpoint, name: name() }); if (!r.ok) throw new Error(r.err || 'x'); st.set('push_ep', s.endpoint); st.set('push_t', Date.now()); };
  const off = async b => { if (!confirm('تقفل إشعارات الفيديوهات الجديدة على الجهاز ده؟')) return; b.disabled = true;
    try { const s = await reg.pushManager.getSubscription(); if (s) { await api({ a:'punsub', ep: s.endpoint }).catch(() => {}); await s.unsubscribe(); } st.set('push_ep', ''); toast('🔕 الإشعارات اتقفلت'); on(); } catch(e){ b.disabled = false; toast('حصلت مشكلة، جرّب تاني'); } };
  const done = () => { show('🔔 الإشعارات شغالة', off); box.firstChild.className = 'btn b-d'; };
  const on = () => show('🔔 فعّل الإشعارات', async b => {
    if (Notification.permission === 'denied') return help('الإشعارات مقفولة للصفحة دي من إعدادات الجهاز. افتح إعدادات الموقع (أو إعدادات التطبيق على الآيفون)، واسمح بالإشعارات، وبعدين ارجع هنا.');
    b.disabled = true; b.textContent = '⏳ لحظة…';
    try { if (await Notification.requestPermission() !== 'granted') { on(); return; }
      if (!await getKey()) throw new Error('key');
      const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
      await save(s); done(); toast('🔔 تمام، أي فيديو جديد هيوصلك إشعار بيه'); }
    catch(e){ on(); toast('الإشعارات ما اتفعلتش، جرّب تاني'); } });
  const s = await reg.pushManager.getSubscription();
  if (s && Notification.permission === 'granted') { done(); if (st.get('push_ep') !== s.endpoint || Date.now() - (+st.get('push_t') || 0) > 3 * 864e5) save(s).catch(() => {}); }
  else on();
};
// الفولدرات = القايمة الأساسية + أي فولدر جديد عبده عمله وفيه فيديو ظاهر
const seriesList = S => { const V = (S && S.videos) || {}, x = [...new Set(Object.values(V).filter(v => v.shown && v.series).map(v => v.series))].filter(s => !T.SERIES.includes(s)); return [...T.SERIES.filter(s => s !== 'أخرى'), ...x, 'أخرى']; };
window.TeamLib = { seriesList, pushUI, isDraft, isBack, applyBack, pickOf, coverOf, askCover, musicList, mixer, LOCALCOVER: LOCAL, pv: () => (IDX && IDX.pv) || [], T, $, st, esc, api, rel, dl, mount, nice, fmt, rendered, epOf, byEp };
})();
