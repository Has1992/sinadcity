/* ===========================================================
   مدينة سناد — منطق نماذج «قدرات تُلهم»
   إعداد واحد لكلا النموذجين. عدّل الإعدادات في الأسطر التالية.
   =========================================================== */

const CONFIG = {
  /* تطبيق الويب الذي يستقبل التسجيلات ويكتبها في الجدول */
  SHEET_ENDPOINT: "https://script.google.com/macros/s/AKfycbxAYxqdF18PUgpmO_xJ7JJi2SYAjHqBg5ItNd1qGXXdkL9gWyQ1a0RohfG7sOMdo_Qo/exec",

  EVENT: "قدرات تُلهم"
};

/* ---------- تنقيح المدخلات ---------- */
const AR_DIGITS = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9',
                   '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
const toLatin = s => String(s || "").replace(/[٠-٩۰-۹]/g, d => AR_DIGITS[d]);

/* يقبل 05… و5… و+9665… و009665… ويعيد 05XXXXXXXX */
function normPhone(raw){
  let d = toLatin(raw).replace(/[^\d]/g, "");
  if (d.startsWith("00966")) d = d.slice(5);
  else if (d.startsWith("966")) d = d.slice(3);
  if (d.length === 9 && d.startsWith("5")) d = "0" + d;
  return /^05\d{8}$/.test(d) ? d : null;
}

/* يوحّد المسافات ويمنع الأرقام والرموز ويتحقق من عدد المقاطع */
function normName(raw, minWords){
  const s = String(raw || "").replace(/[‎‏]/g, "").replace(/\s+/g, " ").trim();
  if (!s) return { ok:false, msg:"الاسم مطلوب." };
  if (!/^[ء-يٰ-ۓA-Za-zـ'\-. ]+$/.test(s))
    return { ok:false, msg:"يُكتب الاسم بحروف عربية أو إنجليزية فقط، دون أرقام أو رموز." };
  if (s.split(" ").filter(w => w.length > 1).length < minWords)
    return { ok:false, msg: minWords >= 3 ? "اكتب الاسم ثلاثيًا: الأول، والأب، والعائلة." : "اكتب الاسم الأول والعائلة." };
  return { ok:true, value:s };
}

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const form = $("#f");

function showErr(el, msg){
  const box = document.getElementById(el.dataset.err || (el.id + "-err"));
  if (msg){ el.setAttribute("aria-invalid", "true"); if (box){ box.hidden = false; box.textContent = msg; } }
  else { el.removeAttribute("aria-invalid"); if (box){ box.hidden = true; box.textContent = ""; } }
}
function groupErr(id, msg){
  const box = document.getElementById(id);
  if (!box) return;
  if (msg){ box.hidden = false; box.textContent = msg; } else { box.hidden = true; box.textContent = ""; }
}

/* تنقيح لحظي عند مغادرة الحقل */
$$("[data-v]").forEach(el => el.addEventListener("blur", () => {
  if (!el.value.trim()) return;
  if (el.dataset.v === "phone"){
    const p = normPhone(el.value);
    if (p){ el.value = p; showErr(el, ""); } else showErr(el, "رقم غير صحيح. اكتبه بصيغة 05XXXXXXXX.");
  } else if (el.dataset.v.startsWith("name")){
    const r = normName(el.value, Number(el.dataset.v.slice(4)) || 2);
    if (r.ok){ el.value = r.value; showErr(el, ""); } else showErr(el, r.msg);
  }
}));

/* ---------- التحقق ---------- */
function validate(){
  const errors = [];

  $$("[data-v]", form).forEach(el => {
    const need = el.hasAttribute("required");
    const val  = el.value.trim();
    if (!need && !val){ showErr(el, ""); return; }

    if (el.dataset.v === "phone"){
      const p = normPhone(el.value);
      if (p){ el.value = p; showErr(el, ""); }
      else { showErr(el, "اكتب رقم جوال سعودي بصيغة 05XXXXXXXX."); errors.push({ msg:(el.dataset.label || "رقم الجوال") + ": رقم غير صحيح.", el }); }
    } else if (el.dataset.v.startsWith("name")){
      const r = normName(el.value, Number(el.dataset.v.slice(4)) || 2);
      if (r.ok){ el.value = r.value; showErr(el, ""); }
      else { showErr(el, r.msg); errors.push({ msg:(el.dataset.label || "الاسم") + ": " + r.msg, el }); }
    } else if (el.dataset.v === "email"){
      if (/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(val)) showErr(el, "");
      else { showErr(el, "صيغة البريد غير صحيحة."); errors.push({ msg:"البريد الإلكتروني غير صحيح.", el }); }
    }
  });

  $$("select[required]", form).forEach(el => {
    if (el.value){ showErr(el, ""); }
    else { showErr(el, "هذا الاختيار مطلوب."); errors.push({ msg:(el.dataset.label || "اختيار") + " مطلوب.", el }); }
  });

  $$("[data-need]", form).forEach(box => {
    const name = box.dataset.need;
    const hit  = form.querySelector('[name="' + name + '"]:checked');
    const errId = box.dataset.err;
    if (hit) groupErr(errId, "");
    else {
      groupErr(errId, box.dataset.msg || "هذا الاختيار مطلوب.");
      errors.push({ msg: box.dataset.msg || (name + " مطلوب."), el: form.querySelector('[name="' + name + '"]') });
    }
  });

  return errors;
}

/* ---------- النجوم ---------- */
const starBox = $("#stars");
if (starBox){
  const LABELS = { 1:"نجمة واحدة: لم تكن جيدة", 2:"نجمتان: مقبولة", 3:"ثلاث نجوم: جيدة",
                   4:"أربع نجوم: جيدة جدًا", 5:"خمس نجوم: ممتازة" };
  const labels = $$("label", starBox);
  const paint = n => labels.forEach(l => l.classList.toggle("on", Number(l.dataset.i) <= n));
  const current = () => {
    const c = starBox.querySelector("input:checked");
    return c ? Number(c.closest("label").dataset.i) : 0;
  };
  labels.forEach(l => {
    const i = Number(l.dataset.i), input = $("input", l);
    l.addEventListener("mouseenter", () => paint(i));
    input.addEventListener("focus", () => paint(i));
    input.addEventListener("change", () => { paint(i); $("#rval").textContent = LABELS[i]; });
  });
  starBox.addEventListener("mouseleave", () => paint(current()));
}

/* ---------- جمع البيانات ---------- */
const MAXLEN = 500;          /* سقف طول أي قيمة */
const HP = "hp";             /* حقل مصيدة البريد الآلي */

function rows(){
  const data = new FormData(form), out = [], seen = new Set();
  for (const key of data.keys()){
    if (key === HP || seen.has(key)) continue;
    seen.add(key);
    const vals = data.getAll(key)
      .map(v => String(v).trim().slice(0, MAXLEN))
      .filter(Boolean);
    if (vals.length) out.push([key, vals.join(" / ")]);
  }
  return out;
}
function asText(){
  const meta = form.dataset;
  return meta.title + " في «" + CONFIG.EVENT + "»\n" +
         "تاريخ التسجيل: " + new Date().toLocaleString("ar-SA") + "\n" +
         "النموذج: " + meta.code + "\n\n" +
         rows().map(([k, v]) => "• " + k + ": " + v).join("\n") +
         "\n\nمدينة سناد… نحن سندك.";
}
const esc = s => s.replace(/[<>&]/g, c => ({ "<":"&lt;", ">":"&gt;", "&":"&amp;" }[c]));

/* ---------- الإرسال ---------- */
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (form.dataset.sent === "true" || form.dataset.sending === "true") return;

  const btn = $("[type=submit]", form);
  const btnText = btn ? btn.textContent : "";
  const errors = validate(), box = $("#summary"), ok = $("#ok");
  ok.dataset.show = "false";

  if (errors.length){
    box.dataset.show = "true";
    box.innerHTML = "<div>تعذّر الإرسال، فراجع " + errors.length + " ملاحظة:</div><ul>" +
                    errors.map(x => "<li>" + esc(x.msg) + "</li>").join("") + "</ul>";
    box.scrollIntoView({ block:"center" });
    if (errors[0].el) errors[0].el.focus();
    return;
  }
  box.dataset.show = "false";

  const body = asText();
  const first = (form.querySelector("[data-v^=name]").value.split(" ")[0]) || "";
  let note, sent = false;

  form.dataset.sending = "true";
  if (btn) { btn.disabled = true; btn.textContent = "جارٍ الإرسال…"; }

  const trap = $("[name=" + HP + "]", form);

  if (trap && trap.value.trim()){
    /* مصيدة البريد الآلي: لا نرسل شيئًا، ولا نكشف السبب */
    note = "وصلنا تسجيلك، وسنتواصل معك على الجوال.";
    sent = true;
  } else {
    try {
      const payload = new URLSearchParams({
        form:  form.dataset.code,
        title: form.dataset.title,
        event: CONFIG.EVENT
      });
      rows().forEach(([k, v]) => payload.append(k, v));
      await fetch(CONFIG.SHEET_ENDPOINT, { method:"POST", mode:"no-cors", body:payload });
      note = "وصلنا تسجيلك، وسنتواصل معك على الجوال.";
      sent = true;
    } catch {
      note = "تعذّر الإرسال، فأعد المحاولة بعد لحظات.";
    }
  }

  form.dataset.sending = "false";

  if (sent) {
    form.dataset.sent = "true";
    $$("fieldset, .actions", form).forEach(el => { el.hidden = true; });
  } else if (btn) {
    btn.disabled = false;
    btn.textContent = btnText;
  }

  ok.dataset.show = "true";
  ok.innerHTML = sent
    ? "<h2>شكرًا لك " + esc(first) + "</h2>" +
      "<p>شكرًا لمشاركتنا في اليوم العالمي للأشخاص ذوي الإعاقة ٢٠٢٦.</p>" +
      "<p>" + esc(note) + "</p>" +
      "<pre>" + esc(body) + "</pre>" +
      "<p class=\"sig\">مدينة سناد… نحن سندك.</p>"
    : "<h2>" + esc(note) + "</h2>";
  ok.scrollIntoView({ block:"center" });
});
