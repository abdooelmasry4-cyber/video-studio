// ===== Ahmed Ben Ali — team review backend (Google Apps Script) =====
// 1) غيّر الرقم السري ده لرقم انت بس اللي تعرفه:
const ADMIN_PIN = '1234';
// ===================================================================
function sh_(name, head) {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); }
  return s;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clean_(v, n) { return String(v || '').replace(/[\r\n\t]+/g, ' ').slice(0, n); }
function doGet(e) {
  const p = e.parameter || {}, a = p.a || 'state';
  const fb = sh_('feedback', ['time', 'id', 'name', 'type', 'text']);
  const vd = sh_('videos', ['name', 'series', 'shown', 'title']);
  if (a === 'fb') {
    const type = p.type === 'like' ? 'like' : 'edit';
    if (!p.id || !p.name) return out_({ ok: false });
    fb.appendRow([new Date(), clean_(p.id, 120), clean_(p.name, 40), type, clean_(p.text, 1000)]);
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
  // state
  const f = fb.getDataRange().getValues().slice(1).map(r => ({ time: r[0], id: r[1], name: r[2], type: r[3], text: r[4] }));
  const v = {};
  vd.getDataRange().getValues().slice(1).forEach(r => { v[r[0]] = { series: r[1], shown: r[2] === true, title: r[3] }; });
  return out_({ ok: true, feedback: f, videos: v });
}
