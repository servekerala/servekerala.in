// ==========================================================
// SERVEKERALA.IN – DYNAMIC APPROVED LISTINGS LOADER
// ==========================================================

// Firebase configuration (Must be identical to listing.js/admin.js)
const firebaseConfig = {
  apiKey: "AIzaSyCX0GVM7M09qd2b5FlgvETPzJL702MMpMc",
  authDomain: "servekerala2026.firebaseapp.com",
  projectId: "servekerala2026",
  storageBucket: "servekerala2026.firebasestorage.app",
  messagingSenderId: "122091003614",
  appId: "1:122091003614:web:e2114b7064aceff4f5ac4f",
  measurementId: "G-P3J3NLRKDL"
};

const pathCategoryToDbCategory = {
  'solar-installation': 'solar',
  'plumber': 'plumbing',
  'electrician': 'electrical',
  'ac-service': 'ac',
  'cctv-installation': 'cctv',
  'home-cleaning': 'cleaning',
  'pest-control': 'pest',
  'water-purifier-service': 'water'
};

if (typeof firebase !== 'undefined') {
  // Initialize Firebase if not already initialized
  if (firebase.apps.length === 0) {
    firebase.initializeApp(firebaseConfig);
  }
  const db = firebase.firestore();

  document.addEventListener('DOMContentLoaded', () => {
    // Dynamically load verification-engine.js if not present
    if (!document.querySelector('script[src*="verification-engine.js"]')) {
      const verifScript = document.createElement('script');
      verifScript.src = '/assets/js/verification-engine.js?v=2.0';
      verifScript.defer = true;
      document.head.appendChild(verifScript);
    }
    // Dynamically load activity-tracker.js if not present
    if (!document.querySelector('script[src*="activity-tracker.js"]')) {
      const script = document.createElement('script');
      script.src = '/assets/js/activity-tracker.js?v=1.7';
      script.defer = true;
      document.head.appendChild(script);
    }
    if (!document.querySelector('script[src*="lead-engine.js"]')) {
      const leadScript = document.createElement('script');
      leadScript.src = '/assets/js/lead-engine.js?v=1.0';
      leadScript.defer = true;
      document.head.appendChild(leadScript);
    }

    const container = document.getElementById('dynamic-listings-container');
    if (!container) return;

    // Parse URL Path
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    if (pathParts.length === 0) return;

    let district = null;
    let categoryPath = null;
    let town = null;
    const requestedLocation = new URLSearchParams(window.location.search).get('location')?.trim() || '';

    if (pathParts[0] === 'services') {
      categoryPath = pathParts[1];
    } else {
      district = pathParts[0]; // e.g. kottayam
      categoryPath = pathParts[1]; // e.g. solar-installation
      town = pathParts[2] || null; // e.g. changanacherry
    }

    const dbCategory = pathCategoryToDbCategory[categoryPath];
    if (!dbCategory) return;

    // One query on status, then match in the browser: the main category or an "Also offers"
    // category, and the district in any letter case (listings store it lower-case or capitalised).
    const lc = v => String(v || '').toLowerCase().trim();
    const query = db.collection('listings').where('status', '==', 'approved');

    // Load listings
    query.get()
      .then((querySnapshot) => {
        let listings = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const cats = [data.category, ...(Array.isArray(data.additionalCategories) ? data.additionalCategories : [])].map(lc);
          if (!cats.includes(lc(dbCategory))) return;
          if (district && lc(data.district) !== lc(district)) return;
          listings.push({ id: doc.id, ...data });
        });

        // Filter by town or district requested from the homepage search.
        const locationFilter = town || requestedLocation;
        if (locationFilter) {
          const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
          const wanted = normalize(locationFilter);
          listings = listings.filter(listing => {
            const districtName = normalize(listing.district);
            const townNames = Array.isArray(listing.towns) ? listing.towns : String(listing.towns || '').split(/[,;|]/);
            const normalizedTowns = townNames.map(normalize).filter(Boolean);
            return districtName === wanted || normalizedTowns.some(name => name === wanted || name.includes(wanted) || wanted.includes(name));
          });
        }

        renderDynamicListings(dedupeBusinessListings(listings), container);
      })
      .catch((error) => {
        console.error('Error fetching dynamic listings:', error);
        container.setAttribute('aria-busy', 'false');
        container.innerHTML = '<div class="directory-empty-state" role="status"><h2>Listings could not be loaded</h2><p>Please refresh the page or try again shortly.</p></div>';
      });
  });

  let activeVerificationFilter = 'all'; // 'all' | 'verified'

  function renderDynamicListings(listings, container) {
    container.innerHTML = '';
    container.setAttribute('aria-busy', 'false');
    if (listings.length === 0) {
      container.innerHTML = `
        <section class="directory-empty-state" role="status" aria-live="polite">
          <h2>No providers listed here yet</h2>
          <p>We do not have an approved listing for this service area yet. You can browse nearby locations or add your business to the directory.</p>
          <a class="btn btn-outline" href="/list-your-business/">List your business</a>
        </section>`;
      return;
    }

    // Sort listings with verified pros first using listingQuality
    const sorted = [...listings].sort((a, b) => listingQuality(b) - listingQuality(a));
    const verifiedCount = sorted.filter(l => l.verification_level && l.verification_level !== 'unverified').length;

    // Filter by Verified Only if selected
    const displayList = activeVerificationFilter === 'verified'
      ? sorted.filter(l => l.verification_level && l.verification_level !== 'unverified')
      : sorted;

    // Header with Title & Filter Controls
    const headerWrapper = document.createElement('div');
    headerWrapper.style.cssText = 'display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; margin-bottom:24px;';

    const sectionTitle = document.createElement('h2');
    sectionTitle.style.cssText = 'font-size:24px; font-weight:800; margin:0; color:var(--primary);';
    sectionTitle.textContent = 'Local Providers';

    const filterControls = document.createElement('div');
    filterControls.style.cssText = 'display:flex; gap:8px; align-items:center; flex-wrap:wrap;';
    filterControls.innerHTML = `
      <button type="button" class="btn btn-sm ${activeVerificationFilter === 'all' ? 'btn-primary' : 'btn-outline'}" id="filter-all-pros" style="font-size:12px; font-weight:700; padding:6px 14px; border-radius:999px;">
        All Providers (${listings.length})
      </button>
      <button type="button" class="btn btn-sm ${activeVerificationFilter === 'verified' ? 'btn-primary' : 'btn-outline'}" id="filter-verified-pros" style="font-size:12px; font-weight:700; padding:6px 14px; border-radius:999px; display:inline-flex; align-items:center; gap:4px;">
        <span>🛡️</span> <span>Verified Only (${verifiedCount})</span>
      </button>
    `;

    headerWrapper.appendChild(sectionTitle);
    if (verifiedCount > 0) {
      headerWrapper.appendChild(filterControls);
    }
    container.appendChild(headerWrapper);

    const grid = document.createElement('div');
    grid.className = 'grid grid-3';

    if (displayList.length === 0 && activeVerificationFilter === 'verified') {
      grid.innerHTML = `
        <div style="grid-column:1/-1; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:12px; padding:32px; text-align:center;">
          <div style="font-size:24px; margin-bottom:8px;">🛡️</div>
          <h3 style="font-size:16px; font-weight:700; color:#0f172a; margin:0 0 6px;">No fully verified providers in this area yet</h3>
          <p style="font-size:13px; color:#64748b; margin:0 0 16px;">We verify business registration, physical presence, and phone access. Switch back to view all listed providers.</p>
          <button type="button" class="btn btn-outline" id="btn-show-all-providers">View All Listed Providers (${listings.length})</button>
        </div>
      `;
    } else {
      displayList.forEach((listing) => {
        const box = document.createElement('div');
        box.className = 'info-box';
        box.style.marginBottom = '0'; // align within grid

        const officialWebsite = getBusinessWebsite(listing);
        const websiteHTML = officialWebsite ? `<a href="${officialWebsite}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" data-business-website style="padding: 9px 16px; font-size: 13px; border-radius: 999px;">Website</a>` : '';
        const profileHTML = `<a href="${getBusinessProfileUrl(listing)}" class="btn btn-outline" style="padding: 9px 16px; font-size: 13px; border-radius: 999px;">View profile</a>`;
        const smartWa = typeof buildWhatsAppUrl === 'function'
          ? buildWhatsAppUrl(listing.whatsapp || listing.phone, listing.name, listing.category, listing.towns || listing.district)
          : `https://wa.me/91${(listing.whatsapp || listing.phone || '').replace(/\D/g, '')}`;
        const actualRating = Number(listing.gbpRating);
        const actualReviewCount = Number(listing.gbpReviews);
        const ratingHTML = Number.isFinite(actualRating) && actualRating > 0 && actualReviewCount > 0
          ? `<p class="listing-rating" aria-label="${actualRating.toFixed(1)} out of 5 from ${actualReviewCount} Google reviews" style="margin:4px 0 8px;">★ ${actualRating.toFixed(1)} · ${actualReviewCount} Google reviews</p>`
          : '';
        const phoneHTML = listing.phone
          ? `<a href="tel:${String(listing.phone).replace(/[^0-9+]/g, '')}" class="btn btn-primary" style="padding: 9px 16px; font-size: 13px; border-radius: 999px;">📞 Call</a>`
          : '';
        const whatsappHTML = (listing.whatsapp || listing.phone)
          ? `<a href="${smartWa}" class="btn btn-outline" style="padding: 9px 16px; font-size: 13px; border-radius: 999px; border-color: #16A34A; color: #15803d;" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>`
          : '';
        const quoteData = JSON.stringify({
          businessId: listing.id,
          businessName: listing.name || '',
          phone: listing.phone || '',
          whatsapp: listing.whatsapp || '',
          category: listing.category || '',
          district: listing.district || '',
          town: listing.towns || ''
        }).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

        const badgeHTML = window.VerificationEngine
          ? window.VerificationEngine.renderBadge(listing)
          : '<span class="verified-badge">Listed</span>';

        const hoursText = listing.working_hours || listing.workingHours || (listing.emergency_24x7 ? '24x7 Emergency Available' : '');
        const hoursHTML = hoursText
          ? `<div style="font-size:12px; color:#475569; display:inline-flex; align-items:center; gap:4px; margin-bottom:6px;"><span>🕒</span> <span>${escapeHtml(hoursText)}</span></div>`
          : '';

        const priceText = listing.indicative_pricing || listing.pricing || (listing.min_price ? `From ₹${listing.min_price}` : '');
        const priceHTML = priceText
          ? `<div style="font-size:12px; color:#15803d; font-weight:700; display:inline-flex; align-items:center; gap:4px; margin-bottom:6px;"><span>💰</span> <span>${escapeHtml(priceText)}</span></div>`
          : '';

        const townsList = Array.isArray(listing.towns) ? listing.towns.join(', ') : (listing.towns || listing.district || '');
        const coverageHTML = townsList
          ? `<div style="font-size:11.5px; color:#64748b; margin-bottom:10px;">📍 <strong>Serves:</strong> ${escapeHtml(townsList)}</div>`
          : '';

        box.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">
            <h3 style="margin:0; font-size:17px; font-weight:800; color:var(--text-main);">${escapeHtml(listing.name || 'Local provider')}</h3>
            <div>${badgeHTML}</div>
          </div>
          ${ratingHTML}
          ${hoursHTML ? `<div>${hoursHTML}</div>` : ''}
          ${priceHTML ? `<div>${priceHTML}</div>` : ''}
          ${coverageHTML}
          <p class="provider-meta" style="color: var(--text-muted); font-size: 13.5px; margin-bottom: 18px; min-height: 44px; line-height: 1.5;">${escapeHtml(listing.description || 'Contact this verified local provider to confirm service scope and availability.')}</p>
          <div class="action-buttons" style="display: flex; gap: 7px; flex-wrap: wrap;">
            ${phoneHTML}
            ${whatsappHTML}
            <button type="button" class="btn btn-primary" style="padding: 9px 16px; font-size: 13px; border-radius: 999px; background: #0B3B2C; border: none; cursor: pointer;" data-quote="${quoteData}" onclick="if(typeof openQuoteModal==='function')openQuoteModal(JSON.parse(this.dataset.quote))">⚡ Get Quote</button>
            ${profileHTML}
            ${websiteHTML}
          </div>
        `;

        const clickData = {name: listing.name || '', category: listing.category || '', district: listing.district || '', towns: listing.towns || '', button_location: 'service_directory'};
        box.querySelector('a[href^="tel:"]')?.addEventListener('click', () => window.trackListingClick?.(listing.id, 'call', true, 'listings', clickData));
        box.querySelector('a[href*="wa.me/"]')?.addEventListener('click', () => window.trackListingClick?.(listing.id, 'whatsapp', true, 'listings', clickData));
        box.querySelector('[data-business-website]')?.addEventListener('click', () => window.trackListingClick?.(listing.id, 'website', true, 'listings', clickData));

        grid.appendChild(box);
      });
    }

    container.appendChild(grid);

    // Wire filter button listeners
    const btnAll = container.querySelector('#filter-all-pros');
    const btnVer = container.querySelector('#filter-verified-pros');
    const btnShowAll = container.querySelector('#btn-show-all-providers');
    if (btnAll) btnAll.addEventListener('click', () => { activeVerificationFilter = 'all'; renderDynamicListings(listings, container); });
    if (btnVer) btnVer.addEventListener('click', () => { activeVerificationFilter = 'verified'; renderDynamicListings(listings, container); });
    if (btnShowAll) btnShowAll.addEventListener('click', () => { activeVerificationFilter = 'all'; renderDynamicListings(listings, container); });
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function normalizeListingValue(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function listingQuality(listing) {
    const levelObj = window.VerificationEngine && typeof window.VerificationEngine.getLevel === 'function'
      ? window.VerificationEngine.getLevel(listing)
      : null;
    const levelId = levelObj ? levelObj.id : String(listing.verification_level || '').toLowerCase();
    const verifBonus = (levelId === 'level3_established') ? 60
      : (levelId === 'level2_business' ? 40
      : (levelId === 'level1_phone' ? 20 : 0));

    return verifBonus
      + (listing.phone ? 8 : 0) + (listing.whatsapp ? 6 : 0) + (listing.website ? 4 : 0)
      + (listing.description ? Math.min(String(listing.description).length, 500) / 100 : 0)
      + (listing.towns ? 3 : 0) + (listing.working_hours ? 3 : 0) + (listing.indicative_pricing ? 3 : 0);
  }

  function dedupeBusinessListings(listings) {
    const unique = new Map();
    listings.forEach(listing => {
      const name = normalizeListingValue(listing.name);
      const contact = String(listing.phone || listing.whatsapp || listing.email || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
      const identity = `${name}|${contact || normalizeListingValue(listing.website)}`;
      const current = unique.get(identity);
      if (!current || listingQuality(listing) > listingQuality(current)) unique.set(identity, listing);
    });
    return Array.from(unique.values());
  }

  function getBusinessProfileUrl(listing) {
    const explicit = listing.profileUrl || listing.publicProfileUrl;
    if (explicit) return explicit;
    const name = normalizeListingValue(listing.name);
    try {
      const legacy = new URL(listing.website);
      if ((legacy.hostname === 'servekerala.in' || legacy.hostname.endsWith('.servekerala.in')) && legacy.pathname !== '/') return `${legacy.pathname.replace(/\/$/, '')}/`;
    } catch (_) {}
    return `/listing/${encodeURIComponent(listing.id)}/`;
  }

  function getBusinessWebsite(listing) {
    try {
      const website = new URL(listing.website);
      if (!['https:', 'http:'].includes(website.protocol)) return '';
      if (website.hostname !== 'servekerala.in' && !website.hostname.endsWith('.servekerala.in')) return website.href;
    } catch (_) {}
    return '';
  }
}
