const ADMIN_PIN = '1234';
const SHEET_ID = '1AZkzEF0DGnK4ML8eSk4gU5OrJGvDPnEVWVkk41d7Xg0';
const REPO = 'abdooelmasry4-cyber/video-studio';
function sh_(name, head) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); }
  return s;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clean_(v, n) { return String(v || '').replace(/[\r\n\t]+/g, ' ').slice(0, n); }
function upsert_(vd, name, series, shown, title) {
  const rows = vd.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (rows[i][0] === name) {
    if (series !== undefined) vd.getRange(i + 1, 2).setValue(series);
    if (shown !== undefined) vd.getRange(i + 1, 3).setValue(shown);
    if (title !== undefined) vd.getRange(i + 1, 4).setValue(title);
    return true;
  }
  vd.appendRow([name, series || '', !!shown, title || '']);
  return false;
}
function doGet(e) {
  const p = e.parameter || {}, a = p.a || 'state';
  const fb = sh_('feedback', ['time', 'id', 'name', 'type', 'text', 'status', 'ref']);
  const vd = sh_('videos', ['name', 'series', 'shown', 'title']);
  const rn = sh_('renders', ['time', 'id', 'by']);
  const rq = sh_('requests', ['time', 'name', 'look', 'series', 'note']);
  const rh = sh_('review', ['id', 'hidden']);
  if (a === 'fb') {
    const type = p.type === 'like' ? 'like' : 'edit';
    if (!p.id || !p.name) return out_({ ok: false });
    fb.appendRow([new Date(), clean_(p.id, 120), clean_(p.name, 40), type, clean_(p.text, 1000)]);
    return out_({ ok: true });
  }
  if (a === 'req') {
    if (!p.look || !p.name) return out_({ ok: false });
    rq.appendRow([new Date(), clean_(p.name, 40), clean_(p.look, 80), clean_(p.series, 60), clean_(p.note, 1000)]);
    return out_({ ok: true });
  }
  // إشعارات الموبايل: المفتاح العام، الاشتراك، الإلغاء، وآخر إشعار
  if (a === 'pkey') return out_({ ok: true, key: vapid_().pub });
  if (a === 'plast') return out_(Object.assign({ ok: true }, JSON.parse(PropertiesService.getScriptProperties().getProperty('PUSH_LAST') || '{}')));
  if (a === 'psub' || a === 'punsub') return psub_(p);
  if (a === 'notify') {
    if (p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
    return out_(notify_(clean_(p.id, 150), clean_(p.title, 120), clean_(p.g, 150), p.force === '1'));
  }
  // اختيارات الفريق: الموسيقى المثبتة، والفاتح/الغامق
  if (a === 'pick') {
    const id = clean_(p.id, 120), k = p.k === 'theme' ? 'theme' : 'music', val = String(p.v || '');
    if (!/^[A-Za-z0-9._-]+$/.test(id) || !/^[a-z]{0,12}$/.test(val) || !p.name) return out_({ ok: false });
    setPick_(id, k, val, p.name); return out_({ ok: true });
  }
  if (a === 'render') {
    const id = clean_(p.id, 120);
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return out_({ ok: false, err: 'id' });
    const done = rn.getDataRange().getValues().slice(1).some(r => r[1] === id);
    if (done && p.again !== '1') return out_({ ok: true, already: true });
    const tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
    if (!tok) return out_({ ok: false, err: 'notoken' });
    const mus = ((picks_()[id] || {}).music || {}).v || '';
    const r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/actions/workflows/render.yml/dispatches', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ ref: 'main', inputs: mus ? { review: id, music: mus } : { review: id } }) });
    if (r.getResponseCode() !== 204) return out_({ ok: false, err: 'github ' + r.getResponseCode() });
    rn.appendRow([new Date(), id, clean_(p.name, 40)]);
    upsert_(vd, id + '.mp4', clean_(p.series, 60), true, clean_(p.title, 120));
    return out_({ ok: true });
  }
  if (a === 'reply' || a === 'done' || a === 'fbdel') {
    if (p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
    const ref = parseInt(p.ref, 10); if (!(ref > 1)) return out_({ ok: false });
    if (a === 'reply') { const row = fb.getRange(ref, 1, 1, 2).getValues()[0];
      fb.appendRow([new Date(), row[1], clean_(p.name || 'عبده', 40), 'reply', clean_(p.text, 1000), '', ref]); }
    else fb.getRange(ref, 6).setValue(a === 'done' ? (p.v === '0' ? '' : 'done') : 'del');
    return out_({ ok: true });
  }
  if (a === 'rhide') {
    if (p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
    const id = clean_(p.id, 120), rows = rh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === id) { rh.getRange(i + 1, 2).setValue(p.h === '1'); return out_({ ok: true }); }
    rh.appendRow([id, p.h === '1']); return out_({ ok: true });
  }
  // رجوع فيديو من المكتبة للمراجعة (v=1) أو رجوعه للمكتبة زي ما هو (v=0)
  if (a === 'back') {
    if (p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
    const id = clean_(p.id, 150); if (!/^[A-Za-z0-9._-]+$/.test(id)) return out_({ ok: false, err: 'id' });
    const t = p.v === '1' ? String(Date.now()) : ''; setPick_(id, 'back', t, 'عبده');
    if (t) { const rows = rh.getDataRange().getValues(); for (let i = 1; i < rows.length; i++) if (rows[i][0] === id) rh.getRange(i + 1, 2).setValue(false); }
    return out_({ ok: true, t: t });
  }
  // رفع الفريق: مفتاح في لينك، بيتقفل لوحده بعد 7 أيام
  if (a === 'upcheck') return out_({ ok: upOk_(p.k) });
  if (a === 'upstate' || a === 'upopen' || a === 'upclose') {
    if (p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
    const P = PropertiesService.getScriptProperties();
    if (a === 'upclose') { P.deleteProperty('UP_KEY'); P.deleteProperty('UP_EXP'); }
    if (a === 'upopen') { P.setProperty('UP_KEY', Utilities.getUuid().replace(/-/g, '')); P.setProperty('UP_EXP', String(Date.now() + 7 * 86400000)); }
    const k = P.getProperty('UP_KEY') || '';
    return out_({ ok: true, open: upOk_(k), key: upOk_(k) ? k : '', exp: Number(P.getProperty('UP_EXP') || 0) });
  }
  if (a === 'check') return out_({ ok: p.pin === ADMIN_PIN });
  if (a === 'set' || a === 'auto') {
    if (a === 'set' && p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
    const name = clean_(p.name, 200); if (!name) return out_({ ok: false });
    const rows = vd.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === name) {
      if (a === 'auto') return out_({ ok: true, existed: true });
      if (p.series !== undefined) vd.getRange(i + 1, 2).setValue(clean_(p.series, 60));
      if (p.shown !== undefined) vd.getRange(i + 1, 3).setValue(p.shown === '1');
      if (p.title !== undefined) vd.getRange(i + 1, 4).setValue(clean_(p.title, 120));
      return out_({ ok: true });
    }
    vd.appendRow([name, clean_(p.series, 60), a === 'set' && p.shown === '1', clean_(p.title, 120)]);
    return out_({ ok: true });
  }
  const f = fb.getDataRange().getValues().slice(1).map((r, i) => ({ row: i + 2, time: r[0], id: r[1], name: r[2], type: r[3], text: r[4], status: r[5] || '', ref: r[6] || '' })).filter(x => x.status !== 'del');
  const H = {}; rh.getDataRange().getValues().slice(1).forEach(r => { if (r[1] === true) H[r[0]] = true; });
  const v = {};
  vd.getDataRange().getValues().slice(1).forEach(r => { v[r[0]] = { series: r[1], shown: r[2] === true, title: r[3] }; });
  const R = {};
  rn.getDataRange().getValues().slice(1).forEach(r => { R[r[1]] = { time: r[0], by: r[2] }; });
  const Q = rq.getDataRange().getValues().slice(1).map(r => ({ time: r[0], name: r[1], look: r[2], series: r[3], note: r[4] }));
  return out_({ ok: true, feedback: f, videos: v, renders: R, requests: Q, hidden: H, picks: picks_() });
}

function picksSheet_() { return sh_('picks', ['id', 'key', 'value', 'by', 'time']); }
function setPick_(id, k, val, by) {
  const L = LockService.getScriptLock(); L.waitLock(15000);
  try { const s = picksSheet_(), rows = s.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) if (rows[i][0] === id && rows[i][1] === k) { s.getRange(i + 1, 3, 1, 3).setValues([[val, clean_(by, 40), new Date()]]); return; }
    s.appendRow([id, k, val, clean_(by, 40), new Date()]);
  } finally { L.releaseLock(); }
}
function picks_() {
  const o = {}; picksSheet_().getDataRange().getValues().slice(1).forEach(r => { if (r[2] !== '') (o[r[0]] = o[r[0]] || {})[r[1]] = { v: String(r[2]), by: r[3], t: r[4] }; });
  return o;
}
// كفر من أي حد في الفريق: صورة JPG بس، ولفيديو موجود فعلًا
function cover_(p) {
  const id = String(p.id || ''), img = String(p.img || '');
  if (!/^[A-Za-z0-9._-]{3,150}$/.test(id) || !p.name) return out_({ ok: false, err: 'id' });
  if (img.indexOf('/9j/') !== 0 || img.length > 3000000) return out_({ ok: false, err: 'img' });
  const lib = p.kind === 'lib';
  const known = lib ? sh_('videos', ['name', 'series', 'shown', 'title']).getDataRange().getValues().some(r => r[0] === id + '.mp4') : gh_('review/' + id + '.html').code === 200;
  if (!known) return out_({ ok: false, err: 'video' });
  const c = putFile_('covers/' + id + '.jpg', img, 'cover: ' + id);
  if (c !== 200 && c !== 201) return out_({ ok: false, err: 'github ' + c });
  setPick_(id, 'cover', String(Date.now()), p.name);
  if (lib) {
    const r = ghx_('https://api.github.com/repos/' + REPO + '/actions/workflows/cover.yml/dispatches', 'post', JSON.stringify({ ref: 'main', inputs: { name: id } }));
    if (r.code !== 204) return out_({ ok: false, err: 'github ' + r.code });
  }
  return out_({ ok: true });
}
// إضافة فيديو للمراجعة من صفحة التحكم (بيرفع الصفحة على GitHub)
function gh_(path, method, body) {
  const tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  const o = { method: method || 'get', muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' } };
  if (body) o.payload = JSON.stringify(body);
  const r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/contents/' + path, o);
  return { code: r.getResponseCode(), j: (() => { try { return JSON.parse(r.getContentText()); } catch (e) { return {}; } })() };
}
function putFile_(path, b64, msg) {
  const old = gh_(path); const body = { message: msg, content: b64, branch: 'main' };
  if (old.code === 200 && old.j.sha) body.sha = old.j.sha;
  return gh_(path, 'put', body).code;
}
function doPost(e) {
  let p; try { p = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'json' }); }
  if (p.a === 'upart' || p.a === 'updone') return upload_(p);
  if (p.a === 'cover') return cover_(p);
  if (p.pin !== ADMIN_PIN) return out_({ ok: false, err: 'pin' });
  if (p.a === 'ladd') return addLook_(p);
  if (p.a !== 'radd') return out_({ ok: false });
  const id = String(p.id || ''); if (!/^[A-Za-z0-9_-]{3,120}$/.test(id) || !p.html) return out_({ ok: false, err: 'id' });
  let c = putFile_('review/' + id + '.html', p.html, 'review (admin): ' + id);
  if (c !== 200 && c !== 201) return out_({ ok: false, err: 'html ' + c });
  let cover = '';
  if (p.cover) { c = putFile_('review/' + id + '.jpg', p.cover, 'cover ' + id); if (c === 200 || c === 201) cover = 'review/' + id + '.jpg'; }
  for (let k = 0; k < 3; k++) {
    const rj = gh_('team/review.json'); if (rj.code !== 200) return out_({ ok: false, err: 'rj ' + rj.code });
    const L = JSON.parse(Utilities.newBlob(Utilities.base64Decode(rj.j.content.replace(/\n/g, ''))).getDataAsString('UTF-8')).filter(v => v.id !== id);
    L.push({ id: id, sha: String(p.sha || ''), title: clean_(p.title, 120), series: clean_(p.series, 60), file: 'review/' + id + '.html', cover: cover, draft: true,
      date: Utilities.formatDate(new Date(), 'Africa/Cairo', "yyyy-MM-dd'T'HH:mm") + '+02:00' });
    const b64 = Utilities.base64Encode(Utilities.newBlob(JSON.stringify(L, null, 1), 'application/json').getBytes());
    const r = gh_('team/review.json', 'put', { message: 'review add: ' + id, content: b64, sha: rj.j.sha, branch: 'main' });
    if (r.code === 200 || r.code === 201) return out_({ ok: true, id: id });
    Utilities.sleep(1500);
  }
  return out_({ ok: false, err: 'rj put' });
}
// إضافة صورة لأحمد من صفحة التحكم
function addLook_(p) {
  const id = String(p.id || ''); if (!/^up_[A-Za-z0-9_-]{3,60}$/.test(id) || !p.img) return out_({ ok: false, err: 'id' });
  const f = 'team/looks/' + id + '.jpg', c = putFile_(f, p.img, 'look add: ' + id);
  if (c !== 200 && c !== 201) return out_({ ok: false, err: 'img ' + c });
  for (let k = 0; k < 3; k++) {
    const rj = gh_('team/looks.json'); if (rj.code !== 200) return out_({ ok: false, err: 'lj ' + rj.code });
    const L = JSON.parse(Utilities.newBlob(Utilities.base64Decode(rj.j.content.replace(/\n/g, ''))).getDataAsString('UTF-8')).filter(v => v.id !== id);
    L.push({ id: id, f: f, name: clean_(p.name, 80), type: 'upload', w: Number(p.w) || 0, h: Number(p.h) || 0 });
    const b64 = Utilities.base64Encode(Utilities.newBlob(JSON.stringify(L, null, 1), 'application/json').getBytes());
    const r = gh_('team/looks.json', 'put', { message: 'look add: ' + id, content: b64, sha: rj.j.sha, branch: 'main' });
    if (r.code === 200 || r.code === 201) return out_({ ok: true, id: id, f: f });
    Utilities.sleep(1500);
  }
  return out_({ ok: false, err: 'lj put' });
}
// رفع فيديوهات الفريق للمكتبة: الفيديو بييجي حتت، وبعدين GitHub بيجمّعه ويحطه في الفولدر
function upOk_(k) {
  const P = PropertiesService.getScriptProperties(), key = P.getProperty('UP_KEY');
  return !!key && String(k || '') === key && Date.now() < Number(P.getProperty('UP_EXP') || 0);
}
function ghx_(url, method, payload, type) {
  const o = { method: method || 'get', muteHttpExceptions: true, contentType: type || 'application/json',
    headers: { Authorization: 'Bearer ' + PropertiesService.getScriptProperties().getProperty('GH_TOKEN'), Accept: 'application/vnd.github+json' } };
  if (payload) o.payload = payload;
  const r = UrlFetchApp.fetch(url, o); let j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { code: r.getResponseCode(), j: j };
}
function upRel_() {
  const P = PropertiesService.getScriptProperties(), old = P.getProperty('UP_REL'); if (old) return old;
  const B = 'https://api.github.com/repos/' + REPO + '/releases';
  let r = ghx_(B + '/tags/uploads');
  if (r.code !== 200) r = ghx_(B, 'post', JSON.stringify({ tag_name: 'uploads', name: 'Team uploads (temporary parts)', prerelease: true, body: 'Temporary pieces, emptied automatically.' }));
  if (!r.j.id) return '';
  P.setProperty('UP_REL', String(r.j.id)); return String(r.j.id);
}
function upload_(p) {
  if (!upOk_(p.k)) return out_({ ok: false, err: 'closed' });
  const id = String(p.id || ''), n = Number(p.n);
  if (!/^[A-Za-z0-9_-]{3,80}$/.test(id) || !(n >= 1 && n <= 80)) return out_({ ok: false, err: 'id' });
  if (p.a === 'upart') {
    const i = Number(p.i); if (!(i >= 0 && i < n) || !p.data || p.data.length > 9000000) return out_({ ok: false, err: 'part' });
    const rel = upRel_(); if (!rel) return out_({ ok: false, err: 'release' });
    const name = id + '.part' + ('0' + i).slice(-2), bytes = Utilities.base64Decode(p.data);
    const U = 'https://uploads.github.com/repos/' + REPO + '/releases/' + rel + '/assets?name=' + name;
    let r = ghx_(U, 'post', bytes, 'application/octet-stream');
    if (r.code === 422) { // نفس الحتة اترفعت قبل كده: امسحها وارفعها تاني
      for (let pg = 1; pg <= 10; pg++) {
        const L = ghx_('https://api.github.com/repos/' + REPO + '/releases/' + rel + '/assets?per_page=100&page=' + pg).j;
        if (!Array.isArray(L) || !L.length) break;
        const h = L.filter(x => x.name === name)[0];
        if (h) { ghx_(h.url, 'delete'); break; }
      }
      r = ghx_(U, 'post', bytes, 'application/octet-stream');
    }
    return out_(r.code === 201 ? { ok: true } : { ok: false, err: 'github ' + r.code });
  }
  const series = clean_(p.series, 60), size = Math.floor(Number(p.size)); if (!series || !(size > 0)) return out_({ ok: false, err: 'series' });
  const r = ghx_('https://api.github.com/repos/' + REPO + '/actions/workflows/team-upload.yml/dispatches', 'post',
    JSON.stringify({ ref: 'main', inputs: { id: id, n: String(n), size: String(size) } }));
  if (r.code !== 204) return out_({ ok: false, err: 'github ' + r.code });
  upsert_(sh_('videos', ['name', 'series', 'shown', 'title']), id + '.mp4', series, true, clean_(p.title, 120));
  sh_('uploads', ['time', 'id', 'by', 'series', 'title']).appendRow([new Date(), id, clean_(p.name, 40), series, clean_(p.title, 120)]);
  return out_({ ok: true });
}
// ===== إشعارات الموبايل (Web Push): المفتاح السري بيتعمل هنا مرة واحدة ويفضل في Script Properties =====
const EC_ = { p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  x: BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), y: BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5') };
function mod_(a, m) { const r = a % m; return r < BigInt(0) ? r + m : r; }
function inv_(a, m) { let r0 = m, r1 = mod_(a, m), t0 = BigInt(0), t1 = BigInt(1); while (r1 > BigInt(0)) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; } return mod_(t0, m); }
function ecMul_(k) { // k × G
  const P = EC_.p, B = x => BigInt(x), O = B(0);
  const dbl = ([X, Y, Z]) => { if (Z === O) return [X, Y, Z]; const d = mod_(Z * Z, P), g = mod_(Y * Y, P), b = mod_(X * g, P), a = mod_(B(3) * (X - d) * (X + d), P), x = mod_(a * a - B(8) * b, P);
    return [x, mod_(a * (B(4) * b - x) - B(8) * g * g, P), mod_((Y + Z) * (Y + Z) - g - d, P)]; };
  const addG = ([X, Y, Z]) => { if (Z === O) return [EC_.x, EC_.y, B(1)]; const zz = mod_(Z * Z, P), h = mod_(EC_.x * zz - X, P), r = mod_(EC_.y * zz * Z - Y, P);
    if (h === O) return r === O ? dbl([X, Y, Z]) : [B(1), B(1), O];
    const hh = mod_(h * h, P), hc = mod_(hh * h, P), v = mod_(X * hh, P), x = mod_(r * r - hc - B(2) * v, P); return [x, mod_(r * (v - x) - Y * hc, P), mod_(Z * h, P)]; };
  let R = [B(1), B(1), O]; for (const c of k.toString(2)) { R = dbl(R); if (c === '1') R = addG(R); }
  const i = inv_(R[2], P), ii = mod_(i * i, P); return [mod_(R[0] * ii, P), mod_(R[1] * ii * i, P)];
}
function hex_(v) { return ('0'.repeat(64) + v.toString(16)).slice(-64); }
function b64u_(hex) { const b = []; for (let i = 0; i < hex.length; i += 2) { const x = parseInt(hex.substr(i, 2), 16); b.push(x > 127 ? x - 256 : x); } return Utilities.base64EncodeWebSafe(b).replace(/=+$/, ''); }
function sha_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''); }
function rnd_(extra) { return mod_(BigInt('0x' + sha_([1, 2, 3, 4].map(() => Utilities.getUuid()).join('') + (extra || ''))), EC_.n - BigInt(1)) + BigInt(1); }
function vapid_() {
  const P = PropertiesService.getScriptProperties(); let d = P.getProperty('VAPID_D'), pub = P.getProperty('VAPID_PUB');
  if (!d || !pub) { const L = LockService.getScriptLock(); L.waitLock(15000);
    try { d = P.getProperty('VAPID_D'); pub = P.getProperty('VAPID_PUB');
      if (!d || !pub) { const k = rnd_(), q = ecMul_(k); d = hex_(k); pub = b64u_('04' + hex_(q[0]) + hex_(q[1])); P.setProperties({ VAPID_D: d, VAPID_PUB: pub }); }
    } finally { L.releaseLock(); } }
  return { d: d, pub: pub };
}
function jwt_(aud, V) {
  const e = o => Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, '');
  const m = e({ typ: 'JWT', alg: 'ES256' }) + '.' + e({ aud: aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://abdooelmasry4-cyber.github.io/video-studio/' });
  const d = BigInt('0x' + V.d), h = BigInt('0x' + sha_(m)), k = rnd_(V.d + m), r = mod_(ecMul_(k)[0], EC_.n), s = mod_(inv_(k, EC_.n) * (h + r * d), EC_.n);
  return m + '.' + b64u_(hex_(r) + hex_(s));
}
function pushSheet_() { return sh_('push', ['endpoint', 'name', 'time']); }
function psub_(p) {
  const u = String(p.ep || ''); // خدمات الإشعارات المعروفة بس (أندرويد/كروم، آيفون، فايرفوكس، إيدج)
  if (u.length > 1000 || !/^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)\/[^\s"'<>]+$/.test(u)) return out_({ ok: false, err: 'ep' });
  const L = LockService.getScriptLock(); L.waitLock(15000);
  try { const s = pushSheet_(), rows = s.getDataRange().getValues();
    for (let i = rows.length - 1; i >= 1; i--) if (rows[i][0] === u) { if (p.a === 'punsub') s.deleteRow(i + 1); else s.getRange(i + 1, 2, 1, 2).setValues([[clean_(p.name, 40), new Date()]]); return out_({ ok: true }); }
    if (p.a === 'psub') { if (rows.length > 100) return out_({ ok: false, err: 'full' }); s.appendRow([u, clean_(p.name, 40), new Date()]); }
    return out_({ ok: true });
  } finally { L.releaseLock(); }
}
// g = مجموعة الفاتح والغامق: الشكلين بيطلع لهم إشعار واحد بس
function notify_(id, title, g, force) {
  const P = PropertiesService.getScriptProperties(), last = JSON.parse(P.getProperty('PUSH_LAST') || '{}'), key = g || id;
  if (!id) return { ok: false, err: 'id' };
  if (!force && last.key === key && Date.now() - last.t < 1800000) return { ok: true, skipped: true, sent: 0 };
  P.setProperty('PUSH_LAST', JSON.stringify({ id: id, key: key, title: title, t: Date.now() }));
  const s = pushSheet_(), subs = s.getDataRange().getValues().slice(1).map(r => String(r[0])).filter(Boolean); if (!subs.length) return { ok: true, sent: 0, total: 0 };
  const V = vapid_(), J = {};
  const res = UrlFetchApp.fetchAll(subs.map(u => { const aud = u.match(/^https:\/\/[^\/]+/)[0]; J[aud] = J[aud] || jwt_(aud, V);
    return { url: u, method: 'post', muteHttpExceptions: true, headers: { TTL: '86400', Urgency: 'high', Authorization: 'vapid t=' + J[aud] + ', k=' + V.pub } }; }));
  const codes = res.map(r => r.getResponseCode()), dead = subs.filter((u, i) => codes[i] === 404 || codes[i] === 410);
  if (dead.length) { const L = LockService.getScriptLock(); L.waitLock(15000);
    try { const rows = s.getDataRange().getValues(); for (let i = rows.length - 1; i >= 1; i--) if (dead.includes(rows[i][0])) s.deleteRow(i + 1); } finally { L.releaseLock(); } }
  return { ok: true, sent: codes.filter(c => c >= 200 && c < 300).length, total: subs.length - dead.length, codes: codes };
}
function authorizeGithub() { UrlFetchApp.fetch('https://api.github.com'); }
