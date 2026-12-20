(function(){
const T = window.TEAM, $ = id => document.getElementById(id);
const st = { get(k){ try { return localStorage.getItem(k) } catch(e){ return null } }, set(k,v){ try { localStorage.setItem(k,v) } catch(e){} } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api = async (params) => {
  if (!T.SCRIPT_URL) return { ok:false, nourl:true, feedback:[], videos:{} };
  const r = await fetch(T.SCRIPT_URL + '?' + new URLSearchParams(Object.assign({ _t: Date.now() }, params)), { redirect:'follow', cache:'no-store' });
  return r.json();
};
const rel = async () => {
  try { const r = await fetch(`https://api.github.com/repos/${T.REPO}/releases/tags/videos`, { cache:'no-store' }); const j = await r.json(); return j.assets || []; } catch(e){ return []; }
};
const dl = n => `https://github.com/${T.REPO}/releases/download/videos/${encodeURIComponent(n)}`;
const nice = n => n.replace(/\.mp4$/,'').replace(/_edit_\d{12}$|_\d{12}$/,'').replace(/[_]+/g,' ').trim();
const fmt = d => { try { return new Date(d).toLocaleDateString('ar-EG',{day:'numeric',month:'long'}) } catch(e){ return '' } };
window.TeamLib = { T, $, st, esc, api, rel, dl, nice, fmt };
})();
