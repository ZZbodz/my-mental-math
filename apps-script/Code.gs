/**
 * Mental Math -> Google Sheets bridge.
 *
 * Paste this into Extensions > Apps Script of your Google Sheet, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Optional: set TOKEN to any secret string and enter the same string in the
 * app's Settings. Requests without the right token are then rejected.
 *
 * After pasting a new version, run `setup` once from the editor (select it in
 * the function dropdown, click Run). It repairs old rows and builds the
 * "Daily" tab. Then Deploy > Manage deployments > Edit > Version: New version.
 */
const TOKEN = '';
const SHEET_NAME = 'Runs';
const DAILY_NAME = 'Daily';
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

// Sheets treats text starting with = + - @ as a formula (e.g. "+ − × ÷" -> #ERROR!).
// A leading apostrophe stores it as plain text instead.
function cell_(v) {
  if (v === undefined || v === null) return '';
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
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
        sh.appendRow(HEADERS.map(h => h === 'date' ? new Date(run.date) : cell_(run[h])));
      }
    } finally {
      lock.releaseLock();
    }
    if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DAILY_NAME)) setupDailySheet();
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

// Run once by hand after updating the script: fixes old rows and builds the Daily tab.
function setup() {
  repairOpsColumn();
  setupDailySheet();
}

// Rows saved by the first version show #ERROR! in the ops column because the
// text was read as a formula. Turn those formulas back into plain text.
function repairOpsColumn() {
  const sh = getSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return;
  const col = HEADERS.indexOf('ops') + 1;
  const range = sh.getRange(2, col, n, 1);
  const formulas = range.getFormulas();
  const values = range.getValues();
  const fixed = values.map((r, i) => [formulas[i][0] ? "'" + formulas[i][0].replace(/^=/, '') : r[0]]);
  range.setValues(fixed);
}

// "Daily" tab: pick a date in B1 and see that day's top 3 scores
// (default-settings runs only) and which operation was slowest across them.
function setupDailySheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getSheet_(); // make sure Runs exists
  let sh = ss.getSheetByName(DAILY_NAME);
  if (sh) sh.clear(); else sh = ss.insertSheet(DAILY_NAME);

  sh.getRange('A1').setValue('Day').setFontWeight('bold');
  sh.getRange('B1').setFormula('=TODAY()').setNumberFormat('ddd d mmm yyyy')
    .setBackground('#fff8d6').setFontWeight('bold')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build());
  sh.getRange('C1').setValue('← type any date here (e.g. 1/12/2026)').setFontColor('#888888');

  sh.getRange('A3:H3').setValues([['#', 'Time', 'Score', 'Avg / problem (s)', '+ (s)', '− (s)', '× (s)', '÷ (s)']])
    .setFontWeight('bold').setBackground('#eeeeee');
  sh.getRange('A4:A6').setFormulas([['=IF(ISNUMBER(C4),1,"")'], ['=IF(ISNUMBER(C5),2,"")'], ['=IF(ISNUMBER(C6),3,"")']]);

  const R = SHEET_NAME + '!';
  const sec = c => `IF(${R}${c}2:${c}="","",ROUND(${R}${c}2:${c}/1000,2))`;
  sh.getRange('B4').setFormula(
    '=ARRAYFORMULA(IFERROR(SORTN(FILTER({' +
      [`${R}B2:B`, `${R}C2:C`, sec('G'), sec('H'), sec('I'), sec('J'), sec('K')].join(',') +
    `}, INT(${R}B2:B)=$B$1, ${R}F2:F=TRUE), 3, 0, 2, FALSE), "No default-settings runs on this day"))`);
  sh.getRange('B4:B6').setNumberFormat('HH:mm');
  sh.getRange('D4:H8').setNumberFormat('0.00');

  sh.getRange('A8').setValue('Average of top 3').setFontWeight('bold');
  sh.getRange('C8:H8').setFormulas([[
    '=IFERROR(ROUND(AVERAGE(C4:C6),1),"")',
    '=IFERROR(AVERAGE(D4:D6),"")', '=IFERROR(AVERAGE(E4:E6),"")', '=IFERROR(AVERAGE(F4:F6),"")',
    '=IFERROR(AVERAGE(G4:G6),"")', '=IFERROR(AVERAGE(H4:H6),"")']]);

  const names = '{"Addition","Subtraction","Multiplication","Division"}';
  sh.getRange('A10:A11').setValues([['Weakest operation'], ['Strongest operation']]).setFontWeight('bold');
  sh.getRange('B10').setFormula(`=IFERROR(INDEX(${names}, MATCH(MAX(E8:H8), E8:H8, 0)), "—")`)
    .setFontWeight('bold').setFontColor('#b91c1c');
  sh.getRange('C10').setFormula('=IFERROR(IF(MAX(E8:H8)>0, TEXT(MAX(E8:H8),"0.00")&" s per problem", ""), "")');
  sh.getRange('B11').setFormula(`=IFERROR(INDEX(${names}, MATCH(MIN(E8:H8), E8:H8, 0)), "—")`)
    .setFontWeight('bold').setFontColor('#15803d');
  sh.getRange('C11').setFormula('=IFERROR(IF(MIN(E8:H8)>0, TEXT(MIN(E8:H8),"0.00")&" s per problem", ""), "")');

  sh.getRange('A13').setValue('Only runs with default settings (all four operations, default ranges, 120 s) are included. ' +
    'Operation times are the average seconds per solved problem in those runs.').setFontColor('#888888');
  sh.setColumnWidth(1, 150);
  sh.setColumnWidths(2, 7, 110);
  sh.setFrozenRows(1);
}
