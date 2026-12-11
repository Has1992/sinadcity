/**
 * مدينة سناد — استقبال تسجيلات «قدرات تُلهم» في جدول بيانات.
 * يُلصق هذا الملف في Apps Script داخل جدول Google Sheets، ثم يُنشر كتطبيق ويب.
 * خطوات الربط في README.md
 */

var COLS = {
  'F-PR-VIS-01': ['وقت الاستلام','النموذج','الاسم','رقم الجوال','عدد المرافقين','اللقاءات',
                  'التهيئة','التقييم','ملاحظة الزائر','الموافقة على البيانات'],
  'F-PR-VOL-01': ['وقت الاستلام','النموذج','الاسم الثلاثي','رقم الجوال','البريد الإلكتروني','الجنس',
                  'الفئة العمرية','مدينة الإقامة','الجهة','المسارات','الأيام المتاحة','الفترة',
                  'المهارات','خبرة سابقة','نبذة الخبرة','التهيئة','جهة الطوارئ - الاسم',
                  'جهة الطوارئ - الجوال','التعهد','الموافقة على البيانات','كيف عرفت عنا']
};

/** أعمدة الجوال نصّية حتى لا يسقط الصفر الأول. */
function textCols_(sh, headers) {
  ['رقم الجوال', 'جهة الطوارئ - الجوال'].forEach(function (h) {
    var i = headers.indexOf(h);
    if (i >= 0) sh.getRange(2, i + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
  });
}

/** يُشغَّل مرة واحدة لتجهيز الورقتين بالأعمدة الكاملة. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [['الزوار', COLS['F-PR-VIS-01']], ['المتطوعون', COLS['F-PR-VOL-01']]].forEach(function (pair) {
    var sh = ss.getSheetByName(pair[0]) || ss.insertSheet(pair[0]);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, pair[1].length).setValues([pair[1]])
        .setFontWeight('bold').setBackground('#22577B').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      sh.setRightToLeft(true);
    }
    textCols_(sh, pair[1]);
  });
  var first = ss.getSheetByName('ورقة1') || ss.getSheetByName('Sheet1');
  if (first && first.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(first);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p  = (e && e.parameter) || {};
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tab = p.form === 'F-PR-VOL-01' ? 'المتطوعون'
              : p.form === 'F-PR-VIS-01' ? 'الزوار'
              : 'تسجيلات';

    const sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
    if (sh.getLastRow() === 0) {
      const cols = COLS[p.form] || ['وقت الاستلام'];
      sh.getRange(1, 1, 1, cols.length).setValues([cols])
        .setFontWeight('bold').setBackground('#22577B').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      sh.setRightToLeft(true);
      textCols_(sh, cols);
    }

    let headers = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];

    // أضف أي حقل جديد كعمود جديد
    Object.keys(p).forEach(function (k) {
      if (k === 'form' || k === 'event' || k === 'title') return;
      if (headers.indexOf(k) === -1) {
        headers.push(k);
        sh.getRange(1, headers.length).setValue(k).setFontWeight('bold');
      }
    });

    const row = headers.map(function (h, i) {
      if (i === 0) return new Date();
      if (h === 'النموذج') return p.title || p.form || '';
      if (p[h] === undefined || p[h] === '') return '';
      /* الفاصلة العليا تُبقي الصفر الأول في أرقام الجوال */
      return h.indexOf('الجوال') !== -1 ? "'" + p[h] : p[h];
    });
    sh.appendRow(row);
    sh.autoResizeColumns(1, headers.length);

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('SINAD forms endpoint is running.');
}
