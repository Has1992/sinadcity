/**
 * مدينة سناد — استقبال تسجيلات «قدرات تُلهم» في جدول بيانات.
 * يُلصق هذا الملف في Apps Script داخل جدول Google Sheets، ثم يُنشر كتطبيق ويب.
 * خطوات الربط في README.md
 */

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
      sh.appendRow(['وقت الاستلام']);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, 1).setFontWeight('bold');
      sh.setRightToLeft(true);
    }

    let headers = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];

    // أضف أي حقل جديد كعمود جديد
    Object.keys(p).forEach(function (k) {
      if (k === 'form' || k === 'event') return;
      if (headers.indexOf(k) === -1) {
        headers.push(k);
        sh.getRange(1, headers.length).setValue(k).setFontWeight('bold');
      }
    });

    const row = headers.map(function (h, i) {
      if (i === 0) return new Date();
      return p[h] !== undefined ? p[h] : '';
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
