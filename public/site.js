const main = document.querySelector('#main');
const parameters = () => new URLSearchParams(location.search);
const money = price => new Intl.NumberFormat('ar-EG').format(price) + ' جنيه';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const priceLabel = (price, mode) => mode === 'quote' ? 'حسب عرض السعر' : (mode === 'from' ? 'يبدأ من ' : '') + (price === 0 ? 'مجانًا' : money(price));
const field = (name, label, attributes = '') => `<label class="field">${label}<input name="${name}" ${attributes}></label>`;
let token = sessionStorage.getItem('ub-beta-admin') || '';
let currentMember = null;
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
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST', headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'حدث خطأ.'), { status: response.status, data });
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
  if (!catalogPromise) catalogPromise = api('/api/catalog').then(data => { catalogData = data; return data; });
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
function newsPhoto(item) {
  return item && item.photo ? `/assets/unis/${encodeURIComponent(item.photo)}.jpg` : '/assets/campus.jpg';
}
function newsCard(item, featured) {
  const external = item.link && item.link.startsWith('http');
  const link = `<a class="button ${featured ? 'gold' : 'ghost'}" href="${esc(item.link || '/news')}"${external ? ' target="_blank" rel="noopener"' : ''}>${esc(item.linkLabel || 'اقرأ المزيد')}</a>`;
  if (featured) return `<article class="card news-featured"><div class="uni-photo"><img src="${IMG_PLACEHOLDER}" data-src="${newsPhoto(item)}" alt="" decoding="async" data-fb="/assets/campus.jpg"></div><div class="copy"><span class="badge gold-badge">${esc(item.tag || '')}</span><h3>${esc(item.title)}</h3><p class="muted">${esc(item.summary)}</p><p class="small muted">${esc(item.date || '')}</p>${link}</div></article>`;
  return `<article class="card news-row"><div class="news-thumb"><img src="${IMG_PLACEHOLDER}" data-src="${newsPhoto(item)}" alt="" decoding="async" data-fb="/assets/campus.jpg"></div><div class="copy"><span class="badge">${esc(item.tag || '')}</span><h3>${esc(item.title)}</h3><p class="small muted">${esc(item.summary)}</p><p class="small muted">${esc(item.date || '')}</p>${link}</div></article>`;
}
async function newsPage(version) {
  const data = await loadNews();
  if (version !== routeVersion) return;
  const items = [...(data.items || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const [first, ...rest] = items;
  const groups = newsGroups(rest);
  main.innerHTML = `<section class="view"><div class="section-title"><h1>الموجز — آخر الأخبار</h1>
  <p class="muted">مواعيد التقديم والمنح والتأشيرات للدراسة بالخارج — من مصادر رسمية، ومحدّثة باستمرار.</p></div>
  ${first ? newsCard(first, true) : '<p class="muted">لا توجد أخبار حاليًا.</p>'}
  ${groups.map(g => `<h2 class="news-group-title">${esc(g.label)}</h2><div class="news-list">${g.items.map(item => newsCard(item, false)).join('')}</div>`).join('')}</section>`;
  watchImgs(main);
}
const NEWS_COUNTRY_ORDER = [['italy', 'إيطاليا'], ['germany', 'ألمانيا'], ['romania', 'رومانيا']];
function newsGroups(items, perGroup) {
  const sorted = [...(items || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const groups = NEWS_COUNTRY_ORDER.map(([code, label]) => ({ label, items: sorted.filter(i => i.country === code) })).filter(g => g.items.length);
  const rest = sorted.filter(i => !NEWS_COUNTRY_ORDER.some(([code]) => i.country === code));
  if (rest.length) groups.push({ label: 'باقي الدول', items: rest });
  return perGroup ? groups.map(g => ({ ...g, items: g.items.slice(0, perGroup) })) : groups;
}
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
  return uni && uni.photo ? `/assets/unis/${encodeURIComponent(uni.photo)}.jpg` : '/assets/campus.jpg';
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

/* ---------------- home ---------------- */
async function home(version) {
  const catalog = await loadCatalog();
  if (version !== routeVersion) return;
  const countries = catalog.countries || [];
  const majors = [...new Set(countries.flatMap(c => c.majors || []))];
  const totalUnis = countries.reduce((n, c) => n + (c.universities || []).length, 0);
  main.innerHTML = `<div class="view"><section class="hero hero-dark"><div><h1>ادرس في <span class="gold-text">الخارج</span></h1>
  <p>نرشدك لأفضل الجامعات حول العالم — استشارة، تقديم، تأشيرة وسكن. كتالوج ${countries.length} دولة و${totalUnis} جامعة ببيانات موثقة.</p>
  <div class="hero-search"><input id="hero-q" placeholder="ابحث عن جامعة، دولة، أو تخصص..." aria-label="ابحث عن جامعة أو تخصص"><button class="button gold" id="hero-search-btn" type="button">بحث</button></div>
  <div class="hero-stats"><span><b>${countries.length}</b> دولة</span><span><b>${totalUnis}</b> جامعة</span><span><b>50 جنيه</b> تبدأ الاستشارة</span></div>
  <div class="actions start"><a class="button gold" href="/assistant">ابدأ مع المساعد الذكي ✦</a><a class="button ghost light" href="/universities">استكشف الجامعات</a></div></div>
  <div class="photo hero-photo hero-photo-night" role="img" aria-label="جامعة سابينزا ليلًا"></div></section>
  <section class="home-news"><div class="section-title"><h2>الموجز — آخر أخبار الدراسة</h2><p class="muted">مواعيد ومنح وتأشيرات — محدّثة من مصادر رسمية.</p></div><div id="home-news-list"></div><div class="center"><a class="button gold" href="/news">كل الأخبار</a></div></section>
  <section class="offers"><div class="section-title"><h2>عروض يوني بريدج</h2><p class="muted">عروض لفترة محدودة — لحقها قبل ما تخلص.</p></div><div class="grid two">
  <article class="card offer-card offer-gold"><span class="badge gold-badge">مسابقة · الفائز 23 ديسمبر</span><h3>مراجعة ملف تقديمك كاملة مجانًا</h3><p class="muted">تابع الصفحة، ومنشن 3 من صحابك، واكتب اسم الدولة اللي نفسك تدرس فيها.</p><a class="button gold" href="https://www.facebook.com/unibridgee" target="_blank" rel="noopener">شارك في المسابقة</a></article>
  <article class="card offer-card"><span class="badge">استشارة · 50 جنيه بس</span><h3>استشارة دراسة بالخارج</h3><p class="muted">اسأل عن أي دولة أو جامعة، واعرف شروطها وتكاليفها ومواعيدها.</p><a class="button" href="/request?service=consult">احجز استشارتك</a></article>
  </div></section>
  <section class="card filter-strip"><h2>ابدأ البحث في ٣ خطوات</h2><div class="form-grid">
    <label class="field">الدولة<select id="home-country"><option value="">كل الدول</option>${countries.map(c => `<option value="${esc(c.id)}">${esc(c.flag || '')} ${esc(c.name)}</option>`).join('')}</select></label>
    <label class="field">التخصص<select id="home-major"><option value="">كل التخصصات</option>${majors.map(m => `<option>${esc(m)}</option>`).join('')}</select></label>
    <label class="field">نوع الوجهة<select id="home-scope"><option value="">محلية ودولية</option><option value="local">محلية (مصر)</option><option value="international">دولية</option></select></label>
  </div><div class="request-actions"><button class="button" id="home-search" type="button">ابحث في الجامعات</button>
  <a class="button ghost" href="/assistant">أو اسأل المساعد مجانًا</a></div></section>
  <section><div class="section-title"><h2>دول الكتالوج</h2></div><div class="grid three">
  ${countries.map(c => countryCard(c)).join('')}
  </div></section>
  <section class="home-scholarships"><div class="section-title"><h2>المنح الدراسية</h2><p class="muted">منح حكومية بتمويل كامل — مواعيدها من مصادر رسمية.</p></div><div id="home-scholarships-list" class="grid three"></div></section>
  <section class="home-services"><div class="section-title"><h2>خدماتنا وأسعارنا</h2><p class="muted">أسعار واضحة من أول يوم — بدون مفاجآت.</p></div><div id="home-services-list" class="service-rows"></div><div class="center"><a class="button gold" href="/services">كل الخدمات والأسعار</a></div></section></div>`;
  watchImgs(main);
  loadNews().then(data => {
    if (version !== routeVersion) return;
    const list = document.querySelector('#home-news-list');
    if (!list) return;
    list.innerHTML = newsGroups(data.items || [], 3).map(g => `<h3 class="news-group-title">${esc(g.label)}</h3><div class="news-list">${g.items.map(item => newsCard(item, false)).join('')}</div>`).join('');
    watchImgs(main);
  }).catch(() => {});
  loadScholarships().then(data => {
    if (version !== routeVersion) return;
    const sch = document.querySelector('#home-scholarships-list');
    if (!sch) return;
    sch.innerHTML = (data.items || []).map(i => {
      const external = i.link && i.link.startsWith('http');
      return `<article class="card scholarship-card"><span class="badge gold-badge">${esc(i.tag || 'منحة')}</span><h3>${esc(i.title)}</h3><p class="small muted">${esc(i.summary)}</p><p class="small"><strong>التغطية:</strong> ${esc(i.coverage || '')}</p><p class="small"><strong>الموعد:</strong> ${esc(i.window || '')}</p><a class="button ghost" href="${esc(i.link || '/news')}"${external ? ' target="_blank" rel="noopener"' : ''}>${esc(i.linkLabel || 'التفاصيل')}</a></article>`;
    }).join('');
  }).catch(() => {});
  loadServices().then(data => {
    if (version !== routeVersion) return;
    const list = document.querySelector('#home-services-list');
    if (!list) return;
    list.innerHTML = `<div class="service-row"><span class="service-num">01</span><div><h3>المساعد الذكي واستكشاف الجامعات</h3><p class="muted">اسأل عن أي دولة أو جامعة — فوري ومجاني.</p></div><div class="service-side"><strong>مجانًا</strong><a class="button gold" href="/assistant">ابدأ الآن</a></div></div>` + (data.services || []).slice(0, 4).map((s, i) => `<div class="service-row"><span class="service-num">${String(i + 2).padStart(2, '0')}</span><div><h3>${esc(s.name)}</h3><p class="muted">${esc(s.duration)}</p></div><div class="service-side"><strong>${priceLabel(s.price, s.mode)}</strong><a class="button gold" href="/request?service=${encodeURIComponent(s.id)}">${s.mode === 'quote' ? 'اطلب عرض سعر' : 'اطلب الخدمة'}</a></div></div>`).join('');
  }).catch(() => {});
  document.querySelector('#hero-search-btn').addEventListener('click', () => {
    const q = document.querySelector('#hero-q').value.trim();
    navigate('/universities' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });
  document.querySelector('#hero-q').addEventListener('keydown', event => { if (event.key === 'Enter') document.querySelector('#hero-search-btn').click(); });
  document.querySelector('#home-search').addEventListener('click', () => {
    const query = new URLSearchParams();
    const country = document.querySelector('#home-country').value;
    const major = document.querySelector('#home-major').value;
    const scope = document.querySelector('#home-scope').value;
    if (country) query.set('country', country);
    if (major) query.set('major', major);
    if (scope) query.set('scope', scope);
    navigate('/universities' + (query.toString() ? '?' + query : ''));
  });
}
function countryCard(c) {
  const first = (c.universities || [])[0];
  return `<article class="card destination"><div class="uni-photo"><img src="${IMG_PLACEHOLDER}" data-src="${uniPhoto(first)}" alt="" decoding="async" data-fb="/assets/campus.jpg"><span class="flag-badge">${esc(c.flag || '')}</span></div>
  <div class="copy"><h3>${esc(c.flag || '')} ${esc(c.name)}</h3>
  <p class="small muted">${(c.universities || []).length} جامعة · ${c.local ? 'وجهة محلية' : 'وجهة دولية'} · ${(c.majors || []).length} تخصصًا</p>
  <div class="actions start"><a class="button ghost" href="/universities?country=${encodeURIComponent(c.id)}">التفاصيل والجامعات</a>
  <a href="/assistant?q=${encodeURIComponent('عايز أعرف تفاصيل الدراسة في ' + c.name)}">اسأل المساعد</a></div></div></article>`;
}

/* ---------------- universities ---------------- */
function uniCard(country, uni) {
  return `<article class="card destination"><div class="uni-photo"><img src="${IMG_PLACEHOLDER}" data-src="${uniPhoto(uni)}" alt="" decoding="async" data-fb="/assets/campus.jpg"></div>
  <div class="copy"><h3>${esc(uni.name)}</h3>
  <p class="small muted">${esc(country.flag || '')} ${esc(country.name)} · ${esc(uni.city || '')} · ${esc(uni.kind || '')}</p>
  <p class="small"><strong>الرسوم الدراسية:</strong> ${esc(uni.tuition || '')}</p>
  <p class="small muted">لغة الدراسة: ${esc((uni.studyLanguages || []).join('، '))}</p>
  <div class="actions start"><a class="button ghost" href="/universities?country=${encodeURIComponent(country.id)}&university=${encodeURIComponent(uni.name)}">تفاصيل الجامعة</a>
  <a class="button" href="/request?country=${encodeURIComponent(country.name)}&university=${encodeURIComponent(uni.name)}">قدّم من خلالنا</a></div></div></article>`;
}
async function universities(version) {
  const catalog = await loadCatalog();
  if (version !== routeVersion) return;
  const params = parameters();
  const countries = catalog.countries || [];
  const country = countries.find(c => c.id === params.get('country'));
  const uniName = params.get('university');
  if (country && uniName) {
    const uni = (country.universities || []).find(u => u.name === uniName);
    if (uni) return universityDetail(country, uni);
  }
  if (country && !params.get('major') && !params.get('scope') && !params.get('q')) return countryDetail(country, catalog);
  const majors = [...new Set(countries.flatMap(c => [...(c.majors || []), ...(c.universities || []).flatMap(u => u.programs || [])]))].sort();
  const languages = [...new Set(countries.flatMap(c => (c.universities || []).flatMap(u => u.studyLanguages || [])))];
  const stages = ['بكالوريوس', 'ماجستير', 'دكتوراه'];
  main.innerHTML = `<section class="view"><div class="section-title"><h1>الجامعات والوجهات</h1>
  <p class="muted">ابحث بالدولة أو التخصص أو لغة الدراسة، وافتح صفحة أي جامعة لعرض شروطها وفترات تقديمها.</p></div>
  <div class="card filter-bar"><div class="form-grid">
    <label class="field">بحث بالاسم أو المدينة<input id="f-q" value="${esc(params.get('q') || '')}" placeholder="مثال: سابينزا، ميلانو…"></label>
    <label class="field">الدولة<select id="f-country"><option value="">كل الدول</option>${countries.map(c => `<option value="${esc(c.id)}" ${params.get('country') === c.id ? 'selected' : ''}>${esc(c.flag || '')} ${esc(c.name)}</option>`).join('')}</select></label>
    <label class="field">التخصص<select id="f-major"><option value="">كل التخصصات</option>${majors.map(m => `<option ${params.get('major') === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
    <label class="field">نوع الوجهة<select id="f-scope"><option value="">الكل</option><option value="local" ${params.get('scope') === 'local' ? 'selected' : ''}>محلية</option><option value="international" ${params.get('scope') === 'international' ? 'selected' : ''}>دولية</option></select></label>
    <label class="field">لغة الدراسة<select id="f-language"><option value="">الكل</option>${languages.map(l => `<option>${esc(l)}</option>`).join('')}</select></label>
    <label class="field">نوع الجامعة<select id="f-kind"><option value="">الكل</option><option>حكومية</option><option>خاصة</option></select></label>
    <label class="field">المرحلة<select id="f-stage"><option value="">الكل</option>${stages.map(s => `<option>${s}</option>`).join('')}</select></label>
  </div><div class="filters check-filters">
    <label><input type="checkbox" id="f-nolang"> قبول من غير شهادة لغة / بـ MOI</label>
    <label><input type="checkbox" id="f-prep"> فيها سنة تحضيرية</label>
  </div><p id="f-count" class="small muted"></p></div>
  <div id="uni-results" class="grid three"></div>
  <div class="center"><button id="more-unis" class="button ghost">عرض المزيد</button></div>
  <div class="section-title world-title"><h2>دول العالم خارج الكتالوج</h2><p class="muted">المساعد عنده معلومات موثقة عن الدراسة والتوثيقات والمعادلات والترجمة المعتمدة لدول تانية كتير — اسأله عن أي دولة.</p></div>
  <div class="grid three">${(catalog.world || []).map(w => `<article class="card"><h3>${esc(w.name)}</h3><p class="small muted">دراسة · توثيقات · معادلات · ترجمة معتمدة</p><a class="button ghost" href="/assistant?q=${encodeURIComponent('عايز أعرف تفاصيل الدراسة في ' + w.name)}">اسأل المساعد عن ${esc(w.name)}</a></article>`).join('')}</div>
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
      if (els('#f-nolang').checked && !c.noLangCert && !u.moiAccepted) return false;
      if (els('#f-prep').checked && !c.prepYear) return false;
      if (major && !(u.programs || []).some(p => matchMajor(p, major))) return false;
      if (q && !norm(u.name + ' ' + (u.city || '') + ' ' + c.name + ' ' + (u.programs || []).join(' ')).includes(q)) return false;
      return true;
    });
    els('#f-count').textContent = `ظهر ${results.length} جامعة من أصل ${flat.length}.`;
    els('#uni-results').innerHTML = results.slice(0, shown).map(({ country: c, uni: u }) => uniCard(c, u)).join('') ||
      '<p class="muted">لا توجد نتائج مطابقة — جرّب تخفيف الفلاتر أو اسأل المساعد عن الدولة أو التخصص.</p>';
    const more = els('#more-unis');
    if (more) more.style.display = results.length > shown ? '' : 'none';
    watchImgs(main);
    preloadImgs(results.slice(shown, shown + 24).map(({ uni }) => uniPhoto(uni)));
  }
  ['#f-q', '#f-country', '#f-major', '#f-scope', '#f-language', '#f-kind', '#f-stage', '#f-nolang', '#f-prep']
    .forEach(id => els(id).addEventListener('input', () => { shown = 24; update(); }));
  els('#more-unis').addEventListener('click', () => { shown += 24; update(); });
  update();
}
function countryDetail(c, catalog) {
  main.innerHTML = `<section class="view"><p><a href="/universities">→ كل الجامعات والدول</a></p>
  <div class="section-title"><h1>${esc(c.flag || '')} الدراسة في ${esc(c.name)}</h1>
  <p class="muted">${c.local ? 'وجهة محلية' : 'وجهة دولية'} · ${(c.universities || []).length} جامعة في الكتالوج · آخر تحديث للبيانات: ${esc(catalog.dataUpdatedAt || '')}</p></div>
  <div class="grid two">
    ${listSection('أهم المزايا', c.advantages)}
    ${textSection('لغة الدراسة وقواعد اللغة', c.languageRule)}
    ${c.noLangCert ? textSection('القبول من غير شهادة لغة', c.noLangCertNote) : ''}
    ${c.prepYear ? textSection('السنة التحضيرية', c.prepYear) : ''}
    ${listSection('فترات التقديم', (c.applicationPeriods || []).map(p => `${p.stage}: ${p.window}${p.note ? ' — ' + p.note : ''}`))}
    ${listSection('أوراق تجهيز الملف', c.prepDocs)}
    ${(c.stageDocs || []).map(s => listSection('أوراق ' + s.stage, s.docs)).join('')}
    ${listSection('أوراق التأشيرة والإقامة', c.visaDocs)}
    ${textSection('التوثيقات', c.authInfo)}
    ${textSection(`المعادلات (${c.equivalenceBody || ''})`, c.equivalenceInfo)}
    ${textSection('الترجمة المعتمدة', c.translationInfo)}
    ${c.foreignStudents ? `<div class="detail-block"><h3>متطلبات الطلاب الوافدين</h3><p>${esc(c.foreignStudents.intro || '')}</p>${listSection('الشروط', c.foreignStudents.requirements)}${listSection('الأوراق', c.foreignStudents.documents)}</div>` : ''}
    ${textSection('ملاحظات مهمة', c.notes)}
    ${c.sources && c.sources.length ? `<div class="detail-block"><h3>المصادر الرسمية</h3><ul class="clean-list">${c.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></div>` : ''}
  </div>
  <div class="section-title world-title"><h2>جامعات ${esc(c.name)}</h2></div>
  <div class="grid three">${(c.universities || []).map(u => uniCard(c, u)).join('')}</div></section>`;
  watchImgs(main);
}
function universityDetail(c, uni) {
  main.innerHTML = `<section class="view"><p><a href="/universities?country=${encodeURIComponent(c.id)}">→ الرجوع إلى ${esc(c.name)}</a></p>
  <div class="uni-hero card"><div class="uni-photo"><img src="${uniPhoto(uni)}" alt="" data-fb="/assets/campus.jpg"></div>
  <div><h1>${esc(uni.name)}</h1><p class="muted">${esc(c.flag || '')} ${esc(c.name)} · ${esc(uni.city || '')} · ${esc(uni.kind || '')}</p>
  <p><strong>الرسوم الدراسية:</strong> ${esc(uni.tuition || '')}</p>
  <p><strong>رسوم التقديم:</strong> ${esc(uni.applicationFee || '')}</p>
  <p><strong>لغة الدراسة:</strong> ${esc((uni.studyLanguages || []).join('، '))} — ${esc(uni.language || '')}</p>
  <p><strong>إفادة MOI:</strong> ${uni.moiAccepted ? 'مقبولة غالبًا' : 'غير كافية غالبًا — شهادة لغة رسمية مطلوبة'}</p>
  <div class="actions start"><a class="button" href="/request?country=${encodeURIComponent(c.name)}&university=${encodeURIComponent(uni.name)}">قدّم من خلالنا</a>
  <a class="button ghost" href="/assistant?q=${encodeURIComponent('عايز أعرف تفاصيل ' + uni.name)}">اسأل المساعد عنها</a></div></div></div>
  <div class="grid two">
    <div class="detail-block"><h3>التخصصات المتاحة</h3>${chips(uni.programs)}</div>
    <div class="detail-block"><h3>المراحل</h3>${chips(uni.stages)}</div>
    ${listSection('المطلوب للتقديم', uni.requirements)}
    ${(uni.programWindows || []).length ? listSection('فترات تقديم البرامج', uni.programWindows.map(w => `${w.program} (${w.stage}): ${w.window}`)) : ''}
    ${listSection('فترات تقديم الدولة', (c.applicationPeriods || []).map(p => `${p.stage}: ${p.window}`))}
    ${textSection('قاعدة اللغة في الدولة', c.languageRule)}
  </div></section>`;
}

/* ---------------- assistant ---------------- */
const chatHistory = [];
const greeting = 'أهلًا بيك! قولّي حابب تدرس إيه، في مصر أو الخارج، أو اسألني عن أي دولة في العالم: الدراسة والتوثيقات والمعادلات والترجمة المعتمدة.';
let currentOffer = false;
let chatBusy = false;
let chatMood = 'listening';
let chatMode = '';
let chatError = '';
let followUps = [];
const suggestions = [
  'إيه أوراق التقديم على إيطاليا؟',
  'عايز أعرف تفاصيل الدراسة في الأردن',
  'إيه أسعار خدمات يوني بريدج والترجمة؟',
  'إيه الدول اللي بتقبل من غير شهادة لغة؟'
];
function appendChat(container, text, isUser) {
  const node = document.createElement('p');
  node.className = 'message' + (isUser ? ' user' : '');
  node.textContent = text;
  container.append(node);
}
function paintChat() {
  const log = document.querySelector('#chat-log');
  if (!log) return;
  if (log.childElementCount === 0) appendChat(log, greeting, false);
  for (const item of chatHistory.slice(log.childElementCount - 1)) appendChat(log, item.content, item.role === 'user');
  log.scrollTop = log.scrollHeight;
  document.querySelector('#avatar').dataset.mood = chatMood;
  document.querySelector('#avatar-state').textContent = {
    listening: 'بيسمعك', typing: 'بيكتب على اللابتوب…', comparing: 'بيقارن الاختيارات…', ready: 'الرد جاهز'
  }[chatMood];
  document.querySelector('#chat-state').textContent = chatError || (chatMode === 'guided' ? 'وضع الإرشاد المحلي مفعّل.' : '');
  document.querySelector('#chat-send').disabled = chatBusy;
  document.querySelector('#consult-options').hidden = !currentOffer || chatBusy;
  document.querySelector('#suggestions').hidden = chatHistory.length > 0;
  const follow = document.querySelector('#followups');
  follow.innerHTML = followUps.map((text, i) => `<button class="button ghost" type="button" data-follow="${i}">${esc(text)}</button>`).join('');
  follow.querySelectorAll('[data-follow]').forEach(b => b.addEventListener('click', () => ask(followUps[Number(b.dataset.follow)])));
  const consult = (servicesData?.services || []).find(item => item.id === 'consult');
  document.querySelector('#chat-consult').textContent = 'احجز استشارة' + (consult ? ' · ' + priceLabel(consult.price, consult.mode) : '');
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
    const [result] = await Promise.all([api('/api/assistant', { question, history: recent }), new Promise(r => setTimeout(r, 850))]);
    chatHistory.push({ role: 'assistant', content: result.reply });
    currentOffer = result.offer;
    chatMode = result.mode;
    followUps = result.followUps || [];
    chatMood = 'ready';
  } catch {
    chatHistory.pop();
    document.querySelector('#chat-log')?.lastElementChild?.remove();
    chatError = 'تعذر إرسال الرسالة. جرب مرة تانية.';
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
  main.innerHTML = `<section class="view chat-view"><div class="row"><a href="/">الرئيسية</a><span class="badge">المحادثة مجانية</span></div>
  <div class="chat-card"><div class="avatar-head"><div class="avatar" id="avatar" role="img" aria-label="مساعد يوني بريدج أمام اللابتوب"></div><h1>مساعدك الشخصي</h1><p class="status" role="status" id="avatar-state"></p></div>
  <div class="chat-body"><div id="chat-log" class="chat-log" role="log" aria-live="polite" aria-label="المحادثة"></div>
  <div id="suggestions" class="prompts">${suggestions.map((text, i) => `<button class="button ghost" type="button" data-prompt="${i}">${esc(text)}</button>`).join('')}</div>
  <div id="followups" class="prompts"></div>
  <div id="consult-options" class="consult-options" hidden><button id="continue" type="button" class="button">نكمل مجانًا</button><a id="chat-consult" class="button ghost" href="/request?service=consult">احجز استشارة</a></div>
  <form id="chat-form"><input name="question" id="chat-text" required maxlength="800" aria-label="اكتب رسالتك" placeholder="اكتب سؤالك هنا…"><button id="chat-send" class="button" type="submit">إرسال ←</button></form>
  <p id="chat-state" class="chat-state" role="status"></p></div></div></section>`;
  document.querySelectorAll('[data-prompt]').forEach(b => b.addEventListener('click', () => ask(suggestions[Number(b.dataset.prompt)])));
  document.querySelector('#continue').addEventListener('click', () => ask('نكمل مجانًا. إيه الخطوة العملية الجاية؟'));
  document.querySelector('#chat-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.querySelector('#chat-text');
    if (!chatBusy && input.value.trim()) { const text = input.value.trim(); input.value = ''; ask(text); }
  });
  paintChat();
  loadServices().then(paintChat).catch(() => {});
  const params = parameters();
  const q = params.get('q') || (params.get('country') ? 'عايز أعرف تفاصيل الدراسة وشروط القبول في ' + params.get('country') : '');
  if (q) {
    window.history.replaceState({}, '', '/assistant');
    ask(q);
  }
}

/* ---------------- services ---------------- */
async function services(version) {
  const [data, catalog] = await Promise.all([loadServices(), loadCatalog()]);
  if (version !== routeVersion) return;
  main.innerHTML = `<section class="view"><div class="section-title"><h1>الخدمات والأسعار</h1>
  <p class="muted">رسوم يوني بريدج بالجنيه المصري. رسوم الجامعات والسفارات منفصلة وتُراجع مع الفريق قبل أي خطوة.</p></div>
  <div class="service-rows"><div class="service-row"><span class="service-num">01</span><div><h3>المساعد الذكي واستكشاف الجامعات</h3><p class="muted">اسأل عن أي دولة أو جامعة — فوري ومجاني.</p></div><div class="service-side"><strong>مجانًا</strong><a class="button gold" href="/assistant">ابدأ الآن</a></div></div>
  ${data.services.map((s, i) => `<div class="service-row"><span class="service-num">${String(i + 2).padStart(2, '0')}</span><div><h3>${esc(s.name)}</h3><p class="muted">${esc(s.duration)}</p></div><div class="service-side"><strong>${priceLabel(s.price, s.mode)}</strong><a class="button gold" href="/request?service=${encodeURIComponent(s.id)}">${s.mode === 'quote' ? 'اطلب عرض سعر' : 'اطلب الخدمة'}</a></div></div>`).join('')}</div>
  <div class="section-title world-title"><h2>أسعار الترجمة المعتمدة (للصفحة)</h2></div>
  <div class="card"><table class="price-table"><thead><tr><th>اللغة</th><th>سعر الصفحة</th></tr></thead>
  <tbody>${data.translationPrices.map(l => `<tr><td>${esc(l.name)}</td><td>${money(l.price_per_page)}</td></tr>`).join('')}</tbody></table>
  <p class="small muted">الشحن ثابت ${money(150)} لأي مكان. تقدر تجمع أكتر من خدمة في طلب واحد من صفحة طلب الخدمة، والإجمالي بيتحسب تلقائيًا.</p></div>
  <div class="section-title world-title"><h2>التوثيقات حسب الدولة</h2></div>
  <div class="grid three">${(catalog.authCountries || []).map(a => `<article class="card"><h3>${esc(a.name)}</h3><p class="small muted">${esc(a.note)}</p></article>`).join('')}</div>
  <div class="section-title world-title"><h2>مواعيد القنصليات ومراكز التأشيرات</h2></div>
  <div class="grid three">${(catalog.consulateServices || []).map(a => `<article class="card"><h3>${esc(a.name)}</h3><p class="small muted">${esc(a.provider || '')}</p><p class="small">${esc(a.note)}</p><a class="button ghost" href="/request?service=consulate-booking">اطلب حجز موعد</a></article>`).join('')}</div>
  </section>`;
}

/* ---------------- request ---------------- */
async function requestPage(version) {
  const data = await loadServices();
  if (version !== routeVersion) return;
  const params = parameters();
  const items = data.services;
  const languages = data.translationPrices;
  const selected = new Map();
  const preselect = items.find(s => s.id === params.get('service'));
  if (preselect) selected.set(preselect.id, { language: 'en', pages: 1 });
  let draft = null;
  let step = 0;
  const labels = ['اختيار الخدمات', 'بيانات الطالب', 'مراجعة وإرسال'];
  const compute = service => {
    const extra = selected.get(service.id) || {};
    if (service.mode === 'quote') return { price: null, label: 'حسب عرض السعر' };
    if (service.id === 'translation') {
      const lang = languages.find(l => l.id === (extra.language || 'en')) || languages[0];
      const pages = Math.min(200, Math.max(1, Number(extra.pages) || 1));
      return { price: lang.price_per_page * pages, label: `${money(lang.price_per_page)} × ${pages} صفحة = ${money(lang.price_per_page * pages)}`, lang, pages };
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
  <div class="section-title"><h1>طلب خدمة</h1><p class="muted">اختار خدمة أو أكتر، وسجّل بياناتك كاملة. تقدر ترفع المستندات بعد إرسال الطلب بكود المتابعة.</p></div>
  <ol class="request-steps">${labels.map((label, i) => `<li><span>${i + 1}</span>${label}</li>`).join('')}</ol>
  <div class="request-layout"><div class="request-panel">
    <section data-step="0"><h2 tabindex="-1">اختار الخدمات</h2>
      <div class="service-picker">
      ${items.map(s => `<div class="service-option multi"><label class="service-check"><input type="checkbox" data-service="${esc(s.id)}" ${selected.has(s.id) ? 'checked' : ''}>
        <span><strong>${esc(s.name)}</strong><small>${esc(s.duration)}</small></span><b data-price-for="${esc(s.id)}"></b></label>
        <div class="service-extra" data-extra="${esc(s.id)}" hidden>
          <label class="field">لغة الترجمة<select data-lang="${esc(s.id)}">${languages.map(l => `<option value="${esc(l.id)}">${esc(l.name)} — ${money(l.price_per_page)} للصفحة</option>`).join('')}</select></label>
          <label class="field">عدد الصفحات<input type="number" data-pages="${esc(s.id)}" min="1" max="200" value="1"></label>
        </div></div>`).join('')}
      </div>
      <p id="pick-status" class="notice" role="status"></p>
      <div class="request-actions"><button id="to-student" class="button" type="button">كمّل لبيانات الطالب</button></div>
    </section>
    <section data-step="1" hidden><h2 tabindex="-1">بيانات الطالب</h2>
      <form id="student-form"><div class="form-grid">
        ${field('name', 'الاسم بالكامل', 'required maxlength="90" autocomplete="name"')}
        ${field('phone', 'رقم واتساب للتواصل', 'type="tel" required maxlength="24" autocomplete="tel" dir="ltr"')}
        ${field('email', 'البريد الإلكتروني (اختياري)', 'type="email" maxlength="120" autocomplete="email" dir="ltr"')}
        ${field('age', 'السن (اختياري)', 'type="number" min="10" max="90"')}
        <label class="field">المرحلة الحالية<select name="stage"><option value="">—</option><option>ثانوية عامة</option><option>بكالوريوس</option><option>ماجستير</option><option>دكتوراه</option><option>أخرى</option></select></label>
        <label class="field">المرحلة المستهدفة<select name="targetStage"><option value="">—</option><option>بكالوريوس</option><option>ماجستير</option><option>دكتوراه</option></select></label>
        <label class="field">التخصص المطلوب<input name="major" maxlength="100" value="${esc(params.get('major') || '')}"></label>
        <label class="field">الجامعة المستهدفة<input name="university" maxlength="120" value="${esc(params.get('university') || '')}"></label>
        <label class="field">الدولة المستهدفة<input name="country" maxlength="80" value="${esc(params.get('country') || '')}"></label>
        <div id="appointment-fields" class="field full" hidden><div class="form-grid">
          ${field('date', 'اليوم المفضل للاستشارة (اختياري)', 'type="date"')}
          ${field('time', 'الساعة المفضلة بتوقيت القاهرة (اختياري)', 'type="time"')}
        </div></div>
        <label class="field full">تفاصيل إضافية (اختياري)<textarea name="details" maxlength="1000" placeholder="أي حاجة تساعد الفريق يفهم طلبك"></textarea></label>
      </div><p id="student-status" class="notice" role="status"></p>
      <div class="request-actions"><button class="button ghost" type="button" data-back="0">رجوع</button><button class="button">راجع الطلب</button></div></form>
    </section>
    <section data-step="2" hidden><h2 tabindex="-1">راجع طلبك قبل الإرسال</h2>
      <dl id="review" class="request-review"></dl>
      ${integrations.payment ? '' : '<p class="muted small request-integration-note">الدفع الإلكتروني غير مفعّل. إرسال الطلب لا يتضمن دفعًا، والفريق هيتواصل معاك للتأكيد.</p>'}
      <p id="send-status" class="notice" role="status"></p>
      <div class="request-actions"><button class="button ghost" type="button" data-back="1">عدّل بياناتك</button><button class="button" id="send" type="button">أرسل الطلب</button></div>
    </section>
    <section data-step="3" hidden><span class="request-check" aria-hidden="true">✓</span><h2 tabindex="-1">تم استلام طلبك</h2>
      <p>احتفظ بكود المتابعة لمراجعة الحالة ورفع المستندات. تقدر كمان تأكد طلبك على واتساب.</p>
      <p class="request-code"><span>كود المتابعة</span><bdi id="issued-code"></bdi></p>
      <p id="issued-total" class="notice"></p>
      <div class="request-actions"><a id="wa-confirm" class="button" target="_blank" rel="noopener">تأكيد الطلب على واتساب</a>
      <a id="track-link" class="button ghost" href="/track">تابع طلبك وارفع مستنداتك</a></div>
    </section>
  </div>
  <aside class="request-summary"><h2>ملخص الطلب</h2><div id="summary-list"><p class="muted">اختار خدمة لعرض السعر ومدة الإنجاز.</p></div>
  <p class="request-summary-note small">الفريق بيراجع الطلب ويتواصل معاك على واتساب لتأكيد التفاصيل.</p></aside>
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
    if (!chosen.length) { list.innerHTML = '<p class="muted">اختار خدمة لعرض السعر ومدة الإنجاز.</p>'; return; }
    const t = totals();
    list.innerHTML = chosen.map(s => `<div class="summary-line"><span>${esc(s.name)}</span><b>${esc(compute(s).label)}</b></div>`).join('') +
      `<div class="summary-line total"><span>الإجمالي</span><b>${money(t.total)}${t.hasQuote ? ' + خدمات بعرض سعر' : ''}</b></div>`;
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
    if (!selected.size) return message(page.querySelector('#pick-status'), 'اختار خدمة واحدة على الأقل.', true);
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
    if (!String(data.name || '').trim()) { message(status, 'اكتب الاسم بالكامل.', true); form.elements.name.focus(); return; }
    if (!/^[+0-9٠-٩ ()-]{7,24}$/.test(phone) || (phone.match(/[0-9٠-٩]/g) || []).length < 7) {
      message(status, 'اكتب رقم واتساب صحيح.', true); form.elements.phone.focus(); return;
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
    const t = totals();
    const lines = [
      ['الخدمات', items.filter(s => selected.has(s.id)).map(s => s.name).join(' + ')],
      ['الإجمالي', money(t.total) + (t.hasQuote ? ' + خدمات بعرض سعر هيتأكد مع الفريق' : '')],
      ['الاسم', draft.name], ['واتساب', draft.phone], ['البريد', draft.email],
      ['السن', draft.age ?? ''], ['المرحلة الحالية', draft.stage], ['المرحلة المستهدفة', draft.targetStage],
      ['التخصص', draft.major], ['الجامعة', draft.university], ['الدولة', draft.country],
      ['الموعد المفضل', [draft.date, draft.time].filter(Boolean).join(' · ')], ['تفاصيل', draft.details]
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
    message(status, 'جاري إرسال الطلب…');
    try {
      const result = await api('/api/requests', draft);
      page.querySelector('#issued-code').textContent = result.code;
      const names = draft.services.map(s => items.find(i => i.id === s.id)?.name).filter(Boolean).join(' + ');
      page.querySelector('#issued-total').textContent = 'الإجمالي المحسوب: ' + money(result.total ?? 0) + (result.hasQuote ? ' + خدمات بعرض سعر هيتأكد مع الفريق.' : '.');
      const extra = [
        ['الهاتف', draft.phone],
        ['المرحلة الحالية', draft.stage],
        ['المرحلة المستهدفة', draft.targetStage],
        ['التخصص', draft.major],
        ['الجامعة', draft.university],
        ['الدولة', draft.country],
        ['الموعد المفضل', [draft.date, draft.time].filter(Boolean).join(' · ')]
      ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
      const text = `أهلًا يوني بريدج، أنا ${draft.name}، قدمت طلب على الموقع.\nكود المتابعة: ${result.code}\nالخدمات: ${names}\nالإجمالي: ${money(result.total ?? 0)}${result.hasQuote ? ' + خدمات بعرض سعر' : ''}\n${extra}`;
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
}

/* ---------------- track ---------------- */
function track() {
  main.innerHTML = `<section class="view"><div class="section-title"><h1>متابعة الطلب</h1><p class="muted">استخدم كود المتابعة اللي ظهر بعد إرسال الطلب.</p></div>
  <form class="form-card" id="lookup"><div class="form-grid">${field('code', 'كود المتابعة', 'required maxlength="24" dir="ltr" autocomplete="off"')}<div><br><button class="button">اعرض الحالة</button></div></div><p class="notice" role="status"></p></form><div id="tracking-result"></div></section>`;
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
      const itemLines = (data.items || []).map(item => `<li>${esc(item.name)}${item.language ? ` — ${esc(item.language)} × ${esc(item.pages)} صفحة` : ''} · <b>${item.price === null || item.price === undefined ? 'حسب عرض السعر' : priceLabel(item.price, item.mode)}</b></li>`).join('');
      result.innerHTML = `<article class="form-card follow"><div class="row"><h2>${esc(data.service_name)}</h2><span class="badge">${esc(data.status)}</span></div>
      <ul class="clean-list">${itemLines}</ul>
      <p><strong>الإجمالي:</strong> ${money(data.total ?? 0)}${data.has_quote ? ' + خدمات بعرض سعر' : ''}</p>
      ${data.preferred_date || data.preferred_time ? `<p class="muted">الموعد المفضل: ${esc(data.preferred_date || '')} ${esc(data.preferred_time || '')}</p>` : ''}
      <p class="muted">${esc(data.note || 'يراجع فريق يوني بريدج الطلب ويحدث حالته هنا.')}</p>
      <h3>المستندات</h3><ul>${data.documents.map(name => `<li>${esc(name)}</li>`).join('') || '<li>لسه مفيش مستندات مرفوعة.</li>'}</ul>
      <form id="upload"><label class="field">ملف PDF أو صورة JPG أو PNG، حتى 4 ميجابايت<input name="document" type="file" accept="application/pdf,image/png,image/jpeg" required></label><button class="button ghost">ارفع الملف</button><p class="notice" role="status"></p></form></article>`;
      const upload = result.querySelector('#upload');
      upload.addEventListener('submit', async event => {
        event.preventDefault();
        const file = upload.elements.document.files[0];
        const status = upload.querySelector('.notice');
        const button = upload.querySelector('button');
        if (!file || file.size > 4 * 1024 * 1024) return message(status, 'اختار ملف بحجم 4 ميجابايت أو أقل.', true);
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
          message(status, error.message || 'تعذر رفع الملف.', true);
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

/* ---------------- admin ---------------- */
function login() {
  main.innerHTML = `<section class="view"><div class="section-title"><h1>دخول الفريق</h1><p class="muted">كل عضو في الفريق ليه حسابه الخاص. المسؤول يقدر يدخل بالبريد وكلمة السر، أو بكلمة سر المسؤول فقط.</p></div>
  <form id="login" class="form-card"><div class="form-grid">
  ${field('email', 'البريد الإلكتروني (اختياري للمسؤول)', 'type="email" maxlength="120" autocomplete="username" dir="ltr"')}
  ${field('password', 'كلمة السر', 'type="password" required autocomplete="current-password"')}
  </div><p class="notice" role="status"></p><button class="button">دخول</button></form></section>`;
  const form = document.querySelector('#login');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const result = await api('/api/admin/login', Object.fromEntries(new FormData(form)));
      token = result.token;
      currentMember = result.member;
      sessionStorage.setItem('ub-beta-admin', token);
      render();
    } catch (error) {
      message(form.querySelector('.notice'), error.message, true);
      button.disabled = false;
    }
  });
}
function memberDetails(r) {
  const items = [
    ['الهاتف/واتساب', r.phone], ['البريد', r.email], ['السن', r.age], ['المرحلة الحالية', r.stage],
    ['المرحلة المستهدفة', r.target_stage], ['التخصص', r.major], ['الجامعة', r.university],
    ['الدولة', r.country], ['الموعد المفضل', [r.preferred_date, r.preferred_time].filter(Boolean).join(' · ')],
    ['تفاصيل الطالب', r.details], ['تاريخ الإرسال', r.created]
  ];
  const rows = items.filter(([, v]) => v !== '' && v !== null && v !== undefined)
    .map(([label, v]) => `<div><dt>${esc(label)}</dt><dd><bdi>${esc(v)}</bdi></dd></div>`).join('');
  return rows ? `<dl class="request-review small staff-details">${rows}</dl>` : '';
}
async function admin(version) {
  if (!token) return login();
  let me, queue, svc, notif, catalogStatus;
  try {
    [me, queue, svc, notif, catalogStatus] = await Promise.all([
      api('/api/admin/me', undefined, true), api('/api/admin/requests', undefined, true),
      loadServices(), api('/api/admin/notifications', undefined, true), api('/api/admin/catalog-status', undefined, true)
    ]);
  } catch (error) {
    if (error.status !== 401) throw error;
    token = '';
    sessionStorage.removeItem('ub-beta-admin');
    if (version === routeVersion) login();
    return;
  }
  if (version !== routeVersion) return;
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
  main.innerHTML = `<section class="view"><div class="row section-title"><div><h1>لوحة الفريق</h1>
  <p class="muted">${esc(me.name)} · ${esc(me.email)} · ${isAdmin ? 'مسؤول' : 'موظف'}</p></div>
  <div class="actions"><button id="bell" class="button ghost" type="button">الإشعارات <span id="bell-count" class="bell-badge">${notif.unread || ''}</span></button>
  <button id="logout" class="button ghost">خروج</button></div></div>
  <div id="notif-panel" class="card" hidden><div class="row"><h2>أحدث الإشعارات</h2><button id="notif-seen" class="button ghost" type="button">تعليم الكل كمقروء</button></div>
  <div id="notif-list">${notif.notifications.map(n => `<div class="admin-item"><strong>${esc(n.title)}</strong> <span class="small muted">${esc(n.created)}</span>${n.seen ? '' : ' <span class="badge">جديد</span>'}<div class="small">${esc(n.body)}</div></div>`).join('') || '<p class="muted">لا توجد إشعارات.</p>'}</div></div>
  <div class="grid three stats-grid">
    <article class="card"><h3>إجمالي الطلبات</h3><p class="stat">${requests.length}</p></article>
    <article class="card"><h3>حجوزات الاستشارات</h3><p class="stat">${consultCount}</p></article>
    <article class="card"><h3>إجمالي مبالغ الطلبات</h3><p class="stat">${money(revenue)}</p></article>
  </div>
  <p class="small muted">الكتالوج: ${catalogStatus.countries} دولة · ${catalogStatus.universities} جامعة · ${catalogStatus.worldCountries} دولة عالم في قاعدة المعرفة · آخر تحديث: ${esc(catalogStatus.dataUpdatedAt || '')}</p>
  <section class="card"><h2>الطلبات</h2>
  ${requests.map(r => `<article class="admin-item"><div class="row"><h3>${esc(r.name)}</h3><span class="badge">${esc(r.status)}</span></div>
    <p class="small">${(r.items || []).map(i => esc(i.name) + (i.language ? ` (${esc(i.language)} × ${esc(i.pages)})` : '') + ' · ' + (i.price === null || i.price === undefined ? 'عرض سعر' : money(i.price))).join(' + ')}</p>
    <p class="small"><strong>الإجمالي:</strong> ${money(r.total || 0)}${r.has_quote ? ' + خدمات بعرض سعر' : ''}</p>
    ${memberDetails(r)}
    <form class="request-update" data-code="${esc(r.id)}"><label class="field">حالة الطلب<select name="status">${queue.statuses.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label class="field">ملاحظة للطالب<input name="note" maxlength="350" value="${esc(r.note)}"></label>
    <div class="actions start"><button class="button ghost">احفظ التحديث</button>
    <button class="button ghost danger delete-request" type="button" data-code="${esc(r.id)}">حذف الطلب</button></div><p class="notice" role="status"></p></form>
    ${(r.documents || []).map(f => `<button class="button ghost download" type="button" data-id="${esc(f.id)}" data-name="${esc(f.name)}">${esc(f.name)}</button>`).join('')}
  </article>`).join('') || '<p class="muted">لسه مفيش طلبات.</p>'}</section>
  <div class="workspace-grid"><section class="card"><h2>الخدمات والأسعار</h2>
  ${isAdmin ? `<form id="service-editor"><div class="form-grid">
    ${field('name', 'اسم الخدمة', 'required maxlength="90"')}
    ${field('duration', 'مدة الإنجاز', 'required maxlength="90"')}
    <label class="field">نوع السعر<select name="mode"><option value="fixed">سعر ثابت</option><option value="from">يبدأ من</option><option value="quote">عرض سعر</option></select></label>
    ${field('price', 'السعر بالجنيه', 'type="number" min="0" max="999999" step="1"')}
    </div><div class="actions start"><button class="button">أضف خدمة</button><button type="button" class="button ghost" id="cancel-editor" hidden>إلغاء التعديل</button></div><p class="notice" role="status"></p></form>` : '<p class="muted small">تعديل الأسعار متاح للمسؤولين فقط.</p>'}
  ${svc.services.map(s => `<div class="row admin-item"><div><strong>${esc(s.name)}</strong><div class="small muted">${priceLabel(s.price, s.mode)} · ${esc(s.duration)}</div></div>${isAdmin ? `<button class="button ghost edit-service" data-id="${esc(s.id)}">تعديل</button>` : ''}</div>`).join('')}
  <h3>أسعار الترجمة للصفحة</h3>
  ${svc.translationPrices.map(l => `<div class="row admin-item"><div><strong>${esc(l.name)}</strong><div class="small muted">الحالي: ${money(l.price_per_page)}</div></div>
    ${isAdmin ? `<span class="inline-edit"><input type="number" min="0" max="99999" value="${esc(l.price_per_page)}" data-lang-price="${esc(l.id)}" aria-label="سعر ${esc(l.name)}"><button class="button ghost save-lang" data-id="${esc(l.id)}">حفظ</button></span>` : ''}</div>`).join('')}
  ${isAdmin ? `<h3>سجل تعديلات الأسعار</h3>${changes.map(ch => `<div class="admin-item small"><strong>${esc(ch.item_label)}</strong>: ${ch.old_price === null ? 'عرض سعر' : money(ch.old_price)} ← ${ch.new_price === null ? 'عرض سعر' : money(ch.new_price)}<div class="muted">بواسطة ${esc(ch.changed_by)} · ${esc(ch.created)}</div></div>`).join('') || '<p class="muted small">لا توجد تعديلات مسجلة بعد.</p>'}` : ''}
  </section>
  <section class="card"><h2>حسابي</h2>
    <form id="profile-form"><div class="form-grid">
      <label class="field">الاسم<input name="name" required maxlength="90" value="${esc(me.name)}"></label>
      <label class="field">البريد الإلكتروني<input name="email" type="email" required maxlength="120" value="${esc(me.email)}" dir="ltr"></label>
    </div><button class="button ghost">احفظ بياناتي</button><p class="notice" role="status"></p></form>
    <form id="password-form"><div class="form-grid">
      ${field('current', 'كلمة السر الحالية', 'type="password" required autocomplete="current-password"')}
      ${field('next', 'كلمة السر الجديدة (6 أحرف على الأقل)', 'type="password" required autocomplete="new-password"')}
    </div><button class="button ghost">غيّر كلمة السر</button><p class="notice" role="status"></p></form>
  </section></div>
  ${isAdmin ? `<section class="card"><h2>أعضاء الفريق</h2>
  <form id="member-form"><div class="form-grid">
    ${field('name', 'اسم العضو', 'required maxlength="90"')}
    ${field('email', 'البريد الإلكتروني', 'type="email" required maxlength="120" dir="ltr"')}
    <label class="field">الدور<select name="role"><option value="staff">موظف</option><option value="admin">مسؤول</option></select></label>
    <label class="field">كلمة السر (إلزامية للحساب الجديد)<input name="password" type="password" maxlength="200" autocomplete="new-password"></label>
    <label class="check-line"><input type="checkbox" name="active" checked> الحساب مفعّل</label>
  </div><div class="actions start"><button class="button">أضف عضوًا</button><button type="button" class="button ghost" id="cancel-member" hidden>إلغاء التعديل</button></div><p class="notice" role="status"></p></form>
  ${members.map(m => `<div class="row admin-item"><div><strong>${esc(m.name)}</strong><div class="small muted">${esc(m.email)} · ${m.role === 'admin' ? 'مسؤول' : 'موظف'} · ${m.active ? 'مفعّل' : 'موقوف'}</div></div>
    <span class="actions"><button class="button ghost edit-member" data-id="${esc(m.id)}">تعديل</button>
    <button class="button ghost danger delete-member" data-id="${esc(m.id)}">حذف</button></span></div>`).join('')}
  </section>` : ''}
  </section>`;
  const refreshBell = async () => {
    if (!token || location.pathname !== '/admin') return;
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
  document.querySelector('#logout').addEventListener('click', () => {
    api('/api/admin/logout', {}, true).catch(() => {});
    token = '';
    currentMember = null;
    sessionStorage.removeItem('ub-beta-admin');
    render();
  });
  main.querySelectorAll('.request-update').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    const feedback = form.querySelector('.notice');
    try {
      const value = await api('/api/admin/request', { code: form.dataset.code, ...Object.fromEntries(new FormData(form)) }, true);
      form.closest('article').querySelector('.badge').textContent = value.status;
      message(feedback, 'تم تحديث الحالة للطالب.');
    } catch (error) { message(feedback, error.message, true); }
  }));
  main.querySelectorAll('.delete-request').forEach(button => button.addEventListener('click', async () => {
    if (!confirm('حذف الطلب نهائيًا مع مستنداته؟')) return;
    try {
      await api('/api/admin/request/delete', { code: button.dataset.code }, true);
      admin(version);
    } catch (error) { alert(error.message); }
  }));
  main.querySelectorAll('.download').forEach(button => button.addEventListener('click', async () => {
    try {
      const response = await fetch('/api/admin/documents/' + encodeURIComponent(button.dataset.id), { headers: { Authorization: 'Bearer ' + token } });
      if (!response.ok) throw new Error('تعذر تنزيل الملف.');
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
      message(feedback, 'تم حفظ بيانات حسابك.');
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
      message(feedback, 'تم تغيير كلمة السر.');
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
      save.textContent = 'أضف خدمة';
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
      save.textContent = 'احفظ التعديل';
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
      memberSave.textContent = 'أضف عضوًا';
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
      memberSave.textContent = 'احفظ التعديل';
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
      if (!confirm('حذف حساب العضو نهائيًا؟')) return;
      try {
        await api('/api/admin/members/delete', { id: button.dataset.id }, true);
        admin(version);
      } catch (error) { alert(error.message); }
    }));
  }
}

/* ---------------- router ---------------- */
const routes = { '/': home, '/universities': universities, '/assistant': chat, '/services': services, '/request': requestPage, '/track': track, '/admin': admin, '/news': newsPage };
async function render() {
  const version = ++routeVersion;
  if (window.__ubTimer) { clearInterval(window.__ubTimer); window.__ubTimer = null; }
  const pathname = location.pathname;
  document.querySelectorAll('.nav nav a').forEach(link => {
    if (link.getAttribute('href') === pathname) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  try {
    await (routes[pathname] || home)(version);
  } catch (error) {
    if (version === routeVersion) main.innerHTML = `<p class="notice error" role="alert">${esc(error.message || 'تعذر تحميل الصفحة.')}</p>`;
  }
}
window.addEventListener('popstate', render);
api('/api/integrations').then(config => Object.assign(integrations, config)).catch(() => {}).finally(render);
