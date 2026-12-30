'use strict';

/* مأكولات أطيب فادي — مينيو إلكتروني (قراءة menu-data.json فقط، بدون سلة ولا طلبات) */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const I18N = {
  ar: {
    search: 'ابحث داخل المنتجات', all: 'الكل', title: 'كل المنتجات',
    subAll: 'كل المنتجات المتاحة حالياً.', subCat: 'أصناف قسم',
    sortTitle: 'الترتيب', catsTitle: 'الأقسام', sidebarTitle: 'الأقسام',
    newest: 'الأحدث', oldest: 'الأقدم', priceAsc: 'من الأقل سعراً',
    priceDesc: 'من الأعلى سعراً', onlyOffers: 'العروض المميزة',
    details: 'عرض التفاصيل', close: 'إغلاق', home: 'الرئيسية',
    menu: 'المنيو', panel: 'لوحة التحكم', sypShort: 'ل.س',
    empty: 'لا توجد منتجات مطابقة.', offerBadge: 'عرض اليوم',
    popularBadge: 'الأكثر طلباً', contact: 'تواصل', hoursTitle: 'ساعات العمل',
    links: 'روابط', hoursText: 'يومياً من', until: 'حتى', footNote: 'مينيو إلكتروني',
    results: 'نتيجة', catLabel: 'القسم',
    explore: 'استعرض المنيو', popular: 'أقسام المنيو',
    groups: {
      food: 'المأكولات', drinks: 'المشروبات والعصائر', sweets: 'الحلويات', offers: 'العروض المميزة'
    },
    sectionsWord: 'أقسام',
    offersEmpty: 'لا تتوفر عروض حالياً — ترقبوا عروضنا قريباً مع مأكولات أطيب فادي',
    allSections: 'كل الأقسام الرئيسية',
    call: 'اتصل بنا', whatsapp: 'واتساب',
    branches: 'فروعنا', mainBranch: 'الفرع الرئيسي',
    waFloat: 'تواصل معنا واتساب'
  },
  en: {
    search: 'Search products', all: 'All', title: 'All Products',
    subAll: 'Everything currently available.', subCat: 'Items in',
    sortTitle: 'Sort', catsTitle: 'Categories', sidebarTitle: 'Categories',
    newest: 'Newest', oldest: 'Oldest', priceAsc: 'Price: Low to High',
    priceDesc: 'Price: High to Low', onlyOffers: 'Special Offers',
    details: 'View Details', close: 'Close', home: 'Home',
    menu: 'Menu', panel: 'Dashboard', sypShort: 'SYP',
    empty: 'No matching products.', offerBadge: "Today's Offer",
    popularBadge: 'Most Popular', contact: 'Contact', hoursTitle: 'Working Hours',
    links: 'Links', hoursText: 'Daily from', until: 'until', footNote: 'Digital menu',
    results: 'results', catLabel: 'Category',
    explore: 'Explore Menu', popular: 'Menu Sections',
    groups: {
      food: 'Foods', drinks: 'Drinks & Juices', sweets: 'Desserts', offers: 'Special Offers'
    },
    sectionsWord: 'sections',
    offersEmpty: 'No offers available right now — stay tuned, more coming from Fadi Best Foods',
    allSections: 'All Main Sections',
    call: 'Call Us', whatsapp: 'WhatsApp',
    branches: 'Our Branches', mainBranch: 'Main Branch',
    waFloat: 'Chat with us on WhatsApp'
  }
};

const SORTS = [
  { id: 'newest', icon: '', label: 'newest' },
  { id: 'oldest', icon: '', label: 'oldest' },
  { id: 'price_asc', icon: '', label: 'priceAsc' },
  { id: 'price_desc', icon: '', label: 'priceDesc' },
  { id: 'offers', icon: 'bx bx-purchase-tag', label: 'onlyOffers' },
];

const state = {
  data: null, cats: [], items: [],
  activeCat: null, sort: 'newest', q: '',
  lang: 'ar', cur: 'syp', view: 'home',
};

/* ------------------------------- helpers ---------------------------------- */

function t(key) { return I18N[state.lang][key]; }

function pick(item, field) {
  if (state.lang === 'en') return item[field + '_en'] || item[field] || '';
  return item[field] || item[field + '_en'] || '';
}

function fmtPrice(syp) {
  const n = Number(syp || 0);
  if (state.cur === 'syp') return `${n.toLocaleString('en-US')} <span>${t('sypShort')}</span>`;
  const rate = Number(state.data?.settings?.exchange_rate_syp_per_usd || 14000);
  const usd = n / rate;
  const s = usd.toFixed(usd < 10 ? 2 : 1).replace(/\.00$/, '');
  return `$${s}`;
}

function imgSrc(item) {
  const p = item.image || (state.data?.images || {})[item.key] || '';
  return p ? p + '?v=' + (state.data?.settings?.updated_ts || 0) : '';
}

/* تحويل رقم محلي 09XXXXXXXX إلى صيغة دولية 9639XXXXXXXX لروابط wa.me
   (الأرقام الدولية +… تُستخدم كما هي بعد إزالة +) */
function waNumber(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return '963' + digits.slice(1);
  if (digits.startsWith('963')) return digits;
  return digits;
}

/* ------------------------------- load ------------------------------------- */

async function loadData() {
  const res = await fetch('menu-data.json?ts=' + Date.now());
  if (!res.ok) throw new Error('HTTP ' + res.status);
  state.data = await res.json();
}

function normalize() {
  const menu = state.data?.menu || {};
  state.cats = Object.entries(menu).map(([key, v]) => ({
    key, label: v.label || key, label_en: v.label_en || v.label || key,
    icon: v.icon || '', items: v.items || [],
  }));
  state.items = state.cats.flatMap((c) =>
    c.items
      .filter((it) => !it.hidden)
      .map((it) => ({ ...it, catKey: c.key, catLabel: c.label, catLabelEn: c.label_en }))
  );
}

/* ------------------------------ rendering --------------------------------- */

function visibleItems() {
  let list = state.items.slice();
  if (state.activeCat && state.activeCat !== 'all') {
    // قسم العروض المميزة تلقائي: يجمع كل صنف مفعّل عليه "عرض اليوم" من أي قسم
    list = state.activeCat === 'offers'
      ? state.items.filter((it) => it.offer)
      : list.filter((it) => it.catKey === state.activeCat);
  }
  if (state.q.trim()) {
    const q = state.q.trim().toLowerCase();
    list = list.filter((it) =>
      [it.name, it.name_en, it.desc, it.desc_en]
        .some((s) => String(s || '').toLowerCase().includes(q)));
  } else if (!state.activeCat) {
    return [];
  }
  if (state.sort === 'oldest') list.reverse();
  else if (state.sort === 'price_asc') list.sort((a, b) => (a.price || 0) - (b.price || 0));
  else if (state.sort === 'price_desc') list.sort((a, b) => (b.price || 0) - (a.price || 0));
  else if (state.sort === 'offers') list = list.filter((it) => it.offer);
  return list;
}

function nutritionHtml(item) {
  const bits = [];
  if (item.cal) bits.push(`${item.cal}cal`);
  if (item.protein) bits.push(`${item.protein}g protein`);
  if (item.carb) bits.push(`${item.carb}g carb`);
  if (item.fat) bits.push(`${item.fat}g fat`);
  if (!bits.length || !state.data?.settings?.display?.show_nutrition) return '';
  return `<div class="cart-attrs-wrap product-nutrition-badges catalog-card-nutrition">${bits
    .map((b) => `<span class="attr-chip">${esc(b)}</span>`).join('')}</div>`;
}

function cardHtml(item, idx) {
  const src = imgSrc(item);
  return `
    <article class="catalog-card product-search-item" data-title="${esc(pick(item, 'name'))}" data-detail="${idx}" role="button" tabindex="0" aria-label="${esc(pick(item, 'name'))}">
      <div class="catalog-card-media">
        ${src ? `<img loading="lazy" src="${esc(src)}" alt="${esc(pick(item, 'name'))}">`
              : '<div class="bb-noimg"></div>'}
      </div>
      <div class="catalog-card-body">
        <h3>${esc(pick(item, 'name'))}</h3>
        <div class="popular-price">${fmtPrice(item.price)}</div>
      </div>
    </article>`;
}

function paintHero() {
  const r = state.data?.settings?.restaurant || {};
  const L = state.lang === 'en';
  // اسم المطعم بينلعرض بالعربي دائماً بخط مميز (بطلب صاحب المطعم)
  const brand = r.name_ar || 'مأكولات أطيب فادي';
  const latin = (r.name_en || 'Fadi Best').trim();
  if (!$('#hero-mark').src) $('#hero-mark').textContent = latin.charAt(0).toUpperCase();
  const __bm = $('#brand-mark'); if (__bm && !__bm.src) __bm.textContent = latin.charAt(0).toUpperCase();
  $('#hero-title').textContent = brand;
  $('#hero-sub').hidden = true;
  const tagline = (L ? (r.tagline_en || r.tagline_ar || '') : (r.tagline_ar || r.tagline_en || ''));
  $('#hero-chips').innerHTML = tagline
    ? tagline.split(/\s*[·•،,]\s*/).filter(Boolean).map((x) => `<span class="bb-hero-chip">${esc(x.trim())}</span>`).join('')
    : '';
  $('#hero-cta').textContent = t('explore');
}

/* تجميع الأقسام: مأكولات / مشروبات وعصائر / حلويات — العروض قسم مستقل */
const CAT_GROUPS = {
  food: ['offers', 'shawarma-chicken', 'shawarma-meat', 'broast', 'sandwiches-western', 'meals-western', 'burger-chicken', 'burger-meat', 'sides', 'pizza', 'oriental-kitchen', 'oriental-meals', 'appetizers'],
  drinks: ['fresh-juices', 'cold-drinks', 'cocktails', 'milkshakes', 'hot-drinks'],
  sweets: ['fruit-salads', 'crepes', 'waffles', 'pancakes', 'ashta']
};

function catTile(c, n) {
  const secImg = (state.data?.settings?.section_images || {})[c.key] || '';
  const first = c.items.find((it) => !it.hidden && (it.image || (state.data?.images || {})[it.key]));
  const src = secImg ? secImg + '?v=' + (state.data?.settings?.updated_ts || 0) : (first ? imgSrc(first) : '');
  return `
      <a class="bb-cat-tile" href="#" data-cat="${esc(c.key)}">
        <span class="bb-cat-tile-media">${src ? `<img loading="lazy" src="${esc(src)}" alt="">` : ''}
        </span>
        <span class="bb-cat-tile-name">${esc(state.lang === 'en' ? c.label_en : c.label)}</span>
      </a>`;
}

function catByKey(key) { return state.cats.find((c) => c.key === key); }

function itemsIn(key) { return state.items.filter((it) => it.catKey === key && !it.hidden).length; }

/* الأصناف المفعّل عليها "عرض اليوم" — قسم العروض المميزة يبني عليها تلقائياً */
function offerItems() { return state.items.filter((it) => it.offer); }

function paintPopular() {
  $('#popular-title').textContent = t('popular');
  const g = t('groups');
  const groupHtml = (gkey, keys) => {
    const tiles = keys.map((k) => ({ c: catByKey(k), n: itemsIn(k) })).filter((x) => x.c && x.n > 0).map(({ c, n }) => catTile(c, n)).join('');
    if (!tiles) return '';
    return `<h3 class="bb-group-title">${g[gkey]}</h3><div class="bb-popular-grid">${tiles}</div>`;
  };
  // قسم العروض المميزة تلقائي: يظهر أول ما يُفعّل "عرض اليوم" على أي صنف، ويختفي إذا ما في عروض
  const offersCat = catByKey('offers');
  const offersN = offerItems().length;
  const offersHtml = (offersCat && offersN > 0)
    ? `<h3 class="bb-group-title">${g.offers}</h3><div class="bb-popular-grid">${catTile(offersCat, offersN)}</div>`
    : `<h3 class="bb-group-title">${g.offers}</h3><div class="bb-offers-empty">${t('offersEmpty')}</div>`;
  // أي قسم جديد ينزل بالبيانات وما هو مذكور بالقوائم فوق بينزل بآخر «المأكولات» بدل ما يختفي من الرئيسية
  const grouped = new Set([...CAT_GROUPS.food, ...CAT_GROUPS.drinks, ...CAT_GROUPS.sweets]);
  const ungrouped = state.cats.map((c) => c.key).filter((k) => !grouped.has(k));
  $('#popular-grid').innerHTML = groupHtml('food', [...CAT_GROUPS.food.filter((k) => k !== 'offers'), ...ungrouped])
    + groupHtml('drinks', CAT_GROUPS.drinks)
    + groupHtml('sweets', CAT_GROUPS.sweets)
    + offersHtml;
}

function paintGrid() {
  const list = visibleItems();
  $('#shop-grid').innerHTML = list.map(cardHtml).join('');
  $('#shop-empty').textContent = t('empty');
  $('#shop-empty').hidden = list.length > 0;
  const c = state.cats.find((x) => x.key === state.activeCat);
  const catLabel = c ? (state.lang === 'en' ? (c.label_en || c.label) : (c.label || c.label_en)) : '';
  if (state.activeCat === 'all') {
    $('#shop-title').textContent = t('title');
    $('#shop-sub').textContent = state.q.trim() ? `${list.length} ${t('results')}` : t('subAll');
  } else {
    $('#shop-title').textContent = catLabel || t('menu');
    $('#shop-sub').textContent = state.q.trim() ? `${list.length} ${t('results')}` : `${t('subCat')} ${catLabel}`.trim();
  }
  $('#crumb-current').textContent = state.activeCat === 'all' ? t('menu') : (catLabel || t('menu'));
}

function paintChips() {
  const box = $('#category-chips');
  const chips = [`<a class="shop-filter-chip ${state.activeCat === 'all' && !state.q ? 'is-active' : ''}" href="#" data-cat="all"><span>${t('all')}</span></a>`]
    .concat(state.cats
      .filter((c) => c.key !== 'offers' || offerItems().length > 0)
      .map((c) => {
      const n = state.items.filter((it) => it.catKey === c.key).length;
      return `<a class="shop-filter-chip ${state.activeCat === c.key && !state.q ? 'is-active' : ''}" href="#" data-cat="${esc(c.key)}"><span>${esc(state.lang === 'en' ? c.label_en : c.label)}</span></a>`;
    }));
  box.innerHTML = chips.join('');
  const act = box.querySelector('.shop-filter-chip.is-active');
  if (act) act.scrollIntoView({ block: 'nearest', inline: 'center' });
  paintChipsArrows();
}

function scrollChips(dir) {
  const box = $('#category-chips');
  const delta = dir * box.clientWidth * 0.7;
  const rtl = (document.documentElement.dir || 'ltr') === 'rtl';
  box.scrollTo({ left: rtl ? box.scrollLeft - delta : box.scrollLeft + delta, behavior: 'smooth' });
}

function paintChipsArrows() {
  const box = $('#category-chips');
  if (!box) return;
  const prev = $('#chips-prev'), next = $('#chips-next');
  if (!prev || !next) return;
  const max = box.scrollWidth - box.clientWidth;
  const pos = Math.abs(box.scrollLeft);
  prev.hidden = max <= 4 || pos <= 2;
  next.hidden = max <= 4 || pos >= max - 2;
}

function paintSidebar() {
  $('#sort-panel').innerHTML = SORTS.map((s) => `
    <a class="sidebar-link sort-link ${state.sort === s.id ? 'is-current' : ''}" href="#" data-sort="${s.id}">
      ${s.icon ? `<i class="${s.icon} bb-ic"></i>` : ''}${t(s.label)}
    </a>`).join('');
  $('#cat-links').innerHTML = `
    <a class="sidebar-link ${state.activeCat === 'all' ? 'is-current' : ''}" href="#" data-cat="all">${t('all')}</a>
    ${state.cats
      .filter((c) => c.key !== 'offers' || offerItems().length > 0)
      .map((c) => `
      <a class="sidebar-link ${state.activeCat === c.key ? 'is-current' : ''}" href="#" data-cat="${esc(c.key)}">
        ${esc(state.lang === 'en' ? c.label_en : c.label)}
      </a>`).join('')}`;
}

function paintFooter() {
  const r = state.data?.settings?.restaurant || {};
  const c = state.data?.settings?.contact || {};
  const h = state.data?.settings?.hours || {};
  const L = state.lang === 'en';
  const brand = r.name_ar || 'مأكولات أطيب فادي';
  const __bn = $('#brand-name'); if (__bn) __bn.textContent = brand;
  $('#foot-phone').textContent = c.phone || '';
  $('#foot-loc').textContent = L ? (r.location_en || r.location_ar || '') : (r.location_ar || r.location_en || '');
  $('#foot-hours').textContent = (h.open_morning || h.close_evening)
    ? `${t('hoursText')} ${h.open_morning || ''} ${t('until')} ${h.close_evening || ''}` : '';
  $('#foot-link-home').textContent = t('home');
  $('#foot-link-admin').textContent = t('panel');
  // أزرار التواصل (اتصال + واتساب) إذا في رقم — الواتساب من contact.whatsapp إن وجد وإلا مشتق من phone
  const phone = (c.phone || '').replace(/[^\d+]/g, '');
  const wa = waNumber(c.whatsapp || phone);
  $('#foot-social').innerHTML = phone
    ? `<a class="bb-foot-btn primary" href="tel:${esc(phone)}"><i class="bx bx-phone"></i>${t('call')}</a>`
      + (wa ? `<a class="bb-foot-btn outline" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener"><i class="bx bxl-whatsapp"></i>${t('whatsapp')}</a>` : '')
    : '';
  $('#foot-links-title').textContent = t('links');
  $('#foot-contact-title').textContent = t('contact');
  $('#foot-hours-title').textContent = t('hoursTitle');
  document.title = `${brand} — ${t('menu')}`;
  $('#sidebar-title').textContent = t('sidebarTitle');
  $('#sort-title').textContent = t('sortTitle');
  $('#cats-title').textContent = t('catsTitle');
  $('#search-bar').placeholder = t('search');
  $('#detail-close').textContent = t('close');
  $('#crumb-home').textContent = t('home');
  $('#back-home-label').textContent = t('home');
}

/* ------------------------------ فروعنا ------------------------------------ */

/* بطاقة لكل فرع من settings.branches — القسم مخفي إن لم توجد فروع */
function paintBranches() {
  const sec = $('#branches-section');
  const branches = state.data?.settings?.branches || [];
  if (!sec) return;
  if (!branches.length) { sec.hidden = true; return; }
  sec.hidden = false;
  $('#branches-title').textContent = t('branches');
  $('#branches-grid').innerHTML = branches.map((b) => {
    const name = state.lang === 'en' ? (b.name_en || b.name_ar) : (b.name_ar || b.name_en);
    const mainBadge = b.main ? `<span class="bb-branch-main-badge">${t('mainBranch')}</span>` : '';
    const phones = (b.phones || []).map((p) => {
      const wa = waNumber(p);
      return `<div class="bb-branch-phone">
        <a class="bb-branch-phone-num" dir="ltr" href="tel:${esc(p)}" aria-label="${t('call')} ${esc(p)}"><i class="bx bx-phone"></i>${esc(p)}</a>
        ${wa ? `<a class="bb-branch-btn is-wa" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener" aria-label="${t('whatsapp')} ${esc(p)}"><i class="bx bxl-whatsapp"></i>${t('whatsapp')}</a>` : ''}
      </div>`;
    }).join('');
    return `
      <article class="bb-branch-card">
        <div class="bb-branch-head">
          <h3 class="bb-branch-name">${esc(name)}</h3>
        </div>
        <div class="bb-branch-phones">${phones}</div>
      </article>`;
  }).join('');
}

/* ------------------------------ زر واتساب عائم ----------------------------- */

/* زر ثابت بركن الشاشة في العرضين — يُخفى إن لم يوجد رقم واتساب */
function paintWaFloat() {
  const btn = $('#wa-float');
  if (!btn) return;
  const c = state.data?.settings?.contact || {};
  const wa = waNumber(c.whatsapp || c.phone);
  if (!wa) { btn.hidden = true; return; }
  btn.hidden = false;
  btn.href = `https://wa.me/${esc(wa)}`;
  btn.setAttribute('aria-label', t('waFloat'));
  btn.title = t('waFloat');
}

function applyView() {
  const home = state.view === 'home';
  $('#view-home').hidden = !home;
  $('#view-shop').hidden = home;
  if (!home) paintGrid();
}

function openCategory(key, opts = {}) {
  state.activeCat = key;
  state.view = 'shop';
  state.q = '';
  $('#search-bar').value = '';
  applyView();
  paintChips();
  paintSidebar();
  document.getElementById('menu-anchor').scrollIntoView({ behavior: 'smooth' });
  if (!opts.fromHistory) history.pushState({ bb: 'shop', cat: key }, '');
}

/* الرجوع للرئيسية: دائماً مباشرة، مع تصفير حالة السجل حتى ما يرجّعك للمينيو */
function goHome() {
  state.view = 'home';
  state.q = '';
  state.activeCat = null;
  $('#search-bar').value = '';
  applyView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (history.state && history.state.bb === 'shop') history.replaceState({ bb: 'home' }, '');
}

function paintAll() {
  paintFooter();
  paintHero();
  paintPopular();
  paintBranches();
  paintWaFloat();
  paintChips();
  paintSidebar();
  if (state.view === 'home') paintGrid(); // حتى تبقى شبكة القسم جاهزة بأحدث بيانات عند فتح أي قسم
  applyView();
}

/* ------------------------------ details modal ----------------------------- */

function openDetails(item) {
  $('#detail-img').src = imgSrc(item) || '';
  $('#detail-img').style.display = imgSrc(item) ? '' : 'none';
  $('#detail-cat').textContent = (state.lang === 'en' ? item.catLabelEn : item.catLabel) || t('catLabel');
  const badges = [];
  // الملصقات معطلة حالياً بطلب صاحب المطعم — ترجع عند الحاجة
  // if (item.offer) badges.push(`<span class="bb-offer-badge">${t('offerBadge')}</span>`);
  // if (item.popular) badges.push(`<span class="bb-popular-badge">${t('popularBadge')}</span>`);
  $('#detail-badges').innerHTML = badges.join('');
  $('#detail-name').textContent = pick(item, 'name');
  $('#detail-nutrition').innerHTML = nutritionHtml(item) || '';
  $('#detail-desc').textContent = pick(item, 'desc');
  $('#detail-price').innerHTML = fmtPrice(item.price);
  $('#details-modal').hidden = false;
  $('#details-modal').classList.add('is-open');
}

function closeDetails() {
  $('#details-modal').classList.remove('is-open');
  $('#details-modal').hidden = true;
}

/* ------------------------------ drawer ------------------------------------ */

function openDrawer() {
  $('#store-sidebar').classList.add('is-open');
  $('#sidebar-backdrop').classList.add('is-open');
  document.body.classList.add('sidebar-visible');
}
function closeDrawer() {
  $('#store-sidebar').classList.remove('is-open');
  $('#sidebar-backdrop').classList.remove('is-open');
  document.body.classList.remove('sidebar-visible');
}

/* ------------------------------ language / currency ----------------------- */

function setLang(lang) {
  state.lang = lang;
  try { localStorage.setItem('bb_lang', lang); } catch {}
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
  $('#lang-toggle').textContent = lang === 'en' ? 'ع' : 'EN';
  paintAll();
}

function setCur(cur) {
  state.cur = cur;
  try { localStorage.setItem('bb_cur', cur); } catch {}
  $('#currency-toggle').textContent = cur === 'syp' ? 'ل.س' : '$';
  $('#currency-toggle').classList.toggle('bb-mini-pill', true);
  paintGrid();
}

/* ------------------------------ events ------------------------------------ */

function wire() {
  $('#sidebar-open').addEventListener('click', openDrawer);
  $('#sidebar-close').addEventListener('click', closeDrawer);
  $('#sidebar-backdrop').addEventListener('click', closeDrawer);

  $('#lang-toggle').addEventListener('click', () => setLang(state.lang === 'ar' ? 'en' : 'ar'));
  $('#currency-toggle').addEventListener('click', () => setCur(state.cur === 'syp' ? 'usd' : 'syp'));

  let debounce;
  $('#search-bar').addEventListener('input', (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.q = e.target.value; paintChips(); paintGrid(); }, 180);
  });

  $('#chips-prev').addEventListener('click', () => scrollChips(-1));
  $('#chips-next').addEventListener('click', () => scrollChips(1));
  $('#category-chips').addEventListener('scroll', paintChipsArrows, { passive: true });
  window.addEventListener('resize', paintChipsArrows);

  document.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cat]');
    if (chip) {
      e.preventDefault();
      closeDrawer();
      openCategory(chip.dataset.cat);
      return;
    }
    const sortLink = e.target.closest('[data-sort]');
    if (sortLink) {
      e.preventDefault();
      state.sort = sortLink.dataset.sort;
      closeDrawer();
      paintSidebar(); paintGrid();
      document.getElementById('menu-anchor').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const detail = e.target.closest('[data-detail]');
    if (detail) {
      e.preventDefault();
      const list = visibleItems();
      const item = list[Number(detail.dataset.detail)];
      if (item) openDetails(item);
      return;
    }
  });

  $('#detail-close').addEventListener('click', closeDetails);
  $('#hero-cta').addEventListener('click', (e) => {
    e.preventDefault();
    // استعرض المنيو: يفتح صفحة المينيو بكل الأقسام (بدون فلتر قسم محدد)
    openCategory('all');
  });
  $('#crumb-home').addEventListener('click', (e) => { e.preventDefault(); goHome(); });
  const __ll = $('#logo-link'); if (__ll) __ll.addEventListener('click', (e) => { e.preventDefault(); goHome(); });
  $('#back-home').addEventListener('click', goHome);

  // زر الرجوع بالمتصفح/الموبايل يرجّع للرئيسية بدل ما يطلّع من الموقع
  window.addEventListener('popstate', (e) => {
    if (e.state && e.state.bb === 'shop') openCategory(e.state.cat || 'all', { fromHistory: true });
    else goHome();
  });
  $('#details-modal').addEventListener('click', (e) => {
    if (e.target.id === 'details-modal') closeDetails();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDetails(); closeDrawer(); }
  });

  // فتح لوائح الدرج (طي/فتح)
  $('#sort-toggle').addEventListener('click', () => $('#sort-panel').classList.toggle('is-open'));
  $('#cats-toggle').addEventListener('click', () => $('#cat-links').classList.toggle('is-open'));
}

/* ------------------------ التحديث الحيّ للزبائن --------------------------- */

const LIVE_MS = 60000;

function dataTs() {
  return Number((state.data && state.data.settings && state.data.settings.updated_ts) || 0);
}

function userBusy() {
  if (document.hidden) return true;
  if ($('#details-modal')?.classList.contains('is-open')) return true;
  if ($('#store-sidebar')?.classList.contains('is-open')) return true;
  const search = $('#search-bar');
  if (search && document.activeElement === search && search.value.trim()) return true;
  return false;
}

function liveToast(msg) {
  let el = $('#live-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'live-toast';
    el.setAttribute('role', 'status');
    el.style.cssText = [
      'position:fixed', 'inset-inline:0', 'bottom:24px', 'margin:auto', 'width:max-content',
      'max-width:90vw', 'padding:10px 20px', 'border-radius:999px', 'background:#16386B',
      'color:#fff', 'font:600 14px/1.4 system-ui,sans-serif', 'box-shadow:0 8px 24px rgba(0,0,0,.25)',
      'opacity:0', 'transform:translateY(12px)', 'transition:opacity .25s,transform .25s',
      'pointer-events:none', 'z-index:9999',
    ].join(';');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; });
  clearTimeout(el._hide);
  el._hide = setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(12px)'; }, 2600);
}

async function liveRefresh() {
  if (userBusy()) return;
  let data;
  try {
    const res = await fetch(`menu-data.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    data = await res.json();
  } catch { return; }

  const ts = Number((data.settings && data.settings.updated_ts) || 0);
  if (!ts || ts === dataTs()) return;

  const y = window.scrollY;
  const keep = { activeCat: state.activeCat, view: state.view, q: state.q, sort: state.sort };
  state.data = data;
  normalize();
  state.activeCat = keep.activeCat && state.cats.some((c) => c.key === keep.activeCat) ? keep.activeCat : null;
  state.view = state.activeCat ? keep.view : 'home';
  state.q = keep.q;
  state.sort = keep.sort;
  paintAll();
  window.scrollTo(0, y);
  liveToast('تم تحديث المنيو');
}

setInterval(liveRefresh, LIVE_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) liveRefresh(); });

/* ------------------------------ boot -------------------------------------- */

(async function boot() {
  try { state.lang = localStorage.getItem('bb_lang') || 'ar'; } catch {}
  try { state.cur = localStorage.getItem('bb_cur') || 'syp'; } catch {}
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'en' ? 'ltr' : 'rtl';
  $('#lang-toggle').textContent = state.lang === 'en' ? 'ع' : 'EN';
  $('#currency-toggle').textContent = state.cur === 'syp' ? 'ل.س' : '$';

  wire();
  try {
    await loadData();
    normalize();
    paintAll();
  } catch (err) {
    console.error('[menu] load failed:', err);
    $('#shop-title').textContent = 'تعذر تحميل المينيو';
    $('#shop-sub').textContent = 'تحقق من الاتصال ثم أعد تحميل الصفحة.';
  } finally {
    const ov = $('#loading-overlay');
    ov.classList.remove('is-open');
    ov.hidden = true;
  }
})();
