/**
 * Mental Math -> Google Sheets bridge.
 *
 * Paste this into Extensions > Apps Script of your Google Sheet, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Optional: set TOKEN to any secret string and enter the same string in the
 * app's Settings. Requests without the right token are then rejected.
 */
const TOKEN = '';
const SHEET_NAME = 'Runs';
const HEADERS = ['id', 'date', 'score', 'duration_s', 'ops', 'default_settings', 'avg_ms',
                 'add_avg_ms', 'sub_avg_ms', 'mul_avg_ms', 'div_avg_ms', 'problems'];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Save one finished run (called by the app after each game).
function doPost(e) {
  try {
    const run = JSON.parse(e.postData.contents);
    if (TOKEN && run.token !== TOKEN) return json_({ ok: false, error: 'bad token' });
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sh = getSheet_();
      const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat().map(String) : [];
      if (ids.indexOf(String(run.id)) === -1) {   // ignore duplicates from retries
        sh.appendRow(HEADERS.map(h => h === 'date' ? new Date(run.date) : (run[h] === undefined || run[h] === null ? '' : run[h])));
      }
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// Return all runs (used by the app's Stats page).
function doGet(e) {
  if (TOKEN && (e.parameter.token || '') !== TOKEN) return json_({ ok: false, error: 'bad token' });
  const values = getSheet_().getDataRange().getValues();
  const head = values.shift();
  const rows = values.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
  return json_({ ok: true, rows });
}
