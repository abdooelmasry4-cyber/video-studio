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
  const fb = sh_('feedback', ['time', 'id', 'name', 'type', 'text']);
  const vd = sh_('videos', ['name', 'series', 'shown', 'title']);
  const rn = sh_('renders', ['time', 'id', 'by']);
  const rq = sh_('requests', ['time', 'name', 'look', 'series', 'note']);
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
  if (a === 'render') {
    const id = clean_(p.id, 120);
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return out_({ ok: false, err: 'id' });
    const done = rn.getDataRange().getValues().slice(1).some(r => r[1] === id);
    if (done && p.again !== '1') return out_({ ok: true, already: true });
    const tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
    if (!tok) return out_({ ok: false, err: 'notoken' });
    const r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/actions/workflows/render.yml/dispatches', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ ref: 'main', inputs: { review: id } }) });
    if (r.getResponseCode() !== 204) return out_({ ok: false, err: 'github ' + r.getResponseCode() });
    rn.appendRow([new Date(), id, clean_(p.name, 40)]);
    upsert_(vd, id + '.mp4', clean_(p.series, 60), true, clean_(p.title, 120));
    return out_({ ok: true });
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
  const f = fb.getDataRange().getValues().slice(1).map(r => ({ time: r[0], id: r[1], name: r[2], type: r[3], text: r[4] }));
  const v = {};
  vd.getDataRange().getValues().slice(1).forEach(r => { v[r[0]] = { series: r[1], shown: r[2] === true, title: r[3] }; });
  const R = {};
  rn.getDataRange().getValues().slice(1).forEach(r => { R[r[1]] = { time: r[0], by: r[2] }; });
  const Q = rq.getDataRange().getValues().slice(1).map(r => ({ time: r[0], name: r[1], look: r[2], series: r[3], note: r[4] }));
  return out_({ ok: true, feedback: f, videos: v, renders: R, requests: Q });
}
