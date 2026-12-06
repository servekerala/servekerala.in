// assets/js/admin-add-business.js
// Admin → Business Listings → "➕ Add Business for Owner".
// Lets the admin list a business in about two minutes while talking to the owner, checks for
// duplicates, publishes it (or leaves it pending), then gives a ready WhatsApp invite telling the
// owner where their listing is and how to manage it (Google sign-in at /dashboard/ with their Gmail).
(function (window, document) {
  'use strict';

  const SITE = 'https://www.servekerala.in';
  const FALLBACK = {
    categories: [
      { id: 'solar', name: 'Solar Installation' }, { id: 'plumbing', name: 'Plumber' },
      { id: 'electrical', name: 'Electrician' }, { id: 'ac', name: 'AC Service' },
      { id: 'cctv', name: 'CCTV Installation' }, { id: 'cleaning', name: 'Home Cleaning' },
      { id: 'pest', name: 'Pest Control' }, { id: 'water', name: 'Water Purifier Service' },
    ],
    services: [],
    towns: {
      kottayam: [{ id: 'kottayam', name: 'Kottayam Town' }, { id: 'changanacherry', name: 'Changanacherry' }, { id: 'ettumanoor', name: 'Ettumanoor' }, { id: 'pala', name: 'Pala' }, { id: 'vaikom', name: 'Vaikom' }],
      pathanamthitta: [{ id: 'thiruvalla', name: 'Thiruvalla' }, { id: 'adoor', name: 'Adoor' }, { id: 'ranni', name: 'Ranni' }, { id: 'kozhencherry', name: 'Kozhencherry' }, { id: 'pandalam', name: 'Pandalam' }],
      alappuzha: [{ id: 'alappuzha', name: 'Alappuzha Town' }, { id: 'chengannur', name: 'Chengannur' }, { id: 'cherthala', name: 'Cherthala' }, { id: 'kayamkulam', name: 'Kayamkulam' }],
      kollam: [{ id: 'kollam', name: 'Kollam Town' }, { id: 'karunagappally', name: 'Karunagappally' }, { id: 'kottarakkara', name: 'Kottarakkara' }, { id: 'punalur', name: 'Punalur' }],
    },
  };

  const KERALA_DISTRICTS = ['Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kollam', 'Kottayam',
    'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram', 'Thrissur', 'Wayanad'];
  const MAX_EXTRA_CATEGORIES = 3;
  const OTHER_TOWN = '__other__';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const titleCase = s => String(s || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const last10 = s => String(s || '').replace(/\D/g, '').slice(-10);
  const slugify = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const normName = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const db = () => window.db || window.firebase.firestore();

  let config = FALLBACK;
  let existing = [];

  // ---------- pure helpers (also used by scripts/test-admin-add-business.js) ----------

  /**
   * District → towns map { districtId: [{id, name}] } covering all 14 Kerala districts.
   * Sources, best first: page_generator_config.service_directory ({ District: [town names] },
   * the data that builds the town landing pages), cms_settings.towns when keyed by district,
   * then the built-in fallback. Towns in a district that has none listed are typed in by hand.
   */
  function normalizeLocations(cms, pg) {
    const out = {};
    const add = (district, towns) => {
      const did = slugify(district);
      if (!did) return;
      out[did] = out[did] || [];
      (Array.isArray(towns) ? towns : []).forEach(t => {
        const name = typeof t === 'string' ? t : (t && t.name);
        const id = (t && typeof t === 'object' && t.id) || slugify(name);
        if (name && id && !out[did].some(x => x.id === id)) out[did].push({ id, name: String(name) });
      });
    };
    const sd = pg && pg.service_directory;
    if (sd && typeof sd === 'object' && !Array.isArray(sd)) Object.keys(sd).forEach(d => add(d, sd[d]));
    const ct = cms && cms.towns;
    if (ct && typeof ct === 'object' && !Array.isArray(ct)) Object.keys(ct).forEach(d => add(d, ct[d]));
    if (!Object.keys(out).length) Object.keys(FALLBACK.towns).forEach(d => add(d, FALLBACK.towns[d]));
    KERALA_DISTRICTS.forEach(d => add(d, []));
    return out;
  }

  /** Validates form values; returns { errors: {field: message}, clean } */
  function validate(v) {
    const errors = {};
    const clean = {
      name: String(v.name || '').trim().replace(/\s+/g, ' '),
      categoryId: String(v.categoryId || ''),
      additionalCategories: [],
      serviceIds: Array.isArray(v.serviceIds) ? v.serviceIds.filter(Boolean).slice(0, 10) : [],
      districtId: String(v.districtId || ''),
      townId: String(v.townId || ''),
      townOther: String(v.townOther || '').trim().replace(/\s+/g, ' '),
      phone: last10(v.phone),
      whatsapp: last10(v.whatsapp || v.phone),
      ownerEmail: String(v.ownerEmail || '').trim().toLowerCase(),
      shortDescription: String(v.shortDescription || '').trim(),
      description: String(v.description || '').trim(),
      address: String(v.address || '').trim(),
      pincode: String(v.pincode || '').replace(/\D/g, ''),
      website: String(v.website || '').trim(),
      mapUrl: String(v.mapUrl || '').trim(),
      publish: v.publish !== false,
    };
    if (clean.name.length < 2) errors.name = 'Enter the business name.';
    if (clean.name.length > 100) errors.name = 'Business name is too long (100 characters max).';
    if (!clean.categoryId) errors.categoryId = 'Choose a category.';
    // "Also offers": other categories the business serves (e.g. a plumber who also does electrical work).
    clean.additionalCategories = [...new Set((Array.isArray(v.additionalCategories) ? v.additionalCategories : [])
      .map(String).filter(c => c && c !== clean.categoryId))];
    if (clean.additionalCategories.length > MAX_EXTRA_CATEGORIES) errors.additionalCategories = `Choose at most ${MAX_EXTRA_CATEGORIES} extra categories.`;
    if (!clean.districtId) errors.districtId = 'Choose a district.';
    if (clean.townId === OTHER_TOWN) {
      if (clean.townOther.length < 2 || clean.townOther.length > 60) errors.townOther = 'Type the town name.';
      else { clean.townId = slugify(clean.townOther); clean.townName = clean.townOther; }
    } else if (!clean.townId) errors.townId = 'Choose a town.';
    if (!/^[6-9]\d{9}$/.test(clean.phone)) errors.phone = 'Enter a 10-digit Indian mobile number.';
    if (clean.whatsapp && !/^[6-9]\d{9}$/.test(clean.whatsapp)) errors.whatsapp = 'Enter a 10-digit WhatsApp number.';
    if (clean.ownerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.ownerEmail)) errors.ownerEmail = 'Enter a valid email, or leave it empty.';
    if (clean.pincode && !/^6[789]\d{4}$/.test(clean.pincode)) errors.pincode = 'Kerala PIN codes are 6 digits starting with 67, 68 or 69.';
    for (const f of ['website', 'mapUrl']) {
      if (clean[f] && !/^https?:\/\/[^\s]+$/i.test(clean[f])) errors[f] = 'Must start with http:// or https://';
    }
    if (clean.description.length > 3000) errors.description = 'Description is too long (3000 characters max).';
    return { errors, clean };
  }

  /** Listings that look like the same business: same phone/WhatsApp, or same name in the same district. */
  function findDuplicates(clean, listings) {
    const nums = new Set([clean.phone, clean.whatsapp].filter(Boolean));
    const nm = normName(clean.name);
    return listings.filter(l => {
      if (l.status === 'rejected') return false;
      const theirs = [last10(l.phone), last10(l.whatsapp)].filter(Boolean);
      if (theirs.some(n => nums.has(n))) return true;
      return nm && normName(l.name) === nm && String(l.districtId || l.district || '').toLowerCase() === clean.districtId;
    });
  }

  function uniqueSlug(name, listings) {
    const base = slugify(name) || 'business';
    const used = new Set(listings.map(l => String(l.slug || slugify(l.name))));
    if (!used.has(base)) return base;
    for (let i = 2; i < 1000; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
    return `${base}-${Date.now()}`;
  }

  function buildListing(clean, cfg, listings, serverTimestamp) {
    const cat = (cfg.categories || []).find(c => c.id === clean.categoryId) || { id: clean.categoryId, name: titleCase(clean.categoryId) };
    const town = ((cfg.towns || {})[clean.districtId] || []).find(t => t.id === clean.townId)
      || { id: clean.townId, name: clean.townName || titleCase(clean.townId) };
    const extra = (clean.additionalCategories || []).filter(c => c && c !== cat.id);
    const services = (cfg.services || []).filter(s => clean.serviceIds.includes(s.id));
    let score = 20; // name + category
    if (clean.shortDescription && clean.description) score += 15;
    score += 10; // district + town
    if (clean.address && clean.pincode) score += 10;
    if (clean.phone && clean.whatsapp && clean.ownerEmail) score += 15;
    if (services.length) score += 10;
    const now = serverTimestamp;
    return {
      name: clean.name,
      slug: uniqueSlug(clean.name, listings),
      listingTier: 'regular',
      category: cat.id,
      categoryId: cat.id,
      additionalCategories: extra,
      serviceIds: services.map(s => s.id),
      servicesOffered: services.map(s => s.name).join('\n'),
      district: clean.districtId,
      districtId: clean.districtId,
      towns: town.name,
      townId: town.id,
      areaIds: [],
      serviceAreas: { districtIds: [clean.districtId], townIds: [town.id] },
      phone: clean.phone,
      whatsapp: clean.whatsapp || clean.phone,
      email: clean.ownerEmail,
      ...(clean.ownerEmail ? { ownerEmail: clean.ownerEmail } : {}),
      shortDescription: clean.shortDescription,
      description: clean.description,
      whyChooseUs: '',
      address: clean.address,
      website: clean.website,
      mapUrl: clean.mapUrl,
      locationDetails: { physicalAddress: clean.address, pincode: clean.pincode, googleMapsUrl: clean.mapUrl },
      hours: {},
      socials: { facebook: '', instagram: '', linkedin: '' },
      logo: null, coverImage: null, gallery: [],
      status: clean.publish ? 'approved' : 'pending',
      completenessScore: score,
      source: 'admin_assisted',
      addedByAdmin: true,
      createdAt: now,
      updatedAt: now,
      ...(clean.publish ? { approvedAt: now } : {}),
    };
  }

  function inviteMessage(listing, docId) {
    const url = `${SITE}/listing/${encodeURIComponent(docId)}/`;
    const lines = [
      `Hello ${listing.name},`,
      '',
      listing.status === 'approved'
        ? `Your business is now listed FREE on ServeKerala.in 🎉`
        : `We have added your business to ServeKerala.in. It will go live after a quick review.`,
      `👉 ${url}`,
      '',
      'Customers can call or WhatsApp you directly. No commission, no fees.',
      '',
    ];
    if (listing.ownerEmail) {
      lines.push(
        'To add photos, update details and see customer enquiries:',
        `1. Open ${SITE}/dashboard/`,
        `2. Tap "Sign in with Google" using ${listing.ownerEmail}`,
      );
    } else {
      lines.push('To manage your listing (photos, details, enquiries), please reply with your Gmail address and we will give you access.');
    }
    lines.push('', 'നിങ്ങളുടെ സ്ഥാപനം ServeKerala.in-ൽ സൗജന്യമായി ലിസ്റ്റ് ചെയ്തിരിക്കുന്നു. ഉപഭോക്താക്കൾ നിങ്ങളെ നേരിട്ട് വിളിക്കും.', '', '— Team ServeKerala.in');
    return lines.join('\n');
  }

  function waLink(number, text) {
    const n = last10(number);
    return n ? `https://wa.me/91${n}?text=${encodeURIComponent(text)}` : '';
  }

  // ---------- UI ----------

  const FIELD = 'width:100%; padding:9px 11px; border:1px solid #cbd5e1; border-radius:8px; font-size:14px; font-family:inherit; box-sizing:border-box;';
  const LABEL = 'display:block; font-size:12.5px; font-weight:700; color:#334155; margin:0 0 4px;';

  function field(id, label, inner, hint) {
    return `<div class="skab-field" data-field="${id}" style="margin-bottom:12px;">
      <label for="skab-${id}" style="${LABEL}">${label}</label>${inner}
      ${hint ? `<div style="font-size:11.5px; color:#64748b; margin-top:3px;">${hint}</div>` : ''}
      <div class="skab-err" style="display:none; font-size:12px; color:#dc2626; font-weight:600; margin-top:3px;"></div>
    </div>`;
  }
  const input = (id, attrs = '') => `<input id="skab-${id}" style="${FIELD}" ${attrs}>`;

  function modalHTML() {
    const cats = (config.categories || []).map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    const extraCats = (config.categories || []).map(c =>
      `<label data-cat="${esc(c.id)}" style="display:flex; gap:5px; align-items:center;"><input type="checkbox" name="skab-extraCat" value="${esc(c.id)}"> ${esc(c.name)}</label>`).join('');
    const dists = Object.keys(config.towns || {}).sort().map(d => `<option value="${esc(d)}">${esc(titleCase(d))}</option>`).join('');
    return `
    <div id="skab-overlay" role="dialog" aria-modal="true" aria-labelledby="skab-title" style="position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:10000; display:flex; align-items:flex-start; justify-content:center; overflow-y:auto; padding:24px 12px;">
      <div style="background:#fff; border-radius:14px; width:100%; max-width:680px; box-shadow:0 20px 50px rgba(0,0,0,0.25);">
        <div style="display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-bottom:1px solid #e2e8f0;">
          <div>
            <h3 id="skab-title" style="margin:0; font-size:18px; color:#064e3b; font-weight:800;">➕ Add Business for Owner</h3>
            <div style="font-size:12.5px; color:#64748b;">Fill this in while talking to the owner. Fields marked * are required.</div>
          </div>
          <button type="button" id="skab-close" aria-label="Close" style="background:none; border:none; font-size:22px; cursor:pointer; color:#64748b;">✕</button>
        </div>

        <form id="skab-form" novalidate style="padding:18px 20px;">
          ${field('name', 'Business name *', input('name', 'maxlength="100" autocomplete="off"'))}
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0 14px;">
            ${field('categoryId', 'Main category *', `<select id="skab-categoryId" style="${FIELD}"><option value="">Choose…</option>${cats}</select>`)}
            <div></div>
            ${field('districtId', 'District *', `<select id="skab-districtId" style="${FIELD}"><option value="">Choose…</option>${dists}</select>`)}
            ${field('townId', 'Town *', `<select id="skab-townId" style="${FIELD}" disabled><option value="">Choose district first</option></select>`)}
          </div>
          <div class="skab-field" data-field="additionalCategories" style="margin-bottom:12px;">
            <div style="${LABEL}">Also offers <span style="font-weight:500; color:#64748b;">(optional, up to ${MAX_EXTRA_CATEGORIES}: the business also shows on these service pages)</span></div>
            <div id="skab-extraCats" style="display:flex; flex-wrap:wrap; gap:6px 14px; font-size:13px; color:#0f172a;">${extraCats}</div>
            <div class="skab-err" style="display:none; font-size:12px; color:#dc2626; font-weight:600; margin-top:3px;"></div>
          </div>
          <div id="skab-townOther-wrap" style="display:none;">
            ${field('townOther', 'Town name *', input('townOther', 'maxlength="60" autocomplete="off" placeholder="e.g. Perinthalmanna"'))}
          </div>
          <div id="skab-services-wrap" style="display:none; margin-bottom:12px;">
            <div style="${LABEL}">Services offered <span style="font-weight:500; color:#64748b;">(up to 10)</span></div>
            <div id="skab-services" style="display:flex; flex-wrap:wrap; gap:6px 14px; font-size:13px; color:#0f172a;"></div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0 14px;">
            ${field('phone', 'Phone (calls) *', input('phone', 'inputmode="tel" placeholder="98XXXXXXXX" autocomplete="off"'))}
            ${field('whatsapp', 'WhatsApp', input('whatsapp', 'inputmode="tel" placeholder="Same as phone if empty" autocomplete="off"'))}
          </div>
          ${field('ownerEmail', "Owner's Gmail (lets them manage the listing)", input('ownerEmail', 'type="email" placeholder="owner@gmail.com" autocomplete="off"'), 'The owner signs in at /dashboard/ with Google using this email. Leave empty if they don\'t have one yet.')}
          ${field('shortDescription', 'Short description', input('shortDescription', 'maxlength="160" placeholder="e.g. Solar installation & subsidy help in Thiruvalla"'))}
          ${field('description', 'About the business', `<textarea id="skab-description" rows="3" maxlength="3000" style="${FIELD} resize:vertical;"></textarea>`)}
          <div style="display:grid; grid-template-columns:2fr 1fr; gap:0 14px;">
            ${field('address', 'Address', input('address', 'autocomplete="off"'))}
            ${field('pincode', 'PIN code', input('pincode', 'inputmode="numeric" maxlength="6"'))}
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0 14px;">
            ${field('website', 'Website', input('website', 'type="url" placeholder="https://"'))}
            ${field('mapUrl', 'Google Maps link', input('mapUrl', 'type="url" placeholder="https://maps.app.goo.gl/…"'))}
          </div>
          <label style="display:flex; gap:8px; align-items:center; font-size:13.5px; font-weight:600; color:#0f172a; margin:4px 0 14px;">
            <input type="checkbox" id="skab-publish" checked> Publish now (otherwise it waits in Pending Review)
          </label>
          <div id="skab-dupes" style="display:none; background:#fff7ed; border:1px solid #fdba74; border-radius:10px; padding:12px 14px; margin-bottom:14px; font-size:13px; color:#9a3412;"></div>
          <div id="skab-error" role="alert" style="display:none; background:#fef2f2; border:1px solid #fecaca; border-radius:10px; padding:10px 14px; margin-bottom:14px; font-size:13px; color:#b91c1c; font-weight:600;"></div>
          <div style="display:flex; gap:10px; justify-content:flex-end;">
            <button type="button" id="skab-cancel" class="btn btn-outline" style="padding:10px 18px;">Cancel</button>
            <button type="submit" id="skab-save" class="btn btn-primary" style="padding:10px 22px; font-weight:700;">Save business</button>
          </div>
        </form>

        <div id="skab-done" style="display:none; padding:20px;"></div>
      </div>
    </div>`;
  }

  function close() {
    const o = document.getElementById('skab-overlay');
    if (o) o.remove();
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  function fillTowns(districtId) {
    const sel = document.getElementById('skab-townId');
    const towns = (config.towns || {})[districtId] || [];
    sel.innerHTML = districtId
      ? `<option value="">Choose…</option>` + towns.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('') +
        `<option value="${OTHER_TOWN}">Other town…</option>`
      : '<option value="">Choose district first</option>';
    sel.disabled = !districtId;
    if (districtId && !towns.length) sel.value = OTHER_TOWN;
    toggleOtherTown();
  }

  function toggleOtherTown() {
    const show = document.getElementById('skab-townId').value === OTHER_TOWN;
    document.getElementById('skab-townOther-wrap').style.display = show ? 'block' : 'none';
  }

  /** Services of the main category and every "Also offers" category; ticked ones stay ticked. */
  function fillServices() {
    const main = document.getElementById('skab-categoryId').value;
    document.querySelectorAll('#skab-extraCats label').forEach(l => {
      const isMain = l.getAttribute('data-cat') === main;
      l.style.display = isMain ? 'none' : 'flex';
      if (isMain) l.querySelector('input').checked = false;
    });
    const cats = [main, ...[...document.querySelectorAll('input[name="skab-extraCat"]:checked')].map(i => i.value)].filter(Boolean);
    const ticked = new Set([...document.querySelectorAll('input[name="skab-service"]:checked')].map(i => i.value));
    const list = (config.services || []).filter(s => cats.includes(s.categoryId));
    const wrap = document.getElementById('skab-services-wrap');
    document.getElementById('skab-services').innerHTML = list.map(s =>
      `<label style="display:flex; gap:5px; align-items:center;"><input type="checkbox" name="skab-service" value="${esc(s.id)}"${ticked.has(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>`).join('');
    wrap.style.display = list.length ? 'block' : 'none';
  }

  function readForm() {
    const val = id => (document.getElementById(`skab-${id}`) || {}).value || '';
    return {
      name: val('name'), categoryId: val('categoryId'),
      additionalCategories: [...document.querySelectorAll('input[name="skab-extraCat"]:checked')].map(i => i.value), districtId: val('districtId'), townId: val('townId'), townOther: val('townOther'),
      serviceIds: [...document.querySelectorAll('input[name="skab-service"]:checked')].map(i => i.value),
      phone: val('phone'), whatsapp: val('whatsapp'), ownerEmail: val('ownerEmail'),
      shortDescription: val('shortDescription'), description: val('description'),
      address: val('address'), pincode: val('pincode'), website: val('website'), mapUrl: val('mapUrl'),
      publish: document.getElementById('skab-publish').checked,
    };
  }

  function showErrors(errors) {
    document.querySelectorAll('#skab-form .skab-field').forEach(f => {
      const msg = errors[f.getAttribute('data-field')];
      const box = f.querySelector('.skab-err');
      const ctl = f.querySelector('input,select,textarea');
      box.textContent = msg || '';
      box.style.display = msg ? 'block' : 'none';
      if (ctl) ctl.style.borderColor = msg ? '#dc2626' : '#cbd5e1';
    });
    const first = Object.keys(errors)[0];
    if (first) { const el = document.getElementById(`skab-${first}`); if (el) el.focus(); }
  }

  async function loadData() {
    let cms = {}, pg = {};
    try { const doc = await db().collection('cms_settings').doc('global').get(); if (doc.exists) cms = doc.data(); } catch (_) {}
    try { const doc = await db().collection('page_generator_config').doc('global').get(); if (doc.exists) pg = doc.data(); } catch (_) {}
    config = {
      categories: (Array.isArray(cms.categories) && cms.categories.length) ? cms.categories : FALLBACK.categories,
      services: (Array.isArray(cms.services) && cms.services.length) ? cms.services : FALLBACK.services,
      towns: normalizeLocations(cms, pg),
    };
    try {
      const snap = await db().collection('listings').get();
      existing = [];
      snap.forEach(x => existing.push({ id: x.id, ...x.data() }));
    } catch (_) { existing = []; }
  }

  async function open() {
    confirmedDupes = false;
    const btn = document.getElementById('btn-skab-open');
    if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
    await loadData();
    if (btn) { btn.disabled = false; btn.textContent = '➕ Add Business for Owner'; }

    close();
    document.body.insertAdjacentHTML('beforeend', modalHTML());
    document.addEventListener('keydown', onKey);
    document.getElementById('skab-close').addEventListener('click', close);
    document.getElementById('skab-cancel').addEventListener('click', close);
    document.getElementById('skab-overlay').addEventListener('click', e => { if (e.target.id === 'skab-overlay') close(); });
    document.getElementById('skab-districtId').addEventListener('change', e => fillTowns(e.target.value));
    document.getElementById('skab-townId').addEventListener('change', toggleOtherTown);
    // Regular listings may hold at most 10 services (same limit as owner edits in firestore.rules).
    document.getElementById('skab-services').addEventListener('change', e => {
      if (e.target.checked && document.querySelectorAll('input[name="skab-service"]:checked').length > 10) e.target.checked = false;
    });
    document.getElementById('skab-categoryId').addEventListener('change', fillServices);
    document.getElementById('skab-extraCats').addEventListener('change', e => {
      if (e.target.checked && document.querySelectorAll('input[name="skab-extraCat"]:checked').length > MAX_EXTRA_CATEGORIES) e.target.checked = false;
      fillServices();
    });
    document.getElementById('skab-form').addEventListener('submit', onSubmit);
    document.getElementById('skab-name').focus();
  }

  let confirmedDupes = false;
  async function onSubmit(e) {
    e.preventDefault();
    const errBox = document.getElementById('skab-error');
    errBox.style.display = 'none';
    const { errors, clean } = validate(readForm());
    showErrors(errors);
    if (Object.keys(errors).length) return;

    const dupes = findDuplicates(clean, existing);
    const dupBox = document.getElementById('skab-dupes');
    if (dupes.length && !confirmedDupes) {
      dupBox.innerHTML = `<strong>⚠️ This may already be listed:</strong><ul style="margin:6px 0 6px 18px; padding:0;">${dupes.slice(0, 5).map(d =>
        `<li>${esc(d.name)} · ${esc(titleCase(d.district || d.districtId))} · ${esc(d.phone || '')} · <em>${esc(d.status || '')}</em></li>`).join('')}</ul>
        Check the existing listing first. Press <strong>Save business</strong> again to add it anyway.`;
      dupBox.style.display = 'block';
      confirmedDupes = true;
      return;
    }

    const save = document.getElementById('skab-save');
    save.disabled = true;
    save.textContent = 'Saving…';
    try {
      const listing = buildListing(clean, config, existing, window.firebase.firestore.FieldValue.serverTimestamp());
      const ref = await db().collection('listings').add(listing);
      existing.push({ id: ref.id, ...listing });
      showDone(listing, ref.id);
    } catch (err) {
      save.disabled = false;
      save.textContent = 'Save business';
      errBox.textContent = err && err.code === 'permission-denied'
        ? 'Not allowed: your admin sign-in has expired. Log out and sign in again, then retry.'
        : `Could not save: ${err && err.message ? err.message : err}`;
      errBox.style.display = 'block';
    }
  }

  function showDone(listing, id) {
    confirmedDupes = false;
    const msg = inviteMessage(listing, id);
    const wa = waLink(listing.whatsapp || listing.phone, msg);
    const url = `${SITE}/listing/${encodeURIComponent(id)}/`;
    document.getElementById('skab-form').style.display = 'none';
    const done = document.getElementById('skab-done');
    done.innerHTML = `
      <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:12px 14px; margin-bottom:14px; color:#065f46; font-size:14px;">
        ✅ <strong>${esc(listing.name)}</strong> saved ${listing.status === 'approved' ? 'and <strong>published</strong>' : 'to <strong>Pending Review</strong>'}.
        <a href="/listing/${encodeURIComponent(id)}/" target="_blank" rel="noopener" style="color:#047857; font-weight:700;">View listing ↗</a>
      </div>
      <div style="${LABEL}">Invite message for the owner</div>
      <textarea id="skab-invite" rows="11" readonly style="${FIELD} font-size:13px; background:#f8fafc;">${esc(msg)}</textarea>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:12px;">
        ${wa ? `<a id="skab-wa" href="${esc(wa)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="padding:10px 18px; background:#16a34a; border-color:#16a34a; font-weight:700;">💬 Send on WhatsApp</a>` : ''}
        <button type="button" id="skab-copy" class="btn btn-outline" style="padding:10px 18px;">📋 Copy message</button>
        <button type="button" id="skab-another" class="btn btn-outline" style="padding:10px 18px;">➕ Add another</button>
        <button type="button" id="skab-finish" class="btn btn-outline" style="padding:10px 18px;">Done</button>
      </div>
      <div style="font-size:12px; color:#64748b; margin-top:10px;">Listing link: ${esc(url)}</div>`;
    done.style.display = 'block';
    document.getElementById('skab-copy').addEventListener('click', async e => {
      try { await navigator.clipboard.writeText(msg); } catch (_) { const t = document.getElementById('skab-invite'); t.select(); document.execCommand('copy'); }
      e.target.textContent = '✅ Copied';
    });
    document.getElementById('skab-another').addEventListener('click', () => { close(); open(); });
    document.getElementById('skab-finish').addEventListener('click', close);
  }

  // Button sits above the status tabs and shows only on the Business Listings section.
  function placeButton() {
    if (document.getElementById('skab-bar')) return;
    const tabs = document.getElementById('admin-status-tabs');
    if (!tabs) return;
    const bar = document.createElement('div');
    bar.id = 'skab-bar';
    bar.style.cssText = 'display:flex; justify-content:flex-end; margin:0 0 10px;';
    bar.innerHTML = '<button type="button" id="btn-skab-open" class="btn btn-primary" style="padding:9px 18px; font-weight:700;">➕ Add Business for Owner</button>';
    tabs.parentNode.insertBefore(bar, tabs);
    bar.querySelector('button').addEventListener('click', open);
    syncVisibility();
  }
  function syncVisibility() {
    const bar = document.getElementById('skab-bar');
    const active = document.querySelector('.content-type-btn.active');
    if (bar) bar.style.display = (!active || active.getAttribute('data-type') === 'listings') ? 'flex' : 'none';
  }

  const api = { normalizeLocations, validate, findDuplicates, uniqueSlug, buildListing, inviteMessage, waLink, open };
  window.SKAddBusiness = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!document) return;

  function init() {
    placeButton();
    document.addEventListener('click', e => { if (e.target.closest('.content-type-btn')) setTimeout(syncVisibility, 0); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : {}, typeof document !== 'undefined' ? document : null);
