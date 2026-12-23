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
window.TeamLib = { T, $, st, esc, api, rel, dl, mount, nice, fmt, rendered, epOf, byEp };
})();
