/**
 * مدينة سناد — استقبال تسجيلات «قدرات تُلهم» في جدول بيانات.
 * يُلصق هذا الملف في Apps Script داخل جدول Google Sheets، ثم يُنشر كتطبيق ويب.
 * خطوات الربط في README.md
 */

var MAXLEN = 500;      /* أقصى طول لأي قيمة */
var MAXPERMIN = 60;    /* أقصى عدد تسجيلات في الدقيقة */

var COLS = {
  'F-PR-VIS-01': ['وقت الاستلام','النموذج','الاسم','رقم الجوال','عدد المرافقين','اللقاءات',
                  'التهيئة','التقييم','ملاحظة الزائر','الموافقة على البيانات'],
  'F-PR-VOL-01': ['وقت الاستلام','النموذج','الاسم الثلاثي','رقم الجوال','البريد الإلكتروني','الجنس',
                  'الفئة العمرية','مدينة الإقامة','الجهة','المسارات','الأيام المتاحة','الفترة',
                  'المهارات','خبرة سابقة','نبذة الخبرة','التهيئة','جهة الطوارئ - الاسم',
                  'جهة الطوارئ - الجوال','التعهد','الموافقة على البيانات','كيف عرفت عنا']
};

var TABS = { 'F-PR-VIS-01': 'الزوار', 'F-PR-VOL-01': 'المتطوعون' };

/** تنظيف القيمة: قصّ الطول، وإبطال الصيغ، فلا تُنفَّذ عند فتح الجدول. */
function safe_(v) {
  var s = String(v === undefined || v === null ? '' : v);
  s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  if (s.length > MAXLEN) s = s.substring(0, MAXLEN);
  if (s && '=+-@\t\r'.indexOf(s.charAt(0)) !== -1) s = "'" + s;
  return s;
}

/** قيمة الخلية: الجوال نصّ دائمًا حتى لا يسقط الصفر الأول. */
function cell_(header, v) {
  var s = safe_(v);
  if (s && header.indexOf('الجوال') !== -1 && s.charAt(0) !== "'") s = "'" + s;
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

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
  var p = (e && e.parameter) || {};

  /* 1) رمز نموذج معروف فقط، فلا تُنشأ أوراق غريبة */
  if (!COLS[p.form]) return json_({ ok: false });

  /* 2) مصيدة البريد الآلي: نقبل الطلب ولا نكتب شيئًا */
  if (safe_(p.hp)) return json_({ ok: true });

  /* 3) سقف عام للتسجيلات في الدقيقة */
  try {
    var cache = CacheService.getScriptCache();
    var key = 'rate-' + Math.floor(Date.now() / 60000);
    var n = Number(cache.get(key) || 0) + 1;
    cache.put(key, String(n), 180);
    if (n > MAXPERMIN) return json_({ ok: false });
  } catch (ignore) {}

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss   = SpreadsheetApp.getActiveSpreadsheet();
    var cols = COLS[p.form];
    var sh   = ss.getSheetByName(TABS[p.form]) || ss.insertSheet(TABS[p.form]);

    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, cols.length).setValues([cols])
        .setFontWeight('bold').setBackground('#22577B').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      sh.setRightToLeft(true);
      textCols_(sh, cols);
    }

    /* 4) الكتابة في الأعمدة المعروفة وحدها، وأي حقل آخر يُهمل */
    var headers = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];
    var row = headers.map(function (h, i) {
      if (i === 0) return new Date();
      if (h === 'النموذج') return safe_(p.title || p.form);
      if (cols.indexOf(h) === -1) return '';
      return cell_(h, p[h]);
    });

    sh.appendRow(row);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('SINAD forms endpoint is running.');
}
