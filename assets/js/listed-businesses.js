// assets/js/listed-businesses.js
// "Listed businesses" grid: every approved listing, so the directory never looks empty.
// Usage: SKListedBusinesses.mount(containerEl, { limit, showFilters })
// The container may already hold build-time cards (scripts/prerender-listings.js) for search
// engines; they are replaced with fresh data once Firestore answers, and kept if it fails.
(function (window, document) {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const titleCase = s => String(s || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const digits = s => String(s || '').replace(/\D/g, '');

  // Same rule as scripts/prerender-listings.js toVanitySlug().
  function vanitySlug(l) {
    if (l.slug && String(l.slug).trim()) return String(l.slug).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
    return String(l.name || l.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function profileUrls(listings) {
    const counts = {};
    listings.forEach(l => { const s = vanitySlug(l); counts[s] = (counts[s] || 0) + 1; });
    const urls = {};
    listings.forEach(l => {
      const s = vanitySlug(l);
      // A shared slug gets a suffix at build time that depends on order, so link by id instead.
      urls[l.id] = s && counts[s] === 1 ? `/biz/${encodeURIComponent(s)}/` : `/listing/${encodeURIComponent(l.id)}/`;
    });
    return urls;
  }

  function dedupe(listings) {
    const seen = new Set();
    return listings.filter(l => {
      const key = `${String(l.name || '').trim().toLowerCase()}|${digits(l.phone || l.whatsapp) || String(l.website || '').toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  const trustRank = l => ({ level3_established: 3, level2_business: 2, level1_phone: 1 }[l.verification_level] || 0);

  function sortListings(listings) {
    return listings.slice().sort((a, b) =>
      (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) ||
      trustRank(b) - trustRank(a) ||
      (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0) ||
      String(a.name || '').localeCompare(String(b.name || '')));
  }

  function waUrl(l) {
    let n = digits(l.whatsapp || l.phone);
    if (n.length === 10) n = '91' + n;
    if (!n) return '';
    const msg = `Hello ${l.name || ''}, I found your business on ServeKerala.in and would like to inquire about your services.`;
    return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
  }

  function cardHTML(l, url) {
    const badge = window.VerificationEngine && typeof window.VerificationEngine.renderBadge === 'function'
      ? window.VerificationEngine.renderBadge(l)
      : '<span class="sk-trust-badge sk-trust-badge-unverified">📍 Listed</span>';
    const towns = Array.isArray(l.towns) ? l.towns.join(', ') : (l.towns || '');
    const desc = String(l.description || '');
    const tel = String(l.phone || '').replace(/[^0-9+]/g, '');
    const wa = waUrl(l);
    return `
      <article class="sk-provider-card" style="text-align:left; height:100%;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
            <h3 style="margin:0; font-size:17px; font-weight:800; color:var(--sk-ink);">
              <a href="${esc(url)}" style="color:inherit; text-decoration:none;">${esc(l.name || 'Local Provider')}</a>
            </h3>
            <div>${badge}</div>
          </div>
          ${l.category ? `<div style="font-size:12.5px; color:var(--sk-emerald); font-weight:700; margin-bottom:6px;">🔧 ${[l.category, ...(Array.isArray(l.additionalCategories) ? l.additionalCategories : [])].filter(Boolean).map(c => esc(titleCase(c))).join(' · ')}</div>` : ''}
          ${l.district || towns ? `<div style="font-size:12.5px; color:var(--sk-ink-muted); margin-bottom:8px;">📍 ${esc(titleCase(l.district))}${towns ? ` (${esc(towns)})` : ''}</div>` : ''}
          ${desc ? `<p style="font-size:13.5px; color:var(--sk-ink-body); line-height:1.5; margin:0 0 16px;">${esc(desc.slice(0, 110))}${desc.length > 110 ? '…' : ''}</p>` : ''}
        </div>
        <div class="sk-provider-actions">
          ${tel ? `<a href="tel:${esc(tel)}" class="btn btn-primary" style="flex:1; min-width:100px;">📞 Call</a>` : ''}
          ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="flex:1; min-width:105px; border-color:#16A34A; color:#15803D;">💬 WhatsApp</a>` : ''}
          <a href="${esc(url)}" class="btn btn-outline" style="width:100%; font-size:12.5px; color:var(--sk-emerald);">View Profile &rarr;</a>
        </div>
      </article>`;
  }

  async function fetchListings() {
    if (window.SearchEngine && typeof window.SearchEngine.fetchApprovedListings === 'function') {
      return window.SearchEngine.fetchApprovedListings();
    }
    const db = window.db || (window.firebase && window.firebase.firestore && window.firebase.firestore());
    if (!db) throw new Error('Firestore not ready');
    const snap = await db.collection('listings').where('status', '==', 'approved').get();
    const out = [];
    snap.forEach(d => out.push({ id: d.id, ...d.data() }));
    return out;
  }

  function waitForFirebase(timeoutMs) {
    return new Promise(resolve => {
      const start = Date.now();
      (function check() {
        const ready = (window.firebase && window.firebase.apps && window.firebase.apps.length && window.firebase.firestore) || window.db;
        if (ready || Date.now() - start > timeoutMs) return resolve(!!ready);
        setTimeout(check, 100);
      })();
    });
  }

  async function mount(el, opts = {}) {
    if (!el) return;
    const limit = opts.limit || 0;
    const grid = el.querySelector('[data-sk-listed-grid]') || el;
    const countEl = el.querySelector('[data-sk-listed-count]');
    const filtersEl = opts.showFilters ? el.querySelector('[data-sk-listed-filters]') : null;

    if (!(await waitForFirebase(8000))) return; // keep any build-time cards
    let listings;
    try {
      listings = sortListings(dedupe(await fetchListings()));
    } catch (err) {
      console.warn('Listed businesses: could not load listings', err);
      return;
    }
    if (!listings.length) {
      if (!grid.children.length) el.style.display = 'none';
      return;
    }

    const urls = profileUrls(listings);
    let district = '';

    function render() {
      let shown = district ? listings.filter(l => String(l.district || '').toLowerCase() === district) : listings;
      const total = shown.length;
      if (limit) shown = shown.slice(0, limit);
      grid.innerHTML = shown.map(l => cardHTML(l, urls[l.id])).join('');
      if (countEl) countEl.textContent = String(total);
    }

    if (filtersEl) {
      const districts = [...new Set(listings.map(l => String(l.district || '').toLowerCase()).filter(Boolean))].sort();
      if (districts.length > 1) {
        filtersEl.innerHTML = ['', ...districts].map(d =>
          `<button type="button" class="btn-search-filter${d ? '' : ' active'}" data-district="${esc(d)}">${d ? esc(titleCase(d)) : 'All Kerala'}</button>`).join('');
        filtersEl.style.display = '';
        filtersEl.addEventListener('click', e => {
          const btn = e.target.closest('[data-district]');
          if (!btn) return;
          district = btn.getAttribute('data-district');
          filtersEl.querySelectorAll('[data-district]').forEach(b => b.classList.toggle('active', b === btn));
          render();
        });
      }
    }

    // Call / WhatsApp taps are already logged by activity-tracker.js's page-wide click listener.
    render();
  }

  const api = { mount, cardHTML, vanitySlug, sortListings, dedupe, profileUrls };
  window.SKListedBusinesses = api;
  // Also loadable from Node, so scripts/prerender-listings.js renders identical build-time cards.
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!document) return;

  function autoMount() {
    document.querySelectorAll('[data-sk-listed-businesses]').forEach(el => {
      mount(el, { limit: Number(el.getAttribute('data-limit')) || 0, showFilters: el.hasAttribute('data-filters') });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMount);
  else autoMount();
})(typeof window !== 'undefined' ? window : {}, typeof document !== 'undefined' ? document : null);
