/* ============================================================================
   UniBridge — الواجهة الأمامية (SPA)
   ----------------------------------------------------------------------------
   الأقسام بالترتيب:
     0 — اللغة والسمة (الترجمة عربي/إنجليزي والوضع المظلم/الفاتح)
     1 — الأساسيات: الحالة والأدوات وتحميل البيانات
     2 — مكوّنات مشتركة: أدوات نص وصور وبطاقات وأقسام
     3 — الرئيسية
     4 — الجامعات: القائمة والتفاصيل
     5 — المنح: الكتالوج والتفاصيل والمواعيد ومساحتي
     6 — الموجز
     7 — الخدمات والأسعار
     8 — المساعد الشخصي
     9 — طلب الخدمة
    10 — متابعة الطلب
    11 — لوحة الفريق
    12 — الموجّه
    13 — حساب الطالب
   المسارات (نفسها في server.py): / و/universities و/scholarships و/closing-soon
   و/my-space و/news و/services و/assistant و/request و/track و/admin و/account
   و/account/requests و/account/saved.
   ============================================================================ */

/* ================= 0 — اللغة والسمة ================= */
const LANG_KEY = 'ub-lang';
const THEME_KEY = 'ub-theme';
function currentLang() { try { return localStorage.getItem(LANG_KEY) || 'ar'; } catch { return 'ar'; } }
function currentTheme() { try { return localStorage.getItem(THEME_KEY) || 'light'; } catch { return 'light'; } }
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage unavailable */ }
  const btn = document.querySelector('#theme-toggle');
  if (btn) {
    btn.setAttribute('aria-label', theme === 'dark' ? t('header.themeLight') : t('header.themeDark'));
    const label = btn.querySelector('.theme-label');
    if (label) label.textContent = theme === 'dark' ? t('header.themeLight') : t('header.themeDark');
    const moon = btn.querySelector('.icon-moon'), sun = btn.querySelector('.icon-sun');
    if (moon) moon.hidden = theme === 'dark';
    if (sun) sun.hidden = theme !== 'dark';
  }
}
function setLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* storage unavailable */ }
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  location.reload();
}
/* English names for countries, keyed by the stored country id.
   Proper names (universities, scholarships, news, majors) have no stored
   English version, so they are shown in Arabic as-is. */
const COUNTRY_EN = { egypt: 'Egypt', italy: 'Italy', germany: 'Germany', turkey: 'Turkey', russia: 'Russia', belarus: 'Belarus', spain: 'Spain', france: 'France', china: 'China', malaysia: 'Malaysia', canada: 'Canada', uk: 'United Kingdom', usa: 'United States', hungary: 'Hungary', poland: 'Poland', romania: 'Romania', albania: 'Albania', eu: 'Europe (Schengen)', unibridge: 'UniBridge', netherlands: 'Netherlands' };
const LEVEL_EN = { 'بكالوريوس': "Bachelor's", 'ماجستير': "Master's", 'دكتوراه': 'PhD' };
const KIND_EN = { 'حكومية': 'Public', 'خاصة': 'Private' };
const STUDY_LANG_EN = { 'الإنجليزية': 'English', 'الإيطالية': 'Italian', 'الألمانية': 'German', 'الروسية': 'Russian', 'التركية': 'Turkish', 'الفرنسية': 'French', 'الرومانية': 'Romanian', 'العربية': 'Arabic', 'الصينية': 'Chinese', 'الإسبانية': 'Spanish', 'البولندية': 'Polish', 'المجرية': 'Hungarian', 'الألبانية': 'Albanian', 'الكتالونية': 'Catalan', 'الملايوية': 'Malay' };
const COUNTRY_AR = { egypt: 'مصر', italy: 'إيطاليا', germany: 'ألمانيا', turkey: 'تركيا', russia: 'روسيا', belarus: 'بيلاروسيا', spain: 'إسبانيا', france: 'فرنسا', china: 'الصين', malaysia: 'ماليزيا', canada: 'كندا', uk: 'المملكة المتحدة', usa: 'الولايات المتحدة', hungary: 'المجر', poland: 'بولندا', romania: 'رومانيا', albania: 'ألبانيا', eu: 'أوروبا (شنغن)', unibridge: 'يوني بريدج', netherlands: 'هولندا' };
function countryName(c) {
  const id = typeof c === 'string' ? c : (c && c.id);
  const name = typeof c === 'string' ? (COUNTRY_AR[c] || c) : (c && c.name);
  if (currentLang() === 'en') {
    if (typeof c !== 'string' && c && c.en && c.en.name) return c.en.name;
    return COUNTRY_EN[id] || name || '';
  }
  return name || '';
}
/* Localized stored fields: the English mirror (obj.en[key]) in EN mode,
   otherwise the Arabic value. Used for every data-driven string. */
const isEn = () => currentLang() === 'en';
function L(obj, key) { return (isEn() && obj && obj.en && obj.en[key] !== undefined) ? obj.en[key] : (obj ? obj[key] : undefined); }
function LArr(obj, key) { const v = L(obj, key); return Array.isArray(v) ? v : []; }
function uniName(u) { return isEn() ? ((u && u.en && u.en.name) || (u && u.name) || '') : ((u && u.name) || ''); }
function uniCity(u) { return isEn() ? ((u && u.en && u.en.city) || (u && u.city) || '') : ((u && u.city) || ''); }
function uniLangText(u) { return isEn() ? ((u && u.en && u.en.language) || (u && u.language) || '') : ((u && u.language) || ''); }
function uniTuition(u) { return isEn() ? ((u && u.en && u.en.tuition) || (u && u.tuition) || '') : ((u && u.tuition) || ''); }

/* نطاق الرسوم السنوية مشتق من نص الرسوم المخزّن فقط (لا أرقام مخترعة):
   - "free": النص يقول بلا رسوم دراسية أو رسوم حكومية رمزية/منخفضة.
   - غير ذلك: الحد الأدنى السنوي من أول رقم في النص؛ رقم الفصل يُضرب في 2؛
     العملات المقبولة: يورو/دولار/جنيه/يوان/رينغيت/روبل/ليرة/دينار.
   النطاقات (بالعملة الظاهرة في البيانات): حتى 3,000 / 3,001–10,000 / أكثر من 10,000.
   تُحسب دائمًا من النص العربي الأصلي حتى تتطابق النتيجة في اللغتين. */
const TUITION_FREE_MARKERS = ['من غير رسوم', 'بدون رسوم', 'لا توجد رسوم', 'رسوم حكومية رمزية', 'رسوم حكومية منخفضة', 'رسوم رمزية'];
const TUITION_CURRENCIES = 'يورو|دولار|جنيه|يوان|رينغيت|روبل|ليرة|دينار';
function tuitionBucket(u) {
  const raw = (u && u.tuition) || '';
  if (!raw) return 'unknown';
  const s = String(raw).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  if (TUITION_FREE_MARKERS.some(m => s.includes(m))) return 'free';
  const cur = TUITION_CURRENCIES;
  // The gap between the amount and the annual/semester marker must not cross
  // a per-credit-hour clause (e.g. AUC: "700–1,000 $ per credit hour — full
  // program ≈ 13,000–20,000 $ per year" must bucket by 13,000, not 700).
  const gap = '(?:(?!ساعة معتمدة).){0,80}?';
  const annRange = new RegExp('(\\d[\\d,٬]*)\\s*(?:–|-|—)\\s*(\\d[\\d,٬]*)\\s*(?:' + cur + ')' + gap + '(?:سنويًا|سنويا|للسنة|في السنة)');
  const annOne = new RegExp('(\\d[\\d,٬]*)\\s*(?:' + cur + ')' + gap + '(?:سنويًا|سنويا|للسنة|في السنة)');
  const semRange = new RegExp('(\\d[\\d,٬]*)\\s*(?:–|-|—)\\s*(\\d[\\d,٬]*)\\s*(?:' + cur + ')' + gap + '(?:للفصل|في الفصل|فصليًا)');
  const semOne = new RegExp('(\\d[\\d,٬]*)\\s*(?:' + cur + ')' + gap + '(?:للفصل|في الفصل|فصليًا)');
  const toInt = x => parseInt(String(x).replace(/[,٬]/g, ''), 10);
  let m = s.match(annRange);
  let annual = m ? toInt(m[1]) : null;
  if (annual === null) { m = s.match(annOne); annual = m ? toInt(m[1]) : null; }
  if (annual === null) { m = s.match(semRange); annual = m ? toInt(m[1]) * 2 : null; }
  if (annual === null) { m = s.match(semOne); annual = m ? toInt(m[1]) * 2 : null; }
  if (annual === null || Number.isNaN(annual)) return 'unknown';
  if (annual <= 3000) return 'low';
  if (annual <= 10000) return 'mid';
  return 'high';
}
function uniFee(u) { return isEn() ? ((u && u.en && u.en.applicationFee) || (u && u.applicationFee) || '') : ((u && u.applicationFee) || ''); }
// Show the exact fee text only when the catalog marks the fee verified
// (applicationFeeVerified, on the university object or its EN mirror);
// otherwise the fee is unconfirmed at this point.
function uniFeeDisplay(u) {
  const verified = !!(u && (u.applicationFeeVerified || (u.en && u.en.applicationFeeVerified)));
  return verified ? uniFee(u) : t('uni.feeUnverified');
}
function uniPrograms(u) { return isEn() ? ((u && u.en && u.en.programs) || (u && u.programs) || []) : ((u && u.programs) || []); }
function uniReqs(u) { return isEn() ? ((u && u.en && u.en.requirements) || (u && u.requirements) || []) : ((u && u.requirements) || []); }
function newsTitle(i) { return isEn() ? (i.titleEn || i.title) : i.title; }
function newsSummary(i) { return isEn() ? (i.summaryEn || i.summary) : i.summary; }
function newsTag(i) { return isEn() ? (i.tagEn || i.tag || '') : (i.tag || ''); }
function newsLinkLabel(i) { return isEn() ? (i.linkLabelEn || i.linkLabel || '') : (i.linkLabel || ''); }
function newsDeadlineLabel(i) { return isEn() ? (i.deadlineLabelEn || i.deadlineLabel || '') : (i.deadlineLabel || ''); }
function schTitle(i) { return isEn() ? (i.titleEn || i.title) : i.title; }
function schSummary(i) { return isEn() ? (i.summaryEn || i.summary) : i.summary; }
function schCoverage(i) { return isEn() ? (i.coverageEn || i.coverage || '') : (i.coverage || ''); }
function schWindow(i) { return isEn() ? (i.windowEn || i.window || '') : (i.window || ''); }
function schCountryLabel(i) { return isEn() ? (i.countryLabelEn || countryName(i.country)) : (i.countryLabel || ''); }
function schLinkLabel(i) { return isEn() ? (i.linkLabelEn || i.linkLabel || '') : (i.linkLabel || ''); }
function worldName(w) { return isEn() ? ((w && w.en && w.en.name) || (w && w.name) || '') : ((w && w.name) || ''); }
function itemTitle(i) { return i.funding !== undefined ? schTitle(i) : newsTitle(i); }
function schSearchText(i) { return [i.title, i.titleEn, i.summary, i.summaryEn, i.countryLabel, i.countryLabelEn, i.tag, i.tagEn, (i.levels || []).join(' ')].join(' '); }
function uniSearchText(c, u) { return [u.name, u.en && u.en.name, u.city, u.en && u.en.city, c.name, c.en && c.en.name, (u.programs || []).join(' '), (u.en && u.en.programs || []).join(' ')].join(' '); }
/* English names for services, translation languages and request statuses,
   keyed by stable ids (the DB stores Arabic names; these maps cover EN mode). */
const SERVICE_EN = {
  consult: { name: 'Individual consultation and written plan', duration: '30 minutes · Summary within one working day' },
  review: { name: 'Application file review and document checklist', duration: '2 working days' },
  local: { name: 'Application to one local university', duration: '2–4 working days' },
  international: { name: 'Application to one foreign university', duration: '3–7 working days' },
  translation: { name: 'Certified embassy-approved document translation', duration: 'Depends on language and page count' },
  shipping: { name: 'Express document shipping', duration: 'Anywhere' },
  'auth-booking': { name: 'Authentication appointment booking', duration: 'Depends on country and available appointments' },
  'consulate-booking': { name: 'Consulate and visa-centre appointment booking', duration: 'Depends on country and available appointments' },
  'value-declaration': { name: 'Declaration of Value (Dichiarazione di Valore) and CIMEA alternative', duration: 'Depends on embassy and CIMEA schedules' }
};
const TRANS_LANG_EN = { en: 'English', it: 'Italian', zh: 'Chinese', sq: 'Albanian', tr: 'Turkish', es: 'Spanish', ro: 'Romanian' };
const STATUS_EN = { 'تم الاستلام': 'Received', 'قيد المراجعة': 'Under review', 'بانتظار مستند': 'Waiting for a document', 'تم التأكيد': 'Confirmed', 'أُرسل للجامعة': 'Sent to the university', 'تم الشحن': 'Shipped', 'مكتمل': 'Completed' };
const STAGE_VAL_EN = { 'ثانوية عامة': 'High school', 'بكالوريوس': "Bachelor's", 'ماجستير': "Master's", 'دكتوراه': 'PhD', 'أخرى': 'Other' };
function serviceName(s) { return isEn() ? ((SERVICE_EN[s.id] && SERVICE_EN[s.id].name) || s.name) : s.name; }
function serviceDuration(s) { return isEn() ? ((SERVICE_EN[s.id] && SERVICE_EN[s.id].duration) || s.duration) : s.duration; }
function transLangName(l) { return isEn() ? (TRANS_LANG_EN[l.id] || l.name) : l.name; }
function statusName(st) { return isEn() ? (STATUS_EN[st] || st) : st; }
function stageValName(v) { return isEn() ? (STAGE_VAL_EN[v] || v) : v; }
/* Arabic major -> English major, built from the catalog's stored mirrors. */
const MAJOR_EN = new Map();
function buildMajorMap(catalog) {
  (catalog.countries || []).forEach(c => {
    (c.majors || []).forEach((m, i) => { if (c.en && c.en.majors && c.en.majors[i]) MAJOR_EN.set(m, c.en.majors[i]); });
    (c.universities || []).forEach(u => {
      (u.programs || []).forEach((p, i) => { if (u.en && u.en.programs && u.en.programs[i]) MAJOR_EN.set(p, u.en.programs[i]); });
    });
  });
}
function majorName(m) { return isEn() ? (MAJOR_EN.get(m) || m) : m; }
/* Thumbnail for card images (480px); full photo stays for detail/hero. */
function uniThumb(uni) {
  return uni && uni.photo ? `/assets/unis/thumbs/${encodeURIComponent(uni.photo)}.jpg?v=2` : '/assets/campus.jpg?v=2';
}
function schThumb(item) { return item && item.photo ? `/assets/unis/thumbs/${encodeURIComponent(item.photo)}.jpg?v=2` : '/assets/campus.jpg?v=2'; }
function newsThumb(item) { return item && item.photo ? `/assets/unis/thumbs/${encodeURIComponent(item.photo)}.jpg?v=2` : '/assets/campus.jpg?v=2'; }
function levelName(l) { return currentLang() === 'en' ? (LEVEL_EN[l] || l) : l; }
function kindName(k) { return currentLang() === 'en' ? (KIND_EN[k] || k) : k; }
function studyLangName(l) { return currentLang() === 'en' ? (STUDY_LANG_EN[l] || l) : l; }
function joinList(arr) { return (arr || []).join(currentLang() === 'en' ? ', ' : '، '); }
function daysLabel(n) {
  if (n === 0) return t('common.today');
  if (n === 1) return t('common.tomorrow');
  return n + ' ' + t('common.days');
}
const I18N = {
ar: {
'header.themeDark': 'الوضع المظلم', 'header.themeLight': 'الوضع الفاتح',
'nav.home': 'الرئيسية', 'nav.universities': 'الجامعات', 'nav.scholarships': 'المنح', 'nav.news': 'الموجز', 'nav.services': 'الخدمات والأسعار', 'nav.assistant': 'المساعد', 'nav.myspace': 'مساحتي', 'nav.closing': 'تقترب مواعيدها', 'nav.track': 'تتبع طلبك', 'nav.account': 'حسابي', 'nav.cta': 'ابدأ رحلتك',
'footer.tagline': 'استشارات تعليمية للجامعات المحلية والدولية — استشارة، تقديم، تأشيرة وسكن.', 'footer.explore': 'استكشف', 'footer.mytools': 'أدواتي', 'footer.follow': 'تابع يوني بريدج', 'footer.team': 'دخول فريق يوني بريدج', 'footer.fb': 'فيسبوك', 'footer.ig': 'إنستجرام', 'footer.tiktok': 'تيك توك', 'footer.yt': 'يوتيوب', 'footer.wa': 'واتساب', 'meta.title': 'UniBridge | يوني بريدج للاستشارات التعليمية',
'common.back': 'رجوع', 'common.details': 'التفاصيل', 'common.askAssistant': 'اسأل المساعد', 'common.free': 'مجانًا', 'common.from': 'يبدأ من', 'common.perQuote': 'حسب عرض السعر', 'common.today': 'النهاردة', 'common.tomorrow': 'بكرة', 'common.apiError': 'حدث خطأ.', 'common.loadError': 'تعذر تحميل الصفحة.', 'common.loading': 'جارٍ التحميل…', 'common.days': 'يوم',
'home.heroTitle1': 'ادرس بالخارج', 'home.heroTitle2': 'بثقة',
'home.heroSub': 'نساعدك تختار الجامعة المناسبة وتجهز للتقديم خطوة بخطوة.',
'home.searchPh': 'ابحث عن جامعة، دولة، أو تخصص...', 'home.searchBtn': 'بحث',

'home.announceLabel': 'مواعيد التقديم القريبة',
'home.statCountries': 'دولة', 'home.statUnis': 'جامعة', 'home.statTrusted': 'مصادر موثوقة', 'home.statTrustedSub': 'بيانات من مصادر رسمية',
'home.pathTitle': 'اختار طريقك',
'home.pathUnis': 'الجامعات', 'home.pathUnisB': 'تصفح الجامعات العالمية وتعرّف على برامجها.',
'home.pathSch': 'المنح الدراسية', 'home.pathSchB': 'اكتشف المنح المناسبة لك وكيفية التقديم عليها.',
'home.pathConsult': 'استشارة تعليمية', 'home.pathConsultB': 'احصل على توجيه مخصص لرحلة دراستك بالخارج.',
'home.pathGo': 'ابدأ',
'home.newsTitle': 'الموجز — آخر أخبار الدراسة', 'home.newsSub': 'مواعيد ومنح وتأشيرات — محدّثة من مصادر رسمية.', 'home.allNews': 'كل الأخبار',
'home.featuredTitle': 'جامعات مميزة', 'home.featuredSub': 'جامعة من كل دولة — اضغط على أي بطاقة لعرض التفاصيل.', 'home.allUnis': 'كل الجامعات والدول',
'home.schTitle': 'المنح الدراسية', 'home.schSub': 'منح حكومية بتمويل كامل — مواعيدها من مصادر رسمية.', 'home.allSch': 'كل المنح والبحث المتقدم',
'home.offersTitle': 'عروض يوني بريدج', 'home.offersSub': 'عروض لفترة محدودة — لحقها قبل ما تخلص.',
'home.offerContestBadge': 'مسابقة · الفائز 23 ديسمبر', 'home.offerContestTitle': 'مراجعة ملف تقديمك كاملة مجانًا', 'home.offerContestBody': 'تابع الصفحة، ومنشن 3 من صحابك، واكتب اسم الدولة اللي نفسك تدرس فيها.', 'home.offerContestCta': 'شارك في المسابقة',
'contest.title': 'مسابقة يوني بريدج', 'contest.sub': 'مراجعة كاملة مجانية لملف التقديم — الفائز يُعلن يوم 23 ديسمبر 2026.', 'contest.prizeTitle': 'الجائزة', 'contest.prizeBody': 'مراجعة كاملة مجانية لملف التقديم الخاص بك، من فريق يوني بريدج.', 'contest.stepsTitle': 'خطوات الاشتراك', 'contest.step1': 'املأ بياناتك', 'contest.step1B': 'الاسم ورقم الواتساب والدولة اللي نفسك تدرس فيها.', 'contest.step2': 'تابع صفحاتنا', 'contest.step2B': 'اعمل متابعة لصفحات يوني بريدج على فيسبوك وإنستجرام وتيك توك ويوتيوب.', 'contest.step3': 'اكتب الدولة ومنشن صحابك', 'contest.step3B': 'اكتب اسم الدولة في تعليق على منشور المسابقة على فيسبوك، ومنشن 3 من صحابك في نفس التعليق.', 'contest.fbPost': 'منشور المسابقة على فيسبوك',
'contest.f.name': 'الاسم الكامل', 'contest.f.phone': 'رقم الواتساب / الهاتف', 'contest.f.country': 'الدولة اللي نفسك تدرس فيها (التعليق)', 'contest.f.countryPh': 'مثال: إيطاليا', 'contest.f.friends': 'أسماء الـ 3 أصدقاء اللي منشنتهم (اختياري)', 'contest.f.friendsPh': 'مثال: أحمد، سارة، محمد', 'contest.submit': 'اشترك في المسابقة', 'contest.sending': 'جارٍ إرسال مشاركتك…', 'contest.successTitle': 'تم اشتراكك في المسابقة!', 'contest.successNote': 'مشاركتك اتسجلت. احتفظ بكود المشاركة، وخلّيك متابع صفحاتنا، واستنّى إعلان الفائز يوم 23 ديسمبر 2026.', 'contest.code': 'كود المشاركة', 'contest.wa': 'تواصل معنا واتساب', 'contest.waText': 'أهلًا، أنا {name} واشتركت في مسابقة يوني بريدج. كود المشاركة: {code}. الدولة: {country}.',
'adm.contest': 'مشاركات المسابقة', 'adm.noContest': 'لسه مفيش مشاركات في المسابقة.',
'home.offerConsultBadge': 'استشارة · 50 جنيه بس', 'home.offerConsultTitle': 'استشارة دراسة بالخارج', 'home.offerConsultBody': 'اسأل عن أي دولة أو جامعة، واعرف شروطها وتكاليفها ومواعيدها.', 'home.offerConsultCta': 'احجز استشارتك',
'home.svcTitle': 'خدماتنا وأسعارنا', 'home.svcSub': 'أسعار واضحة من أول يوم — بدون مفاجآت.', 'home.allSvc': 'كل الخدمات والأسعار', 'home.askFree': 'اسأل المساعد مجانًا',
'home.urgencyToday': 'آخر يوم النهاردة', 'home.urgencyDays': 'باقي {n} يوم', 'home.allDeadlines': 'شوف كل المواعيد القريبة',
'home.howTitle': 'كيف تعمل المنح مع يوني بريدج',
'home.how1t': 'تصفح وقارن', 'home.how1b': 'شوف المنح حسب الدولة والدرجة والتمويل، وقارن بين منحتين جنبًا إلى جنب.',
'home.how2t': 'تحقق من الأهلية والموعد', 'home.how2b': 'اقرأ التغطية والموعد من الصفحة الرسمية، واحفظ المنحة في "مساحتي" وتابع العد التنازلي.',
'home.how3t': 'قدّم بمساعدة الفريق', 'home.how3b': 'جهّز أوراقك وخطاب الدافع، وقدّم عبر البوابة الرسمية — أو اطلب مراجعة ملفك من الفريق.',
'home.faqTitle': 'أسئلة شائعة عن المنح',
'faq.q1': 'يعني إيه "تمويل كامل"؟', 'faq.a1': 'يعني المنحة بتغطي المصاريف الدراسية والمعيشة والسفر — حسب ما هو مكتوب في "التغطية" لكل منحة. التغطية بتختلف من منحة للتانية، فاقرأها كويس قبل ما تقدم.',
'faq.q2': 'التقديم على المنح دي بيكلف حاجة؟', 'faq.a2': 'التقديم على المنح الحكومية نفسها مجاني عادة، لكن ممكن الجامعة نفسها تطلب رسوم تقديم خاصة بيها. التفاصيل والرسوم بتتأكد من الصفحة الرسمية لكل منحة قبل التقديم.',
'faq.q3': 'لازم IELTS عشان أقدم؟', 'faq.a3': 'حسب البرنامج والجامعة. بعض المنح بتقبل شهادة إثبات دراسة بالإنجليزية (MOI) أو سنة تحضيرية للغة — زي المنحة الروسية اللي بتشمل سنة تحضيرية للغة الروسية — وبعضها بيطلب IELTS أو TOEFL. التفاصيل على الصفحة الرسمية لكل منحة، والفريق يقدر يراجع معاك البدائل.',
'faq.q4': 'أقدر أقدم على أكتر من منحة في نفس الوقت؟', 'faq.a4': 'أيوه، ومستحسن — بس كل منحة ليها موعدها وشروطها، فاحفظ المنح اللي عجباك في "مساحتي" وتابع "مواعيدي" عشان ميفوتكش موعد.',
'faq.q5': 'يوني بريدج بيساعد في إيه؟', 'faq.a5': 'مراجعة الملف كامل (500 جنيه)، الترجمة المعتمدة، تجهيز خطاب الدافع، والمتابعة معاك لحد التقديم. والاستشارة الأولى بـ 50 جنيه بس.',
'uni.title': 'الجامعات والوجهات', 'uni.sub': 'قارن بين الجامعات حسب الدولة والتخصص والتكلفة، وافتح صفحة أي جامعة لعرض شروطها وفترات تقديمها.',
'uni.topDest': 'أبرز الوجهات:', 'uni.countBig': 'جامعة', 'uni.filtersMore': 'فلاتر إضافية',
'uni.compareAdd': 'أضف للمقارنة', 'uni.compareRemove': 'أزيل من المقارنة', 'uni.compareTitle': 'قارن بين الجامعتين', 'uni.compareGo': 'قارن الجامعتين', 'uni.compareClear': 'مسح الاختيار', 'uni.comparePickOne': 'اختار جامعة كمان للمقارنة', 'uni.compareReady': 'جامعتين جاهزين للمقارنة', 'uni.compareOnly2': 'اختار جامعتين بس للمقارنة.',
'uni.compareCols.country': 'الدولة', 'uni.compareCols.city': 'المدينة', 'uni.compareCols.kind': 'النوع', 'uni.compareCols.lang': 'لغة الدراسة', 'uni.compareCols.tuition': 'الرسوم الدراسية', 'uni.compareCols.levels': 'المستويات', 'uni.compareCols.appFee': 'رسوم التقديم', 'uni.feeUnverified': 'رسوم التقديم تُحدد عند التقديم — راجع الصفحة الرسمية للجامعة',
'cmp.close': 'إغلاق', 'cmp.remove': 'إزالة', 'cmp.unis': 'الجامعات', 'cmp.schs': 'المنح الدراسية', 'cmp.countries': 'الدول',
'cmp.countriesTitle': 'قارن بين دولتين', 'cmp.countriesSub': 'اختار دولتين من دول الكتالوج وقارن بينهما في اللغة والرسوم وفترات التقديم.', 'cmp.countryA': 'الدولة الأولى', 'cmp.countryB': 'الدولة الثانية', 'cmp.pickCountry': 'اختار دولة', 'cmp.compareCountries': 'قارن الدولتين', 'cmp.pickBoth': 'اختار الدولتين الأول.', 'cmp.sameCountry': 'اختار دولتين مختلفتين.',
'cmp.countriesPickOne': 'اختار دولة كمان للمقارنة', 'cmp.countriesReady': 'دولتين جاهزين للمقارنة', 'cmp.countriesOnly2': 'اختار دولتين بس للمقارنة.', 'cmp.countriesHint': 'أضفها للمقارنة وقارنها بدولة تانية من شريط المقارنة.',
'cmp.cols.langRule': 'قاعدة اللغة', 'cmp.cols.noLang': 'القبول بدون شهادة لغة', 'cmp.cols.prep': 'السنة التحضيرية', 'cmp.cols.periods': 'فترات التقديم', 'cmp.cols.unis': 'عدد الجامعات', 'cmp.cols.tuition': 'نطاق الرسوم الدراسية (سنويًا، تقريبية)', 'cmp.cols.levels': 'المستويات المتاحة', 'cmp.cols.langs': 'لغات الدراسة',
'cmp.noLangYes': 'يقبل بدون شهادة لغة رسمية', 'cmp.noLangMoi': 'يقبل بإفادة MOI', 'cmp.noLangNo': 'شهادة لغة رسمية مطلوبة', 'cmp.noPrep': 'لا توجد سنة تحضيرية',
'uni.f.q': 'بحث بالاسم أو المدينة', 'uni.f.qPh': 'مثال: سابينزا، ميلانو…', 'uni.f.country': 'الدولة', 'uni.f.allCountries': 'كل الدول', 'uni.f.major': 'التخصص', 'uni.f.allMajors': 'كل التخصصات', 'uni.f.scope': 'نوع الوجهة', 'uni.f.allScopes': 'الكل', 'uni.f.local': 'محلية', 'uni.f.intl': 'دولية', 'uni.f.lang': 'لغة الدراسة', 'uni.f.allLang': 'الكل', 'uni.f.kind': 'نوع الجامعة', 'uni.f.public': 'حكومية', 'uni.f.private': 'خاصة', 'uni.f.stage': 'المرحلة', 'uni.f.allStages': 'الكل', 'uni.f.nolang': 'قبول من غير شهادة لغة / بـ MOI', 'uni.f.prep': 'فيها سنة تحضيرية', 'uni.f.fee': 'الرسوم الدراسية (سنويًا، تقريبية)', 'uni.f.allFees': 'كل النطاقات', 'uni.f.feeFree': 'بدون رسوم / رمزية', 'uni.f.feeLow': 'حتى 3,000', 'uni.f.feeMid': '3,000 – 10,000', 'uni.f.feeHigh': 'أكثر من 10,000',
'uni.count': 'ظهر {n} جامعة من أصل {t}.', 'uni.more': 'عرض المزيد', 'uni.noResults': 'لا توجد نتائج مطابقة — جرّب تخفيف الفلاتر أو اسأل المساعد عن الدولة أو التخصص.',
'uni.worldTitle': 'دول العالم خارج الكتالوج', 'uni.worldSub': 'المساعد عنده معلومات موثقة عن الدراسة والتوثيقات والمعادلات والترجمة المعتمدة لدول تانية كتير — اسأله عن أي دولة.',
'uni.askAbout': 'اسأل المساعد عن {name}', 'uni.tuition': 'الرسوم الدراسية:', 'uni.studyLang': 'لغة الدراسة:', 
'uni.unisCount': '{n} جامعة', 'uni.localDest': 'وجهة محلية', 'uni.intlDest': 'وجهة دولية', 'uni.majorsCount': '{n} تخصصًا', 'uni.detailsAndUnis': 'التفاصيل والجامعات',
'uni.askStudy': 'عايز أعرف تفاصيل الدراسة في {name}', 'uni.worldTags': 'دراسة · توثيقات · معادلات · ترجمة معتمدة',
'cd.back': 'كل الجامعات والدول', 'cd.title': 'الدراسة في {name}', 'cd.meta': '{dest} · {n} جامعة في الكتالوج · آخر تحديث للبيانات: {date}',
'cd.advantages': 'أهم المزايا', 'cd.langRule': 'لغة الدراسة وقواعد اللغة', 'cd.noLang': 'القبول من غير شهادة لغة', 'cd.prep': 'السنة التحضيرية', 'cd.periods': 'فترات التقديم', 'cd.prepDocs': 'أوراق تجهيز الملف', 'cd.stageDocs': 'أوراق {stage}', 'cd.visaDocs': 'أوراق التأشيرة والإقامة', 'cd.auth': 'التوثيقات', 'cd.equiv': 'المعادلات ({body})', 'cd.translation': 'الترجمة المعتمدة', 'cd.foreign': 'متطلبات الطلاب الوافدين', 'cd.foreignReq': 'الشروط', 'cd.foreignDocs': 'الأوراق', 'cd.notes': 'ملاحظات مهمة', 'cd.sources': 'المصادر الرسمية', 'cd.unisOf': 'جامعات {name}',
'ud.back': 'الرجوع إلى {name}', 'ud.moiYes': 'مقبولة غالبًا', 'ud.moiNo': 'غير كافية غالبًا — شهادة لغة رسمية مطلوبة', 'ud.apply': 'قدّم من خلالنا', 'ud.ask': 'اسأل المساعد عنها', 'ud.askQ': 'عايز أعرف تفاصيل {name}', 'ud.majors': 'التخصصات المتاحة', 'ud.stages': 'المراحل', 'ud.requirements': 'المطلوب للتقديم', 'ud.progWindows': 'فترات تقديم البرامج', 'ud.countryWindows': 'فترات تقديم الدولة', 'ud.langRule': 'قاعدة اللغة في الدولة',
'ud.infoTuition': 'الرسوم الدراسية', 'ud.infoAppFee': 'رسوم التقديم', 'ud.infoMoi': 'إفادة MOI', 'ud.infoLang': 'لغة الدراسة',
'ud.tabOverview': 'نظرة عامة', 'ud.tabMajors': 'التخصصات', 'ud.tabReqs': 'شروط التقديم', 'ud.tabDates': 'المواعيد', 'ud.tabSources': 'المصادر الرسمية',
'ud.sourcesNote': 'الرسوم والمواعيد تختلف حسب الكلية، راجع المصدر الرسمي قبل التقديم.', 'ud.officialSources': 'المصادر الرسمية',
'ud.langCol': 'اللغة', 'ud.stagesCol': 'المراحل', 'ud.bodyCol': 'الجهة',
'sch.heroBadge': 'منح حكومية موثقة · من مصادر رسمية', 'sch.heroTitle': 'المنح <span class="gold-text">الدراسية</span>', 'sch.fundingFull': 'تمويل كامل', 'sch.fundingPartial': 'دعم جزئي',
'sch.heroSub': 'منح بتمويل كامل وجزئي للبكالوريوس والماجستير والدكتوراه — قارن التغطية والمواعيد، واحفظ اللي يعجبك وتابع العد التنازلي.',
'sch.statSch': 'منحة موثقة', 'sch.statFull': 'ممولة بالكامل', 'sch.statCountries': 'دولة',
'sch.mySpaceCta': 'مساحتي — المنح المحفوظة',
'sch.searchPh': 'مثال: تركيا، ماجستير، إيراسموس…', 'sch.f.search': 'ابحث في المنح', 'sch.f.country': 'الدولة', 'sch.f.allCountries': 'كل الدول', 'sch.f.level': 'الدرجة', 'sch.f.allLevels': 'كل الدرجات', 'sch.f.funding': 'التمويل', 'sch.f.allFunding': 'الكل', 'sch.f.full': 'ممولة بالكامل', 'sch.f.partial': 'دعم جزئي', 'sch.f.deadline': 'الموعد', 'sch.f.allDeadlines': 'كل المواعيد', 'sch.f.d7': 'بتقفل خلال 7 أيام', 'sch.f.d30': 'بتقفل خلال 30 يوم', 'sch.f.open': 'تفتح قريبًا', 'sch.f.sort': 'الترتيب', 'sch.f.sortDeadline': 'الأقرب موعدًا', 'sch.f.sortLatest': 'الأحدث (حسب فتح التقديم)', 'sch.f.sortName': 'الاسم',
'sch.q.all': 'الكل', 'sch.q.full': 'ممولة بالكامل', 'sch.q.d7': 'بتقفل خلال 7 أيام', 'sch.q.d30': 'بتقفل خلال 30 يوم', 'sch.q.noielts': 'بدون IELTS / بسنة تحضيرية',
'sch.count': 'ظهر {n} منحة من أصل {t}.', 'sch.noResults': 'لا توجد منح مطابقة — جرّب تخفيف الفلاتر.',
'sch.compareGo': 'قارن المنحتين', 'sch.comparePickOne': 'اختار منحة كمان للمقارنة', 'sch.compareReady': 'منحتين جاهزين للمقارنة', 'sch.compareTitle': 'مقارنة بين المنحتين', 'sch.compareOnly2': 'اختار منحتين بس للمقارنة.', 'sch.compareCols.funding': 'التمويل', 'sch.compareCols.country': 'الدولة', 'sch.compareCols.level': 'الدرجة', 'sch.compareCols.coverage': 'التغطية', 'sch.compareCols.deadline': 'الموعد', 'sch.compareCols.status': 'الحالة', 'sch.detailsOf': 'تفاصيل {title}',
'sch.coverage': 'التغطية:', 'sch.details': 'التفاصيل', 'sch.save': 'حفظ في مساحتي', 'sch.saved': 'محفوظة ✓', 'sch.shareWa': 'مشاركة واتساب', 'sch.compare': 'قارن',
'sch.status.seasonal': 'موعد موسمي', 'sch.status.closed': 'انتهى الموعد', 'sch.status.today': 'آخر يوم للتقديم', 'sch.status.passed': 'انتهى موعد التقديم — تابع الجولة الجاية', 'sch.status.seasonalWord': 'الموعد موسمي',
'sch.countdown': '{label} · آخر موعد {date}', 'sch.remaining': 'متبقية',
'sch.detail.back': 'كل المنح', 'sch.detail.applyOfficial': 'قدّم عبر الصفحة الرسمية', 'sch.detail.deadline': 'الموعد', 'sch.detail.verifiedAt': 'تاريخ التحقق', 'sch.detail.officialSite': 'الموقع الرسمي', 'sch.detail.share': 'المشاركة', 'sch.detail.shareSub': 'ابعت المنحة دي لصحابك، أو أشّر لصديق ممكن تناسبه.', 'sch.detail.tag': 'أشّر لصديق', 'sch.detail.tagNote': 'زر "أشّر لصديق" بيفتح واتساب برسالة جاهزة فيها رابط المنحة.', 'sch.detail.saveCompare': 'حفظ ومقارنة', 'sch.detail.saveCompareSub': 'احفظها في "مساحتي" وتابع موعدها، أو قارنها بمنحة تانية.', 'sch.detail.compareThis': 'قارن هذه المنحة', 'sch.detail.compareFromPage': 'قارن من صفحة المنح', 'sch.detail.eligibility': 'شروط الأهلية', 'sch.detail.eligFor': 'متاحة لدرجة {level}', 'sch.detail.eligNote': 'الشروط التفصيلية (المعدل، اللغة، الأوراق) بتختلف حسب البرنامج — راجع الصفحة الرسمية قبل التقديم، أو اسأل الفريق.', 'sch.detail.steps': 'خطوات التقديم', 'sch.detail.step1': 'راجع الشروط والموعد على الصفحة الرسمية', 'sch.detail.step2': 'جهّز أوراقك: شهادات مترجمة ومعتمدة + خطاب دافع', 'sch.detail.step3': 'قدّم عبر البوابة الرسمية قبل الموعد', 'sch.detail.step4': 'تابع النتيجة، واطلب مساعدة الفريق في أي خطوة', 'sch.detail.qaTitle': 'أسئلة وأجوبة عن المنحة دي', 'sch.detail.qaSub': 'إجابات من البيانات الموثقة — والفريق بيأكد أي إجابة قبل ما تعتمد عليها.', 'sch.detail.qaFunding': 'إيه التمويل اللي بتغطيه المنحة دي؟', 'sch.detail.qaFundingA': 'التغطية موضحة في بطاقة المعلومات — راجع الصفحة الرسمية للتفاصيل الكاملة.', 'sch.detail.qaWhen': 'إمتى أقدم؟', 'sch.detail.qaWhenA1': 'الموعد: {window}.', 'sch.detail.qaWhenA2': ' آخر موعد موثق: {date} ({countdown}).', 'sch.detail.qaWhenA3': ' الموعد الدقيق بيتأكد من الصفحة الرسمية.', 'sch.detail.qaWhenB': 'الموعد بيتأكد من الصفحة الرسمية للمنحة.', 'sch.detail.qaLevels': 'إيه الدرجات المتاحة؟', 'sch.detail.qaLevelsA': 'المنحة دي متاحة لدرجة: {levels}.', 'sch.detail.qaHow': 'أقدم إزاي؟', 'sch.detail.qaHowA': 'التقديم بيكون عبر البوابة الرسمية من زر "قدّم عبر الصفحة الرسمية" — ولو محتاج مساعدة في تجهيز الملف أو خطاب الدافع، اطلب مراجعة ملفك من فريق يوني بريدج.', 'sch.detail.moreQ': 'عندك سؤال تاني عن المنحة دي؟', 'sch.detail.moreQB': 'اسأل المساعد — هيجاوبك من المعرفة المخزنة، والفريق بيأكد الإجابة.', 'sch.detail.askAbout': 'اسأل المساعد عن المنحة دي', 'sch.detail.askQ': 'عايز أعرف تفاصيل منحة {title}', 'sch.detail.similar': 'فرص مشابهة',
'sch.detail.tabOverview': 'نظرة عامة', 'sch.detail.tabElig': 'شروط الأهلية', 'sch.detail.tabSteps': 'خطوات التقديم', 'sch.detail.tabDates': 'الموعد والمصدر الرسمي',
'sch.detail.helpTitle': 'تحتاج مساعدة؟', 'sch.detail.helpBody': 'اسأل مساعد UniBridge.', 'sch.detail.helpOpen': 'افتح المساعد',
'sch.detail.coverageCard': 'ماذا تغطي المنحة؟', 'sch.detail.verifyNote': 'مواعيد وشروط البرامج تختلف؛ تحقّق من صفحة البرنامج قبل التقديم.',
'sch.detail.infoCoverage': 'التغطية', 'sch.detail.infoLevel': 'المرحلة', 'sch.detail.infoRegion': 'المنطقة', 'sch.detail.infoDeadline': 'موعد التقديم',
'sch.guidesTitle': 'أدلة حسب مرحلة الرحلة', 'sch.guidesSub': 'ابحث ← جهّز ← قدّم ← سافر — خطوة بخطوة.',
'sch.guide1t': 'خطاب الدافع (Motivation Letter)', 'sch.guide2t': 'خطابات التوصية', 'sch.guide3t': 'كيف تتحقق من مصداقية المنحة', 'sch.guide4t': 'تقويم التقديم (مواعيد عادة — راجع الصفحة الرسمية)',
'sch.alertsTitle': 'التنبيهات والنشرة الأسبوعية', 'sch.alertsSub': 'ميفوتكش أي موعد تقديم.',
'sch.alertWa': 'واتساب يوني بريدج', 'sch.alertWaB': 'اسأل عن أي منحة أو موعد — الفريق بيرد عليك على واتساب.', 'sch.alertWaC': 'كلمنا واتساب · 01067389849',
'sch.alertNews': 'النشرة الأسبوعية', 'sch.alertNewsB': 'بنجهز نشرة أسبوعية بأهم مواعيد المنح.', 'sch.alertNewsC': 'شوف المواعيد القريبة',
'sch.closingTitle': 'تقترب مواعيدها', 'sch.rowDeadline': 'آخر موعد للتقديم', 'sch.rowKindSch': 'منحة', 'sch.rowKindNews': 'خبر', 'sch.closingSub': 'كل المواعيد الموثقة مرتبة بالأقرب أولًا — من أخبار الموجز وكتالوج المنح. العد التنازلي حي وبيتحدث كل دقيقة.',
'sch.closingEmpty': 'لا توجد مواعيد موثقة قريبة حاليًا.', 'sch.seasonalTitle': 'مواعيد موسمية (عادة — بدون تاريخ محدد)', 'sch.seasonalSub': 'المنح دي مواعيدها موسمية تقريبية من المصادر الرسمية — الموعد الدقيق بيتأكد من الصفحة الرسمية قبل التقديم.',
'sch.myTitle': 'مساحتي', 'sch.mySub': 'المنح اللي حفظتها، وحالة كل طلب، ومواعيدك النهائية — محفوظة على جهازك بس، من غير حساب أو تسجيل دخول.',
'sch.myDeadlines': 'مواعيدي', 'sch.myDeadlinesSub': 'مواعيد المنح المحفوظة — مع تذكير قبل 7 أيام، وزر لإضافة الموعد لتقويمك.',
'sch.myNoDeadlines': 'لسه مفيش مواعيد محفوظة — احفظ منحة ليها موعد موثق من صفحة المنح.',
'sch.mySaved': 'المنح المحفوظة ({n})', 'sch.myEmpty': 'لسه محفظتش أي منحة. تصفح <a href="/scholarships">صفحة المنح</a> ودوس "حفظ في مساحتي" على أي منحة تعجبك.',
'sch.myLastDate': 'آخر موعد {date}', 'sch.myReqStatus': 'الحالة:', 'sch.myStatus.saved': 'محفوظة', 'sch.myStatus.applying': 'جارٍ التقديم', 'sch.myStatus.submitted': 'مُقدَّمة',
'sch.myAddICS': 'إضافة إلى التقويم (.ics)', 'sch.myNote': 'ملاحظات خاصة', 'sch.myNotePh': 'اكتب ملاحظاتك عن المنحة دي…', 'sch.myRemove': 'إزالة من مساحتي',
'sch.urgent': '⏰ تذكير: {items} — قدّم دلوقتي قبل ما الموعد يفوت!', 'sch.urgentItem': '{title} (باقي {days} {word})',
'sch.shareText': 'منحة {title} — {country} · {funding} · {window}. التفاصيل: {url}', 'sch.tagText': 'شوف المنحة دي من يوني بريدج: {title} — {url}\nإيه رأيك؟ عايز أقدم عليها.',
'sch.deadlineICS': 'آخر موعد للتقديم — {title}', 'sch.deadlineICSDesc': 'منحة {title} — يوني بريدج — {url}',
'news.title': 'الموجز — آخر الأخبار', 'news.sub': 'مواعيد التقديم والمنح والتأشيرات للدراسة بالخارج — من مصادر رسمية، ومحدّثة باستمرار.', 'news.empty': 'لا توجد أخبار حاليًا.', 'news.rest': 'باقي الدول', 'news.readMore': 'اقرأ المزيد',
'svc.title': 'الخدمات والأسعار', 'svc.sub': 'رسوم يوني بريدج بالجنيه المصري. رسوم الجامعات والسفارات منفصلة وتُراجع مع الفريق قبل أي خطوة.',
'svc.assistantT': 'المساعد الذكي واستكشاف الجامعات', 'svc.assistantB': 'اسأل عن أي دولة أو جامعة — فوري ومجاني.', 'svc.assistantC': 'ابدأ الآن',
'svc.reqCta': 'اطلب الخدمة', 'svc.quoteCta': 'اطلب عرض سعر',
'svc.trTitle': 'أسعار الترجمة المعتمدة (للصفحة)', 'svc.trLang': 'اللغة', 'svc.trPrice': 'سعر الصفحة',
'svc.shipNote': 'الشحن ثابت {price} لأي مكان. تقدر تجمع أكتر من خدمة في طلب واحد من صفحة طلب الخدمة، والإجمالي بيتحسب تلقائيًا.',
'svc.authTitle': 'التوثيقات حسب الدولة', 'svc.consTitle': 'مواعيد القنصليات ومراكز التأشيرات', 'svc.consCta': 'اطلب حجز موعد',
'asst.freeChat': 'المحادثة مجانية', 'asst.title': 'مساعدك الشخصي', 'asst.ph': 'اكتب سؤالك هنا…', 'asst.send': 'إرسال ←', 'asst.continue': 'نكمل مجانًا', 'asst.continueQ': 'نكمل مجانًا. إيه الخطوة العملية الجاية؟', 'asst.consult': 'احجز استشارة', 'asst.guided': 'وضع الإرشاد المحلي مفعّل.', 'asst.sendError': 'تعذر إرسال الرسالة. جرب مرة تانية.',
'asst.mood.listening': 'بيسمعك', 'asst.mood.typing': 'بيكتب على اللابتوب…', 'asst.mood.comparing': 'بيقارن الاختيارات…', 'asst.mood.ready': 'الرد جاهز',
'asst.greeting': 'أهلًا بيك! قولّي حابب تدرس إيه، في مصر أو الخارج، أو اسألني عن أي دولة في العالم: الدراسة والتوثيقات والمعادلات والترجمة المعتمدة.',
'asst.sug1': 'إيه أوراق التقديم على إيطاليا؟', 'asst.sug2': 'عايز أعرف تفاصيل الدراسة في الأردن', 'asst.sug3': 'إيه أسعار خدمات يوني بريدج والترجمة؟', 'asst.sug4': 'إيه الدول اللي بتقبل من غير شهادة لغة؟',
'asst.writeMsg': 'اكتب رسالتك', 'asst.chatLog': 'المحادثة', 'asst.avatarAlt': 'مساعد يوني بريدج أمام اللابتوب', 'asst.askQ': 'عايز أعرف تفاصيل الدراسة وشروط القبول في {name}',
'req.title': 'طلب خدمة', 'req.sub': 'اختار خدمة أو أكتر، وسجّل بياناتك كاملة. تقدر ترفع المستندات بعد إرسال الطلب بكود المتابعة.',
'req.step1': 'اختيار الخدمات', 'req.step2': 'بيانات الطالب', 'req.step3': 'مراجعة وإرسال',
'req.h1': 'اختار الخدمات', 'req.h2': 'بيانات الطالب', 'req.h3': 'راجع طلبك قبل الإرسال', 'req.h4': 'تم استلام طلبك',
'req.f.name': 'الاسم بالكامل', 'req.f.phone': 'رقم واتساب للتواصل', 'req.f.email': 'البريد الإلكتروني (اختياري)', 'req.f.age': 'السن (اختياري)', 'req.f.stage': 'المرحلة الحالية', 'req.f.targetStage': 'المرحلة المستهدفة', 'req.f.major': 'التخصص المطلوب', 'req.f.university': 'الجامعة المستهدفة', 'req.f.country': 'الدولة المستهدفة', 'req.f.date': 'اليوم المفضل للاستشارة (اختياري)', 'req.f.time': 'الساعة المفضلة بتوقيت القاهرة (اختياري)', 'req.f.details': 'تفاصيل إضافية (اختياري)', 'req.f.detailsPh': 'أي حاجة تساعد الفريق يفهم طلبك',
'req.f.trLang': 'لغة الترجمة', 'req.f.trPages': 'عدد الصفحات', 'req.f.perPage': 'للصفحة',
'req.stage.highschool': 'ثانوية عامة', 'req.stage.other': 'أخرى', 'req.stage.none': '—',
'req.next': 'كمّل لبيانات الطالب', 'req.review': 'راجع الطلب', 'req.edit': 'عدّل بياناتك', 'req.send': 'أرسل الطلب',
'req.pickHint': 'اختار خدمة لعرض السعر ومدة الإنجاز.', 'req.total': 'الإجمالي', 'req.plusQuote': ' + خدمات بعرض سعر',
'req.pickOne': 'اختار خدمة واحدة على الأقل.', 'req.nameReq': 'اكتب الاسم بالكامل.', 'req.phoneReq': 'اكتب رقم واتساب صحيح.',
'req.rv.services': 'الخدمات', 'req.rv.total': 'الإجمالي', 'req.rv.name': 'الاسم', 'req.rv.phone': 'واتساب', 'req.rv.email': 'البريد', 'req.rv.age': 'السن', 'req.rv.stage': 'المرحلة الحالية', 'req.rv.targetStage': 'المرحلة المستهدفة', 'req.rv.major': 'التخصص', 'req.rv.university': 'الجامعة', 'req.rv.country': 'الدولة', 'req.rv.date': 'الموعد المفضل', 'req.rv.details': 'تفاصيل',
'req.sending': 'جاري إرسال الطلب…', 'req.calcTotal': 'الإجمالي المحسوب: {total}', 'req.quoteNote': ' + خدمات بعرض سعر هيتأكد مع الفريق.',
'req.payNote': 'الدفع الإلكتروني غير مفعّل. إرسال الطلب لا يتضمن دفعًا، والفريق هيتواصل معاك للتأكيد.',
'req.successNote': 'احتفظ بكود المتابعة لمراجعة الحالة ورفع المستندات. تقدر كمان تأكد طلبك على واتساب.',
'req.trackCode': 'كود المتابعة', 'req.waConfirm': 'تأكيد الطلب على واتساب', 'req.trackLink': 'تابع طلبك وارفع مستنداتك',
'req.summary': 'ملخص الطلب', 'req.summaryNote': 'الفريق بيراجع الطلب ويتواصل معاك على واتساب لتأكيد التفاصيل.',
'req.trPrice': '{unit} × {pages} صفحة = {total}',
'req.waText': 'أهلًا يوني بريدج، أنا {name}، قدمت طلب على الموقع.\nكود المتابعة: {code}\nالخدمات: {services}\nالإجمالي: {total}{quote}\n{extra}',
'req.waExtra': '{label}: {value}',
'tr.title': 'متابعة الطلب', 'tr.sub': 'استخدم كود المتابعة اللي ظهر بعد إرسال الطلب.', 'tr.show': 'اعرض الحالة',
'tr.total': 'الإجمالي:', 'tr.prefDate': 'الموعد المفضل:', 'tr.noteDefault': 'يراجع فريق يوني بريدج الطلب ويحدث حالته هنا.',
'tr.docs': 'المستندات', 'tr.noDocs': 'لسه مفيش مستندات مرفوعة.', 'tr.uploadLabel': 'ملف PDF أو صورة JPG أو PNG، حتى 4 ميجابايت',
'tr.upload': 'ارفع الملف', 'tr.fileSize': 'اختار ملف بحجم 4 ميجابايت أو أقل.', 'tr.uploadFail': 'تعذر رفع الملف.',
'tr.pages': ' — {lang} × {pages} صفحة', 'tr.quote': 'حسب عرض السعر', 'tr.ownerName': 'الاسم', 'tr.ownerPhone': 'الهاتف',
'adm.loginTitle': 'دخول الفريق', 'adm.loginSub': 'كل عضو في الفريق ليه حسابه الخاص. المسؤول يقدر يدخل بالبريد وكلمة السر، أو بكلمة سر المسؤول فقط.',
'adm.emailOpt': 'البريد الإلكتروني (اختياري للمسؤول)', 'adm.password': 'كلمة السر', 'adm.login': 'دخول',
'adm.dashboard': 'لوحة الفريق', 'adm.admin': 'مسؤول', 'adm.staff': 'موظف', 'adm.logout': 'خروج',
'adm.notif': 'الإشعارات', 'adm.notifTitle': 'أحدث الإشعارات', 'adm.markSeen': 'تعليم الكل كمقروء', 'adm.noNotif': 'لا توجد إشعارات.', 'adm.new': 'جديد',
'adm.totalReq': 'إجمالي الطلبات', 'adm.consultCount': 'حجوزات الاستشارات', 'adm.totalAmounts': 'إجمالي مبالغ الطلبات',
'adm.catalogLine': 'الكتالوج: {c} دولة · {u} جامعة · {w} دولة عالم في قاعدة المعرفة · آخر تحديث: {date}',
'adm.requests': 'الطلبات', 'adm.noRequests': 'لسه مفيش طلبات.', 'adm.reqTotal': 'الإجمالي:', 'adm.reqStatus': 'حالة الطلب', 'adm.reqNote': 'ملاحظة للطالب', 'adm.saveUpdate': 'احفظ التحديث', 'adm.deleteReq': 'حذف الطلب', 'adm.updated': 'تم تحديث الحالة للطالب.', 'adm.deleteReqConfirm': 'حذف الطلب نهائيًا مع مستنداته؟',
'adm.md.phone': 'الهاتف/واتساب', 'adm.md.email': 'البريد', 'adm.md.age': 'السن', 'adm.md.stage': 'المرحلة الحالية', 'adm.md.targetStage': 'المرحلة المستهدفة', 'adm.md.major': 'التخصص', 'adm.md.university': 'الجامعة', 'adm.md.country': 'الدولة', 'adm.md.date': 'الموعد المفضل', 'adm.md.details': 'تفاصيل الطالب', 'adm.md.created': 'تاريخ الإرسال',
'adm.svcTitle': 'الخدمات والأسعار', 'adm.svcOnlyAdmin': 'تعديل الأسعار متاح للمسؤولين فقط.',
'adm.ed.name': 'اسم الخدمة', 'adm.ed.duration': 'مدة الإنجاز', 'adm.ed.mode': 'نوع السعر', 'adm.ed.fixed': 'سعر ثابت', 'adm.ed.from': 'يبدأ من', 'adm.ed.quote': 'عرض سعر', 'adm.ed.price': 'السعر بالجنيه', 'adm.ed.add': 'أضف خدمة', 'adm.ed.cancel': 'إلغاء التعديل', 'adm.ed.save': 'احفظ التعديل',
'adm.trTitle': 'أسعار الترجمة للصفحة', 'adm.trCurrent': 'الحالي:', 'adm.trSave': 'حفظ', 'adm.trPriceLabel': 'سعر {name}',
'adm.priceLog': 'سجل تعديلات الأسعار', 'adm.noChanges': 'لا توجد تعديلات مسجلة بعد.', 'adm.changedBy': 'بواسطة {by} · {at}', 'adm.quoteWord': 'عرض سعر',
'adm.account': 'حسابي', 'adm.pf.name': 'الاسم', 'adm.pf.email': 'البريد الإلكتروني', 'adm.pf.save': 'احفظ بياناتي', 'adm.pf.saved': 'تم حفظ بيانات حسابك.',
'adm.pw.current': 'كلمة السر الحالية', 'adm.pw.next': 'كلمة السر الجديدة (6 أحرف على الأقل)', 'adm.pw.change': 'غيّر كلمة السر', 'adm.pw.changed': 'تم تغيير كلمة السر.',
'adm.members': 'أعضاء الفريق', 'adm.m.name': 'اسم العضو', 'adm.m.email': 'البريد الإلكتروني', 'adm.m.role': 'الدور', 'adm.m.staff': 'موظف', 'adm.m.admin': 'مسؤول', 'adm.m.password': 'كلمة السر (إلزامية للحساب الجديد)', 'adm.m.active': 'الحساب مفعّل', 'adm.m.add': 'أضف عضوًا', 'adm.m.cancel': 'إلغاء التعديل', 'adm.m.save': 'احفظ التعديل', 'adm.m.edit': 'تعديل', 'adm.m.delete': 'حذف', 'adm.m.activeWord': 'مفعّل', 'adm.m.suspended': 'موقوف', 'adm.m.deleteConfirm': 'حذف حساب العضو نهائيًا؟',
'adm.downloadFail': 'تعذر تنزيل الملف.',
'adm.partialFail': 'تعذّر تحميل بعض الأقسام: {sections} — الأقسام الأخرى معروضة بالأسفل.', 'adm.sectionFail': 'تعذّر تحميل هذا القسم.', 'adm.retry': 'إعادة المحاولة', 'adm.loadFail': 'تعذّر تحميل لوحة الفريق.', 'adm.catalog': 'الكتالوج',
'home.visitors': 'زوار المنصة',
'stu.title': 'حسابي', 'stu.sub': 'سجّل دخولك لمتابعة طلباتك ومحفوظاتك من أي جهاز.',
'stu.login': 'تسجيل الدخول', 'stu.register': 'إنشاء حساب', 'stu.name': 'الاسم الكامل', 'stu.email': 'البريد الإلكتروني',
'stu.password': 'كلمة السر (8 أحرف على الأقل)', 'stu.phone': 'الهاتف / واتساب (اختياري)',
'stu.haveAccount': 'عندك حساب؟ سجّل دخولك', 'stu.noAccount': 'لسه معندكش حساب؟ أنشئ حسابًا',
'stu.forgot': 'نسيت كلمة السر؟', 'stu.resetTitle': 'استعادة كلمة السر',
'stu.resetSent': 'لو البريد مسجل عندنا، هيوصلك كود خلال دقائق.',
'stu.code': 'كود التأكيد (6 أرقام)', 'stu.verify': 'تأكيد البريد', 'stu.verified': 'تم تأكيد بريدك.',
'stu.notVerified': 'بريدك لسه غير مؤكد.', 'stu.codeSent': 'بعتنا كود تأكيد لبريدك.',
'stu.codeNotSent': 'تعذّر إرسال الكود دلوقتي — اطلب كودًا جديدًا من هنا.',
'stu.resend': 'إرسال الكود تاني', 'stu.resent': 'تم إرسال كود جديد.',
'stu.newPassword': 'كلمة السر الجديدة (8 أحرف على الأقل)', 'stu.resetDone': 'تم تغيير كلمة السر. سجّل دخولك بالجديدة.',
'stu.resetAction': 'غيّر كلمة السر', 'stu.sendCode': 'ابعت الكود',
'stu.profile': 'بياناتي', 'stu.targetCountry': 'الدولة المستهدفة', 'stu.targetStage': 'المرحلة الدراسية',
'stu.targetBudget': 'الميزانية التقريبية بالجنيه في السنة (اختياري)', 'stu.noTarget': '—',
'stu.save': 'احفظ بياناتي', 'stu.saved': 'تم حفظ بياناتك.',
'stu.changePw': 'تغيير كلمة السر', 'stu.currentPw': 'كلمة السر الحالية',
'stu.pwChanged': 'تم تغيير كلمة السر. سجّل دخولك تاني.', 'stu.logout': 'خروج',
'stu.myRequests': 'طلباتي', 'stu.mySaved': 'محفوظاتي',
'stu.noRequests': 'لسه مقدمتش أي طلب من حسابك. الطلبات اللي تقدمها وانت مسجل دخول هتظهر هنا.',
'stu.noSaved': 'لسه محفظتش حاجة في حسابك.',
'stu.savedSch': 'المنح المحفوظة', 'stu.savedUni': 'الجامعات المحفوظة', 'stu.savedDeadlines': 'مواعيدي',
'stu.trackLink': 'تتبع الطلب', 'stu.synced': 'محفوظاتك على جهازك اتزامنت مع حسابك.',
'stu.guestNote': 'انت بتتصفح كضيف — محفوظاتك على جهازك بس. سجّل دخولك عشان تزامنها مع حسابك.',
'stu.loginNeeded': 'سجّل دخولك الأول.', 'stu.welcome': 'أهلًا {name}', 'stu.registered': 'تم إنشاء حسابك.',
'vis.title': 'زيارات المنصة', 'vis.real': 'أرقام حقيقية من زيارات الموقع (بدون بوتات).',
'vis.total': 'إجمالي الزيارات', 'vis.today': 'زيارات اليوم', 'vis.todayUniques': 'زوار اليوم (فريد)',
'vis.week': 'زيارات آخر 7 أيام', 'vis.topPages': 'أكثر الصفحات زيارة',
'vis.display': 'الرقم المعروض للزوار على الرئيسية (رقم عرض وليس زيارات حقيقية): {n}',
'vis.hidden': 'العدّاد العام مخفي (الأساس صفر).', 'vis.noData': 'لسه مفيش زيارات مسجلة.'
},
en: {
'header.themeDark': 'Dark mode', 'header.themeLight': 'Light mode',
'nav.home': 'Home', 'nav.universities': 'Universities', 'nav.scholarships': 'Scholarships', 'nav.news': 'News Digest', 'nav.services': 'Services & Prices', 'nav.assistant': 'Assistant', 'nav.myspace': 'My Space', 'nav.closing': 'Closing Soon', 'nav.track': 'Track Request', 'nav.account': 'My Account', 'nav.cta': 'Start Your Journey',
'footer.tagline': 'Education consultancy for local and international universities — consultation, application, visa and housing.', 'footer.explore': 'Explore', 'footer.mytools': 'My Tools', 'footer.follow': 'Follow UniBridge', 'footer.team': 'UniBridge team login', 'footer.fb': 'Facebook', 'footer.ig': 'Instagram', 'footer.tiktok': 'TikTok', 'footer.yt': 'YouTube', 'footer.wa': 'WhatsApp', 'meta.title': 'UniBridge | Education Consultancy',
'common.back': 'Back', 'common.details': 'Details', 'common.askAssistant': 'Ask the assistant', 'common.free': 'Free', 'common.from': 'From', 'common.perQuote': 'Per quote', 'common.today': 'Today', 'common.tomorrow': 'Tomorrow', 'common.apiError': 'An error occurred.', 'common.loadError': 'Could not load the page.', 'common.loading': 'Loading…', 'common.days': 'days',
'home.heroTitle1': 'Study Abroad', 'home.heroTitle2': 'with Confidence',
'home.heroSub': 'We help you choose the right university and prepare your application step by step.',
'home.searchPh': 'Search for a university, country or major...', 'home.searchBtn': 'Search',

'home.announceLabel': 'Upcoming deadlines',
'home.statCountries': 'countries', 'home.statUnis': 'universities', 'home.statTrusted': 'Trusted sources', 'home.statTrustedSub': 'Verified data from official sources',
'home.pathTitle': 'Choose your path',
'home.pathUnis': 'Universities', 'home.pathUnisB': 'Browse world universities and explore their programs.',
'home.pathSch': 'Scholarships', 'home.pathSchB': 'Discover the scholarships that suit you and how to apply.',
'home.pathConsult': 'Education consultation', 'home.pathConsultB': 'Get personal guidance for your study-abroad journey.',
'home.pathGo': 'Start',
'home.newsTitle': 'News Digest — Latest Study News', 'home.newsSub': 'Deadlines, scholarships and visas — updated from official sources.', 'home.allNews': 'All news',
'home.featuredTitle': 'Featured universities', 'home.featuredSub': 'One university from each country — click any card for details.', 'home.allUnis': 'All universities & countries',
'home.schTitle': 'Scholarships', 'home.schSub': 'Government scholarships with full funding — dates from official sources.', 'home.allSch': 'All scholarships & advanced search',
'home.offersTitle': 'UniBridge offers', 'home.offersSub': 'Limited-time offers — catch them before they end.',
'home.offerContestBadge': 'Contest · Winner 23 December', 'home.offerContestTitle': 'A full review of your application file — free', 'home.offerContestBody': 'Follow the page, mention 3 friends, and write the country you want to study in.', 'home.offerContestCta': 'Join the contest',
'contest.title': 'UniBridge Contest', 'contest.sub': 'A full review of your application file — free. The winner will be announced on 23 December 2026.', 'contest.prizeTitle': 'The prize', 'contest.prizeBody': 'A full review of your application file, completely free, from the UniBridge team.', 'contest.stepsTitle': 'How to join', 'contest.step1': 'Fill in your details', 'contest.step1B': 'Your name, WhatsApp number, and the country you dream of studying in.', 'contest.step2': 'Follow our pages', 'contest.step2B': 'Follow UniBridge on Facebook, Instagram, TikTok, and YouTube.', 'contest.step3': 'Write the country and mention your friends', 'contest.step3B': 'Write the country name in a comment on the contest post on Facebook, and mention 3 friends in the same comment.', 'contest.fbPost': 'Contest post on Facebook',
'contest.f.name': 'Full name', 'contest.f.phone': 'WhatsApp / phone number', 'contest.f.country': 'The country you dream of studying in (your comment)', 'contest.f.countryPh': 'Example: Italy', 'contest.f.friends': 'Names of the 3 friends you mentioned (optional)', 'contest.f.friendsPh': 'Example: Ahmed, Sara, Mohamed', 'contest.submit': 'Join the contest', 'contest.sending': 'Sending your entry…', 'contest.successTitle': 'You are in the contest!', 'contest.successNote': 'Your entry is registered. Keep your entry code, stay following our pages, and wait for the winner announcement on 23 December 2026.', 'contest.code': 'Entry code', 'contest.wa': 'Chat with us on WhatsApp', 'contest.waText': 'Hello, I am {name} and I joined the UniBridge contest. Entry code: {code}. Country: {country}.',
'adm.contest': 'Contest entries', 'adm.noContest': 'No contest entries yet.',
'home.offerConsultBadge': 'Consultation · only 50 EGP', 'home.offerConsultTitle': 'Study-abroad consultation', 'home.offerConsultBody': 'Ask about any country or university — requirements, costs and deadlines.', 'home.offerConsultCta': 'Book your consultation',
'home.svcTitle': 'Our services & prices', 'home.svcSub': 'Clear prices from day one — no surprises.', 'home.allSvc': 'All services & prices', 'home.askFree': 'Ask the assistant for free',
'home.urgencyToday': 'Last day today', 'home.urgencyDays': '{n} days left', 'home.allDeadlines': 'See all upcoming deadlines',
'home.howTitle': 'How scholarships work with UniBridge',
'home.how1t': 'Browse & compare', 'home.how1b': 'Browse scholarships by country, degree and funding, and compare two side by side.',
'home.how2t': 'Check eligibility & deadline', 'home.how2b': 'Read the coverage and deadline from the official page, save the scholarship in "My Space" and follow the countdown.',
'home.how3t': 'Apply with the team’s help', 'home.how3b': 'Prepare your documents and motivation letter, apply through the official portal — or ask the team to review your file.',
'home.faqTitle': 'Frequently asked questions about scholarships',
'faq.q1': 'What does "fully funded" mean?', 'faq.a1': 'It means the scholarship covers tuition, living costs and travel — as written under "Coverage" for each scholarship. Coverage differs from one scholarship to another, so read it carefully before applying.',
'faq.q2': 'Does applying for these scholarships cost anything?', 'faq.a2': 'Applying for the government scholarships themselves is usually free, but the university itself may charge its own application fee. Details and fees are confirmed on each scholarship’s official page before applying.',
'faq.q3': 'Do I need IELTS to apply?', 'faq.a3': 'It depends on the program and the university. Some scholarships accept a Medium of Instruction certificate (MOI) or a preparatory language year — like the Russian scholarship, which includes a preparatory year for Russian — while others require IELTS or TOEFL. Details are on each scholarship’s official page, and the team can review the alternatives with you.',
'faq.q4': 'Can I apply for more than one scholarship at the same time?', 'faq.a4': 'Yes, and it’s recommended — but each scholarship has its own deadline and requirements, so save the ones you like in "My Space" and follow "My deadlines" so you don’t miss a date.',
'faq.q5': 'How does UniBridge help?', 'faq.a5': 'A full file review (500 EGP), certified translation, motivation-letter preparation, and follow-up with you until you apply. And the first consultation is only 50 EGP.',
'uni.title': 'Universities & destinations', 'uni.sub': 'Compare universities by country, major and cost, and open any university to see its requirements and application windows.',
'uni.topDest': 'Top destinations:', 'uni.countBig': 'universities', 'uni.filtersMore': 'More filters',
'uni.compareAdd': 'Add to compare', 'uni.compareRemove': 'Remove from compare', 'uni.compareTitle': 'Compare the two universities', 'uni.compareGo': 'Compare the two', 'uni.compareClear': 'Clear selection', 'uni.comparePickOne': 'Pick one more university to compare', 'uni.compareReady': 'Two universities ready to compare', 'uni.compareOnly2': 'Choose only two universities to compare.',
'uni.compareCols.country': 'Country', 'uni.compareCols.city': 'City', 'uni.compareCols.kind': 'Type', 'uni.compareCols.lang': 'Study language', 'uni.compareCols.tuition': 'Tuition fees', 'uni.compareCols.levels': 'Degree levels', 'uni.compareCols.appFee': 'Application fee', 'uni.feeUnverified': 'Application fees are confirmed at application time — check the university’s official page',
'cmp.close': 'Close', 'cmp.remove': 'Remove', 'cmp.unis': 'Universities', 'cmp.schs': 'Scholarships', 'cmp.countries': 'Countries',
'cmp.countriesTitle': 'Compare two countries', 'cmp.countriesSub': 'Pick two catalog countries and compare them on language, tuition and application periods.', 'cmp.countryA': 'First country', 'cmp.countryB': 'Second country', 'cmp.pickCountry': 'Choose a country', 'cmp.compareCountries': 'Compare the two countries', 'cmp.pickBoth': 'Choose both countries first.', 'cmp.sameCountry': 'Choose two different countries.',
'cmp.countriesPickOne': 'Pick one more country to compare', 'cmp.countriesReady': 'Two countries ready to compare', 'cmp.countriesOnly2': 'Choose only two countries to compare.', 'cmp.countriesHint': 'Add it to compare and compare it with another country from the compare bar.',
'cmp.cols.langRule': 'Language rule', 'cmp.cols.noLang': 'Admission without a language certificate', 'cmp.cols.prep': 'Preparatory year', 'cmp.cols.periods': 'Application periods', 'cmp.cols.unis': 'Number of universities', 'cmp.cols.tuition': 'Tuition range (per year, approximate)', 'cmp.cols.levels': 'Available levels', 'cmp.cols.langs': 'Study languages',
'cmp.noLangYes': 'Accepted without an official language certificate', 'cmp.noLangMoi': 'Accepted with an MOI letter', 'cmp.noLangNo': 'An official language certificate is required', 'cmp.noPrep': 'No preparatory year',
'uni.f.q': 'Search by name or city', 'uni.f.qPh': 'e.g. Sapienza, Milan…', 'uni.f.country': 'Country', 'uni.f.allCountries': 'All countries', 'uni.f.major': 'Major', 'uni.f.allMajors': 'All majors', 'uni.f.scope': 'Destination type', 'uni.f.allScopes': 'All', 'uni.f.local': 'Local', 'uni.f.intl': 'International', 'uni.f.lang': 'Study language', 'uni.f.allLang': 'All', 'uni.f.kind': 'University type', 'uni.f.public': 'Public', 'uni.f.private': 'Private', 'uni.f.stage': 'Degree level', 'uni.f.allStages': 'All', 'uni.f.nolang': 'Admission without a language certificate / with MOI', 'uni.f.prep': 'Has a preparatory year', 'uni.f.fee': 'Tuition fees (per year, approximate)', 'uni.f.allFees': 'All ranges', 'uni.f.feeFree': 'No tuition / nominal', 'uni.f.feeLow': 'Up to 3,000', 'uni.f.feeMid': '3,000 – 10,000', 'uni.f.feeHigh': 'More than 10,000',
'uni.count': 'Showing {n} of {t} universities.', 'uni.more': 'Show more', 'uni.noResults': 'No matching results — try loosening the filters or ask the assistant about the country or major.',
'uni.worldTitle': 'World countries outside the catalog', 'uni.worldSub': 'The assistant has verified information about study, authentication, equivalency and certified translation for many other countries — ask it about any country.',
'uni.askAbout': 'Ask the assistant about {name}', 'uni.tuition': 'Tuition fees:', 'uni.studyLang': 'Study language:', 
'uni.unisCount': '{n} universities', 'uni.localDest': 'Local destination', 'uni.intlDest': 'International destination', 'uni.majorsCount': '{n} majors', 'uni.detailsAndUnis': 'Details & universities',
'uni.askStudy': 'I want to know the details of studying in {name}', 'uni.worldTags': 'Study · Authentication · Equivalency · Certified translation',
'cd.back': 'All universities & countries', 'cd.title': 'Study in {name}', 'cd.meta': '{dest} · {n} universities in the catalog · Data last updated: {date}',
'cd.advantages': 'Key advantages', 'cd.langRule': 'Study language & language rules', 'cd.noLang': 'Admission without a language certificate', 'cd.prep': 'Preparatory year', 'cd.periods': 'Application windows', 'cd.prepDocs': 'File preparation documents', 'cd.stageDocs': '{stage} documents', 'cd.visaDocs': 'Visa & residence documents', 'cd.auth': 'Authentication', 'cd.equiv': 'Equivalency ({body})', 'cd.translation': 'Certified translation', 'cd.foreign': 'Requirements for international students', 'cd.foreignReq': 'Requirements', 'cd.foreignDocs': 'Documents', 'cd.notes': 'Important notes', 'cd.sources': 'Official sources', 'cd.unisOf': 'Universities in {name}',
'ud.back': 'Back to {name}', 'ud.moiYes': 'Usually accepted', 'ud.moiNo': 'Usually not enough — an official language certificate is required', 'ud.apply': 'Apply through us', 'ud.ask': 'Ask the assistant about it', 'ud.askQ': 'I want to know the details of {name}', 'ud.majors': 'Available majors', 'ud.stages': 'Degree levels', 'ud.requirements': 'Application requirements', 'ud.progWindows': 'Program application windows', 'ud.countryWindows': 'Country application windows', 'ud.langRule': 'Language rule in the country',
'ud.infoTuition': 'Tuition fees', 'ud.infoAppFee': 'Application fee', 'ud.infoMoi': 'MOI certificate', 'ud.infoLang': 'Study language',
'ud.tabOverview': 'Overview', 'ud.tabMajors': 'Majors', 'ud.tabReqs': 'Application requirements', 'ud.tabDates': 'Deadlines', 'ud.tabSources': 'Official sources',
'ud.sourcesNote': 'Fees and dates differ by faculty — check the official source before applying.', 'ud.officialSources': 'Official sources',
'ud.langCol': 'Language', 'ud.stagesCol': 'Degree levels', 'ud.bodyCol': 'Sector',
'sch.heroBadge': 'Verified government scholarships · from official sources', 'sch.heroTitle': 'Scholar<span class="gold-text">ships</span>', 'sch.fundingFull': 'Fully funded', 'sch.fundingPartial': 'Partial support',
'sch.heroSub': 'Fully and partially funded scholarships for Bachelor’s, Master’s and PhD — compare coverage and deadlines, save your favorites and follow the countdown.',
'sch.statSch': 'verified scholarships', 'sch.statFull': 'fully funded', 'sch.statCountries': 'countries',
'sch.mySpaceCta': 'My Space — Saved scholarships',
'sch.searchPh': 'e.g. Turkey, Master’s, Erasmus…', 'sch.f.search': 'Search scholarships', 'sch.f.country': 'Country', 'sch.f.allCountries': 'All countries', 'sch.f.level': 'Degree level', 'sch.f.allLevels': 'All levels', 'sch.f.funding': 'Funding', 'sch.f.allFunding': 'All', 'sch.f.full': 'Fully funded', 'sch.f.partial': 'Partial support', 'sch.f.deadline': 'Deadline', 'sch.f.allDeadlines': 'All deadlines', 'sch.f.d7': 'Closing within 7 days', 'sch.f.d30': 'Closing within 30 days', 'sch.f.open': 'Opening soon', 'sch.f.sort': 'Sort', 'sch.f.sortDeadline': 'Nearest deadline', 'sch.f.sortLatest': 'Latest (by opening date)', 'sch.f.sortName': 'Name',
'sch.q.all': 'All', 'sch.q.full': 'Fully funded', 'sch.q.d7': 'Closing within 7 days', 'sch.q.d30': 'Closing within 30 days', 'sch.q.noielts': 'No IELTS / with a preparatory year',
'sch.count': 'Showing {n} of {t} scholarships.', 'sch.noResults': 'No matching scholarships — try loosening the filters.',
'sch.compareGo': 'Compare the two scholarships', 'sch.comparePickOne': 'Pick one more scholarship to compare', 'sch.compareReady': 'Two scholarships ready to compare', 'sch.compareTitle': 'Compare the two scholarships', 'sch.compareOnly2': 'Choose only two scholarships to compare.', 'sch.compareCols.funding': 'Funding', 'sch.compareCols.country': 'Country', 'sch.compareCols.level': 'Degree', 'sch.compareCols.coverage': 'Coverage', 'sch.compareCols.deadline': 'Deadline', 'sch.compareCols.status': 'Status', 'sch.detailsOf': 'Details of {title}',
'sch.coverage': 'Coverage:', 'sch.details': 'Details', 'sch.save': 'Save to My Space', 'sch.saved': 'Saved ✓', 'sch.shareWa': 'Share on WhatsApp', 'sch.compare': 'Compare',
'sch.status.seasonal': 'Seasonal date', 'sch.status.closed': 'Deadline passed', 'sch.status.today': 'Last day to apply', 'sch.status.passed': 'The application deadline has passed — follow the next round', 'sch.status.seasonalWord': 'Seasonal date',
'sch.countdown': '{label} · Last date {date}', 'sch.remaining': 'remaining',
'sch.detail.back': 'All scholarships', 'sch.detail.applyOfficial': 'Apply on the official website', 'sch.detail.deadline': 'Deadline', 'sch.detail.verifiedAt': 'Verification date', 'sch.detail.officialSite': 'Official website', 'sch.detail.share': 'Sharing', 'sch.detail.shareSub': 'Send this scholarship to your friends, or tag a friend it might suit.', 'sch.detail.tag': 'Tag a friend', 'sch.detail.tagNote': 'The "Tag a friend" button opens WhatsApp with a ready message containing the scholarship link.', 'sch.detail.saveCompare': 'Save & compare', 'sch.detail.saveCompareSub': 'Save it in "My Space" and follow its deadline, or compare it with another scholarship.', 'sch.detail.compareThis': 'Compare this scholarship', 'sch.detail.compareFromPage': 'Compare from the scholarships page', 'sch.detail.eligibility': 'Eligibility', 'sch.detail.eligFor': 'Available for {level} degree', 'sch.detail.eligNote': 'Detailed requirements (GPA, language, documents) differ by program — check the official page before applying, or ask the team.', 'sch.detail.steps': 'Application steps', 'sch.detail.step1': 'Check the requirements and deadline on the official page', 'sch.detail.step2': 'Prepare your documents: translated and certified certificates + motivation letter', 'sch.detail.step3': 'Apply through the official portal before the deadline', 'sch.detail.step4': 'Follow the result, and ask the team for help at any step', 'sch.detail.qaTitle': 'Questions & answers about this scholarship', 'sch.detail.qaSub': 'Answers from verified data — and the team confirms any answer before you rely on it.', 'sch.detail.qaFunding': 'What funding does this scholarship cover?', 'sch.detail.qaFundingA': 'The coverage is shown in the information card — check the official page for full details.', 'sch.detail.qaWhen': 'When do I apply?', 'sch.detail.qaWhenA1': 'Date: {window}.', 'sch.detail.qaWhenA2': ' Last verified deadline: {date} ({countdown}).', 'sch.detail.qaWhenA3': ' The exact date is confirmed on the official page.', 'sch.detail.qaWhenB': 'The date is confirmed on the scholarship’s official page.', 'sch.detail.qaLevels': 'Which degrees are available?', 'sch.detail.qaLevelsA': 'This scholarship is available for: {levels}.', 'sch.detail.qaHow': 'How do I apply?', 'sch.detail.qaHowA': 'Apply through the official portal using the "Apply on the official website" button — and if you need help preparing your file or motivation letter, ask the UniBridge team for a file review.', 'sch.detail.moreQ': 'Have another question about this scholarship?', 'sch.detail.moreQB': 'Ask the assistant — it answers from stored knowledge, and the team confirms the answer.', 'sch.detail.askAbout': 'Ask the assistant about this scholarship', 'sch.detail.askQ': 'I want to know the details of the {title} scholarship', 'sch.detail.similar': 'Similar opportunities',
'sch.detail.tabOverview': 'Overview', 'sch.detail.tabElig': 'Eligibility', 'sch.detail.tabSteps': 'Application steps', 'sch.detail.tabDates': 'Deadline & official source',
'sch.detail.helpTitle': 'Need help?', 'sch.detail.helpBody': 'Ask the UniBridge assistant.', 'sch.detail.helpOpen': 'Open the assistant',
'sch.detail.coverageCard': 'What does the scholarship cover?', 'sch.detail.verifyNote': 'Program dates and requirements differ; verify on the program page before applying.',
'sch.detail.infoCoverage': 'Coverage', 'sch.detail.infoLevel': 'Degree level', 'sch.detail.infoRegion': 'Region', 'sch.detail.infoDeadline': 'Application deadline',
'sch.guidesTitle': 'Guides by journey stage', 'sch.guidesSub': 'Search → Prepare → Apply → Travel — step by step.',
'sch.guide1t': 'Motivation Letter', 'sch.guide2t': 'Recommendation Letters', 'sch.guide3t': 'How to Verify a Scholarship’s Credibility', 'sch.guide4t': 'Application Calendar (usual dates — check the official page)',
'sch.alertsTitle': 'Alerts & weekly digest', 'sch.alertsSub': 'Never miss an application deadline.',
'sch.alertWa': 'UniBridge WhatsApp', 'sch.alertWaB': 'Ask about any scholarship or deadline — the team replies on WhatsApp.', 'sch.alertWaC': 'Chat on WhatsApp · 01067389849',
'sch.alertNews': 'Weekly digest', 'sch.alertNewsB': 'We’re preparing a weekly digest of key scholarship dates.', 'sch.alertNewsC': 'See upcoming deadlines',
'sch.closingTitle': 'Closing soon', 'sch.rowDeadline': 'Application deadline', 'sch.rowKindSch': 'Scholarship', 'sch.rowKindNews': 'News', 'sch.closingSub': 'All verified deadlines, nearest first — from the news digest and the scholarship catalog. The countdown is live and updates every minute.',
'sch.closingEmpty': 'No verified deadlines coming up right now.', 'sch.seasonalTitle': 'Seasonal dates (usual — no fixed date)', 'sch.seasonalSub': 'These scholarships have approximate seasonal dates from official sources — the exact date is confirmed on the official page before applying.',
'sch.myTitle': 'My Space', 'sch.mySub': 'Your saved scholarships, each request’s status, and your final deadlines — stored on your device only, no account or login needed.',
'sch.myDeadlines': 'My deadlines', 'sch.myDeadlinesSub': 'Deadlines of your saved scholarships — with a 7-day reminder and a button to add the date to your calendar.',
'sch.myNoDeadlines': 'No saved deadlines yet — save a scholarship with a verified deadline from the scholarships page.',
'sch.mySaved': 'Saved scholarships ({n})', 'sch.myEmpty': 'You haven’t saved any scholarship yet. Browse the <a href="/scholarships">scholarships page</a> and tap "Save to My Space" on any scholarship you like.',
'sch.myLastDate': 'Last date {date}', 'sch.myReqStatus': 'Status:', 'sch.myStatus.saved': 'Saved', 'sch.myStatus.applying': 'Applying', 'sch.myStatus.submitted': 'Submitted',
'sch.myAddICS': 'Add to calendar (.ics)', 'sch.myNote': 'Private notes', 'sch.myNotePh': 'Write your notes about this scholarship…', 'sch.myRemove': 'Remove from My Space',
'sch.urgent': '⏰ Reminder: {items} — apply now before the deadline passes!', 'sch.urgentItem': '{title} ({days} {word} left)',
'sch.shareText': 'Scholarship: {title} — {country} · {funding} · {window}. Details: {url}', 'sch.tagText': 'Check out this scholarship from UniBridge: {title} — {url}\nWhat do you think? I want to apply.',
'sch.deadlineICS': 'Application deadline — {title}', 'sch.deadlineICSDesc': 'Scholarship {title} — UniBridge — {url}',
'news.title': 'News Digest — Latest News', 'news.sub': 'Application deadlines, scholarships and visas for studying abroad — from official sources, updated regularly.', 'news.empty': 'No news right now.', 'news.rest': 'Other countries', 'news.readMore': 'Read more',
'svc.title': 'Services & Prices', 'svc.sub': 'UniBridge fees in Egyptian pounds. University and embassy fees are separate and confirmed with the team before any step.',
'svc.assistantT': 'Smart assistant & university explorer', 'svc.assistantB': 'Ask about any country or university — instant and free.', 'svc.assistantC': 'Start now',
'svc.reqCta': 'Request this service', 'svc.quoteCta': 'Request a quote',
'svc.trTitle': 'Certified translation prices (per page)', 'svc.trLang': 'Language', 'svc.trPrice': 'Price per page',
'svc.shipNote': 'Flat shipping {price} anywhere. You can combine several services in one request from the request page, and the total is calculated automatically.',
'svc.authTitle': 'Authentication by country', 'svc.consTitle': 'Consulate & visa-center appointments', 'svc.consCta': 'Book an appointment',
'asst.freeChat': 'The chat is free', 'asst.title': 'Your personal assistant', 'asst.ph': 'Type your question here…', 'asst.send': 'Send →', 'asst.continue': 'Continue for free', 'asst.continueQ': 'Let’s continue for free. What’s the next practical step?', 'asst.consult': 'Book a consultation', 'asst.guided': 'Local guided mode is on.', 'asst.sendError': 'Could not send the message. Try again.',
'asst.mood.listening': 'Listening', 'asst.mood.typing': 'Typing on the laptop…', 'asst.mood.comparing': 'Comparing the options…', 'asst.mood.ready': 'Reply ready',
'asst.greeting': 'Hello! Tell me what you’d like to study, in Egypt or abroad, or ask me about any country in the world: study, authentication, equivalency and certified translation.',
'asst.sug1': 'What documents do I need to apply to Italy?', 'asst.sug2': 'I want to know the details of studying in Jordan', 'asst.sug3': 'What are UniBridge service and translation prices?', 'asst.sug4': 'Which countries accept students without a language certificate?',
'asst.writeMsg': 'Write your message', 'asst.chatLog': 'Chat', 'asst.avatarAlt': 'UniBridge assistant at the laptop', 'asst.askQ': 'I want to know the details and admission requirements for studying in {name}',
'req.title': 'Service request', 'req.sub': 'Choose one or more services, then enter your full details. You can upload documents after submitting, using your tracking code.',
'req.step1': 'Choose services', 'req.step2': 'Student details', 'req.step3': 'Review & submit',
'req.h1': 'Choose services', 'req.h2': 'Student details', 'req.h3': 'Review your request before submitting', 'req.h4': 'Your request was received',
'req.f.name': 'Full name', 'req.f.phone': 'WhatsApp number', 'req.f.email': 'Email (optional)', 'req.f.age': 'Age (optional)', 'req.f.stage': 'Current stage', 'req.f.targetStage': 'Target stage', 'req.f.major': 'Desired major', 'req.f.university': 'Target university', 'req.f.country': 'Target country', 'req.f.date': 'Preferred consultation day (optional)', 'req.f.time': 'Preferred time, Cairo time (optional)', 'req.f.details': 'Extra details (optional)', 'req.f.detailsPh': 'Anything that helps the team understand your request',
'req.f.trLang': 'Translation language', 'req.f.trPages': 'Number of pages', 'req.f.perPage': 'per page',
'req.stage.highschool': 'High school', 'req.stage.other': 'Other', 'req.stage.none': '—',
'req.next': 'Continue to student details', 'req.review': 'Review the request', 'req.edit': 'Edit your details', 'req.send': 'Submit the request',
'req.pickHint': 'Choose a service to see its price and turnaround time.', 'req.total': 'Total', 'req.plusQuote': ' + services priced by quote',
'req.pickOne': 'Choose at least one service.', 'req.nameReq': 'Write your full name.', 'req.phoneReq': 'Write a valid WhatsApp number.',
'req.rv.services': 'Services', 'req.rv.total': 'Total', 'req.rv.name': 'Name', 'req.rv.phone': 'WhatsApp', 'req.rv.email': 'Email', 'req.rv.age': 'Age', 'req.rv.stage': 'Current stage', 'req.rv.targetStage': 'Target stage', 'req.rv.major': 'Major', 'req.rv.university': 'University', 'req.rv.country': 'Country', 'req.rv.date': 'Preferred appointment', 'req.rv.details': 'Details',
'req.sending': 'Sending your request…', 'req.calcTotal': 'Calculated total: {total}', 'req.quoteNote': ' + services priced by quote, to be confirmed with the team.',
'req.payNote': 'Online payment is not enabled. Submitting the request involves no payment, and the team will contact you to confirm.',
'req.successNote': 'Keep your tracking code to check the status and upload documents. You can also confirm your request on WhatsApp.',
'req.trackCode': 'Tracking code', 'req.waConfirm': 'Confirm the request on WhatsApp', 'req.trackLink': 'Track your request and upload documents',
'req.summary': 'Request summary', 'req.summaryNote': 'The team reviews the request and contacts you on WhatsApp to confirm the details.',
'req.trPrice': '{unit} × {pages} pages = {total}',
'req.waText': 'Hello UniBridge, I’m {name}, I submitted a request on the website.\nTracking code: {code}\nServices: {services}\nTotal: {total}{quote}\n{extra}',
'req.waExtra': '{label}: {value}',
'tr.title': 'Track your request', 'tr.sub': 'Use the tracking code shown after submitting the request.', 'tr.show': 'Show status',
'tr.total': 'Total:', 'tr.prefDate': 'Preferred appointment:', 'tr.noteDefault': 'The UniBridge team reviews the request and updates its status here.',
'tr.docs': 'Documents', 'tr.noDocs': 'No documents uploaded yet.', 'tr.uploadLabel': 'A PDF file or JPG/PNG image, up to 4 MB',
'tr.upload': 'Upload the file', 'tr.fileSize': 'Choose a file of 4 MB or less.', 'tr.uploadFail': 'Could not upload the file.',
'tr.pages': ' — {lang} × {pages} pages', 'tr.quote': 'Per quote', 'tr.ownerName': 'Name', 'tr.ownerPhone': 'Phone',
'adm.loginTitle': 'Team login', 'adm.loginSub': 'Every team member has their own account. An admin can log in with email and password, or with the admin password only.',
'adm.emailOpt': 'Email (optional for admin)', 'adm.password': 'Password', 'adm.login': 'Log in',
'adm.dashboard': 'Team dashboard', 'adm.admin': 'Admin', 'adm.staff': 'Staff', 'adm.logout': 'Log out',
'adm.notif': 'Notifications', 'adm.notifTitle': 'Latest notifications', 'adm.markSeen': 'Mark all as read', 'adm.noNotif': 'No notifications.', 'adm.new': 'New',
'adm.totalReq': 'Total requests', 'adm.consultCount': 'Consultation bookings', 'adm.totalAmounts': 'Total request amounts',
'adm.catalogLine': 'Catalog: {c} countries · {u} universities · {w} world countries in the knowledge base · Last updated: {date}',
'adm.requests': 'Requests', 'adm.noRequests': 'No requests yet.', 'adm.reqTotal': 'Total:', 'adm.reqStatus': 'Request status', 'adm.reqNote': 'Note for the student', 'adm.saveUpdate': 'Save update', 'adm.deleteReq': 'Delete request', 'adm.updated': 'The status was updated for the student.', 'adm.deleteReqConfirm': 'Delete the request permanently with its documents?',
'adm.md.phone': 'Phone/WhatsApp', 'adm.md.email': 'Email', 'adm.md.age': 'Age', 'adm.md.stage': 'Current stage', 'adm.md.targetStage': 'Target stage', 'adm.md.major': 'Major', 'adm.md.university': 'University', 'adm.md.country': 'Country', 'adm.md.date': 'Preferred appointment', 'adm.md.details': 'Student details', 'adm.md.created': 'Submission date',
'adm.svcTitle': 'Services & Prices', 'adm.svcOnlyAdmin': 'Price editing is available to admins only.',
'adm.ed.name': 'Service name', 'adm.ed.duration': 'Turnaround time', 'adm.ed.mode': 'Price type', 'adm.ed.fixed': 'Fixed price', 'adm.ed.from': 'From', 'adm.ed.quote': 'Quote', 'adm.ed.price': 'Price in EGP', 'adm.ed.add': 'Add service', 'adm.ed.cancel': 'Cancel editing', 'adm.ed.save': 'Save changes',
'adm.trTitle': 'Translation prices per page', 'adm.trCurrent': 'Current:', 'adm.trSave': 'Save', 'adm.trPriceLabel': 'Price of {name}',
'adm.priceLog': 'Price change log', 'adm.noChanges': 'No changes recorded yet.', 'adm.changedBy': 'By {by} · {at}', 'adm.quoteWord': 'Per quote',
'adm.account': 'My account', 'adm.pf.name': 'Name', 'adm.pf.email': 'Email', 'adm.pf.save': 'Save my details', 'adm.pf.saved': 'Your account details were saved.',
'adm.pw.current': 'Current password', 'adm.pw.next': 'New password (at least 6 characters)', 'adm.pw.change': 'Change password', 'adm.pw.changed': 'Your password was changed.',
'adm.members': 'Team members', 'adm.m.name': 'Member name', 'adm.m.email': 'Email', 'adm.m.role': 'Role', 'adm.m.staff': 'Staff', 'adm.m.admin': 'Admin', 'adm.m.password': 'Password (required for a new account)', 'adm.m.active': 'Account active', 'adm.m.add': 'Add member', 'adm.m.cancel': 'Cancel editing', 'adm.m.save': 'Save changes', 'adm.m.edit': 'Edit', 'adm.m.delete': 'Delete', 'adm.m.activeWord': 'Active', 'adm.m.suspended': 'Suspended', 'adm.m.deleteConfirm': 'Delete the member’s account permanently?',
'adm.downloadFail': 'Could not download the file.',
'adm.partialFail': 'Some sections failed to load: {sections} — the other sections are shown below.', 'adm.sectionFail': 'This section failed to load.', 'adm.retry': 'Retry', 'adm.loadFail': 'Could not load the team dashboard.', 'adm.catalog': 'Catalog',
'home.visitors': 'Platform visitors',
'stu.title': 'My Account', 'stu.sub': 'Sign in to follow your requests and saved items from any device.',
'stu.login': 'Sign in', 'stu.register': 'Create account', 'stu.name': 'Full name', 'stu.email': 'Email',
'stu.password': 'Password (at least 8 characters)', 'stu.phone': 'Phone / WhatsApp (optional)',
'stu.haveAccount': 'Already have an account? Sign in', 'stu.noAccount': 'No account yet? Create one',
'stu.forgot': 'Forgot your password?', 'stu.resetTitle': 'Reset password',
'stu.resetSent': 'If this email is registered, a code will arrive within minutes.',
'stu.code': 'Verification code (6 digits)', 'stu.verify': 'Verify email', 'stu.verified': 'Your email is verified.',
'stu.notVerified': 'Your email is not verified yet.', 'stu.codeSent': 'We sent a verification code to your email.',
'stu.codeNotSent': 'The code could not be sent right now — request a new code from here.',
'stu.resend': 'Resend code', 'stu.resent': 'A new code was sent.',
'stu.newPassword': 'New password (at least 8 characters)', 'stu.resetDone': 'Your password was changed. Sign in with the new one.',
'stu.resetAction': 'Change password', 'stu.sendCode': 'Send code',
'stu.profile': 'My details', 'stu.targetCountry': 'Target country', 'stu.targetStage': 'Study level',
'stu.targetBudget': 'Approximate yearly budget in EGP (optional)', 'stu.noTarget': '—',
'stu.save': 'Save my details', 'stu.saved': 'Your details were saved.',
'stu.changePw': 'Change password', 'stu.currentPw': 'Current password',
'stu.pwChanged': 'Your password was changed. Please sign in again.', 'stu.logout': 'Sign out',
'stu.myRequests': 'My requests', 'stu.mySaved': 'My saved items',
'stu.noRequests': 'You have not submitted any request from your account yet. Requests you submit while signed in will appear here.',
'stu.noSaved': 'You have not saved anything to your account yet.',
'stu.savedSch': 'Saved scholarships', 'stu.savedUni': 'Saved universities', 'stu.savedDeadlines': 'My deadlines',
'stu.trackLink': 'Track request', 'stu.synced': 'Your saved items on this device were synced to your account.',
'stu.guestNote': 'You are browsing as a guest — your saved items live on this device only. Sign in to sync them to your account.',
'stu.loginNeeded': 'Please sign in first.', 'stu.welcome': 'Welcome, {name}', 'stu.registered': 'Your account was created.',
'vis.title': 'Platform visits', 'vis.real': 'Real numbers from site visits (bots excluded).',
'vis.total': 'Total visits', 'vis.today': "Today's visits", 'vis.todayUniques': 'Unique visitors today',
'vis.week': 'Visits in the last 7 days', 'vis.topPages': 'Most visited pages',
'vis.display': 'Public display figure on the homepage (a display number, not real traffic): {n}',
'vis.hidden': 'The public counter is hidden (base is zero).', 'vis.noData': 'No visits recorded yet.'
}
};
function t(key, vars) {
  const lang = currentLang();
  let s = (I18N[lang] && I18N[lang][key] !== undefined) ? I18N[lang][key] : (I18N.ar[key] !== undefined ? I18N.ar[key] : key);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v ?? ''));
  return s;
}

/* ================= 1 — الأساسيات: الحالة والأدوات وتحميل البيانات ================= */
const main = document.querySelector('#main');
const parameters = () => new URLSearchParams(location.search);
const money = price => currentLang() === 'en'
  ? new Intl.NumberFormat('en-US').format(price) + ' EGP'
  : new Intl.NumberFormat('ar-EG').format(price) + ' جنيه';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const priceLabel = (price, mode) => mode === 'quote' ? t('common.perQuote') : (mode === 'from' ? t('common.from') + ' ' : '') + (price === 0 ? t('common.free') : money(price));
const field = (name, label, attributes = '') => `<label class="field">${label}<input name="${name}" ${attributes}></label>`;
let currentMember = null;
let currentStudent = null;
let studentPromise = null;
let studentEmailConfigured = false;
async function loadStudent() {
  if (!studentPromise) {
    studentPromise = api('/api/student/me').then(data => {
      currentStudent = data.student; studentEmailConfigured = !!data.emailConfigured; return currentStudent;
    }).catch(() => { currentStudent = null; studentEmailConfigured = false; return null; });
  }
  return studentPromise;
}
function clearStudentCache() { currentStudent = null; studentPromise = null; }
async function syncLocalSaves() {
  // Merge this device's guest saves into the account on sign-in; the server
  // ignores rows that already exist, so re-merging is harmless.
  const items = Object.entries(mySpace()).map(([id, meta]) => ({ kind: 'scholarship', item_id: id, status: meta.status || 'saved', note: meta.note || '', saved_at: meta.savedAt || null }));
  Object.entries(myUnis()).forEach(([photo, meta]) => items.push({ kind: 'university', item_id: photo, status: 'saved', note: '', saved_at: meta.savedAt || null }));
  if (!items.length) return;
  try { await api('/api/student/saved/merge', { items }); } catch { /* offline: the local copies stay */ }
}
let routeVersion = 0;
let servicesData = null;
let servicesPromise = null;
let catalogData = null;
let catalogPromise = null;
const integrations = { payment: false, sms: false, shippingCarrier: false };
const WHATSAPP = '201067389849';

// PythonAnywhere sends Content-Security-Policy: default-src 'self',
// which blocks inline onerror handlers, so image fallback is wired
// from script instead of from an onerror attribute.
document.addEventListener('error', event => {
  const target = event.target;
  if (target && target.tagName === 'IMG' && target.dataset.fb && !target.dataset.fbDone) {
    target.dataset.fbDone = '1';
    target.src = target.dataset.fb;
  }
}, true);

// Preload photos BEFORE the user swipes to them: instead of the browser's
// native lazy loading (which only starts a photo when it is about to
// appear), an IntersectionObserver with a 1000px margin starts each photo
// while it is still a full screen below the fold, so by the time the user
// scrolls to it, it is already there.
const IMG_PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="100%" height="100%" fill="#d5e0d4"/></svg>');
const imgObserver = ('IntersectionObserver' in window) ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const img = entry.target;
    imgObserver.unobserve(img);
    if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
  }
}, { rootMargin: '1000px 0px' }) : null;
function watchImgs(root) {
  (root || document).querySelectorAll('img[data-src]').forEach(img => {
    if (imgObserver) imgObserver.observe(img);
    else if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
  });
}
function preloadImgs(urls) {
  // Fetch the next batch quietly after the current paint, so the next swipe
  // (or "show more") finds the photos already in the browser cache.
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 800));
  idle(() => urls.forEach(url => { const pre = new Image(); pre.src = url; }));
}

async function api(path, body, authenticated = false) {
  // Team auth is a server-set HttpOnly cookie (ub-admin): the browser sends
  // it automatically via credentials below. The `authenticated` flag is kept
  // for call-site compatibility only — no token is stored or sent from JS.
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST', headers, credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || t('common.apiError')), { status: response.status, data });
  return data;
}
function message(target, text, bad = false) {
  target.textContent = text;
  target.classList.toggle('error', bad);
}
function navigate(path) {
  if (path !== location.pathname + location.search) window.history.pushState({}, '', path);
  scrollTo({ top: 0, behavior: 'instant' });
  render();
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin || !routes[url.pathname]) return;
  event.preventDefault();
  navigate(url.pathname + url.search);
});
function loadServices() {
  if (!servicesPromise) servicesPromise = api('/api/services').then(data => { servicesData = data; return data; });
  return servicesPromise;
}
function loadCatalog() {
  if (!catalogPromise) catalogPromise = api('/api/catalog').then(data => { catalogData = data; buildMajorMap(data); return data; });
  return catalogPromise;
}
let newsData = null;
let newsPromise = null;
function loadNews() {
  if (!newsPromise) newsPromise = api('/api/news').then(data => { newsData = data; return data; }).catch(() => ({ items: [] }));
  return newsPromise;
}
let scholarshipsData = null;
let scholarshipsPromise = null;
function loadScholarships() {
  if (!scholarshipsPromise) scholarshipsPromise = api('/api/scholarships').then(data => { scholarshipsData = data; return data; }).catch(() => ({ items: [] }));
  return scholarshipsPromise;
}

/* ================= 2 — مكوّنات مشتركة: أدوات نص وصور وبطاقات وأقسام ================= */
const norm = text => String(text || '').toLowerCase()
  .replace(/[ً-ٰٟ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
const MAJOR_GROUPS = [
  ['الطب', 'طب بشري', 'طب'], ['طب الاسنان', 'الاسنان'], ['الصيدله'], ['التمريض'],
  ['العلاج الطبيعي'], ['الطب البيطري', 'بيطري'], ['الهندسه', 'هندسه'],
  ['علوم الحاسب', 'الحاسبات', 'حاسب', 'كمبيوتر', 'برمجه', 'ذكاء اصطناعي'],
  ['اداره الاعمال', 'اداره اعمال', 'بيزنس', 'تسويق', 'محاسبه', 'تمويل'],
  ['الحقوق', 'قانون'], ['الاعلام', 'صحافه'], ['الزراعه'], ['العلوم'], ['التربيه'],
  ['الاقتصاد', 'علوم سياسيه'], ['الاثار'], ['الفنون', 'تصميم']
];
function matchMajor(program, query) {
  const p = norm(program), q = norm(query);
  if (!q) return true;
  if (p.includes(q) || (q.length >= 4 && q.includes(p))) return true;
  return MAJOR_GROUPS.some(group => group.some(v => q.includes(norm(v))) && group.some(v => p.includes(norm(v))));
}
function uniPhoto(uni) {
  return uni && uni.photo ? `/assets/unis/${encodeURIComponent(uni.photo)}.jpg?v=2` : '/assets/campus.jpg?v=2';
}
function chips(items) {
  return `<div class="chips">${(items || []).map(item => `<span class="chip">${esc(item)}</span>`).join('')}</div>`;
}
function listSection(title, items) {
  if (!items || !items.length) return '';
  return `<div class="detail-block"><h3>${esc(title)}</h3><ul class="clean-list">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul></div>`;
}
function textSection(title, text) {
  return text ? `<div class="detail-block"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>` : '';
}
/* بطاقة صورة موحدة: صورة علوية + محتوى (تُستخدم لبطاقات الدول والجامعات والمنح المحفوظة) */
function photoCard({ img, imgFb, badges, body, extraClass }) {
  return `<article class="card ${extraClass || ''}"><div class="uni-photo"><img src="${IMG_PLACEHOLDER}" data-src="${img}" alt="" decoding="async" data-fb="${imgFb || '/assets/campus.jpg?v=2'}">${badges || ''}</div><div class="copy">${body}</div></article>`;
}
/* مسار تنقل موحد: الرئيسية ← … ← الصفحة الحالية */
function crumb(items) {
  return `<p class="crumbs">${items.map(item => item.href ? `<a href="${item.href}">${esc(item.label)}</a>` : esc(item.label)).join(' ← ')}</p>`;
}
/* رأس صفحة موحد: هيرو صورة مدمج + عنوان + وصف */
function pageHeader({ title, sub, photo }) {
  const bg = photo ? `<div class="page-hero-bg" style="background-image:url('${photo}')"></div>` : '';
  return `<div class="page-hero page-hero--compact">${bg}<div class="page-hero-copy"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>`;
}
/* صف خدمة مرقّم موحد (الرئيسية وصفحة الخدمات — نفس القالب) */
function serviceRow(s, num) {
  return `<div class="service-row"><span class="service-num">${String(num).padStart(2, '0')}</span><div><h3>${esc(serviceName(s))}</h3><p class="muted">${esc(serviceDuration(s))}</p></div><div class="service-side"><strong>${priceLabel(s.price, s.mode)}</strong><a class="button gold" href="/request?service=${encodeURIComponent(s.id)}">${s.mode === 'quote' ? t('svc.quoteCta') : t('svc.reqCta')}</a></div></div>`;
}
function serviceRows(services, count) {
  const list = count ? services.slice(0, count) : services;
  const assistant = `<div class="service-row"><span class="service-num">01</span><div><h3>${esc(t('svc.assistantT'))}</h3><p class="muted">${esc(t('svc.assistantB'))}</p></div><div class="service-side"><strong>${t('common.free')}</strong><a class="button gold" href="/assistant">${t('svc.assistantC')}</a></div></div>`;
  return assistant + list.map((s, i) => serviceRow(s, i + 2)).join('');
}
/* صف موعد قادم موحد (تقترب مواعيدها ومساحتي — نفس القالب) */
function closingRow(r) {
  const urgent = r.days <= 7 ? 'urgent' : r.days <= 30 ? 'soon' : '';
  return `<article class="card closing-row ${urgent}"><div class="closing-date"><b>${daysLabel(r.days)}</b><span>${t('sch.remaining')}</span></div>
  <div class="closing-copy"><span class="badge">${esc(r.badge)}</span><h3>${esc(r.title)}</h3>
  <p class="small muted" data-countdown="${esc(r.deadline || '')}" data-window="${esc(r.window || '')}">${esc(r.sub)}</p>${r.extra || ''}</div>${r.action || ''}</article>`;
}

function newsPhoto(item) {
  return item && item.photo ? `/assets/unis/${encodeURIComponent(item.photo)}.jpg?v=2` : '/assets/campus.jpg?v=2';
}
function newsCard(item, featured) {
  const external = item.link && item.link.startsWith('http');
  const link = `<a class="button ${featured ? 'gold' : 'ghost'}" href="${esc(item.link || '/news')}"${external ? ' target="_blank" rel="noopener"' : ''}>${esc(newsLinkLabel(item) || t('news.readMore'))}</a>`;
  if (featured) return `<article class="card news-featured"><div class="uni-photo"><img src="${IMG_PLACEHOLDER}" data-src="${newsThumb(item)}" alt="" decoding="async" data-fb="/assets/campus.jpg?v=2"></div><div class="copy"><span class="badge gold-badge">${esc(newsTag(item))}</span><h3>${esc(newsTitle(item))}</h3><p class="muted">${esc(newsSummary(item))}</p><p class="small muted">${esc(item.date || '')}</p>${link}</div></article>`;
  return `<article class="card news-row"><div class="news-thumb"><img src="${IMG_PLACEHOLDER}" data-src="${newsThumb(item)}" alt="" decoding="async" data-fb="/assets/campus.jpg?v=2"></div><div class="copy"><span class="badge">${esc(newsTag(item))}</span><h3>${esc(newsTitle(item))}</h3><p class="small muted">${esc(newsSummary(item))}</p><p class="small muted">${esc(item.date || '')}</p>${link}</div></article>`;
}
const NEWS_COUNTRY_ORDER = [['italy', 'إيطاليا'], ['germany', 'ألمانيا'], ['romania', 'رومانيا']];
function newsGroups(items, perGroup) {
  const sorted = [...(items || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const groups = NEWS_COUNTRY_ORDER.map(([code, label]) => ({ label: countryName(code), items: sorted.filter(i => i.country === code) })).filter(g => g.items.length);
  const rest = sorted.filter(i => !NEWS_COUNTRY_ORDER.some(([code]) => i.country === code));
  if (rest.length) groups.push({ label: t('news.rest'), items: rest });
  return perGroup ? groups.map(g => ({ ...g, items: g.items.slice(0, perGroup) })) : groups;
}

/* ================= 3 — الرئيسية ================= */
/* ---------------- home ---------------- */
function home(version) {
  const svgGlobe = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.9 5.7 3.9 9s-1.4 6.4-3.9 9c-2.5-2.6-3.9-5.7-3.9-9S9.5 5.6 12 3z"/></svg>';
  const svgBank = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3L2 8h20L12 3zM4 8v11M9.3 8v11M14.7 8v11M20 8v11M2 21h20"/></svg>';
  const svgShield = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></svg>';
  const svgCap = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 4L2 9l10 5 10-5-10-5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v5"/></svg>';
  const svgHeadset = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2zm16 0h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2z"/></svg>';
  const svgArrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const svgCal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  main.innerHTML = `<div class="view">
  <div class="eb-announce" id="home-announce" hidden><div class="eb-announce-in"><span class="eb-announce-label">${svgCal}${t('home.announceLabel')}</span><a id="home-announce-link" href="/closing-soon"></a></div></div>
  <section class="eb-hero"><div class="eb-hero-panel"><h1>${t('home.heroTitle1')} <span class="gold-text">${t('home.heroTitle2')}</span></h1>
  <span class="eb-hero-underline" aria-hidden="true"></span>
  <p>${t('home.heroSub')}</p>
  <div class="eb-hero-search"><input id="hero-q" placeholder="${esc(t('home.searchPh'))}" aria-label="${esc(t('home.searchPh'))}"><button class="button gold" id="hero-search-btn" type="button">${t('home.searchBtn')}</button></div></div>
  <div class="eb-hero-photo" style="background-image:url('/assets/hero-home.jpg?v=2')"></div></section>
  <div class="eb-stats">
    <div class="card eb-stat"><span class="eb-stat-icon">${svgGlobe}</span><div><b id="hero-stat-c">…</b><span>${t('home.statCountries')}</span></div></div>
    <div class="card eb-stat"><span class="eb-stat-icon">${svgBank}</span><div><b id="hero-stat-u">…</b><span>${t('home.statUnis')}</span></div></div>
    <div class="card eb-stat"><span class="eb-stat-icon">${svgShield}</span><div><b>${t('home.statTrusted')}</b><span>${t('home.statTrustedSub')}</span></div></div>
  </div>
  <p class="center small muted" id="public-visits-line" hidden><span id="public-visits-num"></span> ${t('home.visitors')}</p>
  <section><div class="eb-sec-title"><h2>${t('home.pathTitle')}</h2></div>
  <div class="eb-path">
    <article class="card eb-path-card"><span class="eb-path-icon">${svgBank}</span><h3>${t('home.pathUnis')}</h3><p>${t('home.pathUnisB')}</p><a class="eb-path-go" href="/universities" aria-label="${esc(t('home.pathGo'))}">${svgArrow}</a></article>
    <article class="card eb-path-card"><span class="eb-path-icon">${svgCap}</span><h3>${t('home.pathSch')}</h3><p>${t('home.pathSchB')}</p><a class="eb-path-go" href="/scholarships" aria-label="${esc(t('home.pathGo'))}">${svgArrow}</a></article>
    <article class="card eb-path-card"><span class="eb-path-icon">${svgHeadset}</span><h3>${t('home.pathConsult')}</h3><p>${t('home.pathConsultB')}</p><a class="eb-path-go" href="/request?service=consult" aria-label="${esc(t('home.pathGo'))}">${svgArrow}</a></article>
  </div></section>
  <section><div class="eb-sec-side"><h2>${t('home.featuredTitle')}</h2><p class="muted">${t('home.featuredSub')}</p></div><div id="home-featured-list" class="eb-featured-strip"></div><div class="center"><a class="button gold" href="/universities">${t('home.allUnis')}</a></div></section>
  <section class="home-section"><div class="section-title"><h2>${t('home.newsTitle')}</h2><p class="muted">${t('home.newsSub')}</p></div><div id="home-news-list"><p class="muted">${t('common.loading')}</p></div><div class="center"><a class="button gold" href="/news">${t('home.allNews')}</a></div></section>
  <section class="home-section"><div class="section-title"><h2>${t('home.schTitle')}</h2><p class="muted">${t('home.schSub')}</p></div><div id="home-scholarships-list" class="grid three"><p class="muted">${t('common.loading')}</p></div><div class="center"><a class="button gold" href="/scholarships">${t('home.allSch')}</a> <a class="button ghost" href="/closing-soon">${t('nav.closing')}</a> <a class="button ghost" href="/my-space">${t('nav.myspace')}</a></div></section>
  <section class="home-section"><div class="section-title"><h2>${t('home.offersTitle')}</h2><p class="muted">${t('home.offersSub')}</p></div><div class="grid two">
  <article class="card offer-card offer-gold"><span class="badge gold-badge">${t('home.offerContestBadge')}</span><h3>${t('home.offerContestTitle')}</h3><p class="muted">${t('home.offerContestBody')}</p><a class="button gold" href="/contest">${t('home.offerContestCta')}</a></article>
  <article class="card offer-card"><span class="badge">${t('home.offerConsultBadge')}</span><h3>${t('home.offerConsultTitle')}</h3><p class="muted">${t('home.offerConsultBody')}</p><a class="button" href="/request?service=consult">${t('home.offerConsultCta')}</a></article>
  </div></section>
  <section class="home-section"><div class="section-title"><h2>${t('home.svcTitle')}</h2><p class="muted">${t('home.svcSub')}</p></div><div id="home-services-list" class="service-rows"><p class="muted">${t('common.loading')}</p></div><div class="center"><a class="button gold" href="/services">${t('home.allSvc')}</a> <a class="button ghost" href="/assistant">${t('home.askFree')}</a></div></section>
  <section class="home-section" id="home-how"></section>
  <section class="home-section" id="home-faq"></section></div>`;
  const how = document.querySelector('#home-how');
  if (how) how.innerHTML = howItWorksSection();
  const faq = document.querySelector('#home-faq');
  if (faq) faq.innerHTML = faqSection();
  document.querySelector('#hero-search-btn').addEventListener('click', () => {
    const q = document.querySelector('#hero-q').value.trim();
    navigate('/universities' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });
  document.querySelector('#hero-q').addEventListener('keydown', event => { if (event.key === 'Enter') document.querySelector('#hero-search-btn').click(); });
  // Public visitor counter (display figure from /api/public-visits — a
  // marketing number, not real traffic; hidden when the base is zero).
  api('/api/public-visits').then(d => {
    if (version !== routeVersion || d.visits === null || d.visits === undefined) return;
    const line = document.querySelector('#public-visits-line');
    const num = document.querySelector('#public-visits-num');
    if (line && num) { num.textContent = new Intl.NumberFormat(currentLang() === 'en' ? 'en-US' : 'ar-EG').format(d.visits); line.hidden = false; }
  }).catch(() => {});
  loadCatalog().then(catalog => {
    if (version !== routeVersion) return;
    const countries = catalog.countries || [];
    const totalUnis = countries.reduce((n, c) => n + (c.universities || []).length, 0);
    const sc = document.querySelector('#hero-stat-c');
    if (sc) sc.textContent = countries.length;
    const su = document.querySelector('#hero-stat-u');
    if (su) su.textContent = totalUnis;
    const featured = document.querySelector('#home-featured-list');
    if (featured) {
      const picks = ['oxford', 'imperial', 'toronto', 'sapienza', 'tum'];
      const tiles = [];
      countries.forEach(c => (c.universities || []).forEach(u => { if (picks.includes(u.photo)) tiles.push({ country: c, uni: u }); }));
      tiles.sort((a, b) => picks.indexOf(a.uni.photo) - picks.indexOf(b.uni.photo));
      featured.innerHTML = tiles.map(({ country: c, uni: u }) => { const key = uniKey(c, u); return `<article class="eb-featured-tile"><a href="/universities?country=${encodeURIComponent(c.id)}&university=${encodeURIComponent(uniName(u))}"><div class="uni-photo"><img src="${IMG_PLACEHOLDER}" data-src="${uniThumb(u)}" alt="" decoding="async" data-fb="/assets/campus.jpg?v=2"></div><h3>${esc(uniName(u))}</h3><p>${esc(countryName(c))} · ${esc(uniCity(u))}</p></a><button class="button ghost cmp-tile-btn" type="button" data-uni-compare="${esc(key)}" data-cmp-name="${esc(uniName(u))}">${uniCompareSet.has(key) ? t('uni.compareRemove') : t('uni.compareAdd')}</button></article>`; }).join('');
      watchImgs(main);
    }
  }).catch(() => {});
  loadNews().then(data => {
    if (version !== routeVersion) return;
    const list = document.querySelector('#home-news-list');
    if (!list) return;
    list.innerHTML = newsGroups(data.items || [], 2).map(g => `<h3 class="news-group-title">${esc(g.label)}</h3><div class="news-list">${g.items.map(item => newsCard(item, false)).join('')}</div>`).join('');
    watchImgs(main);
  }).catch(() => {});
  loadScholarships().then(data => {
    if (version !== routeVersion) return;
    const sch = document.querySelector('#home-scholarships-list');
    if (!sch) return;
    sch.innerHTML = (data.items || []).slice(0, 3).map(i => scholarshipCard(i, { compare: false })).join('');
    watchImgs(main);
    tickCountdowns();
    startCountdowns();
  }).catch(() => {});
  Promise.all([loadNews(), loadScholarships()]).then(([n, s]) => {
    if (version !== routeVersion) return;
    const bar = document.querySelector('#home-announce');
    if (!bar) return;
    const near = nearestDeadline(n.items || [], s.items || []);
    if (near) {
      const link = document.querySelector('#home-announce-link');
      link.href = near.link;
      link.textContent = `${near.title} — ${near.days === 0 ? t('home.urgencyToday') : t('home.urgencyDays', { n: near.days })} · ${t('home.allDeadlines')}`;
      bar.hidden = false;
    }
  }).catch(() => {});
  loadServices().then(data => {
    if (version !== routeVersion) return;
    const list = document.querySelector('#home-services-list');
    if (!list) return;
    list.innerHTML = serviceRows(data.services || [], 4);
  }).catch(() => {});
}

function countryCard(c) {
  const first = (c.universities || [])[0];
  return photoCard({
    img: uniThumb(first),
    badges: `<span class="flag-badge">${esc(c.flag || '')}</span>`,
    extraClass: 'destination',
    body: `<h3>${esc(c.flag || '')} ${esc(countryName(c))}</h3>
  <p class="small muted">${t('uni.unisCount', { n: (c.universities || []).length })} · ${c.local ? t('uni.localDest') : t('uni.intlDest')} · ${t('uni.majorsCount', { n: (c.majors || []).length })}</p>
  <div class="actions start"><a class="button ghost" href="/universities?country=${encodeURIComponent(c.id)}">${t('uni.detailsAndUnis')}</a>
  <a href="/assistant?q=${encodeURIComponent(t('uni.askStudy', { name: countryName(c) }))}">${t('common.askAssistant')}</a></div>`
  });
}


/* ================= 4 — الجامعات: القائمة والتفاصيل ================= */
/* ---------------- universities ---------------- */
/* ---------------- universities ---------------- */
const svgLang = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5h9M8.5 3v2c0 4-2.5 7.5-5 9M5 9c1.5 2.5 4 5 7 6M13 21l4-9 4 9M14.8 17h4.4"/></svg>';
const svgCoins = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></svg>';
const svgBars = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 20v-6M11 20V8M17 20v-9M3 20h18"/></svg>';
const svgPin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
function uniCard(country, uni) {
  const compared = uniCompareSet.has(uniKey(country, uni));
  return photoCard({
    img: uniThumb(uni),
    badges: `<span class="flag-badge">${esc(country.flag || '')}</span>`,
    extraClass: 'destination eb-uni-card',
    body: `<h3>${esc(uniName(uni))}</h3>
  <p class="eb-uni-meta">${esc(country.flag || '')} ${esc(countryName(country))} · ${esc(uniCity(uni))} · ${esc(kindName(uni.kind || ''))}</p>
  <div class="eb-uni-rows">
    <div class="eb-uni-row"><span class="k">${svgLang}${t('uni.studyLang')}</span><span class="v">${esc(joinList((uni.studyLanguages || []).map(studyLangName)))}</span></div>
    <div class="eb-uni-row"><span class="k">${svgCoins}${t('uni.tuition')}</span><span class="v">${esc(uniTuition(uni))}</span></div>
    <div class="eb-uni-row"><span class="k">${svgBars}${t('ud.stages')}</span><span class="v">${esc(joinList((uni.stages || []).map(levelName)))}</span></div>
  </div>
  <div class="eb-uni-actions"><button class="button gold" type="button" data-uni-compare="${esc(uniKey(country, uni))}" data-cmp-name="${esc(uniName(uni))}">${compared ? t('uni.compareRemove') : t('uni.compareAdd')}</button>
  <button class="button ghost save-btn${isUniSaved(uni.photo) ? ' saved' : ''}" type="button" data-save-uni="${esc(uni.photo)}">${isUniSaved(uni.photo) ? t('sch.saved') : t('sch.save')}</button>
  <a class="eb-uni-details" href="/universities?country=${encodeURIComponent(country.id)}&university=${encodeURIComponent(uniName(uni))}">${t('common.details')} ←</a></div>`
  });
}
/* مقارنة الجامعات (حد أقصى جامعتين — نفس نمط مقارنة المنح) */
/* اختيارات المقارنة محفوظة في localStorage فتبقى بعد إعادة التحميل والتنقل */
const UB_CMP_UNIS = 'ub-compare-unis-v1';
const UB_CMP_SCH = 'ub-compare-sch-v1';
const UB_CMP_COUNTRIES = 'ub-compare-countries-v1';
const UB_CMP_NAMES = 'ub-compare-names-v1';
function loadCmpSet(key) { try { const v = JSON.parse(localStorage.getItem(key)); return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 2) : []); } catch { return new Set(); } }
function saveCmpSet(key, set) { try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* storage unavailable */ } }
function cmpNames() { try { return JSON.parse(localStorage.getItem(UB_CMP_NAMES)) || {}; } catch { return {}; } }
function cmpSetName(key, name) { if (!name) return; try { const m = cmpNames(); m[key] = name; localStorage.setItem(UB_CMP_NAMES, JSON.stringify(m)); } catch { /* storage unavailable */ } }
const uniCompareSet = loadCmpSet(UB_CMP_UNIS);
const countryCompareSet = loadCmpSet(UB_CMP_COUNTRIES);
function uniKey(country, uni) { return country.id + '::' + (uni.name || ''); }
function uniCompareItems(all) { return [...uniCompareSet].map(key => all.find(({ country: c, uni: u }) => uniKey(c, u) === key)).filter(Boolean); }
/* ---------- نظام المقارنة الموحّد: شريط عائم + نافذة نتيجة ---------- */
function cmpUniName(key) {
  if (catalogData) {
    const [cid, uname] = key.split('::');
    const c = (catalogData.countries || []).find(x => x.id === cid);
    const u = c && (c.universities || []).find(x => x.name === uname);
    if (u) return uniName(u);
  }
  return cmpNames()[key] || key.split('::')[1] || key;
}
function cmpSchName(id) {
  if (scholarshipsData) { const it = (scholarshipsData.items || []).find(x => x.id === id); if (it) return schTitle(it); }
  return cmpNames()[id] || id;
}
function renderCompareFloat() {
  const total = uniCompareSet.size + compareSet.size + countryCompareSet.size;
  let el = document.querySelector('#compare-float');
  if (!total) { if (el) el.remove(); document.body.classList.remove('has-cmp-float'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'compare-float'; document.body.appendChild(el); }
  document.body.classList.add('has-cmp-float');
  const group = (kind, title, entries, pickOne, ready, goLabel) => {
    const chips = entries.map(([key, name]) => `<span class="cmp-chip"><span>${esc(name)}</span><button type="button" data-cmp-remove="${kind}:${esc(key)}" aria-label="${esc(t('cmp.remove'))}">✕</button></span>`).join('');
    return `<div class="cmp-group"><strong>${esc(title)}</strong><span class="cmp-chips">${chips}</span><span class="small muted">${entries.length === 1 ? esc(pickOne) : esc(ready)}</span><button class="button gold cmp-go" type="button" data-cmp-go="${kind}" ${entries.length !== 2 ? 'disabled' : ''}>${esc(goLabel)}</button><button class="button ghost" type="button" data-cmp-clear="${kind}">${esc(t('uni.compareClear'))}</button></div>`;
  };
  el.innerHTML = `<div class="cmp-float card">${[
    uniCompareSet.size ? group('uni', t('cmp.unis'), [...uniCompareSet].map(k => [k, cmpUniName(k)]), t('uni.comparePickOne'), t('uni.compareReady'), t('uni.compareGo')) : '',
    compareSet.size ? group('sch', t('cmp.schs'), [...compareSet].map(k => [k, cmpSchName(k)]), t('sch.comparePickOne'), t('sch.compareReady'), t('sch.compareGo')) : '',
    countryCompareSet.size ? group('country', t('cmp.countries'), [...countryCompareSet].map(k => [k, countryName(k)]), t('cmp.countriesPickOne'), t('cmp.countriesReady'), t('cmp.compareCountries')) : ''
  ].join('')}</div>`;
}
function syncCompareControls() {
  document.querySelectorAll('[data-uni-compare]').forEach(btn => { btn.textContent = uniCompareSet.has(btn.dataset.uniCompare) ? t('uni.compareRemove') : t('uni.compareAdd'); });
  document.querySelectorAll('[data-compare]').forEach(box => { box.checked = compareSet.has(box.dataset.compare); });
  document.querySelectorAll('[data-country-compare]').forEach(btn => { btn.textContent = countryCompareSet.has(btn.dataset.countryCompare) ? t('uni.compareRemove') : t('uni.compareAdd'); });
  renderCompareFloat();
}
function openCompareModal(title, tableHtml) {
  closeCompareModal();
  const overlay = document.createElement('div');
  overlay.id = 'compare-modal';
  overlay.className = 'cmp-modal';
  overlay.innerHTML = `<div class="cmp-modal-backdrop" data-cmp-close></div><div class="cmp-modal-card" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="cmp-modal-head"><h3>${esc(title)}</h3><button class="button ghost cmp-modal-x" type="button" data-cmp-close aria-label="${esc(t('cmp.close'))}">✕</button></div><div class="cmp-modal-body">${tableHtml}</div><div class="actions start"><button class="button ghost" type="button" data-cmp-close>${t('cmp.close')}</button></div></div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('cmp-modal-open');
  overlay.addEventListener('click', event => { if (event.target.closest('[data-cmp-close]')) closeCompareModal(); });
  overlay.querySelectorAll('a[href]').forEach(a => a.addEventListener('click', closeCompareModal));
  const x = overlay.querySelector('.cmp-modal-x'); if (x) x.focus();
}
function closeCompareModal() { const m = document.querySelector('#compare-modal'); if (m) m.remove(); document.body.classList.remove('cmp-modal-open'); }
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeCompareModal(); });
async function showUniCompare() {
  const data = await loadCatalog().catch(() => null);
  if (!data) return;
  const flat = (data.countries || []).flatMap(c => (c.universities || []).map(u => ({ country: c, uni: u })));
  const items = uniCompareItems(flat);
  if (items.length !== 2) { syncCompareControls(); return; }
  openCompareModal(t('uni.compareTitle'), uniCompareTable(items));
}
async function showSchCompare() {
  const data = await loadScholarships().catch(() => ({ items: [] }));
  const items = compareItems(data.items || []);
  if (items.length !== 2) { syncCompareControls(); return; }
  openCompareModal(t('sch.compareTitle'), compareTable(items));
}
async function showCountryCompare() {
  const data = await loadCatalog().catch(() => null);
  if (!data) return;
  const [a, b] = [...countryCompareSet].map(id => (data.countries || []).find(c => c.id === id)).filter(Boolean);
  if (!a || !b) { syncCompareControls(); return; }
  openCompareModal(t('cmp.countriesTitle'), countryCompareTable(a, b));
}
function countryNoLangText(c) {
  if (c.noLangCert) return t('cmp.noLangYes');
  if (c.moiAccepted) return t('cmp.noLangMoi');
  return t('cmp.noLangNo');
}
function prepYearSummary(c) {
  const p = L(c, 'prepYear');
  if (!p) return t('cmp.noPrep');
  if (typeof p === 'string') return p;
  return [L(p, 'name'), L(p, 'duration')].filter(Boolean).join(' — ') || t('cmp.noPrep');
}
function countryTuitionRange(c) {
  const order = ['free', 'low', 'mid', 'high'];
  const labels = { free: t('uni.f.feeFree'), low: t('uni.f.feeLow'), mid: t('uni.f.feeMid'), high: t('uni.f.feeHigh') };
  const buckets = [...new Set((c.universities || []).map(u => tuitionBucket(u)).filter(b => b !== 'unknown'))];
  return joinList(buckets.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(b => labels[b])) || '—';
}
function countryCompareTable(a, b) {
  const rows = c => ([
    [t('cmp.cols.unis'), esc(String((c.universities || []).length))],
    [t('cmp.cols.langs'), esc(joinList([...new Set((c.universities || []).flatMap(u => u.studyLanguages || []))].map(studyLangName)))],
    [t('cmp.cols.langRule'), esc(L(c, 'languageRule') || '—')],
    [t('cmp.cols.noLang'), esc(countryNoLangText(c))],
    [t('cmp.cols.prep'), esc(prepYearSummary(c))],
    [t('cmp.cols.periods'), LArr(c, 'applicationPeriods').map(p => esc(`${levelName(L(p, 'stage'))}: ${L(p, 'window')}`)).join('<br>') || '—'],
    [t('cmp.cols.tuition'), esc(countryTuitionRange(c))],
    [t('cmp.cols.levels'), esc(joinList([...new Set((c.universities || []).flatMap(u => u.stages || []))].map(levelName)))]
  ]);
  const ra = rows(a), rb = rows(b);
  return `<div class="card"><h3>${t('cmp.countriesTitle')}</h3><div class="table-scroll"><table class="price-table compare-table"><thead><tr><th></th><th>${esc((a.flag || '') + ' ' + countryName(a))}</th><th>${esc((b.flag || '') + ' ' + countryName(b))}</th></tr></thead>
  <tbody>${ra.map(([label, x], i) => `<tr><td><strong>${esc(label)}</strong></td><td>${x}</td><td>${rb[i][1]}</td></tr>`).join('')}</tbody></table></div>
  <div class="actions start"><a class="button" href="/universities?country=${encodeURIComponent(a.id)}">${t('cd.title', { name: countryName(a) })}</a><a class="button ghost" href="/universities?country=${encodeURIComponent(b.id)}">${t('cd.title', { name: countryName(b) })}</a></div></div>`;
}
/* أزرار شريط المقارنة العائم + زر مقارنة الدولة */
document.addEventListener('click', event => {
  const go = event.target.closest('[data-cmp-go]');
  if (go) { if (go.disabled) return; if (go.dataset.cmpGo === 'uni') showUniCompare(); else if (go.dataset.cmpGo === 'sch') showSchCompare(); else if (go.dataset.cmpGo === 'country') showCountryCompare(); return; }
  const clear = event.target.closest('[data-cmp-clear]');
  if (clear) {
    if (clear.dataset.cmpClear === 'uni') { uniCompareSet.clear(); saveCmpSet(UB_CMP_UNIS, uniCompareSet); }
    else if (clear.dataset.cmpClear === 'sch') { compareSet.clear(); saveCmpSet(UB_CMP_SCH, compareSet); }
    else { countryCompareSet.clear(); saveCmpSet(UB_CMP_COUNTRIES, countryCompareSet); }
    syncCompareControls(); return;
  }
  const rm = event.target.closest('[data-cmp-remove]');
  if (rm) {
    const [kind, ...rest] = rm.dataset.cmpRemove.split(':');
    const key = rest.join(':');
    if (kind === 'uni') { uniCompareSet.delete(key); saveCmpSet(UB_CMP_UNIS, uniCompareSet); }
    else if (kind === 'sch') { compareSet.delete(key); saveCmpSet(UB_CMP_SCH, compareSet); }
    else { countryCompareSet.delete(key); saveCmpSet(UB_CMP_COUNTRIES, countryCompareSet); }
    syncCompareControls(); return;
  }
  const cbtn = event.target.closest('[data-country-compare]');
  if (cbtn) {
    const key = cbtn.dataset.countryCompare;
    if (countryCompareSet.has(key)) countryCompareSet.delete(key);
    else {
      if (countryCompareSet.size >= 2) { alert(t('cmp.countriesOnly2')); return; }
      countryCompareSet.add(key);
      cmpSetName(key, cbtn.dataset.cmpName);
    }
    saveCmpSet(UB_CMP_COUNTRIES, countryCompareSet);
    syncCompareControls();
  }
});
function uniCompareTable(items) {
  if (items.length !== 2) return '';
  const [a, b] = items;
  const rows = [
    [t('uni.compareCols.country'), `${a.country.flag || ''} ${countryName(a.country)}`, `${b.country.flag || ''} ${countryName(b.country)}`],
    [t('uni.compareCols.city'), uniCity(a.uni), uniCity(b.uni)],
    [t('uni.compareCols.kind'), kindName(a.uni.kind || ''), kindName(b.uni.kind || '')],
    [t('uni.compareCols.lang'), joinList((a.uni.studyLanguages || []).map(studyLangName)), joinList((b.uni.studyLanguages || []).map(studyLangName))],
    [t('uni.compareCols.tuition'), uniTuition(a.uni), uniTuition(b.uni)],
    [t('uni.compareCols.levels'), joinList((a.uni.stages || []).map(levelName)), joinList((b.uni.stages || []).map(levelName))],
    [t('uni.compareCols.appFee'), uniFeeDisplay(a.uni), uniFeeDisplay(b.uni)]
  ];
  return `<div class="card"><h3>${t('uni.compareTitle')}</h3><div class="table-scroll"><table class="price-table compare-table"><thead><tr><th></th><th>${esc(uniName(a.uni))}</th><th>${esc(uniName(b.uni))}</th></tr></thead>
  <tbody>${rows.map(([label, x, y]) => `<tr><td><strong>${esc(label)}</strong></td><td>${esc(x)}</td><td>${esc(y)}</td></tr>`).join('')}</tbody></table></div>
  <div class="actions start"><a class="button" href="/universities?country=${encodeURIComponent(a.country.id)}&university=${encodeURIComponent(uniName(a.uni))}">${t('common.details')}</a><a class="button ghost" href="/universities?country=${encodeURIComponent(b.country.id)}&university=${encodeURIComponent(uniName(b.uni))}">${t('common.details')}</a></div></div>`;
}
document.addEventListener('click', event => {
  const btn = event.target.closest('[data-uni-compare]');
  if (!btn) return;
  const key = btn.dataset.uniCompare;
  if (uniCompareSet.has(key)) uniCompareSet.delete(key);
  else {
    if (uniCompareSet.size >= 2) { alert(t('uni.compareOnly2')); return; }
    uniCompareSet.add(key);
  }
  btn.textContent = uniCompareSet.has(key) ? t('uni.compareRemove') : t('uni.compareAdd');
  saveCmpSet(UB_CMP_UNIS, uniCompareSet);
  cmpSetName(key, btn.dataset.cmpName);
  renderCompareFloat();
});
function universities(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  loadCatalog().then(catalog => {
  if (version !== routeVersion) return;
  const params = parameters();
  const countries = catalog.countries || [];
  const country = countries.find(c => c.id === params.get('country'));
  const uniName = params.get('university');
  if (country && uniName) {
    const uni = (country.universities || []).find(u => u.name === uniName || (u.en && u.en.name === uniName));
    if (uni) return universityDetail(country, uni);
  }
  if (country && !params.get('major') && !params.get('scope') && !params.get('q')) return countryDetail(country, catalog);
  const majors = [...new Set(countries.flatMap(c => [...(c.majors || []), ...(c.universities || []).flatMap(u => u.programs || [])]))].sort();
  const languages = [...new Set(countries.flatMap(c => (c.universities || []).flatMap(u => u.studyLanguages || [])))];
  const stages = ['بكالوريوس', 'ماجستير', 'دكتوراه'];
  const totalUnis = countries.reduce((n, c) => n + (c.universities || []).length, 0);
  const cmpPicked = [...countryCompareSet];
  const selA = cmpPicked[0] || '', selB = cmpPicked[1] || '';
  main.innerHTML = `<section class="view"><div class="eb-list-hero"><h1>${t('uni.title')}</h1><p>${t('uni.sub')}</p></div>
  <div class="card eb-filters"><div class="eb-filters-grid">
    <label class="field">${t('uni.f.q')}<input id="f-q" value="${esc(params.get('q') || '')}" placeholder="${esc(t('uni.f.qPh'))}"></label>
    <label class="field">${t('uni.f.country')}<select id="f-country"><option value="">${t('uni.f.allCountries')}</option>${countries.map(c => `<option value="${esc(c.id)}" ${params.get('country') === c.id ? 'selected' : ''}>${esc(c.flag || '')} ${esc(countryName(c))}</option>`).join('')}</select></label>
    <label class="field">${t('uni.f.major')}<select id="f-major"><option value="">${t('uni.f.allMajors')}</option>${majors.map(m => `<option value="${esc(m)}" ${params.get('major') === m ? 'selected' : ''}>${esc(majorName(m))}</option>`).join('')}</select></label>
    <label class="field">${t('uni.f.lang')}<select id="f-language"><option value="">${t('uni.f.allLang')}</option>${languages.map(l => `<option value="${esc(l)}">${esc(studyLangName(l))}</option>`).join('')}</select></label>
    <label class="field">${t('uni.f.fee')}<select id="f-fee"><option value="">${t('uni.f.allFees')}</option><option value="free">${t('uni.f.feeFree')}</option><option value="low">${t('uni.f.feeLow')}</option><option value="mid">${t('uni.f.feeMid')}</option><option value="high">${t('uni.f.feeHigh')}</option></select></label>
  </div><div class="eb-filters-more"><p class="small muted" style="margin:0 0 8px"><strong>${t('uni.filtersMore')}</strong></p><div class="form-grid">
    <label class="field">${t('uni.f.stage')}<select id="f-stage"><option value="">${t('uni.f.allStages')}</option>${stages.map(s => `<option value="${esc(s)}">${esc(levelName(s))}</option>`).join('')}</select></label>
    <label class="field">${t('uni.f.scope')}<select id="f-scope"><option value="">${t('uni.f.allScopes')}</option><option value="local" ${params.get('scope') === 'local' ? 'selected' : ''}>${t('uni.f.local')}</option><option value="international" ${params.get('scope') === 'international' ? 'selected' : ''}>${t('uni.f.intl')}</option></select></label>
    <label class="field">${t('uni.f.kind')}<select id="f-kind"><option value="">${t('uni.f.allStages')}</option><option value="حكومية">${t('uni.f.public')}</option><option value="خاصة">${t('uni.f.private')}</option></select></label>
  </div><div class="filters check-filters">
    <label><input type="checkbox" id="f-nolang"> ${t('uni.f.nolang')}</label>
    <label><input type="checkbox" id="f-prep"> ${t('uni.f.prep')}</label>
  </div></div><p id="f-count" class="small muted"></p></div>
  <div class="eb-dest"><span class="eb-dest-label">${t('uni.topDest')}</span>${['italy', 'germany', 'turkey', 'belarus'].map(id => { const cc = countries.find(c => c.id === id); const flag = { italy: 'it', germany: 'de', turkey: 'tr', belarus: 'by' }[id]; return cc ? `<button class="eb-dest-chip" type="button" data-dest="${esc(id)}"><img class="eb-flag" src="/assets/flags/${flag}.svg?v=2" alt="" loading="lazy">${svgPin}${esc(countryName(cc))}</button>` : ''; }).join('')}</div>
  <p class="eb-count"><b>${totalUnis}</b> ${t('uni.countBig')}</p>
  <div class="card cmp-countries-card"><h3>${t('cmp.countriesTitle')}</h3><p class="muted">${t('cmp.countriesSub')}</p>
  <div class="form-grid"><label class="field">${t('cmp.countryA')}<select id="cmp-country-a"><option value="">${t('cmp.pickCountry')}</option>${countries.map(c => `<option value="${esc(c.id)}" ${selA === c.id ? 'selected' : ''}>${esc(c.flag || '')} ${esc(countryName(c))}</option>`).join('')}</select></label>
  <label class="field">${t('cmp.countryB')}<select id="cmp-country-b"><option value="">${t('cmp.pickCountry')}</option>${countries.map(c => `<option value="${esc(c.id)}" ${selB === c.id ? 'selected' : ''}>${esc(c.flag || '')} ${esc(countryName(c))}</option>`).join('')}</select></label></div>
  <div class="actions start"><button class="button gold" id="cmp-countries-go" type="button">${t('cmp.compareCountries')}</button></div>
  <p id="cmp-countries-status" class="small muted" style="margin:8px 0 0"></p></div>
  <div id="uni-results" class="grid three"></div>
  <div class="center"><button id="more-unis" class="button ghost">${t('uni.more')}</button></div>
  <div class="section-title world-title"><h2>${t('uni.worldTitle')}</h2><p class="muted">${t('uni.worldSub')}</p></div>
  <div class="grid three">${(catalog.world || []).map(w => `<article class="card"><h3>${esc(worldName(w))}</h3><p class="small muted">${t('uni.worldTags')}</p><a class="button ghost" href="/assistant?q=${encodeURIComponent(t('uni.askStudy', { name: worldName(w) }))}">${t('uni.askAbout', { name: worldName(w) })}</a></article>`).join('')}</div>
  </section>`;
  const flat = countries.flatMap(c => (c.universities || []).map(u => ({ country: c, uni: u })));
  const els = id => document.querySelector(id);
  let shown = 24; // first page only: 60 photos at once is what made the page crawl
  function update() {
    const q = norm(els('#f-q').value);
    const major = els('#f-major').value;
    const results = flat.filter(({ country: c, uni: u }) => {
      if (els('#f-country').value && c.id !== els('#f-country').value) return false;
      if (els('#f-scope').value && (els('#f-scope').value === 'local') !== !!c.local) return false;
      if (els('#f-language').value && !(u.studyLanguages || []).includes(els('#f-language').value)) return false;
      if (els('#f-kind').value && u.kind !== els('#f-kind').value) return false;
      if (els('#f-stage').value && !(u.stages || []).includes(els('#f-stage').value)) return false;
      if (els('#f-fee').value && tuitionBucket(u) !== els('#f-fee').value) return false;
      if (els('#f-nolang').checked && !c.noLangCert && !u.moiAccepted) return false;
      if (els('#f-prep').checked && !c.prepYear) return false;
      if (major && !(u.programs || []).some(p => matchMajor(p, major))) return false;
      if (q && !norm(uniSearchText(c, u)).includes(q)) return false;
      return true;
    });
    els('#f-count').textContent = t('uni.count', { n: results.length, t: flat.length });
    els('#uni-results').innerHTML = results.slice(0, shown).map(({ country: c, uni: u }) => uniCard(c, u)).join('') ||
      `<p class="muted">${t('uni.noResults')}</p>`;
    const more = els('#more-unis');
    if (more) more.style.display = results.length > shown ? '' : 'none';
    watchImgs(main);
    preloadImgs(results.slice(shown, shown + 24).map(({ uni }) => uniThumb(uni)));
    renderCompareFloat();
  }
  ['#f-q', '#f-country', '#f-major', '#f-scope', '#f-language', '#f-kind', '#f-stage', '#f-fee', '#f-nolang', '#f-prep']
    .forEach(id => els(id).addEventListener('input', () => { shown = 24; update(); }));
  main.querySelectorAll('[data-dest]').forEach(btn => btn.addEventListener('click', () => {
    const sel = els('#f-country');
    const next = sel.value === btn.dataset.dest ? '' : btn.dataset.dest;
    sel.value = next;
    main.querySelectorAll('[data-dest]').forEach(b => b.classList.toggle('active', b.dataset.dest === next));
    shown = 24;
    update();
  }));
  els('#more-unis').addEventListener('click', () => { shown += 24; update(); });
  els('#cmp-countries-go').addEventListener('click', () => {
    const a = els('#cmp-country-a').value, b = els('#cmp-country-b').value;
    const status = els('#cmp-countries-status');
    if (!a || !b) { if (status) status.textContent = t('cmp.pickBoth'); return; }
    if (a === b) { if (status) status.textContent = t('cmp.sameCountry'); return; }
    if (status) status.textContent = '';
    countryCompareSet.clear(); countryCompareSet.add(a); countryCompareSet.add(b);
    saveCmpSet(UB_CMP_COUNTRIES, countryCompareSet);
    renderCompareFloat(); syncCompareControls();
    showCountryCompare();
  });
  update();
  }).catch(() => {});
}

function prepYearSection(c) {
  const p = L(c, 'prepYear');
  if (!p) return '';
  if (typeof p === 'string') return textSection(t('cd.prep'), p);
  const lines = [L(p, 'name'), L(p, 'duration'), L(p, 'mandatory'), L(p, 'purpose')].filter(Boolean);
  return lines.length ? `<div class="detail-block"><h3>${esc(t('cd.prep'))}</h3><ul class="clean-list">${lines.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
}
function countryDetail(c, catalog) {
  main.innerHTML = `<section class="view">${crumb([{ label: t('cd.back'), href: '/universities' }, { label: t('cd.title', { name: countryName(c) }) }])}${pageHeader({ title: (c.flag ? c.flag + ' ' : '') + t('cd.title', { name: countryName(c) }), sub: t('cd.meta', { dest: c.local ? t('uni.localDest') : t('uni.intlDest'), n: (c.universities || []).length, date: catalog.dataUpdatedAt || '' }), photo: uniPhoto((c.universities || [])[0]) })}
  <div class="actions start cmp-country-actions"><button class="button gold" type="button" data-country-compare="${esc(c.id)}" data-cmp-name="${esc(countryName(c))}">${countryCompareSet.has(c.id) ? t('uni.compareRemove') : t('uni.compareAdd')}</button><span class="small muted">${t('cmp.countriesHint')}</span></div>
  <div class="grid two">
    ${listSection(t('cd.advantages'), LArr(c, 'advantages'))}
    ${textSection(t('cd.langRule'), L(c, 'languageRule'))}
    ${c.noLangCert ? textSection(t('cd.noLang'), L(c, 'noLangCertNote')) : ''}
    ${prepYearSection(c)}
    ${listSection(t('cd.periods'), LArr(c, 'applicationPeriods').map(p => `${levelName(L(p, 'stage'))}: ${L(p, 'window')}${L(p, 'note') ? ' — ' + L(p, 'note') : ''}`))}
    ${listSection(t('cd.prepDocs'), LArr(c, 'prepDocs'))}
    ${LArr(c, 'stageDocs').map(s => listSection(t('cd.stageDocs', { stage: levelName(L(s, 'stage')) }), LArr(s, 'docs'))).join('')}
    ${listSection(t('cd.visaDocs'), LArr(c, 'visaDocs'))}
    ${textSection(t('cd.auth'), L(c, 'authInfo'))}
    ${textSection(t('cd.equiv', { body: L(c, 'equivalenceBody') || '' }), L(c, 'equivalenceInfo'))}
    ${textSection(t('cd.translation'), L(c, 'translationInfo'))}
    ${c.foreignStudents ? `<div class="detail-block"><h3>${t('cd.foreign')}</h3><p>${esc(L(c.foreignStudents, 'intro') || '')}</p>${listSection(t('cd.foreignReq'), LArr(c.foreignStudents, 'requirements'))}${listSection(t('cd.foreignDocs'), LArr(c.foreignStudents, 'documents'))}</div>` : ''}
    ${textSection(t('cd.notes'), L(c, 'notes'))}
    ${c.sources && c.sources.length ? `<div class="detail-block"><h3>${t('cd.sources')}</h3><ul class="clean-list">${c.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(L(s, 'label'))}</a></li>`).join('')}</ul></div>` : ''}
  </div>
  <div class="section-title world-title"><h2>${t('cd.unisOf', { name: countryName(c) })}</h2></div>
  <div class="grid three">${(c.universities || []).map(u => uniCard(c, u)).join('')}</div></section>`;
  watchImgs(main);
}
/* تبويبات صفحات التفاصيل (مشتركة بين تفاصيل الجامعة والمنحة) */
const svgBank = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3L2 8h20L12 3zM4 8v11M9.3 8v11M14.7 8v11M20 8v11M2 21h20"/></svg>';
const svgCap = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 4L2 9l10 5 10-5-10-5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v5"/></svg>';
const svgDoc = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>';
const svgClock = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
function wireTabs(root) {
  const scope = root || document;
  scope.querySelectorAll('.eb-tab').forEach(tab => tab.addEventListener('click', () => {
    const section = tab.closest('section') || scope;
    section.querySelectorAll('.eb-tab').forEach(b => b.classList.toggle('active', b === tab));
    section.querySelectorAll('.eb-tab-panel').forEach(p => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
  }));
  scope.querySelectorAll('[data-goto-tab]').forEach(btn => btn.addEventListener('click', () => {
    const target = scope.querySelector(`.eb-tab[data-tab="${btn.dataset.gotoTab}"]`);
    if (target) { target.click(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }));
}
function universityDetail(c, uni) {
  const sources = c.sources || [];
  const reqs = uniReqs(uni);
  const progWindows = LArr(uni, 'programWindows');
  const countryWindows = LArr(c, 'applicationPeriods');
  const programs = uniPrograms(uni);
  main.innerHTML = `<section class="view">${crumb([{ label: t('ud.back', { name: countryName(c) }), href: '/universities?country=' + encodeURIComponent(c.id) }, { label: uniName(uni) }])}
  <div class="eb-detail-hero"><div>
    <h1>${esc(uniName(uni))}</h1>
    <p class="eb-detail-sub">${esc(c.flag || '')} ${esc(countryName(c))} · ${esc(uniCity(uni))}</p>
    <div class="eb-chips"><span class="eb-chip">${svgPin}${esc(countryName(c))}</span><span class="eb-chip">${svgPin}${esc(uniCity(uni))}</span><span class="eb-chip">${svgBank}${esc(kindName(uni.kind || ''))}</span></div>
    <div class="eb-mini-info">
      <div><div class="k">${svgLang}${t('ud.langCol')}</div><div class="v">${esc(joinList((uni.studyLanguages || []).map(studyLangName)))}</div></div>
      <div><div class="k">${svgCap}${t('ud.stagesCol')}</div><div class="v">${esc(joinList((uni.stages || []).map(levelName)))}</div></div>
      <div><div class="k">${svgBank}${t('ud.bodyCol')}</div><div class="v">${esc(kindName(uni.kind || ''))}</div></div>
    </div>
    <div class="actions start"><a class="button gold" href="/request?country=${encodeURIComponent(countryName(c))}&university=${encodeURIComponent(uniName(uni))}">${t('ud.apply')}</a>
    <a class="button ghost" href="/assistant?q=${encodeURIComponent(t('ud.askQ', { name: uniName(uni) }))}">${t('ud.ask')}</a>
    <button class="button ghost" type="button" data-uni-compare="${esc(uniKey(c, uni))}" data-cmp-name="${esc(uniName(uni))}">${uniCompareSet.has(uniKey(c, uni)) ? t('uni.compareRemove') : t('uni.compareAdd')}</button></div></div>
    <div class="eb-detail-photo"><img src="${uniPhoto(uni)}" alt="" data-fb="/assets/campus.jpg?v=2"></div></div>
  <div class="eb-info-cards">
    <div class="card eb-info-card"><div class="k">${svgCoins}${t('ud.infoTuition')}</div><div class="v">${esc(uniTuition(uni))}</div></div>
    <div class="card eb-info-card"><div class="k">${svgCoins}${t('ud.infoAppFee')}</div><div class="v">${esc(uniFeeDisplay(uni))}</div></div>
    <div class="card eb-info-card"><div class="k">${svgDoc}${t('ud.infoMoi')}</div><div class="v">${uni.moiAccepted ? t('ud.moiYes') : t('ud.moiNo')}</div></div>
    <div class="card eb-info-card"><div class="k">${svgLang}${t('ud.infoLang')}</div><div class="v">${esc(uniLangText(uni))}</div></div>
  </div>
  <div class="eb-tabs" role="tablist">
    <button class="eb-tab active" type="button" data-tab="overview">${t('ud.tabOverview')}</button>
    <button class="eb-tab" type="button" data-tab="majors">${t('ud.tabMajors')}</button>
    <button class="eb-tab" type="button" data-tab="reqs">${t('ud.tabReqs')}</button>
    <button class="eb-tab" type="button" data-tab="dates">${t('ud.tabDates')}</button>
    <button class="eb-tab" type="button" data-tab="sources">${t('ud.tabSources')}</button>
  </div>
  <div class="eb-tab-panel" data-panel="overview"><div class="grid three">
    <div class="detail-block"><h3>${t('ud.majors')}</h3><p>${esc(programs.slice(0, 8).join(currentLang() === 'en' ? ', ' : '، '))}${programs.length > 8 ? '…' : ''}</p>${chips((uni.stages || []).map(levelName))}</div>
    <div class="detail-block"><h3>${t('ud.requirements')}</h3>${reqs.length ? `<ul class="clean-list">${reqs.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">—</p>'}</div>
    <div class="detail-block"><h3>${t('ud.progWindows')}</h3>${progWindows.length ? `<ul class="clean-list">${progWindows.slice(0, 3).map(w => `<li>${esc(L(w, 'program'))} (${esc(levelName(L(w, 'stage')))}): ${esc(L(w, 'window'))}</li>`).join('')}</ul>` : (countryWindows.length ? `<ul class="clean-list">${countryWindows.slice(0, 3).map(p => `<li>${esc(levelName(L(p, 'stage')))}: ${esc(L(p, 'window'))}</li>`).join('')}</ul>` : '<p class="muted">—</p>')}</div>
    <div class="detail-block"><h3>${t('ud.langRule')}</h3><p>${esc(L(c, 'languageRule') || '')}</p></div>
  </div></div>
  <div class="eb-tab-panel" data-panel="majors" hidden><div class="grid two">
    <div class="detail-block"><h3>${t('ud.majors')}</h3>${chips(programs)}</div>
    <div class="detail-block"><h3>${t('ud.stages')}</h3>${chips((uni.stages || []).map(levelName))}</div>
  </div></div>
  <div class="eb-tab-panel" data-panel="reqs" hidden>${listSection(t('ud.requirements'), reqs)}</div>
  <div class="eb-tab-panel" data-panel="dates" hidden><div class="grid two">
    ${progWindows.length ? listSection(t('ud.progWindows'), progWindows.map(w => `${L(w, 'program')} (${levelName(L(w, 'stage'))}): ${L(w, 'window')}`)) : ''}
    ${listSection(t('ud.countryWindows'), countryWindows.map(p => `${levelName(L(p, 'stage'))}: ${L(p, 'window')}`))}
  </div></div>
  <div class="eb-tab-panel" data-panel="sources" hidden><div class="grid two">
    ${sources.length ? `<div class="detail-block"><h3>${t('cd.sources')}</h3><ul class="clean-list">${sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(L(s, 'label'))}</a></li>`).join('')}</ul></div>` : ''}
    ${textSection(t('cd.auth'), L(c, 'authInfo'))}
    ${textSection(t('cd.equiv', { body: L(c, 'equivalenceBody') || '' }), L(c, 'equivalenceInfo'))}
    ${textSection(t('cd.translation'), L(c, 'translationInfo'))}
  </div></div>
  <div class="eb-bottom-bar"><span class="eb-bottom-note"><span class="info-dot">!</span>${t('ud.sourcesNote')}</span><button class="button" type="button" data-goto-tab="sources">${t('ud.officialSources')}</button></div>
  </section>`;
  wireTabs(main);
}

/* ================= 5 — المنح: الكتالوج والتفاصيل والمواعيد ومساحتي ================= */
/* ---------------- scholarships hub (ScholarshipSpace-inspired) ---------------- */
const COUNTRY_FLAGS = { egypt: '🇪🇬', italy: '🇮🇹', germany: '🇩🇪', turkey: '🇹🇷', russia: '🇷🇺', belarus: '🇧🇾', spain: '🇪🇸', france: '🇫🇷', china: '🇨🇳', malaysia: '🇲🇾', canada: '🇨🇦', uk: '🇬🇧', usa: '🇺🇸', hungary: '🇭🇺', poland: '🇵🇱', romania: '🇷🇴', albania: '🇦🇱', eu: '🇪🇺', netherlands: '🇳🇱' };
const MY_SPACE_KEY = 'ub-my-space-v1';
const compareSet = loadCmpSet(UB_CMP_SCH);
function mySpace() { try { return JSON.parse(localStorage.getItem(MY_SPACE_KEY)) || {}; } catch { return {}; } }
function saveMySpace(state) { try { localStorage.setItem(MY_SPACE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } }
function schPhoto(item) { return item && item.photo ? `/assets/unis/${encodeURIComponent(item.photo)}.jpg?v=2` : '/assets/campus.jpg?v=2'; }
function schFlag(item) { return COUNTRY_FLAGS[item.country] || '🌍'; }
function fundingLabel(item) { return item.funding === 'full' ? t('sch.fundingFull') : t('sch.fundingPartial'); }
function fundingClass(item) { return item.funding === 'full' ? 'gold-badge' : ''; }
function dayMs(dateStr) { const [y, m, d] = dateStr.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
function todayMs() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(); }
function daysUntil(dateStr) { if (!dateStr) return null; return Math.round((dayMs(dateStr) - todayMs()) / 86400000); }
function formatDateAr(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat(currentLang() === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d));
}
function deadlineStatus(item) {
  const days = daysUntil(item.deadline);
  const left = n => currentLang() === 'en' ? `${n} day${n === 1 ? '' : 's'} left` : `باقي ${n} ${n === 1 ? 'يوم' : 'أيام'}`;
  const leftFar = n => currentLang() === 'en' ? `${n} days left` : `باقي ${n} يوم`;
  if (days === null) return { kind: 'seasonal', days: null, label: t('sch.status.seasonal') };
  if (days < 0) return { kind: 'passed', days, label: t('sch.status.closed') };
  if (days === 0) return { kind: 'closing', days, label: t('sch.status.today') };
  if (days <= 7) return { kind: 'closing', days, label: left(days) };
  if (days <= 30) return { kind: 'soon', days, label: leftFar(days) };
  return { kind: 'open', days, label: leftFar(days) };
}
function countdownText(item) {
  const st = deadlineStatus(item);
  if (st.kind === 'seasonal') return esc(schWindow(item) || t('sch.status.seasonalWord'));
  if (st.kind === 'passed') return t('sch.status.passed');
  return t('sch.countdown', { label: st.label, date: formatDateAr(item.deadline) });
}
function tickCountdowns() {
  document.querySelectorAll('[data-countdown]').forEach(el => {
    const fake = { deadline: el.dataset.countdown, window: el.dataset.window || '' };
    el.textContent = countdownText(fake);
  });
}
function startCountdowns() {
  if (window.__ubCountdown) clearInterval(window.__ubCountdown);
  tickCountdowns();
  window.__ubCountdown = setInterval(tickCountdowns, 60000);
}
function schUrl(item) { return `${location.origin}/scholarships?id=${encodeURIComponent(item.id)}`; }
function shareText(item) { return t('sch.shareText', { title: schTitle(item), country: schCountryLabel(item), funding: fundingLabel(item), window: schWindow(item), url: schUrl(item) }); }
function shareLinks(item) {
  const url = schUrl(item);
  const text = shareText(item);
  return {
    wa: `https://wa.me/?text=${encodeURIComponent(text)}`,
    fb: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    tag: `https://wa.me/?text=${encodeURIComponent(t('sch.tagText', { title: schTitle(item), url }))}`
  };
}
function isSaved(id) { return !!mySpace()[id]; }
async function toggleSave(id) {
  const state = mySpace();
  if (state[id]) delete state[id]; else state[id] = { status: 'saved', note: '', savedAt: new Date().toISOString().slice(0, 10) };
  saveMySpace(state);
  document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach(btn => {
    btn.textContent = state[id] ? t('sch.saved') : t('sch.save');
    btn.classList.toggle('saved', !!state[id]);
  });
  // Logged in: the same save lives on the server too (localStorage stays
  // as a fallback cache when the call fails).
  if (await loadStudent()) {
    try {
      if (state[id]) await api('/api/student/saved', { kind: 'scholarship', item_id: id, status: state[id].status || 'saved', note: state[id].note || '' });
      else await api('/api/student/saved/remove', { kind: 'scholarship', item_id: id });
    } catch { /* server sync failed; local copy stays */ }
  }
  return !!state[id];
}
const MY_UNIS_KEY = 'ub-my-unis-v1';
function myUnis() { try { return JSON.parse(localStorage.getItem(MY_UNIS_KEY)) || {}; } catch { return {}; } }
function saveMyUnis(state) { try { localStorage.setItem(MY_UNIS_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } }
function isUniSaved(photo) { return !!myUnis()[photo]; }
async function toggleUniSave(photo) {
  const state = myUnis();
  if (state[photo]) delete state[photo]; else state[photo] = { savedAt: new Date().toISOString().slice(0, 10) };
  saveMyUnis(state);
  document.querySelectorAll(`[data-save-uni="${CSS.escape(photo)}"]`).forEach(btn => {
    btn.textContent = state[photo] ? t('sch.saved') : t('sch.save');
    btn.classList.toggle('saved', !!state[photo]);
  });
  if (await loadStudent()) {
    try {
      if (state[photo]) await api('/api/student/saved', { kind: 'university', item_id: photo });
      else await api('/api/student/saved/remove', { kind: 'university', item_id: photo });
    } catch { /* server sync failed; local copy stays */ }
  }
  return !!state[photo];
}
function scholarshipCard(item, opts = {}) {
  const st = deadlineStatus(item);
  const links = shareLinks(item);
  const saved = isSaved(item.id);
  const statusBadge = st.kind === 'closing' ? `<span class="badge sch-status closing">${esc(st.label)}</span>`
    : st.kind === 'soon' ? `<span class="badge sch-status soon">${esc(st.label)}</span>`
    : st.kind === 'passed' ? `<span class="badge sch-status passed">${esc(st.label)}</span>`
    : st.kind === 'open' ? `<span class="badge sch-status open">${esc(st.label)}</span>`
    : `<span class="badge sch-status seasonal">${esc(st.label)}</span>`;
  const countryLabel = schCountryLabel(item);
  return photoCard({
    img: schThumb(item),
    badges: `<span class="flag-badge">${schFlag(item)}</span>${statusBadge}`,
    extraClass: 'sch-card',
    body: `<span class="badge ${fundingClass(item)}">${esc(fundingLabel(item))} · ${esc(countryLabel)}</span>
  <h3>${esc(schTitle(item))}</h3>
  <p class="small muted">${esc(schSummary(item))}</p>
  <p class="small"><strong>${t('sch.coverage')}</strong> ${esc(schCoverage(item))}</p>
  <p class="small sch-deadline" data-countdown="${esc(item.deadline || '')}" data-window="${esc(schWindow(item))}">${countdownText(item)}</p>
  ${chips((item.levels || []).map(levelName))}
  <div class="actions start sch-actions"><a class="button ghost" href="/scholarships?id=${encodeURIComponent(item.id)}">${t('sch.details')}</a>
  <button class="button ghost save-btn${saved ? ' saved' : ''}" type="button" data-save="${esc(item.id)}">${saved ? t('sch.saved') : t('sch.save')}</button>
  <a class="button ghost" href="${links.wa}" target="_blank" rel="noopener">${t('sch.shareWa')}</a>
  ${opts.compare === false ? '' : `<label class="check-line"><input type="checkbox" data-compare="${esc(item.id)}" data-cmp-name="${esc(schTitle(item))}" ${compareSet.has(item.id) ? 'checked' : ''}> ${t('sch.compare')}</label>`}</div>`
  });
}

document.addEventListener('click', event => {
  const saveBtn = event.target.closest('[data-save]');
  if (saveBtn) { toggleSave(saveBtn.dataset.save); if (location.pathname === '/my-space') render(); }
  const uniBtn = event.target.closest('[data-save-uni]');
  if (uniBtn) { toggleUniSave(uniBtn.dataset.saveUni); if (location.pathname === '/my-space') render(); }
});
document.addEventListener('change', event => {
  const box = event.target.closest('[data-compare]');
  if (!box) return;
  if (box.checked) { if (compareSet.size >= 2) { box.checked = false; alert(t('sch.compareOnly2')); return; } compareSet.add(box.dataset.compare); }
  else compareSet.delete(box.dataset.compare);
  saveCmpSet(UB_CMP_SCH, compareSet);
  cmpSetName(box.dataset.compare, box.dataset.cmpName);
  syncCompareControls();
});
function compareItems(all) { return [...compareSet].map(id => all.find(i => i.id === id)).filter(Boolean); }
function compareTable(items) {
  if (items.length !== 2) return '';
  const [a, b] = items;
  const countryOf = x => schCountryLabel(x);
  const rows = [
    [t('sch.compareCols.funding'), fundingLabel(a), fundingLabel(b)],
    [t('sch.compareCols.country'), `${schFlag(a)} ${countryOf(a)}`, `${schFlag(b)} ${countryOf(b)}`],
    [t('sch.compareCols.level'), joinList((a.levels || []).map(levelName)), joinList((b.levels || []).map(levelName))],
    [t('sch.compareCols.coverage'), schCoverage(a), schCoverage(b)],
    [t('sch.compareCols.deadline'), countdownText(a), countdownText(b)],
    [t('sch.compareCols.status'), deadlineStatus(a).label, deadlineStatus(b).label]
  ];
  return `<div class="card"><h3>${t('sch.compareTitle')}</h3><div class="table-scroll"><table class="price-table compare-table"><thead><tr><th></th><th>${esc(schTitle(a))}</th><th>${esc(schTitle(b))}</th></tr></thead>
  <tbody>${rows.map(([label, x, y]) => `<tr><td><strong>${esc(label)}</strong></td><td>${esc(x)}</td><td>${esc(y)}</td></tr>`).join('')}</tbody></table></div>
  <div class="actions start"><a class="button" href="/scholarships?id=${encodeURIComponent(a.id)}">${t('sch.detailsOf', { title: schTitle(a) })}</a><a class="button ghost" href="/scholarships?id=${encodeURIComponent(b.id)}">${t('sch.detailsOf', { title: schTitle(b) })}</a></div></div>`;
}
function nearestDeadline(newsItems, schItems) {
  const pool = [
    ...(newsItems || []).filter(i => i.deadline).map(i => ({ title: newsTitle(i), deadline: i.deadline, link: '/closing-soon' })),
    ...(schItems || []).filter(i => i.deadline).map(i => ({ title: schTitle(i), deadline: i.deadline, link: '/scholarships?id=' + encodeURIComponent(i.id) }))
  ].map(i => ({ ...i, days: daysUntil(i.deadline) })).filter(i => i.days !== null && i.days >= 0)
    .sort((a, b) => a.days - b.days);
  return pool[0] || null;
}
const GUIDES = [
  { stage: 'ابحث', title: 'خطاب الدافع (Motivation Letter)', body: `<p>خطاب الدافع هو أهم ورقة بعد شهاداتك. اكتبه في صفحة واحدة، وخلّيه محدد وصادق:</p><ul class="clean-list"><li><b>الفقرة الأولى:</b> من أنت، وإيه التخصص اللي عايز تدرسه وليه.</li><li><b>الفقرة الثانية:</b> ليه اخترت الدولة والجامعة دي بالذات — اذكر برنامج أو دكتور أو ميزة محددة.</li><li><b>الفقرة الثالثة:</b> خبراتك وإنجازاتك بالأرقام — مش كلام عام.</li><li><b>الفقرة الأخيرة:</b> خطتك بعد التخرج، وإزاي هتفيد بلدك.</li></ul><p class="small muted">نصيحة: راجع الأخطاء الإملائية، ومتكتبش جمل منسوخة من النت — لجان القبول بتعرفها.</p>`,
    bodyEn: `<p>The motivation letter is the most important document after your certificates. Write it on one page, and keep it specific and honest:</p><ul class="clean-list"><li><b>First paragraph:</b> who you are, and which major you want to study and why.</li><li><b>Second paragraph:</b> why you chose this country and university in particular — mention a specific programme, professor or advantage.</li><li><b>Third paragraph:</b> your experience and achievements with numbers — not general talk.</li><li><b>Last paragraph:</b> your plan after graduation, and how you will benefit your country.</li></ul><p class="small muted">Tip: check spelling mistakes, and don't write sentences copied from the internet — admissions committees recognize them.</p>` },
  { stage: 'جهّز', title: 'خطابات التوصية', body: `<p>اطلب خطاب التوصية من مدرس أو دكتور يعرفك كويس — مش من أشهر واحد:</p><ul class="clean-list"><li>اطلبه قبل الموعد بـ 3–4 أسابيع على الأقل.</li><li>ادّيله سيرتك الذاتية وأهدافك والمنحة اللي بتقدم عليها.</li><li>الخطاب القوي بيذكر أمثلة محددة عن شغلك، مش مدح عام.</li><li>لو المنحة طالبة خطابين، خلّي كل واحد يركز على جانب مختلف.</li></ul>`,
    bodyEn: `<p>Ask for a recommendation letter from a teacher or professor who knows you well — not the most famous one:</p><ul class="clean-list"><li>Ask at least 3–4 weeks before the deadline.</li><li>Give them your CV, your goals, and the scholarship you are applying for.</li><li>A strong letter mentions specific examples of your work, not general praise.</li><li>If the scholarship asks for two letters, let each one focus on a different side.</li></ul>` },
  { stage: 'قدّم', title: 'كيف تتحقق من مصداقية المنحة', body: `<p>قبل ما تدفع أي حاجة أو تبعت أوراقك، تأكد من 4 حاجات:</p><ul class="clean-list"><li>الرابط من موقع رسمي (موقع حكومة أو جامعة أو سفارة) — مش صفحة فيسبوك مجهولة.</li><li>المنحة الحقيقية مش بتطلب فلوس قبل القبول، ومش بتوعد بـ"قبول مضمون".</li><li>قارن التفاصيل مع موقع السفارة أو الجامعة نفسها.</li><li>لو حد طلب منك تحويل فلوس "لحجز مقعد" قبل ما تشوف قبول رسمي — دي علامة خطر.</li></ul>`,
    bodyEn: `<p>Before you pay anything or send documents, check 4 things:</p><ul class="clean-list"><li>The link is from an official website (a government, university or embassy site) — not an unknown Facebook page.</li><li>A real scholarship never asks for money before admission, and never promises "guaranteed admission".</li><li>Compare the details with the embassy's or the university's own website.</li><li>If someone asks you to transfer money to "reserve a seat" before you see an official admission — that is a red flag.</li></ul>` },
  { stage: 'سافر', title: 'تقويم التقديم (مواعيد عادة — راجع الصفحة الرسمية)', body: `<ul class="clean-list"><li><b>يناير:</b> المنحة التركية بتفتح 10 يناير · منحة رومانيا وInvest Your Talent في إيطاليا بيفتحوا عادة في يناير.</li><li><b>فبراير:</b> المنحة التركية بتقفل 20 فبراير · منحة NL في هولندا بتفتح عادة في فبراير.</li><li><b>مارس:</b> منحة رومانيا وInvest Your Talent بيقفلوا عادة في مارس · منح MAEC-AECID الإسبانية بتفتح عادة في مارس.</li><li><b>أبريل:</b> منح الحكومة الإيطالية MAECI بتفتح عادة في أبريل.</li><li><b>مايو:</b> منحة NL بتقفل عادة في مايو حسب الجامعة.</li><li><b>يوليو:</b> منح DSU الإقليمية في إيطاليا بتفتح عادة في يوليو.</li><li><b>أغسطس:</b> منح DAAD الألمانية بتفتح عادة في أغسطس.</li><li><b>أكتوبر:</b> إيراسموس موندوس ومنحة إيفل بيفتحوا عادة في أكتوبر.</li><li><b>نوفمبر:</b> Stipendium Hungaricum والمنحة الروسية بيفتحوا عادة في نوفمبر.</li></ul><p class="small muted">كل المواعيد دي "عادة" — الموعد الدقيق بيتأكد من الصفحة الرسمية لكل منحة قبل التقديم.</p>`,
    bodyEn: `<ul class="clean-list"><li><b>January:</b> Türkiye Scholarships open on 10 January · the Romanian scholarship and Invest Your Talent in Italy usually open in January.</li><li><b>February:</b> Türkiye Scholarships close on 20 February · the NL Scholarship in the Netherlands usually opens in February.</li><li><b>March:</b> the Romanian scholarship and Invest Your Talent usually close in March · MAEC-AECID scholarships in Spain usually open in March.</li><li><b>April:</b> Italian government MAECI scholarships usually open in April.</li><li><b>May:</b> the NL Scholarship closes in May, depending on the university.</li><li><b>July:</b> DSU regional scholarships in Italy usually open in July.</li><li><b>August:</b> DAAD scholarships in Germany usually open in August.</li><li><b>October:</b> Erasmus Mundus and the Eiffel Scholarship usually open in October.</li><li><b>November:</b> Stipendium Hungaricum and the Russian scholarship usually open in November.</li></ul><p class="small muted">All these dates are "usual" — the exact date is confirmed on each scholarship's official page before applying.</p>` }
];
function guidesSection() {
  const STAGE_EN = { 'ابحث': 'Search', 'جهّز': 'Prepare', 'قدّم': 'Apply', 'سافر': 'Travel' };
  const titles = [t('sch.guide1t'), t('sch.guide2t'), t('sch.guide3t'), t('sch.guide4t')];
  return `<section><div class="section-title"><h2>${t('sch.guidesTitle')}</h2><p class="muted">${t('sch.guidesSub')}</p></div>
  <div class="grid two">${GUIDES.map((g, i) => `<details class="card guide-card"><summary><span class="badge gold-badge">${esc(currentLang() === 'en' ? (STAGE_EN[g.stage] || g.stage) : g.stage)}</span><h3>${esc(titles[i] || g.title)}</h3></summary><div class="guide-body">${isEn() ? (g.bodyEn || g.body) : g.body}</div></details>`).join('')}</div></section>`;
}
function howItWorksSection() {
  return `<section><div class="section-title"><h2>${t('home.howTitle')}</h2></div>
  <div class="grid three">
  <article class="card"><span class="service-num">01</span><h3>${t('home.how1t')}</h3><p class="muted">${t('home.how1b')}</p></article>
  <article class="card"><span class="service-num">02</span><h3>${t('home.how2t')}</h3><p class="muted">${t('home.how2b')}</p></article>
  <article class="card"><span class="service-num">03</span><h3>${t('home.how3t')}</h3><p class="muted">${t('home.how3b')}</p></article>
  </div></section>`;
}
function faqSection() {
  const items = [
    { q: t('faq.q1'), a: t('faq.a1') }, { q: t('faq.q2'), a: t('faq.a2') }, { q: t('faq.q3'), a: t('faq.a3') },
    { q: t('faq.q4'), a: t('faq.a4') }, { q: t('faq.q5'), a: t('faq.a5') }
  ];
  return `<section><div class="section-title world-title"><h2>${t('home.faqTitle')}</h2></div>
  <div class="faq">${items.map(f => `<details class="card faq-item"><summary>${esc(f.q)}</summary><p class="muted">${esc(f.a)}</p></details>`).join('')}</div></section>`;
}
function alertsSection() {
  return `<section class="alerts"><div class="section-title"><h2>${t('sch.alertsTitle')}</h2><p class="muted">${t('sch.alertsSub')}</p></div>
  <div class="grid three">
  <article class="card"><h3>${t('sch.alertWa')}</h3><p class="muted">${t('sch.alertWaB')}</p><a class="button" href="https://wa.me/201067389849" target="_blank" rel="noopener">${t('sch.alertWaC')}</a></article>
  <article class="card"><h3>${t('sch.alertNews')}</h3><p class="muted">${t('sch.alertNewsB')}</p><a class="button ghost" href="/closing-soon">${t('sch.alertNewsC')}</a></article>
  </div></section>`;
}
function downloadICS(item) {
  if (!item.deadline) return;
  const dt = item.deadline.replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UniBridge//Scholarship Deadline//AR', 'BEGIN:VEVENT',
    'UID:' + item.id + '@unibridgee', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + dt,
    'SUMMARY:' + t('sch.deadlineICS', { title: schTitle(item) }),
    'DESCRIPTION:' + t('sch.deadlineICSDesc', { title: schTitle(item), url: schUrl(item) }), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = item.id + '-deadline.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

function scholarshipsPage(version) {
  const params = parameters();
  const id = params.get('id');
  const levels = ['بكالوريوس', 'ماجستير', 'دكتوراه'];
  let items = [];
  let quick = '';
  const els = id2 => document.querySelector(id2);
  main.innerHTML = `<section class="view"><div class="page-hero"><div class="page-hero-bg" style="background-image:url('/assets/campus.jpg?v=2')"></div>
  <div class="page-hero-copy"><span class="badge gold-badge">${t('sch.heroBadge')}</span>
  <h1>${t('sch.heroTitle')}</h1>
  <p>${t('sch.heroSub')}</p>
  <div id="sch-urgency"></div>
  <div class="hero-stats"><span><b id="sch-stat-n">…</b> ${t('sch.statSch')}</span><span><b id="sch-stat-f">…</b> ${t('sch.statFull')}</span><span><b id="sch-stat-c">…</b> ${t('sch.statCountries')}</span></div>
  <div class="actions start"><a class="button gold" href="/my-space">${t('sch.mySpaceCta')}</a><a class="button ghost light" href="/closing-soon">${t('nav.closing')}</a></div></div></div>
  <div class="card filter-bar sch-filters"><div class="form-grid">
    <label class="field">${t('sch.f.search')}<input id="s-q" placeholder="${esc(t('sch.searchPh'))}"></label>
    <label class="field">${t('sch.f.country')}<select id="s-country"><option value="">${t('sch.f.allCountries')}</option></select></label>
    <label class="field">${t('sch.f.level')}<select id="s-level"><option value="">${t('sch.f.allLevels')}</option>${levels.map(l => `<option value="${esc(l)}">${esc(levelName(l))}</option>`).join('')}</select></label>
    <label class="field">${t('sch.f.funding')}<select id="s-funding"><option value="">${t('sch.f.allFunding')}</option><option value="full">${t('sch.f.full')}</option><option value="partial">${t('sch.f.partial')}</option></select></label>
    <label class="field">${t('sch.f.deadline')}<select id="s-deadline"><option value="">${t('sch.f.allDeadlines')}</option><option value="7">${t('sch.f.d7')}</option><option value="30">${t('sch.f.d30')}</option><option value="open">${t('sch.f.open')}</option></select></label>
    <label class="field">${t('sch.f.sort')}<select id="s-sort"><option value="deadline">${t('sch.f.sortDeadline')}</option><option value="latest">${t('sch.f.sortLatest')}</option><option value="name">${t('sch.f.sortName')}</option></select></label>
  </div><div class="filters quick-filters">
    <button class="chip-btn active" type="button" data-quick="">${t('sch.q.all')}</button>
    <button class="chip-btn" type="button" data-quick="full">${t('sch.q.full')}</button>
    <button class="chip-btn" type="button" data-quick="d7">${t('sch.q.d7')}</button>
    <button class="chip-btn" type="button" data-quick="d30">${t('sch.q.d30')}</button>
    <button class="chip-btn" type="button" data-quick="noielts">${t('sch.q.noielts')}</button>
  </div><p id="s-count" class="small muted">${t('common.loading')}</p></div>
  <div id="sch-results" class="grid three"></div>
  <div class="center"><a class="button gold" href="/my-space">${t('nav.myspace')}</a> <a class="button ghost" href="/closing-soon">${t('nav.closing')}</a></div>
  ${howItWorksSection()}${faqSection()}
  ${guidesSection()}
  ${alertsSection()}
  </section>`;
  function filtered() {
    const q = norm(els('#s-q').value.trim());
    const c = els('#s-country').value;
    const lvl = els('#s-level').value;
    const fund = els('#s-funding').value;
    const dl = els('#s-deadline').value;
    const sort = els('#s-sort').value;
    let list = items.filter(i => {
      if (q && !norm(schSearchText(i)).includes(q)) return false;
      if (c && i.country !== c) return false;
      if (lvl && !(i.levels || []).includes(lvl)) return false;
      if (fund && i.funding !== fund) return false;
      if (dl === '7' && !(daysUntil(i.deadline) !== null && daysUntil(i.deadline) >= 0 && daysUntil(i.deadline) <= 7)) return false;
      if (dl === '30' && !(daysUntil(i.deadline) !== null && daysUntil(i.deadline) >= 0 && daysUntil(i.deadline) <= 30)) return false;
      if (dl === 'open' && !(daysUntil(i.opens) !== null && daysUntil(i.opens) >= 0 && daysUntil(i.opens) <= 60)) return false;
      if (quick === 'full' && i.funding !== 'full') return false;
      if (quick === 'd7' && !(daysUntil(i.deadline) !== null && daysUntil(i.deadline) >= 0 && daysUntil(i.deadline) <= 7)) return false;
      if (quick === 'd30' && !(daysUntil(i.deadline) !== null && daysUntil(i.deadline) >= 0 && daysUntil(i.deadline) <= 30)) return false;
      if (quick === 'noielts' && !i.noIelts) return false;
      return true;
    });
    if (sort === 'deadline') list.sort((a, b) => (daysUntil(a.deadline) ?? 9999) - (daysUntil(b.deadline) ?? 9999));
    else if (sort === 'latest') list.sort((a, b) => (daysUntil(b.opens) ?? -9999) - (daysUntil(a.opens) ?? -9999));
    else if (sort === 'name') list.sort((a, b) => schTitle(a).localeCompare(schTitle(b), isEn() ? 'en' : 'ar'));
    return list;
  }
  function update() {
    const list = filtered();
    const countEl = els('#s-count');
    if (countEl) countEl.textContent = t('sch.count', { n: list.length, t: items.length });
    const box = els('#sch-results');
    if (!box) return;
    box.innerHTML = list.length ? list.map(i => scholarshipCard(i)).join('') : `<p class="muted">${t('sch.noResults')}</p>`;
    watchImgs(main);
    renderCompareFloat();
    startCountdowns();
  }
  ['#s-q', '#s-country', '#s-level', '#s-funding', '#s-deadline', '#s-sort'].forEach(sel => els(sel).addEventListener('input', update));
  main.querySelectorAll('[data-quick]').forEach(btn => btn.addEventListener('click', () => {
    quick = btn.dataset.quick;
    main.querySelectorAll('[data-quick]').forEach(b => b.classList.toggle('active', b === btn));
    update();
  }));
  loadScholarships().then(data => {
    if (version !== routeVersion) return;
    items = data.items || [];
    if (id) {
      const item = items.find(i => i.id === id);
      if (item) return scholarshipDetail(item, items, data.updatedAt, version);
    }
    const fullCount = items.filter(i => i.funding === 'full').length;
    const countries = [...new Set(items.map(i => i.country))];
    const sn = els('#sch-stat-n'); if (sn) sn.textContent = items.length;
    const sf = els('#sch-stat-f'); if (sf) sf.textContent = fullCount;
    const sc = els('#sch-stat-c'); if (sc) sc.textContent = countries.length;
    const csel = els('#s-country');
    if (csel) csel.innerHTML = `<option value="">${t('sch.f.allCountries')}</option>` + countries.map(c => `<option value="${esc(c)}">${esc(countryName(c))}</option>`).join('');
    update();
    startCountdowns();
    watchImgs(main);
  }).catch(() => {});
  loadNews().then(news => {
    if (version !== routeVersion) return;
    const near = nearestDeadline(news.items || [], items);
    const box = document.querySelector('#sch-urgency');
    if (box && near) box.innerHTML = `<a class="urgency-badge" href="/closing-soon">⏳ ${esc(near.title)} — ${near.days === 0 ? t('home.urgencyToday') : t('home.urgencyDays', { n: near.days })} · ${t('home.allDeadlines')}</a>`;
  }).catch(() => {});
}

function scholarshipDetail(item, all, updatedAt, version) {
  const links = shareLinks(item);
  const similar = all.filter(i => i.id !== item.id && (i.country === item.country || i.funding === item.funding)).slice(0, 3);
  const benefits = schCoverage(item).split('+').map(s => s.trim()).filter(Boolean);
  const steps = [t('sch.detail.step1'), t('sch.detail.step2'), t('sch.detail.step3'), t('sch.detail.step4')];
  const qa = [
    { q: t('sch.detail.qaFunding'), a: schCoverage(item) || t('sch.detail.qaFundingA') },
    { q: t('sch.detail.qaWhen'), a: schWindow(item) ? t('sch.detail.qaWhenA1', { window: schWindow(item) }) + (item.deadline ? t('sch.detail.qaWhenA2', { date: formatDateAr(item.deadline), countdown: countdownText(item) }) : t('sch.detail.qaWhenA3')) : t('sch.detail.qaWhenB') },
    { q: t('sch.detail.qaLevels'), a: t('sch.detail.qaLevelsA', { levels: joinList((item.levels || []).map(levelName)) }) },
    { q: t('sch.detail.qaHow'), a: t('sch.detail.qaHowA') }
  ];
  main.innerHTML = `<section class="view">${crumb([{ label: t('sch.detail.back'), href: '/scholarships' }, { label: schTitle(item) }])}
  <div class="eb-detail-hero"><div>
    <div class="eb-chips"><span class="eb-chip">${svgCap}${esc(joinList((item.levels || []).map(levelName)))}</span><span class="eb-chip">${esc(fundingLabel(item))}</span></div>
    <h1>${esc(schTitle(item))}</h1>
    <p class="eb-detail-sub">${esc(schSummary(item))}</p>
    <div class="actions start"><button class="button gold save-btn${isSaved(item.id) ? ' saved' : ''}" type="button" data-save="${esc(item.id)}">${isSaved(item.id) ? t('sch.saved') : t('sch.save')}</button>
    <a class="button ghost" href="/assistant?q=${encodeURIComponent(t('sch.detail.askQ', { title: schTitle(item) }))}">${t('common.askAssistant')}</a></div></div>
    <div class="eb-detail-photo"><img src="${schPhoto(item)}" alt="" data-fb="/assets/campus.jpg?v=2"></div></div>
  <div class="eb-info-cards">
    <div class="card eb-info-card"><div class="k">${svgCoins}${t('sch.detail.infoCoverage')}</div><div class="v">${esc(schCoverage(item))}</div></div>
    <div class="card eb-info-card"><div class="k">${svgCap}${t('sch.detail.infoLevel')}</div><div class="v">${esc(joinList((item.levels || []).map(levelName)))}</div></div>
    <div class="card eb-info-card"><div class="k">${svgPin}${t('sch.detail.infoRegion')}</div><div class="v">${schFlag(item)} ${esc(schCountryLabel(item))}</div></div>
    <div class="card eb-info-card"><div class="k">${svgClock}${t('sch.detail.infoDeadline')}</div><div class="v" data-countdown="${esc(item.deadline || '')}" data-window="${esc(schWindow(item))}">${countdownText(item)}</div></div>
  </div>
  <div class="eb-detail-grid"><div>
    <div class="eb-tabs" role="tablist">
      <button class="eb-tab active" type="button" data-tab="overview">${t('sch.detail.tabOverview')}</button>
      <button class="eb-tab" type="button" data-tab="elig">${t('sch.detail.tabElig')}</button>
      <button class="eb-tab" type="button" data-tab="steps">${t('sch.detail.tabSteps')}</button>
      <button class="eb-tab" type="button" data-tab="dates">${t('sch.detail.tabDates')}</button>
    </div>
    <div class="eb-tab-panel" data-panel="overview"><div class="grid three">
      <div class="detail-block"><h3>${t('sch.detail.coverageCard')}</h3><ul class="clean-list">${benefits.map(b => `<li>${esc(b)}</li>`).join('')}</ul></div>
      <div class="detail-block"><h3>${t('sch.detail.eligibility')}</h3><ul class="clean-list">${(item.levels || []).map(l => `<li>${t('sch.detail.eligFor', { level: levelName(l) })}</li>`).join('')}</ul><p class="muted small">${t('sch.detail.eligNote')}</p></div>
      <div class="detail-block"><h3>${t('sch.detail.steps')}</h3><ol class="clean-list">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
    </div></div>
    <div class="eb-tab-panel" data-panel="elig" hidden><div class="detail-block"><h3>${t('sch.detail.eligibility')}</h3>
      <ul class="clean-list">${(item.levels || []).map(l => `<li>${t('sch.detail.eligFor', { level: levelName(l) })}</li>`).join('')}</ul>
      <p class="muted">${t('sch.detail.eligNote')}</p></div></div>
    <div class="eb-tab-panel" data-panel="steps" hidden>${listSection(t('sch.detail.steps'), steps)}</div>
    <div class="eb-tab-panel" data-panel="dates" hidden><div class="detail-block"><h3>${t('sch.detail.deadline')}</h3>
      <p data-countdown="${esc(item.deadline || '')}" data-window="${esc(schWindow(item))}">${countdownText(item)}</p>
      <p class="muted">${t('sch.detail.verifiedAt')}: ${esc(updatedAt || '')}</p>
      <div class="actions start"><a class="button gold" href="${esc(item.link)}" target="_blank" rel="noopener">${t('sch.detail.applyOfficial')}</a></div></div></div>
    <div class="eb-bottom-bar"><span class="eb-bottom-note"><span class="info-dot">!</span>${t('sch.detail.verifyNote')}</span><a class="button" href="${esc(item.link)}" target="_blank" rel="noopener">${t('sch.detail.officialSite')}</a></div>
    <div class="grid two" style="margin-top:20px">
      <div class="detail-block"><h3>${t('sch.detail.share')}</h3><p class="muted">${t('sch.detail.shareSub')}</p>
      <div class="actions start"><a class="button" href="${links.wa}" target="_blank" rel="noopener">${isEn() ? 'WhatsApp' : 'واتساب'}</a>
      <a class="button ghost" href="${links.fb}" target="_blank" rel="noopener">${isEn() ? 'Facebook' : 'فيسبوك'}</a>
      <a class="button gold" href="${links.tag}" target="_blank" rel="noopener">${t('sch.detail.tag')}</a></div>
      <p class="small muted">${t('sch.detail.tagNote')}</p></div>
      <div class="detail-block"><h3>${t('sch.detail.saveCompare')}</h3><p class="muted">${t('sch.detail.saveCompareSub')}</p>
      <div class="actions start"><label class="check-line"><input type="checkbox" data-compare="${esc(item.id)}" data-cmp-name="${esc(schTitle(item))}" ${compareSet.has(item.id) ? 'checked' : ''}> ${t('sch.detail.compareThis')}</label>
      <a class="button ghost" href="/scholarships">${t('sch.detail.compareFromPage')}</a></div></div>
    </div>
    <div class="section-title world-title"><h2>${t('sch.detail.qaTitle')}</h2><p class="muted">${t('sch.detail.qaSub')}</p></div>
    <div class="faq">${qa.map(x => `<details class="faq-item"><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}
    <div class="card"><h3>${t('sch.detail.moreQ')}</h3><p class="muted">${t('sch.detail.moreQB')}</p>
    <a class="button" href="/assistant?q=${encodeURIComponent(t('sch.detail.askQ', { title: schTitle(item) }))}">${t('sch.detail.askAbout')}</a></div></div>
    ${similar.length ? `<div class="section-title world-title"><h2>${t('sch.detail.similar')}</h2></div><div class="grid three">${similar.map(i => scholarshipCard(i, { compare: false })).join('')}</div>` : ''}
  </div>
  <aside class="eb-side"><div class="eb-side-avatar" role="img" aria-label="${esc(t('asst.avatarAlt'))}"></div><h3>${t('sch.detail.helpTitle')}</h3><p>${t('sch.detail.helpBody')}</p><a class="button gold" href="/assistant?q=${encodeURIComponent(t('sch.detail.askQ', { title: schTitle(item) }))}">${t('sch.detail.helpOpen')}</a></aside>
  </div></section>`;
  wireTabs(main);
  watchImgs(main);
  startCountdowns();
}

function closingSoonPage(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  Promise.all([loadNews(), loadScholarships()]).then(([news, sch]) => {
  if (version !== routeVersion) return;
  const schRows = (sch.items || []).filter(i => i.deadline).map(i => ({ title: schTitle(i), deadline: i.deadline, label: t('sch.rowDeadline'), kind: t('sch.rowKindSch') + ' · ' + schCountryLabel(i), link: '/scholarships?id=' + encodeURIComponent(i.id), external: false, photo: i.photo }));
  const newsRows = (news.items || []).filter(i => i.deadline).map(i => ({ title: newsTitle(i), deadline: i.deadline, label: newsDeadlineLabel(i) || t('sch.rowDeadline'), kind: newsTag(i) || t('sch.rowKindNews'), link: i.link || '/news', external: (i.link || '').startsWith('http'), photo: i.photo }))
    .filter(n => !schRows.some(s => s.deadline === n.deadline && n.title.includes(s.title)));
  const rows = [...newsRows, ...schRows].map(r => ({ ...r, days: daysUntil(r.deadline) })).filter(r => r.days !== null && r.days >= 0)
    .sort((a, b) => a.days - b.days || a.deadline.localeCompare(b.deadline));
  const seasonal = (sch.items || []).filter(i => !i.deadline);
  main.innerHTML = `<section class="view">${pageHeader({ title: t('sch.closingTitle'), sub: t('sch.closingSub'), photo: rows[0] ? schPhoto(rows[0]) : '/assets/campus.jpg?v=2' })}
  ${rows.length ? `<div class="closing-list">${rows.map(r => closingRow({
    days: r.days, badge: r.kind, title: r.title, deadline: r.deadline, window: '',
    sub: `${r.label} · ${formatDateAr(r.deadline)}`,
    action: `<a class="button ${r.days <= 7 ? 'gold' : 'ghost'}" href="${esc(r.link)}"${r.external ? ' target="_blank" rel="noopener"' : ''}>${t('common.details')}</a>`
  })).join('')}</div>` : `<p class="muted">${t('sch.closingEmpty')}</p>`}
  <div class="section-title world-title"><h2>${t('sch.seasonalTitle')}</h2><p class="muted">${t('sch.seasonalSub')}</p></div>
  <div class="grid three">${seasonal.map(i => scholarshipCard(i, { compare: false })).join('')}</div>
  </section>`;
  watchImgs(main);
  startCountdowns();
  }).catch(() => {});
}
function mySpacePage(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  loadScholarships().then(data => {
  if (version !== routeVersion) return;
  const items = data.items || [];
  const state = mySpace();
  const saved = Object.keys(state).map(id => ({ item: items.find(i => i.id === id), meta: state[id] })).filter(x => x.item);
  const withDeadlines = saved.filter(x => x.item.deadline && daysUntil(x.item.deadline) !== null && daysUntil(x.item.deadline) >= 0)
    .sort((a, b) => daysUntil(a.item.deadline) - daysUntil(b.item.deadline));
  const urgent = withDeadlines.filter(x => daysUntil(x.item.deadline) <= 7);
  main.innerHTML = `<section class="view">${pageHeader({ title: t('sch.myTitle'), sub: t('sch.mySub'), photo: saved[0] ? schPhoto(saved[0].item) : '/assets/campus.jpg?v=2' })}
  <div id="myspace-sync-banner"></div>
  ${urgent.length ? `<div class="notice">${t('sch.urgent', { items: joinList(urgent.map(x => { const d = daysUntil(x.item.deadline); return t('sch.urgentItem', { title: esc(schTitle(x.item)), days: d, word: d === 1 ? (currentLang() === 'en' ? 'day' : 'يوم') : (currentLang() === 'en' ? 'days' : 'أيام') }); })) })}</div>` : ''}
  <div class="section-title"><h2>${t('sch.myDeadlines')}</h2><p class="muted">${t('sch.myDeadlinesSub')}</p></div>
  ${withDeadlines.length ? `<div class="closing-list">${withDeadlines.map(x => closingRow({
    days: daysUntil(x.item.deadline),
    badge: `${schCountryLabel(x.item)} · ${fundingLabel(x.item)}`,
    title: schTitle(x.item), deadline: x.item.deadline, window: '',
    sub: t('sch.myLastDate', { date: formatDateAr(x.item.deadline) }),
    extra: `<p class="small">${t('sch.myReqStatus')} <strong>${esc({ saved: t('sch.myStatus.saved'), applying: t('sch.myStatus.applying'), submitted: t('sch.myStatus.submitted') }[x.meta.status] || t('sch.myStatus.saved'))}</strong></p>`,
    action: `<button class="button ghost" type="button" data-ics="${esc(x.item.id)}">${t('sch.myAddICS')}</button>`
  })).join('')}</div>`
    : `<p class="muted">${t('sch.myNoDeadlines')}</p>`}
  <div class="section-title world-title"><h2>${t('sch.mySaved', { n: saved.length })}</h2></div>
  ${saved.length ? `<div class="grid three">${saved.map(x => photoCard({
    img: schThumb(x.item),
    badges: `<span class="flag-badge">${schFlag(x.item)}</span>`,
    extraClass: 'sch-card',
    body: `<span class="badge ${fundingClass(x.item)}">${esc(fundingLabel(x.item))} · ${esc(schCountryLabel(x.item))}</span>
    <h3>${esc(schTitle(x.item))}</h3>
    <p class="small"><strong>${t('sch.coverage')}</strong> ${esc(schCoverage(x.item))}</p>
    <p class="small sch-deadline" data-countdown="${esc(x.item.deadline || '')}" data-window="${esc(schWindow(x.item))}">${countdownText(x.item)}</p>
    <label class="field">${t('sch.myReqStatus')}<select data-status="${esc(x.item.id)}">
      <option value="saved" ${x.meta.status === 'saved' ? 'selected' : ''}>${t('sch.myStatus.saved')}</option>
      <option value="applying" ${x.meta.status === 'applying' ? 'selected' : ''}>${t('sch.myStatus.applying')}</option>
      <option value="submitted" ${x.meta.status === 'submitted' ? 'selected' : ''}>${t('sch.myStatus.submitted')}</option>
    </select></label>
    <label class="field">${t('sch.myNote')}<textarea data-note="${esc(x.item.id)}" maxlength="500" placeholder="${esc(t('sch.myNotePh'))}">${esc(x.meta.note || '')}</textarea></label>
    <div class="actions start"><a class="button ghost" href="/scholarships?id=${encodeURIComponent(x.item.id)}">${t('sch.details')}</a>
    <button class="button ghost danger" type="button" data-remove="${esc(x.item.id)}">${t('sch.myRemove')}</button></div>`
  })).join('')}</div>`
    : `<div class="card"><p>${t('sch.myEmpty')}</p></div>`}
  </section>`;
  main.querySelectorAll('[data-status]').forEach(sel => sel.addEventListener('change', async () => {
    const s = mySpace();
    if (s[sel.dataset.status]) { s[sel.dataset.status].status = sel.value; saveMySpace(s); }
    if (await loadStudent()) { try { await api('/api/student/saved', { kind: 'scholarship', item_id: sel.dataset.status, status: sel.value, note: s[sel.dataset.status]?.note || '' }); } catch {} }
  }));
  main.querySelectorAll('[data-note]').forEach(area => area.addEventListener('change', async () => {
    const s = mySpace();
    if (s[area.dataset.note]) { s[area.dataset.note].note = area.value; saveMySpace(s); }
    if (await loadStudent()) { try { await api('/api/student/saved', { kind: 'scholarship', item_id: area.dataset.note, status: s[area.dataset.note]?.status || 'saved', note: area.value }); } catch {} }
  }));
  main.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', async () => {
    const s = mySpace();
    delete s[btn.dataset.remove];
    saveMySpace(s);
    if (await loadStudent()) { try { await api('/api/student/saved/remove', { kind: 'scholarship', item_id: btn.dataset.remove }); } catch {} }
    render();
  }));
  loadStudent().then(stu => {
    const banner = document.querySelector('#myspace-sync-banner');
    if (!banner) return;
    banner.innerHTML = stu
      ? `<p class="small muted">${t('stu.synced')} <a href="/account/saved">${t('stu.mySaved')}</a></p>`
      : `<p class="small muted">${t('stu.guestNote')} <a href="/account">${t('stu.login')}</a></p>`;
  });
  main.querySelectorAll('[data-ics]').forEach(btn => btn.addEventListener('click', () => {
    const item = items.find(i => i.id === btn.dataset.ics);
    if (item) downloadICS(item);
  }));
  watchImgs(main);
  startCountdowns();
  }).catch(() => {});
}


/* ================= 6 — الموجز ================= */
function newsPage(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  loadNews().then(data => {
  if (version !== routeVersion) return;
  const items = [...(data.items || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const [first, ...rest] = items;
  const groups = newsGroups(rest);
  main.innerHTML = `<section class="view">${pageHeader({ title: t('news.title'), sub: t('news.sub'), photo: first ? newsPhoto(first) : '/assets/campus.jpg?v=2' })}
  ${first ? newsCard(first, true) : `<p class="muted">${t('news.empty')}</p>`}
  ${groups.map(g => `<h2 class="news-group-title">${esc(g.label)}</h2><div class="news-list">${g.items.map(item => newsCard(item, false)).join('')}</div>`).join('')}</section>`;
  watchImgs(main);
  }).catch(() => {});
}

/* ================= 7 — الخدمات والأسعار ================= */
/* ---------------- services ---------------- */
function services(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  Promise.all([loadServices(), loadCatalog()]).then(([data, catalog]) => {
  if (version !== routeVersion) return;
  main.innerHTML = `<section class="view">${pageHeader({ title: t('svc.title'), sub: t('svc.sub'), photo: '/assets/campus.jpg?v=2' })}
  <div class="service-rows">${serviceRows(data.services)}</div>
  <div class="section-title world-title"><h2>${t('svc.trTitle')}</h2></div>
  <div class="card"><table class="price-table"><thead><tr><th>${t('svc.trLang')}</th><th>${t('svc.trPrice')}</th></tr></thead>
  <tbody>${data.translationPrices.map(l => `<tr><td>${esc(transLangName(l))}</td><td>${money(l.price_per_page)}</td></tr>`).join('')}</tbody></table>
  <p class="small muted">${t('svc.shipNote', { price: money(150) })}</p></div>
  <div class="section-title world-title"><h2>${t('svc.authTitle')}</h2></div>
  <div class="grid three">${(catalog.authCountries || []).map(a => `<article class="card"><h3>${esc(L(a, 'name'))}</h3><p class="small muted">${esc(L(a, 'note'))}</p></article>`).join('')}</div>
  <div class="section-title world-title"><h2>${t('svc.consTitle')}</h2></div>
  <div class="grid three">${(catalog.consulateServices || []).map(a => `<article class="card"><h3>${esc(L(a, 'name'))}</h3><p class="small muted">${esc(L(a, 'provider') || '')}</p><p class="small">${esc(L(a, 'note'))}</p><a class="button ghost" href="/request?service=consulate-booking">${t('svc.consCta')}</a></article>`).join('')}</div>
  </section>`;
  }).catch(() => {});
}


/* ================= 8 — المساعد الشخصي ================= */
/* ---------------- assistant ---------------- */
const chatHistory = [];
const greeting = () => t('asst.greeting');
let currentOffer = false;
let chatBusy = false;
let chatMood = 'listening';
let chatMode = '';
let chatError = '';
let followUps = [];
const suggestions = () => [t('asst.sug1'), t('asst.sug2'), t('asst.sug3'), t('asst.sug4')];
function appendChat(container, text, isUser) {
  const node = document.createElement('p');
  node.className = 'message' + (isUser ? ' user' : '');
  node.textContent = text;
  container.append(node);
}
function paintChat() {
  const log = document.querySelector('#chat-log');
  if (!log) return;
  if (log.childElementCount === 0) appendChat(log, greeting(), false);
  for (const item of chatHistory.slice(log.childElementCount - 1)) appendChat(log, item.content, item.role === 'user');
  log.scrollTop = log.scrollHeight;
  document.querySelector('#avatar').dataset.mood = chatMood;
  document.querySelector('#avatar-state').textContent = {
    listening: t('asst.mood.listening'), typing: t('asst.mood.typing'), comparing: t('asst.mood.comparing'), ready: t('asst.mood.ready')
  }[chatMood];
  document.querySelector('#chat-state').textContent = chatError || (chatMode === 'guided' ? t('asst.guided') : '');
  document.querySelector('#chat-send').disabled = chatBusy;
  document.querySelector('#consult-options').hidden = !currentOffer || chatBusy;
  document.querySelector('#suggestions').hidden = chatHistory.length > 0;
  const follow = document.querySelector('#followups');
  follow.innerHTML = followUps.map((text, i) => `<button class="button ghost" type="button" data-follow="${i}">${esc(text)}</button>`).join('');
  follow.querySelectorAll('[data-follow]').forEach(b => b.addEventListener('click', () => ask(followUps[Number(b.dataset.follow)])));
  const consult = (servicesData?.services || []).find(item => item.id === 'consult');
  document.querySelector('#chat-consult').textContent = t('asst.consult') + (consult ? ' · ' + priceLabel(consult.price, consult.mode) : '');
}
async function ask(question) {
  if (chatBusy || !question.trim()) return;
  const recent = chatHistory.slice(-10);
  chatHistory.push({ role: 'user', content: question });
  currentOffer = false;
  followUps = [];
  chatError = '';
  chatBusy = true;
  chatMood = 'typing';
  paintChat();
  const timer = setTimeout(() => { chatMood = 'comparing'; paintChat(); }, 540);
  try {
    const [result] = await Promise.all([api('/api/assistant', { question, history: recent, lang: currentLang() }), new Promise(r => setTimeout(r, 850))]);
    chatHistory.push({ role: 'assistant', content: result.reply });
    currentOffer = result.offer;
    chatMode = result.mode;
    followUps = result.followUps || [];
    chatMood = 'ready';
  } catch {
    chatHistory.pop();
    document.querySelector('#chat-log')?.lastElementChild?.remove();
    chatError = t('asst.sendError');
    const input = document.querySelector('#chat-text');
    if (input) input.value = question;
    chatMood = 'listening';
  } finally {
    clearTimeout(timer);
    chatBusy = false;
    paintChat();
  }
}
function chat() {
  main.innerHTML = `<section class="view chat-view"><div class="row"><a href="/">${t('nav.home')}</a><span class="badge">${t('asst.freeChat')}</span></div>
  <div class="chat-card"><div class="avatar-head"><div class="avatar" id="avatar" role="img" aria-label="${esc(t('asst.avatarAlt'))}"></div><h1>${t('asst.title')}</h1><p class="status" role="status" id="avatar-state"></p></div>
  <div class="chat-body"><div id="chat-log" class="chat-log" role="log" aria-live="polite" aria-label="${esc(t('asst.chatLog'))}"></div>
  <div id="suggestions" class="prompts">${suggestions().map((text, i) => `<button class="button ghost" type="button" data-prompt="${i}">${esc(text)}</button>`).join('')}</div>
  <div id="followups" class="prompts"></div>
  <div id="consult-options" class="consult-options" hidden><button id="continue" type="button" class="button">${t('asst.continue')}</button><a id="chat-consult" class="button ghost" href="/request?service=consult">${t('asst.consult')}</a></div>
  <form id="chat-form"><input name="question" id="chat-text" required maxlength="800" aria-label="${esc(t('asst.writeMsg'))}" placeholder="${esc(t('asst.ph'))}"><button id="chat-send" class="button" type="submit">${t('asst.send')}</button></form>
  <p id="chat-state" class="chat-state" role="status"></p></div></div></section>`;
  document.querySelectorAll('[data-prompt]').forEach(b => b.addEventListener('click', () => ask(suggestions()[Number(b.dataset.prompt)])));
  document.querySelector('#continue').addEventListener('click', () => ask(t('asst.continueQ')));
  document.querySelector('#chat-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.querySelector('#chat-text');
    if (!chatBusy && input.value.trim()) { const text = input.value.trim(); input.value = ''; ask(text); }
  });
  paintChat();
  loadServices().then(paintChat).catch(() => {});
  const params = parameters();
  const q = params.get('q') || (params.get('country') ? t('asst.askQ', { name: params.get('country') }) : '');
  if (q) {
    window.history.replaceState({}, '', '/assistant');
    ask(q);
  }
}


/* ================= 9 — طلب الخدمة ================= */
/* ---------------- request ---------------- */
function requestPage(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  loadServices().then(data => {
  if (version !== routeVersion) return;
  const params = parameters();
  const items = data.services;
  const languages = data.translationPrices;
  const selected = new Map();
  const preselect = items.find(s => s.id === params.get('service'));
  if (preselect) selected.set(preselect.id, { language: 'en', pages: 1 });
  let draft = null;
  let step = 0;
  const labels = [t('req.step1'), t('req.step2'), t('req.step3')];
  const compute = service => {
    const extra = selected.get(service.id) || {};
    if (service.mode === 'quote') return { price: null, label: t('common.perQuote') };
    if (service.id === 'translation') {
      const lang = languages.find(l => l.id === (extra.language || 'en')) || languages[0];
      const pages = Math.min(200, Math.max(1, Number(extra.pages) || 1));
      return { price: lang.price_per_page * pages, label: t('req.trPrice', { unit: money(lang.price_per_page), pages, total: money(lang.price_per_page * pages) }), lang, pages };
    }
    return { price: service.price, label: priceLabel(service.price, service.mode) };
  };
  const totals = () => {
    let total = 0, hasQuote = false;
    for (const service of items) if (selected.has(service.id)) {
      const c = compute(service);
      if (c.price === null) hasQuote = true; else total += c.price;
    }
    return { total, hasQuote };
  };
  main.innerHTML = `<section class="view request-page">
  <div class="section-title"><h1>${t('req.title')}</h1><p class="muted">${t('req.sub')}</p></div>
  <ol class="request-steps">${labels.map((label, i) => `<li><span>${i + 1}</span>${label}</li>`).join('')}</ol>
  <div class="request-layout"><div class="request-panel">
    <section data-step="0"><h2 tabindex="-1">${t('req.h1')}</h2>
      <div class="service-picker">
      ${items.map(s => `<div class="service-option multi"><label class="service-check"><input type="checkbox" data-service="${esc(s.id)}" ${selected.has(s.id) ? 'checked' : ''}>
        <span><strong>${esc(serviceName(s))}</strong><small>${esc(serviceDuration(s))}</small></span><b data-price-for="${esc(s.id)}"></b></label>
        <div class="service-extra" data-extra="${esc(s.id)}" hidden>
          <label class="field">${t('req.f.trLang')}<select data-lang="${esc(s.id)}">${languages.map(l => `<option value="${esc(l.id)}">${esc(transLangName(l))} — ${money(l.price_per_page)} ${t('req.f.perPage')}</option>`).join('')}</select></label>
          <label class="field">${t('req.f.trPages')}<input type="number" data-pages="${esc(s.id)}" min="1" max="200" value="1"></label>
        </div></div>`).join('')}
      </div>
      <p id="pick-status" class="notice" role="status"></p>
      <div class="request-actions"><button id="to-student" class="button" type="button">${t('req.next')}</button></div>
    </section>
    <section data-step="1" hidden><h2 tabindex="-1">${t('req.h2')}</h2>
      <form id="student-form"><div class="form-grid">
        ${field('name', t('req.f.name'), 'required maxlength="90" autocomplete="name"')}
        ${field('phone', t('req.f.phone'), 'type="tel" required maxlength="24" autocomplete="tel" dir="ltr"')}
        ${field('email', t('req.f.email'), 'type="email" maxlength="120" autocomplete="email" dir="ltr"')}
        ${field('age', t('req.f.age'), 'type="number" min="10" max="90"')}
        <label class="field">${t('req.f.stage')}<select name="stage"><option value="">${t('req.stage.none')}</option><option value="ثانوية عامة">${t('req.stage.highschool')}</option><option value="بكالوريوس">${levelName('بكالوريوس')}</option><option value="ماجستير">${levelName('ماجستير')}</option><option value="دكتوراه">${levelName('دكتوراه')}</option><option value="أخرى">${t('req.stage.other')}</option></select></label>
        <label class="field">${t('req.f.targetStage')}<select name="targetStage"><option value="">${t('req.stage.none')}</option><option value="بكالوريوس">${levelName('بكالوريوس')}</option><option value="ماجستير">${levelName('ماجستير')}</option><option value="دكتوراه">${levelName('دكتوراه')}</option></select></label>
        <label class="field">${t('req.f.major')}<input name="major" maxlength="100" value="${esc(params.get('major') || '')}"></label>
        <label class="field">${t('req.f.university')}<input name="university" maxlength="120" value="${esc(params.get('university') || '')}"></label>
        <label class="field">${t('req.f.country')}<input name="country" maxlength="80" value="${esc(params.get('country') || '')}"></label>
        <div id="appointment-fields" class="field full" hidden><div class="form-grid">
          ${field('date', t('req.f.date'), 'type="date"')}
          ${field('time', t('req.f.time'), 'type="time"')}
        </div></div>
        <label class="field full">${t('req.f.details')}<textarea name="details" maxlength="1000" placeholder="${esc(t('req.f.detailsPh'))}"></textarea></label>
      </div><p id="student-status" class="notice" role="status"></p>
      <div class="request-actions"><button class="button ghost" type="button" data-back="0">${t('common.back')}</button><button class="button">${t('req.review')}</button></div></form>
    </section>
    <section data-step="2" hidden><h2 tabindex="-1">${t('req.h3')}</h2>
      <dl id="review" class="request-review"></dl>
      ${integrations.payment ? '' : '<p class="muted small request-integration-note">' + t('req.payNote') + '</p>'}
      <p id="send-status" class="notice" role="status"></p>
      <div class="request-actions"><button class="button ghost" type="button" data-back="1">${t('req.edit')}</button><button class="button" id="send" type="button">${t('req.send')}</button></div>
    </section>
    <section data-step="3" hidden><span class="request-check" aria-hidden="true">✓</span><h2 tabindex="-1">${t('req.h4')}</h2>
      <p>${t('req.successNote')}</p>
      <p class="request-code"><span>${t('req.trackCode')}</span><bdi id="issued-code"></bdi></p>
      <p id="issued-total" class="notice"></p>
      <div class="request-actions"><a id="wa-confirm" class="button" target="_blank" rel="noopener">${t('req.waConfirm')}</a>
      <a id="track-link" class="button ghost" href="/track">${t('req.trackLink')}</a></div>
    </section>
  </div>
  <aside class="request-summary"><h2>${t('req.summary')}</h2><div id="summary-list"><p class="muted">${t('req.pickHint')}</p></div>
  <p class="request-summary-note small">${t('req.summaryNote')}</p></aside>
  </div></section>`;
  const page = main.querySelector('.request-page');
  const form = page.querySelector('#student-form');
  function paintSummary() {
    const list = page.querySelector('#summary-list');
    const chosen = items.filter(s => selected.has(s.id));
    page.querySelectorAll('[data-price-for]').forEach(node => {
      const service = items.find(s => s.id === node.dataset.priceFor);
      node.textContent = compute(service).label;
    });
    page.querySelectorAll('[data-extra]').forEach(node => {
      node.hidden = !(selected.has(node.dataset.extra) && node.dataset.extra === 'translation');
    });
    page.querySelector('#appointment-fields').hidden = !selected.has('consult');
    if (!chosen.length) { list.innerHTML = `<p class="muted">${t('req.pickHint')}</p>`; return; }
    const tot = totals();
    list.innerHTML = chosen.map(s => `<div class="summary-line"><span>${esc(serviceName(s))}</span><b>${esc(compute(s).label)}</b></div>`).join('') +
      `<div class="summary-line total"><span>${t('req.total')}</span><b>${money(tot.total)}${tot.hasQuote ? t('req.plusQuote') : ''}</b></div>`;
  }
  page.querySelectorAll('[data-service]').forEach(box => box.addEventListener('change', () => {
    if (box.checked) selected.set(box.dataset.service, { language: 'en', pages: 1 });
    else selected.delete(box.dataset.service);
    paintSummary();
  }));
  page.querySelectorAll('[data-lang]').forEach(sel => sel.addEventListener('change', () => {
    const entry = selected.get(sel.dataset.lang) || {};
    entry.language = sel.value;
    selected.set(sel.dataset.lang, entry);
    paintSummary();
  }));
  page.querySelectorAll('[data-pages]').forEach(input => input.addEventListener('input', () => {
    const entry = selected.get(input.dataset.pages) || {};
    entry.pages = Number(input.value) || 1;
    selected.set(input.dataset.pages, entry);
    paintSummary();
  }));
  function showStep(index, focus = true) {
    step = index;
    page.querySelectorAll('[data-step]').forEach(s => { s.hidden = Number(s.dataset.step) !== index; });
    page.querySelectorAll('.request-steps li').forEach((li, n) => {
      if (n === index) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.classList.toggle('complete', n < index);
    });
    if (focus) page.querySelector(`[data-step="${index}"] h2`)?.focus();
  }
  page.querySelector('#to-student').addEventListener('click', () => {
    if (!selected.size) return message(page.querySelector('#pick-status'), t('req.pickOne'), true);
    message(page.querySelector('#pick-status'), '');
    showStep(1);
  });
  page.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => showStep(Number(b.dataset.back))));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (step !== 1 || !selected.size) return;
    const data = Object.fromEntries(new FormData(form));
    const status = page.querySelector('#student-status');
    const phone = String(data.phone || '').trim();
    if (!String(data.name || '').trim()) { message(status, t('req.nameReq'), true); form.elements.name.focus(); return; }
    if (!/^[+0-9٠-٩ ()-]{7,24}$/.test(phone) || (phone.match(/[0-9٠-٩]/g) || []).length < 7) {
      message(status, t('req.phoneReq'), true); form.elements.phone.focus(); return;
    }
    message(status, '');
    draft = {
      services: items.filter(s => selected.has(s.id)).map(s => {
        const entry = selected.get(s.id);
        return s.id === 'translation' ? { id: s.id, language: entry.language || 'en', pages: Math.min(200, Math.max(1, Number(entry.pages) || 1)) } : { id: s.id };
      }),
      name: String(data.name).trim(), phone,
      email: String(data.email || '').trim(),
      age: data.age === '' || data.age === undefined ? null : Number(data.age),
      stage: data.stage || '', targetStage: data.targetStage || '',
      major: String(data.major || '').trim(), university: String(data.university || '').trim(),
      country: String(data.country || '').trim(), details: String(data.details || '').trim(),
      date: selected.has('consult') ? (data.date || '') : '', time: selected.has('consult') ? (data.time || '') : '',
      submission_key: crypto.randomUUID?.()
    };
    const tot = totals();
    const lines = [
      [t('req.rv.services'), items.filter(s => selected.has(s.id)).map(s => serviceName(s)).join(' + ')],
      [t('req.rv.total'), money(tot.total) + (tot.hasQuote ? t('req.quoteNote') : '')],
      [t('req.rv.name'), draft.name], [t('req.rv.phone'), draft.phone], [t('req.rv.email'), draft.email],
      [t('req.rv.age'), draft.age ?? ''], [t('req.rv.stage'), stageValName(draft.stage)], [t('req.rv.targetStage'), stageValName(draft.targetStage)],
      [t('req.rv.major'), draft.major], [t('req.rv.university'), draft.university], [t('req.rv.country'), draft.country],
      [t('req.rv.date'), [draft.date, draft.time].filter(Boolean).join(' · ')], [t('req.rv.details'), draft.details]
    ];
    page.querySelector('#review').innerHTML = lines.filter(([, v]) => v !== '' && v !== null)
      .map(([label, v]) => `<div><dt>${esc(label)}</dt><dd><bdi>${esc(v)}</bdi></dd></div>`).join('');
    showStep(2);
  });
  page.querySelector('#send').addEventListener('click', async event => {
    const send = event.currentTarget;
    if (step !== 2 || !draft || send.disabled) return;
    send.disabled = true;
    const status = page.querySelector('#send-status');
    message(status, t('req.sending'));
    try {
      const result = await api('/api/requests', draft);
      page.querySelector('#issued-code').textContent = result.code;
      const names = draft.services.map(s => { const it = items.find(i => i.id === s.id); return it ? serviceName(it) : ''; }).filter(Boolean).join(' + ');
      page.querySelector('#issued-total').textContent = t('req.calcTotal', { total: money(result.total ?? 0) }) + (result.hasQuote ? t('req.quoteNote') : '.');
      const extra = [
        [t('req.rv.phone'), draft.phone],
        [t('req.rv.stage'), draft.stage],
        [t('req.rv.targetStage'), draft.targetStage],
        [t('req.rv.major'), draft.major],
        [t('req.rv.university'), draft.university],
        [t('req.rv.country'), draft.country],
        [t('req.rv.date'), [draft.date, draft.time].filter(Boolean).join(' · ')]
      ].filter(([, v]) => v).map(([k, v]) => t('req.waExtra', { label: k, value: v })).join('\n');
      const text = t('req.waText', { name: draft.name, code: result.code, services: names, total: money(result.total ?? 0), quote: result.hasQuote ? t('req.plusQuote') : '', extra });
      page.querySelector('#wa-confirm').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
      page.querySelector('#track-link').href = '/track?code=' + encodeURIComponent(result.code);
      showStep(3);
    } catch (error) {
      send.disabled = false;
      message(status, error.message, true);
    }
  });
  paintSummary();
  showStep(0, false);
  }).catch(() => {});
}


/* ================= 10 — متابعة الطلب ================= */
/* ---------------- track ---------------- */
function track() {
  main.innerHTML = `<section class="view"><div class="section-title"><h1>${t('tr.title')}</h1><p class="muted">${t('tr.sub')}</p></div>
  <form class="form-card" id="lookup"><div class="form-grid">${field('code', t('req.trackCode'), 'required maxlength="24" dir="ltr" autocomplete="off"')}<div><br><button class="button">${t('tr.show')}</button></div></div><p class="notice" role="status"></p></form><div id="tracking-result"></div></section>`;
  const form = document.querySelector('#lookup');
  const feedback = form.querySelector('.notice');
  const show = async () => {
    const code = form.elements.code.value.trim();
    const result = document.querySelector('#tracking-result');
    const submit = form.querySelector('button');
    submit.disabled = true;
    result.replaceChildren();
    message(feedback, '');
    try {
      const data = await api('/api/track/' + encodeURIComponent(code));
      const itemLines = (data.items || []).map(item => `<li>${esc(isEn() ? ((SERVICE_EN[item.id] && SERVICE_EN[item.id].name) || item.name) : item.name)}${item.language ? t('tr.pages', { lang: esc(isEn() ? (TRANS_LANG_EN[item.languageId] || item.language) : item.language), pages: esc(item.pages) }) : ''} · <b>${item.price === null || item.price === undefined ? t('tr.quote') : priceLabel(item.price, item.mode)}</b></li>`).join('');
      const serviceNameShown = isEn() ? (data.items || []).map(item => (SERVICE_EN[item.id] && SERVICE_EN[item.id].name) || item.name).join(' + ') : data.service_name;
      const ownerParts = [];
      if (data.name) ownerParts.push(`${t('tr.ownerName')}: <bdi>${esc(data.name)}</bdi>`);
      if (data.phone_masked) ownerParts.push(`${t('tr.ownerPhone')}: <bdi dir="ltr">${esc(data.phone_masked)}</bdi>`);
      result.innerHTML = `<article class="form-card follow"><div class="row"><h2>${esc(serviceNameShown)}</h2><span class="badge">${esc(statusName(data.status))}</span></div>
      ${ownerParts.length ? `<p class="muted">${ownerParts.join(' · ')}</p>` : ''}
      <ul class="clean-list">${itemLines}</ul>
      <p><strong>${t('tr.total')}</strong> ${money(data.total ?? 0)}${data.has_quote ? t('req.plusQuote') : ''}</p>
      ${data.preferred_date || data.preferred_time ? `<p class="muted">${t('tr.prefDate')} ${esc(data.preferred_date || '')} ${esc(data.preferred_time || '')}</p>` : ''}
      <p class="muted">${esc(data.note || t('tr.noteDefault'))}</p>
      <h3>${t('tr.docs')}</h3><ul>${data.documents.map(name => `<li>${esc(name)}</li>`).join('') || `<li>${t('tr.noDocs')}</li>`}</ul>
      <form id="upload"><label class="field">${t('tr.uploadLabel')}<input name="document" type="file" accept="application/pdf,image/png,image/jpeg" required></label><button class="button ghost">${t('tr.upload')}</button><p class="notice" role="status"></p></form></article>`;
      const upload = result.querySelector('#upload');
      upload.addEventListener('submit', async event => {
        event.preventDefault();
        const file = upload.elements.document.files[0];
        const status = upload.querySelector('.notice');
        const button = upload.querySelector('button');
        if (!file || file.size > 4 * 1024 * 1024) return message(status, t('tr.fileSize'), true);
        button.disabled = true;
        try {
          const payload = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          await api('/api/track/' + encodeURIComponent(code) + '/documents', { name: file.name, data: payload });
          await show();
        } catch (error) {
          message(status, error.message || t('tr.uploadFail'), true);
          button.disabled = false;
        }
      });
    } catch (error) { message(feedback, error.message, true); }
    finally { submit.disabled = false; }
  };
  form.addEventListener('submit', event => { event.preventDefault(); show(); });
  const code = parameters().get('code');
  if (code && /^[\w-]{24}$/.test(code)) { form.elements.code.value = code; show(); }
}


/* ================= 11 — لوحة الفريق ================= */
/* ---------------- admin ---------------- */
function login() {
  main.innerHTML = `<section class="view"><div class="section-title"><h1>${t('adm.loginTitle')}</h1><p class="muted">${t('adm.loginSub')}</p></div>
  <form id="login" class="form-card"><div class="form-grid">
  ${field('email', t('adm.emailOpt'), 'type="email" maxlength="120" autocomplete="username" dir="ltr"')}
  ${field('password', t('adm.password'), 'type="password" required autocomplete="current-password"')}
  </div><p class="notice" role="status"></p><button class="button">${t('adm.login')}</button></form></section>`;
  const form = document.querySelector('#login');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      // The server sets the HttpOnly ub-admin cookie on success — no token
      // is stored in JS.
      const result = await api('/api/admin/login', Object.fromEntries(new FormData(form)));
      currentMember = result.member;
      render();
    } catch (error) {
      message(form.querySelector('.notice'), error.message, true);
      button.disabled = false;
    }
  });
}
function memberDetails(r) {
  const items = [
    [t('adm.md.phone'), r.phone], [t('adm.md.email'), r.email], [t('adm.md.age'), r.age], [t('adm.md.stage'), r.stage],
    [t('adm.md.targetStage'), r.target_stage], [t('adm.md.major'), r.major], [t('adm.md.university'), r.university],
    [t('adm.md.country'), r.country], [t('adm.md.date'), [r.preferred_date, r.preferred_time].filter(Boolean).join(' · ')],
    [t('adm.md.details'), r.details], [t('adm.md.created'), r.created]
  ];
  const rows = items.filter(([, v]) => v !== '' && v !== null && v !== undefined)
    .map(([label, v]) => `<div><dt>${esc(label)}</dt><dd><bdi>${esc(v)}</bdi></dd></div>`).join('');
  return rows ? `<dl class="request-review small staff-details">${rows}</dl>` : '';
}
async function admin(version) {
  // Auth is the server-set HttpOnly cookie: /me tells us whether the
  // session is valid. Every section loads independently (allSettled), so one
  // failing call never leaves the page blank — failed sections show a note
  // and the banner offers a retry.
  const results = await Promise.allSettled([
    api('/api/admin/me', undefined, true), api('/api/admin/requests', undefined, true),
    loadServices(), api('/api/admin/notifications', undefined, true), api('/api/admin/catalog-status', undefined, true),
    api('/api/admin/contest', undefined, true), api('/api/admin/visits', undefined, true)
  ]);
  if (version !== routeVersion) return;
  const [meR, queueR, svcR, notifR, catalogR, contestR, visitsR] = results;
  if (meR.status === 'rejected') {
    if (meR.reason && meR.reason.status === 401) { currentMember = null; login(); return; }
    main.innerHTML = `<section class="view"><div class="section-title"><h1>${t('adm.dashboard')}</h1></div>
    <div class="notice error" role="alert">${esc((meR.reason && meR.reason.message) || t('adm.loadFail'))}</div>
    <div class="actions start"><button class="button" id="admin-retry" type="button">${t('adm.retry')}</button></div></section>`;
    document.querySelector('#admin-retry').addEventListener('click', () => admin(version));
    return;
  }
  const me = meR.value;
  const failed = [];
  const queue = queueR.status === 'fulfilled' ? queueR.value : (failed.push(t('adm.requests')), { requests: [], statuses: [] });
  const svc = svcR.status === 'fulfilled' ? svcR.value : (failed.push(t('adm.svcTitle')), { services: [], translationPrices: [] });
  const notif = notifR.status === 'fulfilled' ? notifR.value : (failed.push(t('adm.notifTitle')), { unread: 0, notifications: [] });
  const catalogStatus = catalogR.status === 'fulfilled' ? catalogR.value : (failed.push(t('adm.catalog')), { countries: 0, universities: 0, worldCountries: 0, dataUpdatedAt: '' });
  const contestData = contestR.status === 'fulfilled' ? contestR.value : (failed.push(t('adm.contest')), { entries: [] });
  const visits = visitsR.status === 'fulfilled' ? visitsR.value : (failed.push(t('vis.title')), null);
  // loadServices() caches its promise, including a rejection — drop it so a
  // retry actually re-fetches the services.
  if (svcR.status === 'rejected') servicesPromise = null;
  const failedSet = new Set(failed);
  const failNote = label => failedSet.has(label) ? `<p class="notice error small" role="alert">${t('adm.sectionFail')}</p>` : '';
  currentMember = me;
  const isAdmin = me.role === 'admin';
  let members = [], changes = [];
  if (isAdmin) {
    const extra = await Promise.allSettled([api('/api/admin/members', undefined, true), api('/api/admin/price-changes', undefined, true)]);
    if (extra[0].status === 'fulfilled') members = extra[0].value.members;
    if (extra[1].status === 'fulfilled') changes = extra[1].value.changes;
    if (version !== routeVersion) return;
  }
  const requests = queue.requests;
  const revenue = requests.reduce((sum, r) => sum + (r.total || 0), 0);
  const consultCount = requests.filter(r => (r.items || []).some(i => i.id === 'consult')).length;
  main.innerHTML = `<section class="view"><div class="row section-title"><div><h1>${t('adm.dashboard')}</h1>
  <p class="muted">${esc(me.name)} · ${esc(me.email)} · ${isAdmin ? t('adm.admin') : t('adm.staff')}</p></div>
  <div class="actions"><button id="bell" class="button ghost" type="button">${t('adm.notif')} <span id="bell-count" class="bell-badge">${notif.unread || ''}</span></button>
  <button id="logout" class="button ghost">${t('adm.logout')}</button></div></div>
  ${failed.length ? `<div class="notice error" role="alert">${esc(t('adm.partialFail', { sections: joinList(failed) }))}</div><div class="actions start"><button class="button" id="admin-retry" type="button">${t('adm.retry')}</button></div>` : ''}
  <div id="notif-panel" class="card" hidden><div class="row"><h2>${t('adm.notifTitle')}</h2><button id="notif-seen" class="button ghost" type="button">${t('adm.markSeen')}</button></div>
  ${failNote(t('adm.notifTitle'))}
  <div id="notif-list">${notif.notifications.map(n => `<div class="admin-item"><strong>${esc(n.title)}</strong> <span class="small muted">${esc(n.created)}</span>${n.seen ? '' : ` <span class="badge">${t('adm.new')}</span>`}<div class="small">${esc(n.body)}</div></div>`).join('') || `<p class="muted">${t('adm.noNotif')}</p>`}</div></div>
  <div class="grid three stats-grid">
    <article class="card"><h3>${t('adm.totalReq')}</h3><p class="stat">${requests.length}</p></article>
    <article class="card"><h3>${t('adm.consultCount')}</h3><p class="stat">${consultCount}</p></article>
    <article class="card"><h3>${t('adm.totalAmounts')}</h3><p class="stat">${money(revenue)}</p></article>
  </div>
  ${failedSet.has(t('adm.catalog')) ? `<p class="notice error small" role="alert">${t('adm.sectionFail')}</p>` : `<p class="small muted">${t('adm.catalogLine', { c: catalogStatus.countries, u: catalogStatus.universities, w: catalogStatus.worldCountries, date: catalogStatus.dataUpdatedAt || '' })}</p>`}
  ${visits ? `<section class="card"><h2>${t('vis.title')}</h2><p class="small muted">${t('vis.real')}</p>
  <div class="grid three stats-grid">
    <article class="card"><h3>${t('vis.total')}</h3><p class="stat">${visits.total}</p></article>
    <article class="card"><h3>${t('vis.today')}</h3><p class="stat">${visits.today}</p></article>
    <article class="card"><h3>${t('vis.week')}</h3><p class="stat">${visits.week}</p></article>
  </div>
  <p class="small">${t('vis.todayUniques')}: <strong>${visits.todayUniques}</strong></p>
  <h3>${t('vis.topPages')}</h3>
  ${visits.topPages.length ? visits.topPages.map(p => `<div class="row admin-item"><div><strong><bdi dir="ltr">${esc(p.path)}</bdi></strong></div><span class="small muted">${p.visits} · ${p.uniques}</span></div>`).join('') : `<p class="muted small">${t('vis.noData')}</p>`}
  <p class="small muted">${visits.displayVisits === null || visits.displayVisits === undefined ? t('vis.hidden') : t('vis.display', { n: visits.displayVisits })}</p></section>` : failNote(t('vis.title'))}
  <section class="card"><h2>${t('adm.requests')}</h2>
  ${failNote(t('adm.requests'))}
  ${requests.map(r => `<article class="admin-item"><div class="row"><h3>${esc(r.name)}</h3><span class="badge">${esc(r.status)}</span></div>
    <p class="small">${(r.items || []).map(i => esc(i.name) + (i.language ? ` (${esc(i.language)} × ${esc(i.pages)})` : '') + ' · ' + (i.price === null || i.price === undefined ? t('adm.quoteWord') : money(i.price))).join(' + ')}</p>
    <p class="small"><strong>${t('adm.reqTotal')}</strong> ${money(r.total || 0)}${r.has_quote ? t('req.plusQuote') : ''}</p>
    ${memberDetails(r)}
    <form class="request-update" data-code="${esc(r.id)}"><label class="field">${t('adm.reqStatus')}<select name="status">${queue.statuses.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label class="field">${t('adm.reqNote')}<input name="note" maxlength="350" value="${esc(r.note)}"></label>
    <div class="actions start"><button class="button ghost">${t('adm.saveUpdate')}</button>
    <button class="button ghost danger delete-request" type="button" data-code="${esc(r.id)}">${t('adm.deleteReq')}</button></div><p class="notice" role="status"></p></form>
    ${(r.documents || []).map(f => `<button class="button ghost download" type="button" data-id="${esc(f.id)}" data-name="${esc(f.name)}">${esc(f.name)}</button>`).join('')}
  </article>`).join('') || `<p class="muted">${t('adm.noRequests')}</p>`}</section>
  <section class="card"><h2>${t('adm.contest')}</h2>
  ${failNote(t('adm.contest'))}
  ${contestData.entries.map(e => `<article class="admin-item"><div class="row"><h3>${esc(e.name)}</h3><span class="small muted">${esc(e.created)}</span></div>
  <p class="small"><bdi dir="ltr">${esc(e.phone)}</bdi> · ${esc(e.country)}${e.friends ? ' · ' + esc(e.friends) : ''}</p>
  <p class="small muted">${t('contest.code')}: <bdi>${esc(e.id)}</bdi></p></article>`).join('') || `<p class="muted">${t('adm.noContest')}</p>`}</section>
  <div class="workspace-grid"><section class="card"><h2>${t('adm.svcTitle')}</h2>
  ${failNote(t('adm.svcTitle'))}
  ${isAdmin ? `<form id="service-editor"><div class="form-grid">
    ${field('name', t('adm.ed.name'), 'required maxlength="90"')}
    ${field('duration', t('adm.ed.duration'), 'required maxlength="90"')}
    <label class="field">${t('adm.ed.mode')}<select name="mode"><option value="fixed">${t('adm.ed.fixed')}</option><option value="from">${t('adm.ed.from')}</option><option value="quote">${t('adm.ed.quote')}</option></select></label>
    ${field('price', t('adm.ed.price'), 'type="number" min="0" max="999999" step="1"')}
    </div><div class="actions start"><button class="button">${t('adm.ed.add')}</button><button type="button" class="button ghost" id="cancel-editor" hidden>${t('adm.ed.cancel')}</button></div><p class="notice" role="status"></p></form>` : `<p class="muted small">${t('adm.svcOnlyAdmin')}</p>`}
  ${svc.services.map(s => `<div class="row admin-item"><div><strong>${esc(s.name)}</strong><div class="small muted">${priceLabel(s.price, s.mode)} · ${esc(s.duration)}</div></div>${isAdmin ? `<button class="button ghost edit-service" data-id="${esc(s.id)}">${t('adm.m.edit')}</button>` : ''}</div>`).join('')}
  <h3>${t('adm.trTitle')}</h3>
  ${svc.translationPrices.map(l => `<div class="row admin-item"><div><strong>${esc(l.name)}</strong><div class="small muted">${t('adm.trCurrent')} ${money(l.price_per_page)}</div></div>
    ${isAdmin ? `<span class="inline-edit"><input type="number" min="0" max="99999" value="${esc(l.price_per_page)}" data-lang-price="${esc(l.id)}" aria-label="${esc(t('adm.trPriceLabel', { name: l.name }))}"><button class="button ghost save-lang" data-id="${esc(l.id)}">${t('adm.trSave')}</button></span>` : ''}</div>`).join('')}
  ${isAdmin ? `<h3>${t('adm.priceLog')}</h3>${changes.map(ch => `<div class="admin-item small"><strong>${esc(ch.item_label)}</strong>: ${ch.old_price === null ? t('adm.quoteWord') : money(ch.old_price)} ← ${ch.new_price === null ? t('adm.quoteWord') : money(ch.new_price)}<div class="muted">${t('adm.changedBy', { by: esc(ch.changed_by), at: esc(ch.created) })}</div></div>`).join('') || `<p class="muted small">${t('adm.noChanges')}</p>`}` : ''}
  </section>
  <section class="card"><h2>${t('adm.account')}</h2>
    <form id="profile-form"><div class="form-grid">
      <label class="field">${t('adm.pf.name')}<input name="name" required maxlength="90" value="${esc(me.name)}"></label>
      <label class="field">${t('adm.pf.email')}<input name="email" type="email" required maxlength="120" value="${esc(me.email)}" dir="ltr"></label>
    </div><button class="button ghost">${t('adm.pf.save')}</button><p class="notice" role="status"></p></form>
    <form id="password-form"><div class="form-grid">
      ${field('current', t('adm.pw.current'), 'type="password" required autocomplete="current-password"')}
      ${field('next', t('adm.pw.next'), 'type="password" required autocomplete="new-password"')}
    </div><button class="button ghost">${t('adm.pw.change')}</button><p class="notice" role="status"></p></form>
  </section></div>
  ${isAdmin ? `<section class="card"><h2>${t('adm.members')}</h2>
  <form id="member-form"><div class="form-grid">
    ${field('name', t('adm.m.name'), 'required maxlength="90"')}
    ${field('email', t('adm.m.email'), 'type="email" required maxlength="120" dir="ltr"')}
    <label class="field">${t('adm.m.role')}<select name="role"><option value="staff">${t('adm.m.staff')}</option><option value="admin">${t('adm.m.admin')}</option></select></label>
    <label class="field">${t('adm.m.password')}<input name="password" type="password" maxlength="200" autocomplete="new-password"></label>
    <label class="check-line"><input type="checkbox" name="active" checked> ${t('adm.m.active')}</label>
  </div><div class="actions start"><button class="button">${t('adm.m.add')}</button><button type="button" class="button ghost" id="cancel-member" hidden>${t('adm.m.cancel')}</button></div><p class="notice" role="status"></p></form>
  ${members.map(m => `<div class="row admin-item"><div><strong>${esc(m.name)}</strong><div class="small muted">${esc(m.email)} · ${m.role === 'admin' ? t('adm.m.admin') : t('adm.m.staff')} · ${m.active ? t('adm.m.activeWord') : t('adm.m.suspended')}</div></div>
    <span class="actions"><button class="button ghost edit-member" data-id="${esc(m.id)}">${t('adm.m.edit')}</button>
    <button class="button ghost danger delete-member" data-id="${esc(m.id)}">${t('adm.m.delete')}</button></span></div>`).join('')}
  </section>` : ''}
  </section>`;
  document.querySelector('#admin-retry')?.addEventListener('click', () => admin(version));
  const refreshBell = async () => {
    if (location.pathname !== '/admin') return;
    try {
      const n = await api('/api/admin/notifications', undefined, true);
      const badge = document.querySelector('#bell-count');
      if (badge) badge.textContent = n.unread || '';
    } catch { /* keep last state */ }
  };
  window.__ubTimer = setInterval(refreshBell, 15000);
  document.querySelector('#bell').addEventListener('click', () => {
    const panel = document.querySelector('#notif-panel');
    panel.hidden = !panel.hidden;
  });
  document.querySelector('#notif-seen').addEventListener('click', async () => {
    await api('/api/admin/notifications/seen', {}, true).catch(() => {});
    admin(version);
  });
  document.querySelector('#logout').addEventListener('click', async () => {
    // Await the server call so the ub-admin cookie is cleared before the
    // re-render probes /me — otherwise the dashboard would flash back.
    await api('/api/admin/logout', {}, true).catch(() => {});
    currentMember = null;
    render();
  });
  main.querySelectorAll('.request-update').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = form.querySelector('.notice');
    try {
      const value = await api('/api/admin/request', { code: form.dataset.code, ...Object.fromEntries(new FormData(form)) }, true);
      form.closest('article').querySelector('.badge').textContent = value.status;
      message(feedback, t('adm.updated'));
    } catch (error) { message(feedback, error.message, true); }
  }));
  main.querySelectorAll('.delete-request').forEach(button => button.addEventListener('click', async () => {
    if (!confirm(t('adm.deleteReqConfirm'))) return;
    try {
      await api('/api/admin/request/delete', { code: button.dataset.code }, true);
      admin(version);
    } catch (error) { alert(error.message); }
  }));
  main.querySelectorAll('.download').forEach(button => button.addEventListener('click', async () => {
    try {
      const response = await fetch('/api/admin/documents/' + encodeURIComponent(button.dataset.id), { credentials: 'same-origin' });
      if (!response.ok) throw new Error(t('adm.downloadFail'));
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = button.dataset.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    } catch (error) { alert(error.message); }
  }));
  const profileForm = document.querySelector('#profile-form');
  profileForm.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = profileForm.querySelector('.notice');
    try {
      await api('/api/admin/profile', Object.fromEntries(new FormData(profileForm)), true);
      message(feedback, t('adm.pf.saved'));
    } catch (error) { message(feedback, error.message, true); }
  });
  const passwordForm = document.querySelector('#password-form');
  passwordForm.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = passwordForm.querySelector('.notice');
    const data = Object.fromEntries(new FormData(passwordForm));
    try {
      await api('/api/admin/password', { current: data.current, new: data.next }, true);
      passwordForm.reset();
      message(feedback, t('adm.pw.changed'));
    } catch (error) { message(feedback, error.message, true); }
  });
  if (isAdmin) {
    const form = document.querySelector('#service-editor');
    const feedback = form.querySelector('.notice');
    const cancel = form.querySelector('#cancel-editor');
    const save = form.querySelector('button');
    let selectedService = '';
    const priceField = () => {
      const quoted = form.elements.mode.value === 'quote';
      form.elements.price.required = !quoted;
      form.elements.price.disabled = quoted;
    };
    form.elements.mode.addEventListener('change', priceField);
    cancel.addEventListener('click', () => {
      selectedService = '';
      form.reset();
      priceField();
      save.textContent = t('adm.ed.add');
      cancel.hidden = true;
      message(feedback, '');
    });
    main.querySelectorAll('.edit-service').forEach(button => button.addEventListener('click', () => {
      const service = svc.services.find(item => item.id === button.dataset.id);
      selectedService = service.id;
      form.elements.name.value = service.name;
      form.elements.duration.value = service.duration;
      form.elements.mode.value = service.mode;
      form.elements.price.value = service.price ?? '';
      priceField();
      save.textContent = t('adm.ed.save');
      cancel.hidden = false;
      form.elements.name.focus();
    }));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form));
        await api('/api/admin/services', { ...data, id: selectedService, price: form.elements.price.disabled ? null : form.elements.price.valueAsNumber }, true);
        servicesPromise = null;
        admin(version);
      } catch (error) {
        message(feedback, error.message, true);
        save.disabled = false;
      }
    });
    main.querySelectorAll('.save-lang').forEach(button => button.addEventListener('click', async () => {
      const input = main.querySelector(`[data-lang-price="${button.dataset.id}"]`);
      try {
        await api('/api/admin/translation', { id: button.dataset.id, price: Number(input.value) }, true);
        servicesPromise = null;
        admin(version);
      } catch (error) { alert(error.message); }
    }));
    const memberForm = document.querySelector('#member-form');
    const memberFeedback = memberForm.querySelector('.notice');
    const memberSave = memberForm.querySelector('button');
    const memberCancel = memberForm.querySelector('#cancel-member');
    let selectedMember = '';
    memberCancel.addEventListener('click', () => {
      selectedMember = '';
      memberForm.reset();
      memberForm.elements.active.checked = true;
      memberSave.textContent = t('adm.m.add');
      memberCancel.hidden = true;
      message(memberFeedback, '');
    });
    main.querySelectorAll('.edit-member').forEach(button => button.addEventListener('click', () => {
      const member = members.find(item => item.id === button.dataset.id);
      selectedMember = member.id;
      memberForm.elements.name.value = member.name;
      memberForm.elements.email.value = member.email;
      memberForm.elements.role.value = member.role;
      memberForm.elements.active.checked = !!member.active;
      memberForm.elements.password.value = '';
      memberSave.textContent = t('adm.m.save');
      memberCancel.hidden = false;
      memberForm.elements.name.focus();
    }));
    memberForm.addEventListener('submit', async event => {
      event.preventDefault();
      memberSave.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(memberForm));
        await api('/api/admin/members', { id: selectedMember, name: data.name, email: data.email, role: data.role, active: memberForm.elements.active.checked, password: data.password || '' }, true);
        admin(version);
      } catch (error) {
        message(memberFeedback, error.message, true);
        memberSave.disabled = false;
      }
    });
    main.querySelectorAll('.delete-member').forEach(button => button.addEventListener('click', async () => {
      if (!confirm(t('adm.m.deleteConfirm'))) return;
      try {
        await api('/api/admin/members/delete', { id: button.dataset.id }, true);
        admin(version);
      } catch (error) { alert(error.message); }
    }));
  }
}


/* ================= 11 — المسابقة ================= */
/* ---------------- contest ---------------- */
function contestPage(version) {
  const follow = [
    { href: 'https://www.facebook.com/unibridgee', img: '/assets/facebook.svg?v=3', label: t('footer.fb') },
    { href: 'https://www.instagram.com/unibridgee/', img: '/assets/instagram.svg?v=3', label: t('footer.ig') },
    { href: 'https://www.tiktok.com/@unibridgee', img: '/assets/tiktok.svg?v=3', label: t('footer.tiktok') },
    { href: 'https://www.youtube.com/@unibridgee', img: '/assets/youtube.svg?v=3', label: t('footer.yt') }
  ];
  const steps = [
    { n: 1, title: t('contest.step1'), body: t('contest.step1B') },
    { n: 2, title: t('contest.step2'), body: t('contest.step2B') },
    { n: 3, title: t('contest.step3'), body: t('contest.step3B') }
  ];
  main.innerHTML = `<section class="view">
  ${pageHeader({ title: t('contest.title'), sub: t('contest.sub'), photo: '/assets/campus.jpg?v=2' })}
  <div class="card offer-card offer-gold contest-prize"><span class="badge gold-badge">${t('home.offerContestBadge')}</span><h3>${t('contest.prizeTitle')}</h3><p>${t('contest.prizeBody')}</p></div>
  <section class="home-section"><div class="section-title"><h2>${t('contest.stepsTitle')}</h2></div>
  <div class="contest-steps">${steps.map(s => `<article class="card"><span class="contest-num">${s.n}</span><h3>${esc(s.title)}</h3><p class="muted">${esc(s.body)}</p></article>`).join('')}</div>
  <div class="contest-follow">${follow.map(f => `<a class="button ghost" href="${f.href}" target="_blank" rel="noopener"><img src="${f.img}" alt="">${esc(f.label)}</a>`).join('')}</div>
  <div class="center" style="margin-top:12px"><a class="button" href="https://www.facebook.com/unibridgee" target="_blank" rel="noopener">${t('contest.fbPost')}</a></div></section>
  <section class="home-section"><div class="section-title"><h2>${t('contest.submit')}</h2></div>
  <form id="contest-form" class="form-card"><div class="form-grid">
    ${field('name', t('contest.f.name'), 'required maxlength="90" autocomplete="name"')}
    ${field('phone', t('contest.f.phone'), 'type="tel" required maxlength="24" autocomplete="tel" dir="ltr"')}
    ${field('country', t('contest.f.country'), 'required maxlength="80" placeholder="' + esc(t('contest.f.countryPh')) + '"')}
    <label class="field full">${t('contest.f.friends')}<input name="friends" maxlength="300" placeholder="${esc(t('contest.f.friendsPh'))}"></label>
  </div><p id="contest-status" class="notice" role="status"></p>
  <div class="actions start"><button class="button gold">${t('contest.submit')}</button></div></form>
  <div id="contest-success" hidden><span class="request-check" aria-hidden="true">✓</span><h2>${t('contest.successTitle')}</h2>
  <p>${t('contest.successNote')}</p>
  <p class="request-code"><span>${t('contest.code')}</span><bdi id="contest-code"></bdi></p>
  <div class="actions start"><a id="contest-wa" class="button" target="_blank" rel="noopener">${t('contest.wa')}</a>
  <a class="button ghost" href="/">${t('nav.home')}</a></div></div></section></section>`;
  const form = document.querySelector('#contest-form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    const status = document.querySelector('#contest-status');
    message(status, t('contest.sending'));
    const data = Object.fromEntries(new FormData(form));
    const payload = {
      name: String(data.name || '').trim(), phone: String(data.phone || '').trim(),
      country: String(data.country || '').trim(), friends: String(data.friends || '').trim(),
      submission_key: crypto.randomUUID?.()
    };
    try {
      const result = await api('/api/contest', payload);
      document.querySelector('#contest-code').textContent = result.code;
      const text = t('contest.waText', { name: payload.name, code: result.code, country: payload.country });
      document.querySelector('#contest-wa').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
      form.hidden = true;
      document.querySelector('#contest-success').hidden = false;
    } catch (error) {
      button.disabled = false;
      message(status, error.message, true);
    }
  });
}


/* ================= 12 — الموجّه ================= */
/* ================= 13 — حساب الطالب ================= */
/* Student accounts: optional sign-in (never forced to browse or request).
   The account keeps the student's requests, profile and server-side saves;
   guest saves stay in localStorage and are merged into the account once on
   sign-in. Auth is the server-set HttpOnly ub-student cookie, like the
   team ub-admin cookie but a separate name and table. */
function renderStudentAuth(version, mode) {
  main.innerHTML = `<section class="view">${pageHeader({ title: t('stu.title'), sub: t('stu.sub'), photo: '/assets/campus.jpg?v=2' })}
  <div class="workspace-grid">
  <section class="card" id="auth-login"><h2>${t('stu.login')}</h2>
    <form id="student-login"><div class="form-grid">
      ${field('email', t('stu.email'), 'type="email" required maxlength="120" dir="ltr" autocomplete="email"')}
      ${field('password', t('stu.password'), 'type="password" required autocomplete="current-password"')}
    </div><button class="button gold">${t('stu.login')}</button><p class="notice" role="status"></p></form>
    <p class="small"><a href="#" id="show-reset">${t('stu.forgot')}</a> · <a href="#" id="show-register">${t('stu.noAccount')}</a></p></section>
  <section class="card" id="auth-register" hidden><h2>${t('stu.register')}</h2>
    <form id="student-register"><div class="form-grid">
      ${field('name', t('stu.name'), 'required maxlength="90" autocomplete="name"')}
      ${field('email', t('stu.email'), 'type="email" required maxlength="120" dir="ltr" autocomplete="email"')}
      ${field('password', t('stu.password'), 'type="password" required autocomplete="new-password"')}
      ${field('phone', t('stu.phone'), 'maxlength="24" dir="ltr" autocomplete="tel"')}
    </div><button class="button gold">${t('stu.register')}</button><p class="notice" role="status"></p></form>
    <p class="small"><a href="#" id="show-login">${t('stu.haveAccount')}</a></p></section>
  <section class="card" id="auth-reset" hidden><h2>${t('stu.resetTitle')}</h2>
    <form id="student-reset-request"><div class="form-grid">
      ${field('email', t('stu.email'), 'type="email" required maxlength="120" dir="ltr"')}
    </div><button class="button">${t('stu.sendCode')}</button><p class="notice" role="status"></p></form>
    <form id="student-reset" hidden><div class="form-grid">
      ${field('code', t('stu.code'), 'required maxlength="6" inputmode="numeric" dir="ltr"')}
      ${field('new_password', t('stu.newPassword'), 'type="password" required autocomplete="new-password"')}
    </div><button class="button gold">${t('stu.resetAction')}</button><p class="notice" role="status"></p></form>
    <p class="small"><a href="#" id="show-login-2">${t('stu.haveAccount')}</a></p></section>
  </div></section>`;
  const show = id => { ['auth-login', 'auth-register', 'auth-reset'].forEach(x => { document.getElementById(x).hidden = x !== id; }); };
  document.querySelector('#show-register').addEventListener('click', e => { e.preventDefault(); show('auth-register'); });
  document.querySelector('#show-login').addEventListener('click', e => { e.preventDefault(); show('auth-login'); });
  document.querySelector('#show-login-2').addEventListener('click', e => { e.preventDefault(); show('auth-login'); });
  document.querySelector('#show-reset').addEventListener('click', e => { e.preventDefault(); show('auth-reset'); });
  if (mode === 'register') show('auth-register');
  document.querySelector('#student-login').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target; const feedback = form.querySelector('.notice');
    const btn = form.querySelector('button'); btn.disabled = true;
    try {
      await api('/api/student/login', Object.fromEntries(new FormData(form)));
      clearStudentCache();
      await syncLocalSaves();
      render();
    } catch (error) { message(feedback, error.message, true); btn.disabled = false; }
  });
  document.querySelector('#student-register').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target; const feedback = form.querySelector('.notice');
    const btn = form.querySelector('button'); btn.disabled = true;
    try {
      await api('/api/student/register', Object.fromEntries(new FormData(form)));
      clearStudentCache();
      await syncLocalSaves();
      message(feedback, t('stu.registered'));
      setTimeout(() => render(), 700);
    } catch (error) { message(feedback, error.message, true); btn.disabled = false; }
  });
  document.querySelector('#student-reset-request').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target; const feedback = form.querySelector('.notice');
    try {
      await api('/api/student/reset-request', { email: form.elements.email.value.trim() });
      message(feedback, t('stu.resetSent'));
      document.querySelector('#student-reset').hidden = false;
    } catch (error) { message(feedback, error.message, true); }
  });
  document.querySelector('#student-reset').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target; const feedback = form.querySelector('.notice');
    try {
      const email = document.querySelector('#student-reset-request').elements.email.value.trim();
      await api('/api/student/reset', { email, code: form.elements.code.value.trim(), new_password: form.elements.new_password.value });
      message(feedback, t('stu.resetDone'));
      setTimeout(() => show('auth-login'), 900);
    } catch (error) { message(feedback, error.message, true); }
  });
}
async function accountPage(version) {
  const stu = await loadStudent();
  if (version !== routeVersion) return;
  if (!stu) { renderStudentAuth(version, 'login'); return; }
  const me = stu;
  main.innerHTML = `<section class="view">${pageHeader({ title: t('stu.title'), sub: t('stu.welcome', { name: me.name }), photo: '/assets/campus.jpg?v=2' })}
  ${me.email_verified ? '' : `<div class="card"><h2>${t('stu.verify')}</h2>
    <p class="muted">${t('stu.notVerified')} ${studentEmailConfigured ? t('stu.codeSent') : t('stu.codeNotSent')}</p>
    <form id="verify-form"><div class="form-grid">${field('code', t('stu.code'), 'required maxlength="6" inputmode="numeric" dir="ltr" autocomplete="one-time-code"')}
    </div><div class="actions start"><button class="button gold">${t('stu.verify')}</button>
    <button class="button ghost" type="button" id="resend-code">${t('stu.resend')}</button></div><p class="notice" role="status"></p></form></div>`}
  <div class="actions start"><a class="button gold" href="/account/requests">${t('stu.myRequests')}</a>
  <a class="button ghost" href="/account/saved">${t('stu.mySaved')}</a>
  <button class="button ghost" type="button" id="student-logout">${t('stu.logout')}</button></div>
  <div class="workspace-grid"><section class="card"><h2>${t('stu.profile')}</h2>
  <form id="student-profile"><div class="form-grid">
    ${field('name', t('stu.name'), 'required maxlength="90"')}
    <label class="field">${t('stu.email')}<input name="email" type="email" value="${esc(me.email)}" disabled dir="ltr"></label>
    ${field('phone', t('stu.phone'), 'maxlength="24" dir="ltr"')}
    <label class="field">${t('stu.targetCountry')}<select name="target_country"><option value="">${t('stu.noTarget')}</option></select></label>
    <label class="field">${t('stu.targetStage')}<select name="target_stage"><option value="">${t('stu.noTarget')}</option>
      <option value="بكالوريوس">${levelName('بكالوريوس')}</option><option value="ماجستير">${levelName('ماجستير')}</option><option value="دكتوراه">${levelName('دكتوراه')}</option></select></label>
    ${field('target_budget', t('stu.targetBudget'), 'type="number" min="0" max="10000000" step="1"')}
  </div><button class="button ghost">${t('stu.save')}</button><p class="notice" role="status"></p></form></section>
  <section class="card"><h2>${t('stu.changePw')}</h2>
  <form id="student-password"><div class="form-grid">
    ${field('current', t('stu.currentPw'), 'type="password" required autocomplete="current-password"')}
    ${field('new', t('stu.newPassword'), 'type="password" required autocomplete="new-password"')}
  </div><button class="button ghost">${t('stu.changePw')}</button><p class="notice" role="status"></p></form></section></div>
  </section>`;
  const profileForm = document.querySelector('#student-profile');
  profileForm.elements.name.value = me.name;
  profileForm.elements.phone.value = me.phone || '';
  profileForm.elements.target_budget.value = me.target_budget ?? '';
  loadCatalog().then(catalog => {
    if (version !== routeVersion) return;
    const sel = profileForm.elements.target_country;
    (catalog.countries || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id; opt.textContent = countryName(c);
      if (c.id === me.target_country) opt.selected = true;
      sel.appendChild(opt);
    });
    profileForm.elements.target_stage.value = me.target_stage || '';
  }).catch(() => {});
  const verifyForm = document.querySelector('#verify-form');
  if (verifyForm) verifyForm.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = verifyForm.querySelector('.notice');
    try {
      await api('/api/student/verify', { email: me.email, code: verifyForm.elements.code.value.trim() });
      message(feedback, t('stu.verified'));
      clearStudentCache();
      setTimeout(() => render(), 700);
    } catch (error) { message(feedback, error.message, true); }
  });
  document.querySelector('#resend-code')?.addEventListener('click', async () => {
    const feedback = document.querySelector('#verify-form .notice');
    try {
      const r = await api('/api/student/resend-code', { email: me.email });
      message(feedback, r.emailSent ? t('stu.resent') : t('stu.codeNotSent'));
    } catch (error) { message(feedback, error.message, true); }
  });
  document.querySelector('#student-logout').addEventListener('click', async () => {
    await api('/api/student/logout', {}).catch(() => {});
    clearStudentCache();
    render();
  });
  profileForm.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = profileForm.querySelector('.notice');
    try {
      const data = Object.fromEntries(new FormData(profileForm));
      const budget = (data.target_budget || '').trim();
      const result = await api('/api/student/profile', { ...data, target_budget: budget === '' ? null : Number(budget) });
      clearStudentCache();
      currentStudent = result.student;
      message(feedback, t('stu.saved'));
    } catch (error) { message(feedback, error.message, true); }
  });
  const passwordForm = document.querySelector('#student-password');
  passwordForm.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = passwordForm.querySelector('.notice');
    try {
      await api('/api/student/password', Object.fromEntries(new FormData(passwordForm)));
      message(feedback, t('stu.pwChanged'));
      clearStudentCache();
      setTimeout(() => render(), 900);
    } catch (error) { message(feedback, error.message, true); }
  });
}
function studentLoginPrompt() {
  return `<section class="view"><div class="card"><p>${t('stu.loginNeeded')}</p><div class="actions start"><a class="button gold" href="/account">${t('stu.login')}</a></div></div></section>`;
}
async function accountRequestsPage(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  const stu = await loadStudent();
  if (version !== routeVersion) return;
  if (!stu) { main.innerHTML = studentLoginPrompt(); return; }
  let data;
  try { data = await api('/api/student/requests'); } catch (error) {
    if (version === routeVersion) main.innerHTML = `<section class="view"><p class="notice error" role="alert">${esc(error.message)}</p></section>`;
    return;
  }
  if (version !== routeVersion) return;
  const rows = data.requests || [];
  main.innerHTML = `<section class="view">${pageHeader({ title: t('stu.myRequests'), sub: t('stu.welcome', { name: stu.name }), photo: '/assets/campus.jpg?v=2' })}
  <div class="actions start"><a class="button ghost" href="/account">${t('stu.profile')}</a><a class="button ghost" href="/account/saved">${t('stu.mySaved')}</a></div>
  ${rows.length ? rows.map(r => `<article class="card admin-item"><div class="row"><h3>${esc((r.items || []).map(i => i.name).join(' + '))}</h3><span class="badge">${esc(statusName(r.status))}</span></div>
    <p class="small muted">${esc(r.created || '')} · ${t('tr.total')} ${money(r.total || 0)}${r.has_quote ? t('req.plusQuote') : ''}</p>
    <div class="actions start"><a class="button ghost" href="/track?code=${esc(r.id)}">${t('stu.trackLink')}</a></div></article>`).join('')
    : `<div class="card"><p>${t('stu.noRequests')}</p><div class="actions start"><a class="button gold" href="/request">${t('nav.cta')}</a></div></div>`}
  </section>`;
}
async function accountSavedPage(version) {
  main.innerHTML = `<section class="view"><div class="card"><p class="muted">${t('common.loading')}</p></div></section>`;
  const stu = await loadStudent();
  if (version !== routeVersion) return;
  if (!stu) { main.innerHTML = studentLoginPrompt(); return; }
  let saved, schData, catalog;
  try { [saved, schData, catalog] = await Promise.all([api('/api/student/saved'), loadScholarships(), loadCatalog()]); } catch (error) {
    if (version === routeVersion) main.innerHTML = `<section class="view"><p class="notice error" role="alert">${esc(error.message)}</p></section>`;
    return;
  }
  if (version !== routeVersion) return;
  const items = saved.items || [];
  const schSaved = items.filter(x => x.kind === 'scholarship').map(x => ({ item: (schData.items || []).find(i => i.id === x.item_id), meta: x })).filter(x => x.item);
  const uniSaved = items.filter(x => x.kind === 'university').map(x => {
    for (const c of catalog.countries || []) { const u = (c.universities || []).find(u => u.photo === x.item_id); if (u) return { country: c, uni: u, meta: x }; }
    return null;
  }).filter(Boolean);
  const withDeadlines = schSaved.filter(x => x.item.deadline && daysUntil(x.item.deadline) !== null && daysUntil(x.item.deadline) >= 0)
    .sort((a, b) => daysUntil(a.item.deadline) - daysUntil(b.item.deadline));
  main.innerHTML = `<section class="view">${pageHeader({ title: t('stu.mySaved'), sub: t('stu.welcome', { name: stu.name }), photo: '/assets/campus.jpg?v=2' })}
  <div class="actions start"><a class="button ghost" href="/account">${t('stu.profile')}</a><a class="button ghost" href="/account/requests">${t('stu.myRequests')}</a></div>
  <div class="section-title"><h2>${t('stu.savedDeadlines')}</h2><p class="muted">${t('sch.myDeadlinesSub')}</p></div>
  ${withDeadlines.length ? `<div class="closing-list">${withDeadlines.map(x => closingRow({
    days: daysUntil(x.item.deadline),
    badge: `${schCountryLabel(x.item)} · ${fundingLabel(x.item)}`,
    title: schTitle(x.item), deadline: x.item.deadline, window: '',
    sub: t('sch.myLastDate', { date: formatDateAr(x.item.deadline) }),
    extra: `<p class="small">${t('sch.myReqStatus')} <strong>${esc({ saved: t('sch.myStatus.saved'), applying: t('sch.myStatus.applying'), submitted: t('sch.myStatus.submitted') }[x.meta.status] || t('sch.myStatus.saved'))}</strong></p>`,
    action: `<button class="button ghost" type="button" data-ics="${esc(x.item.id)}">${t('sch.myAddICS')}</button>`
  })).join('')}</div>`
    : `<p class="muted">${t('sch.myNoDeadlines')}</p>`}
  <div class="section-title world-title"><h2>${t('stu.savedSch')} (${schSaved.length})</h2></div>
  ${schSaved.length ? `<div class="grid three">${schSaved.map(x => photoCard({
    img: schThumb(x.item),
    badges: `<span class="flag-badge">${schFlag(x.item)}</span>`,
    extraClass: 'sch-card',
    body: `<span class="badge ${fundingClass(x.item)}">${esc(fundingLabel(x.item))} · ${esc(schCountryLabel(x.item))}</span>
    <h3>${esc(schTitle(x.item))}</h3>
    <p class="small"><strong>${t('sch.coverage')}</strong> ${esc(schCoverage(x.item))}</p>
    <p class="small sch-deadline" data-countdown="${esc(x.item.deadline || '')}" data-window="${esc(schWindow(x.item))}">${countdownText(x.item)}</p>
    <label class="field">${t('sch.myReqStatus')}<select data-status-srv="${esc(x.item.id)}">
      <option value="saved" ${x.meta.status === 'saved' ? 'selected' : ''}>${t('sch.myStatus.saved')}</option>
      <option value="applying" ${x.meta.status === 'applying' ? 'selected' : ''}>${t('sch.myStatus.applying')}</option>
      <option value="submitted" ${x.meta.status === 'submitted' ? 'selected' : ''}>${t('sch.myStatus.submitted')}</option>
    </select></label>
    <label class="field">${t('sch.myNote')}<textarea data-note-srv="${esc(x.item.id)}" maxlength="500" placeholder="${esc(t('sch.myNotePh'))}">${esc(x.meta.note || '')}</textarea></label>
    <div class="actions start"><a class="button ghost" href="/scholarships?id=${encodeURIComponent(x.item.id)}">${t('sch.details')}</a>
    <button class="button ghost danger" type="button" data-remove-srv="${esc(x.item.id)}">${t('sch.myRemove')}</button></div>`
  })).join('')}</div>`
    : `<div class="card"><p>${t('stu.noSaved')}</p></div>`}
  <div class="section-title world-title"><h2>${t('stu.savedUni')} (${uniSaved.length})</h2></div>
  ${uniSaved.length ? `<div class="grid three">${uniSaved.map(x => photoCard({
    img: uniThumb(x.uni),
    badges: `<span class="flag-badge">${esc(x.country.flag || '')}</span>`,
    extraClass: 'destination eb-uni-card',
    body: `<h3>${esc(uniName(x.uni))}</h3>
    <p class="eb-uni-meta">${esc(x.country.flag || '')} ${esc(countryName(x.country))} · ${esc(uniCity(x.uni))} · ${esc(kindName(x.uni.kind || ''))}</p>
    <p class="small"><strong>${t('uni.tuition')}</strong> ${esc(uniTuition(x.uni))}</p>
    <div class="actions start"><a class="button ghost" href="/universities?country=${encodeURIComponent(x.country.id)}&university=${encodeURIComponent(uniName(x.uni))}">${t('common.details')}</a>
    <button class="button ghost danger" type="button" data-remove-uni="${esc(x.uni.photo)}">${t('sch.myRemove')}</button></div>`
  })).join('')}</div>` : ''}
  </section>`;
  main.querySelectorAll('[data-status-srv]').forEach(sel => sel.addEventListener('change', async () => {
    const card = sel.closest('.sch-card');
    const note = card ? (card.querySelector('[data-note-srv]')?.value || '') : '';
    try { await api('/api/student/saved', { kind: 'scholarship', item_id: sel.dataset.statusSrv, status: sel.value, note }); } catch (e) { alert(e.message); }
  }));
  main.querySelectorAll('[data-note-srv]').forEach(area => area.addEventListener('change', async () => {
    const card = area.closest('.sch-card');
    const status = card ? (card.querySelector('[data-status-srv]')?.value || 'saved') : 'saved';
    try { await api('/api/student/saved', { kind: 'scholarship', item_id: area.dataset.noteSrv, status, note: area.value }); } catch (e) { alert(e.message); }
  }));
  main.querySelectorAll('[data-remove-srv]').forEach(btn => btn.addEventListener('click', async () => {
    try { await api('/api/student/saved/remove', { kind: 'scholarship', item_id: btn.dataset.removeSrv }); render(); } catch (e) { alert(e.message); }
  }));
  main.querySelectorAll('[data-remove-uni]').forEach(btn => btn.addEventListener('click', async () => {
    try { await api('/api/student/saved/remove', { kind: 'university', item_id: btn.dataset.removeUni }); render(); } catch (e) { alert(e.message); }
  }));
  main.querySelectorAll('[data-ics]').forEach(btn => btn.addEventListener('click', () => {
    const item = (schData.items || []).find(i => i.id === btn.dataset.ics);
    if (item) downloadICS(item);
  }));
  watchImgs(main);
  startCountdowns();
}

/* ---------------- router ---------------- */
const routes = { '/': home, '/universities': universities, '/assistant': chat, '/services': services, '/request': requestPage, '/track': track, '/admin': admin, '/news': newsPage, '/scholarships': scholarshipsPage, '/closing-soon': closingSoonPage, '/my-space': mySpacePage, '/contest': contestPage, '/account': accountPage, '/account/requests': accountRequestsPage, '/account/saved': accountSavedPage };
async function render() {
  const version = ++routeVersion;
  if (window.__ubTimer) { clearInterval(window.__ubTimer); window.__ubTimer = null; }
  if (window.__ubCountdown) { clearInterval(window.__ubCountdown); window.__ubCountdown = null; }
  const pathname = location.pathname;
  // /team is an old alias of the team login: never render anything for it
  // in the SPA — the server 302s it to /admin; this guard covers a cached
  // shell or client-side navigation reaching /team anyway.
  if (pathname === '/team') { location.replace('/admin'); return; }
  document.querySelectorAll('.nav nav a').forEach(link => {
    if (link.getAttribute('href') === pathname) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  try {
    await (routes[pathname] || home)(version);
  } catch (error) {
    if (version === routeVersion) main.innerHTML = `<p class="notice error" role="alert">${esc(error.message || t('common.loadError'))}</p>`;
  }
}
window.addEventListener('popstate', render);
// First paint must not wait for the API: render immediately, and refresh the
// request page if the integrations config arrives with payment enabled.
api('/api/integrations').then(config => { const hadPayment = integrations.payment; Object.assign(integrations, config); if (config.payment !== hadPayment && location.pathname === '/request') render(); }).catch(() => {});
render();
renderCompareFloat();

/* ترجمة الهيدر والتذييل الثابتين وربط مبدّلَي اللغة والسمة (ظاهران في كل الصفحات) */
function applyChrome() {
  document.title = t('meta.title');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  const langBtn = document.querySelector('#lang-toggle');
  if (langBtn) langBtn.textContent = currentLang() === 'ar' ? 'English' : 'العربية';
  applyTheme(currentTheme());
}
document.querySelector('#lang-toggle')?.addEventListener('click', () => setLang(currentLang() === 'ar' ? 'en' : 'ar'));
document.querySelector('#theme-toggle')?.addEventListener('click', () => applyTheme(currentTheme() === 'dark' ? 'light' : 'dark'));
applyChrome();
