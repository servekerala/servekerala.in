// ==========================================================
// SERVEKERALA.IN – SMART SEARCH ENGINE 2.0 & ROUTING (PHASE 2B)
// ==========================================================
// Mobile-first, bilingual (Malayalam & English) search engine
// supporting autocomplete, recent searches, clear buttons,
// transparent relevance ranking, and SEO URL preservation.
// ==========================================================

(function (window, document) {
  'use strict';

  // Ensure dependencies are loaded
  function loadScript(src) {
    if (!document.querySelector(`script[src*="${src}"]`)) {
      const s = document.createElement('script');
      s.src = src;
      s.defer = true;
      document.head.appendChild(s);
    }
  }

  loadScript('/assets/js/search-dictionary.js?v=2.0');
  loadScript('/assets/js/search-engine.js?v=2.0');

  const initSearch = () => {
    const dict = window.SearchDictionary;
    const engine = window.SearchEngine;

    // ==================== ROUTE DISPATCHER ====================
    function routeSearchQuery(rawQuery = '', rawLocation = '') {
      const q = (rawQuery || '').trim();
      const loc = (rawLocation || '').trim();
      if (!q && !loc) return;

      if (typeof window.pushAnalyticsEvent === 'function') {
        window.pushAnalyticsEvent('search', {
          search_term: q,
          location: loc,
          category: ''
        });
      }

      const dictionary = window.SearchDictionary;
      if (dictionary && typeof dictionary.parseQuery === 'function') {
        const parsed = dictionary.parseQuery(q);

        // 1. Direct Business Page Match
        if (parsed.business && parsed.business.path) {
          window.location.href = parsed.business.path;
          return;
        }

        // 2. Exact Service + Location Combination -> Pre-rendered SEO Landing Page
        const detectedService = parsed.service;
        let detectedLocation = parsed.location;

        // If explicit location field was provided, it takes precedence
        if (loc) {
          const explicitLoc = dictionary.matchLocation(loc);
          if (explicitLoc) detectedLocation = explicitLoc;
        }

        if (detectedService && detectedLocation && detectedLocation.type === 'town') {
          const districtSlug = (detectedLocation.district || '').toLowerCase().trim();
          const townSlug = (detectedLocation.name || detectedLocation.town || '').toLowerCase().trim();
          const serviceSlug = (detectedService.slug || '').toLowerCase().trim();

          if (districtSlug && townSlug && serviceSlug) {
            // Check if standard district hub / service / town page URL format
            const targetSeoPath = `/${districtSlug}/${serviceSlug}/${townSlug}/`;
            window.location.href = targetSeoPath;
            return;
          }
        }

        // 3. Exact Service Only -> Category Hub
        if (detectedService && !detectedLocation && !loc) {
          window.location.href = detectedService.path;
          return;
        }
      }

      // 4. Dynamic, Multi-word, or Bilingual Query -> Dynamic Results on /services/
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (loc) params.set('location', loc);
      window.location.href = `/services/${params.size ? `?${params.toString()}` : ''}`;
    }

    // ==================== AUTOCOMPLETE & SUGGESTIONS UI ====================
    function attachAutocomplete(inputEl, dropdownEl, options = {}) {
      if (!inputEl || !dropdownEl) return;

      const clearBtn = options.clearBtn || null;

      // Update clear button visibility
      function updateClearBtn() {
        if (clearBtn) {
          clearBtn.style.display = inputEl.value.trim() ? 'block' : 'none';
        }
      }

      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          inputEl.value = '';
          updateClearBtn();
          dropdownEl.style.display = 'none';
          inputEl.focus();
        });
      }

      inputEl.addEventListener('input', () => {
        updateClearBtn();
        const query = inputEl.value.trim();
        dropdownEl.innerHTML = '';

        if (!query) {
          showRecentSearches(dropdownEl, inputEl);
          return;
        }

        const dictionary = window.SearchDictionary;
        if (!dictionary || typeof dictionary.getSuggestions !== 'function') {
          dropdownEl.style.display = 'none';
          return;
        }

        const suggestions = dictionary.getSuggestions(query, 7);

        if (suggestions.length === 0) {
          dropdownEl.style.display = 'none';
          return;
        }

        suggestions.forEach(item => {
          const row = document.createElement('div');
          row.className = 'search-suggest-item';
          row.style.cssText = 'padding:10px 14px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; font-size:14px; color:#1e293b;';
          row.innerHTML = `
            <div style="display:flex; align-items:center; gap:8px;">
              <span>${item.icon || '🔍'}</span>
              <span><strong>${escapeHtml(item.label)}</strong></span>
            </div>
            ${item.labelMl ? `<span style="font-size:12px; color:#64748b;">${escapeHtml(item.labelMl)}</span>` : ''}
          `;

          row.addEventListener('click', () => {
            inputEl.value = item.label;
            updateClearBtn();
            dropdownEl.style.display = 'none';

            if (options.onSelect) {
              options.onSelect(item);
            } else if (item.path && options.directRoute) {
              window.location.href = item.path;
            }
          });

          dropdownEl.appendChild(row);
        });

        dropdownEl.style.display = 'block';
      });

      // Show recent searches when focused while empty
      inputEl.addEventListener('focus', () => {
        if (!inputEl.value.trim()) {
          showRecentSearches(dropdownEl, inputEl);
        }
      });

      // Close dropdown on outside click
      document.addEventListener('click', (e) => {
        if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target) && (!clearBtn || !clearBtn.contains(e.target))) {
          dropdownEl.style.display = 'none';
        }
      });
    }

    function showRecentSearches(dropdownEl, inputEl) {
      const engine = window.SearchEngine;
      if (!engine || typeof engine.getRecentSearches !== 'function') return;

      const recent = engine.getRecentSearches();
      if (!recent || recent.length === 0) {
        dropdownEl.style.display = 'none';
        return;
      }

      dropdownEl.innerHTML = '';

      // Header row
      const header = document.createElement('div');
      header.style.cssText = 'padding:8px 14px; background:#f8fafc; font-size:11.5px; font-weight:700; color:#64748b; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; text-transform:uppercase; letter-spacing:0.04em;';
      header.innerHTML = `
        <span>🕒 Recent Searches</span>
        <button type="button" id="btn-clear-recent-searches" style="background:none; border:none; font-size:11px; color:#dc2626; cursor:pointer; font-weight:600;">Clear</button>
      `;

      dropdownEl.appendChild(header);

      const clearAllBtn = header.querySelector('#btn-clear-recent-searches');
      if (clearAllBtn) {
        clearAllBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          engine.clearRecentSearches();
          dropdownEl.style.display = 'none';
        });
      }

      recent.forEach(term => {
        const row = document.createElement('div');
        row.style.cssText = 'padding:10px 14px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; font-size:13.5px; color:#334155;';
        row.innerHTML = `
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="opacity:0.6;">🔍</span>
            <span>${escapeHtml(term)}</span>
          </div>
          <span style="font-size:11px; color:#94a3b8;">History</span>
        `;

        row.addEventListener('click', () => {
          inputEl.value = term;
          dropdownEl.style.display = 'none';
          routeSearchQuery(term);
        });

        dropdownEl.appendChild(row);
      });

      dropdownEl.style.display = 'block';
    }

    // ==================== 1. HOMEPAGE HERO SEARCH ====================
    const serviceInput = document.getElementById('search-service');
    const locationInput = document.getElementById('search-location');
    const searchBtn = document.getElementById('search-submit');

    if (serviceInput && locationInput && searchBtn) {
      let serviceDropdown = serviceInput.parentNode.querySelector('.suggestions-dropdown');
      if (!serviceDropdown) {
        serviceDropdown = document.createElement('div');
        serviceDropdown.className = 'suggestions-dropdown';
        serviceInput.parentNode.appendChild(serviceDropdown);
      }

      let locationDropdown = locationInput.parentNode.querySelector('.suggestions-dropdown');
      if (!locationDropdown) {
        locationDropdown = document.createElement('div');
        locationDropdown.className = 'suggestions-dropdown';
        locationInput.parentNode.appendChild(locationDropdown);
      }

      attachAutocomplete(serviceInput, serviceDropdown, { directRoute: false });
      attachAutocomplete(locationInput, locationDropdown, { directRoute: false });

      searchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        routeSearchQuery(serviceInput.value, locationInput.value);
      });

      serviceInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          routeSearchQuery(serviceInput.value, locationInput.value);
        }
      });
      locationInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          routeSearchQuery(serviceInput.value, locationInput.value);
        }
      });
    }

    // ==================== 2. GLOBAL HEADER SEARCH ====================
    const headerInput = document.getElementById('header-search-input');
    const headerSubmit = document.getElementById('header-search-submit');
    const headerDropdown = document.getElementById('header-search-dropdown');

    if (headerInput && headerSubmit && headerDropdown) {
      attachAutocomplete(headerInput, headerDropdown, { directRoute: true });

      headerSubmit.addEventListener('click', (e) => {
        e.preventDefault();
        routeSearchQuery(headerInput.value);
      });

      headerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          routeSearchQuery(headerInput.value);
        }
      });
    }

    // ==================== 3. /SERVICES/ INTERACTIVE SEARCH ====================
    initServicesPageSearch();
  };

  /**
   * Initialize Smart Search Engine 2.0 on /services/
   */
  async function initServicesPageSearch() {
    const servicesInput = document.getElementById('services-search-input');
    const locationInput = document.getElementById('services-location-input');
    const searchSubmit = document.getElementById('services-search-submit');
    const clearServiceBtn = document.getElementById('btn-clear-services-search');
    const clearLocBtn = document.getElementById('btn-clear-services-location');

    const resultsSection = document.getElementById('smart-search-results-section');
    const resultsGrid = document.getElementById('smart-search-grid');
    const emptyContainer = document.getElementById('smart-search-empty');
    const resultsTitle = document.getElementById('search-results-title');
    const resultsSubtitle = document.getElementById('search-results-subtitle');
    const resetBtn = document.getElementById('btn-reset-search');

    if (!servicesInput || !resultsSection) return;

    // Attach autocomplete to services search inputs
    let sDropdown = servicesInput.parentNode.querySelector('.suggestions-dropdown');
    if (!sDropdown) {
      sDropdown = document.createElement('div');
      sDropdown.className = 'suggestions-dropdown';
      servicesInput.parentNode.appendChild(sDropdown);
    }
    let lDropdown = locationInput ? locationInput.parentNode.querySelector('.suggestions-dropdown') : null;
    if (locationInput && !lDropdown) {
      lDropdown = document.createElement('div');
      lDropdown.className = 'suggestions-dropdown';
      locationInput.parentNode.appendChild(lDropdown);
    }

    const dict = window.SearchDictionary;

    // Read URL Search Parameters
    const urlParams = new URLSearchParams(window.location.search);
    const paramQ = urlParams.get('q') || '';
    const paramLoc = urlParams.get('location') || '';
    const paramCategory = urlParams.get('category') || '';

    if (paramQ) servicesInput.value = paramQ;
    if (paramLoc && locationInput) locationInput.value = paramLoc;

    if (clearServiceBtn) clearServiceBtn.style.display = paramQ ? 'block' : 'none';
    if (clearLocBtn && locationInput) clearLocBtn.style.display = paramLoc ? 'block' : 'none';

    let currentFilter = 'all';
    let currentEmergency = false;

    async function triggerSearch() {
      const qVal = servicesInput.value.trim();
      const locVal = locationInput ? locationInput.value.trim() : '';

      if (!qVal && !locVal && !paramCategory) {
        resultsSection.style.display = 'none';
        return;
      }

      resultsSection.style.display = 'block';
      resultsGrid.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:40px; color:#64748b;">
          <div style="font-size:28px; margin-bottom:8px;">⏳</div>
          <p style="margin:0; font-size:15px; font-weight:600;">Searching verified Kerala providers...</p>
        </div>
      `;
      if (emptyContainer) emptyContainer.style.display = 'none';

      // Ensure SearchEngine is loaded
      const engine = window.SearchEngine;
      if (!engine || typeof engine.executeSearch !== 'function') {
        setTimeout(triggerSearch, 150);
        return;
      }

      const searchOutput = await engine.executeSearch({
        rawQuery: qVal,
        locationName: locVal,
        serviceSlug: paramCategory || null,
        verificationFilter: currentFilter,
        emergencyOnly: currentEmergency
      });

      renderResults(searchOutput, qVal, locVal);
    }

    function renderResults(searchOutput, qVal, locVal) {
      const { results, nearbyAlternatives, totalFound, parsedQuery } = searchOutput;

      // Update Header Text
      let headerStr = 'Matching Providers';
      let subStr = 'Showing verified local professionals';

      if (parsedQuery.service && parsedQuery.location) {
        headerStr = `${parsedQuery.service.name} in ${parsedQuery.location.name}`;
        subStr = parsedQuery.service.nameMl ? `${parsedQuery.location.nameMl} - ${parsedQuery.service.nameMl}` : `Local service in ${parsedQuery.location.district}`;
      } else if (parsedQuery.service) {
        headerStr = `${parsedQuery.service.name} Providers`;
        subStr = parsedQuery.service.nameMl || 'Local specialists in Kerala';
      } else if (parsedQuery.location) {
        headerStr = `Local Providers in ${parsedQuery.location.name}`;
        subStr = `Serving ${parsedQuery.location.name}, ${parsedQuery.location.district}`;
      } else if (qVal) {
        headerStr = `Results for "${qVal}"`;
        subStr = locVal ? `In ${locVal}` : 'Across Kerala';
      }

      if (resultsTitle) resultsTitle.textContent = headerStr;
      if (resultsSubtitle) resultsSubtitle.textContent = subStr;

      // Update Filter Counts
      const totalAll = results.length;
      const countBiz = results.filter(r => r.verification_level === 'level2_business' || r.verification_level === 'level3_established').length;
      const countPro = results.filter(r => r.verification_level === 'level3_established').length;
      const countAny = results.filter(r => r.verification_level && r.verification_level !== 'unverified').length;

      const elAll = document.getElementById('count-filter-all');
      const elVer = document.getElementById('count-filter-verified');
      const elBiz = document.getElementById('count-filter-biz');
      const elPro = document.getElementById('count-filter-pro');

      if (elAll) elAll.textContent = totalAll;
      if (elVer) elVer.textContent = countAny;
      if (elBiz) elBiz.textContent = countBiz;
      if (elPro) elPro.textContent = countPro;

      resultsGrid.innerHTML = '';

      if (results.length === 0) {
        resultsGrid.style.display = 'none';
        if (emptyContainer) {
          emptyContainer.style.display = 'block';

          let nearbyHTML = '';
          if (nearbyAlternatives && nearbyAlternatives.length > 0) {
            nearbyHTML = `
              <div style="margin-top:28px; text-align:left; border-top:1px solid #e2e8f0; padding-top:24px;">
                <h4 style="margin:0 0 12px; color:var(--primary); font-size:16px; font-weight:700;">
                  📍 Available in Nearby ${parsedQuery.location?.district || 'District'} Towns:
                </h4>
                <div class="grid grid-3" style="gap:16px;">
                  ${nearbyAlternatives.slice(0, 3).map(alt => renderListingCardHTML(alt)).join('')}
                </div>
              </div>
            `;
          }

          emptyContainer.innerHTML = `
            <div style="font-size:42px; margin-bottom:12px;">🔍</div>
            <h3 style="margin:0 0 8px; font-size:20px; font-weight:800; color:#0f172a;">No direct providers found</h3>
            <p style="margin:0 0 20px; color:#64748b; font-size:14.5px; max-width:540px; margin-inline:auto;">
              We couldn't find registered providers matching your exact search right now. Check spelling or try searching nearby towns.
            </p>
            <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
              <a href="/services/" class="btn btn-outline" style="font-size:13px; padding:8px 18px;">Browse All Categories</a>
              <a href="/request-service/?q=${encodeURIComponent(qVal || '')}&location=${encodeURIComponent(locVal || '')}" class="btn btn-primary" style="font-size:13px; padding:8px 18px;">📝 Request a Service</a>
            </div>
            ${nearbyHTML}
          `;
        }
        return;
      }

      resultsGrid.style.display = 'grid';
      if (emptyContainer) emptyContainer.style.display = 'none';

      results.forEach(listing => {
        const cardWrapper = document.createElement('div');
        cardWrapper.innerHTML = renderListingCardHTML(listing);
        resultsGrid.appendChild(cardWrapper.firstElementChild);
      });
    }

    function renderListingCardHTML(listing) {
      const verifEngine = window.VerificationEngine;
      const badgeHTML = verifEngine && typeof verifEngine.renderBadge === 'function'
        ? verifEngine.renderBadge(listing)
        : '<span class="sk-trust-badge sk-trust-badge-unverified">📍 Listed</span>';

      const waNum = (listing.whatsapp || listing.phone || '').replace(/\D/g, '');
      const smartWa = `https://wa.me/${waNum.length === 10 ? '91' + waNum : waNum}?text=${encodeURIComponent(`Hello ${listing.name}, I found your business on ServeKerala.in and would like to inquire about your services.`)}`;
      const telLink = `tel:${listing.phone || listing.whatsapp || ''}`;
      const profileUrl = listing.profileUrl || listing.publicProfileUrl || `/listing/${encodeURIComponent(listing.id)}/`;

      const townsList = Array.isArray(listing.towns) ? listing.towns.join(', ') : (listing.towns || listing.district || '');
      const hoursText = listing.working_hours || (listing.emergency_24x7 ? '24x7 Emergency Available' : '');
      const priceText = listing.indicative_pricing || '';

      return `
        <article class="sk-provider-card" style="text-align:left; height:100%;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
              <h3 style="margin:0; font-size:17px; font-weight:800; color:var(--sk-ink);">
                <a href="${profileUrl}" style="color:inherit; text-decoration:none;">${escapeHtml(listing.name || 'Local Provider')}</a>
              </h3>
              <div>${badgeHTML}</div>
            </div>

            <div style="font-size:12.5px; color:var(--sk-emerald); font-weight:700; margin-bottom:6px;">
              🔧 ${escapeHtml(listing.category || 'Local Service')}
            </div>

            <div style="font-size:12.5px; color:var(--sk-ink-muted); margin-bottom:8px;">
              📍 <strong>Location:</strong> ${escapeHtml(listing.district || '')}${townsList ? ` (${escapeHtml(townsList)})` : ''}
            </div>

            ${hoursText ? `<div style="font-size:12px; color:#475569; margin-bottom:6px;">🕒 ${escapeHtml(hoursText)}</div>` : ''}
            ${priceText ? `<div style="font-size:12px; color:#15803D; font-weight:700; margin-bottom:10px;">💰 ${escapeHtml(priceText)}</div>` : ''}

            ${listing.description ? `<p style="font-size:13.5px; color:var(--sk-ink-body); line-height:1.5; margin:0 0 16px;">${escapeHtml(listing.description.slice(0, 110))}${listing.description.length > 110 ? '...' : ''}</p>` : ''}
          </div>

          <div class="sk-provider-actions">
            ${listing.phone ? `<a href="${telLink}" class="btn btn-primary" style="flex:1; min-width:100px;">📞 Call</a>` : ''}
            ${listing.whatsapp ? `<a href="${smartWa}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="flex:1; min-width:105px; border-color:#16A34A; color:#15803D;">💬 WhatsApp</a>` : ''}
            <a href="${profileUrl}" class="btn btn-outline" style="width:100%; font-size:12.5px; color:var(--sk-emerald);">View Profile &rarr;</a>
          </div>
        </article>
      `;
    }

    // Filter Buttons
    const filterBtns = document.querySelectorAll('.btn-search-filter');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const filterType = e.currentTarget.getAttribute('data-filter');

        if (filterType === 'emergency') {
          currentEmergency = true;
          currentFilter = 'all';
        } else {
          currentEmergency = false;
          currentFilter = filterType;
        }

        triggerSearch();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        servicesInput.value = '';
        if (locationInput) locationInput.value = '';
        if (clearServiceBtn) clearServiceBtn.style.display = 'none';
        if (clearLocBtn) clearLocBtn.style.display = 'none';
        currentFilter = 'all';
        currentEmergency = false;
        filterBtns.forEach(b => b.classList.remove('active'));
        const allBtn = document.querySelector('.btn-search-filter[data-filter="all"]');
        if (allBtn) allBtn.classList.add('active');
        resultsSection.style.display = 'none';
        history.replaceState(null, '', '/services/');
      });
    }

    if (searchSubmit) {
      searchSubmit.addEventListener('click', (e) => {
        e.preventDefault();
        triggerSearch();
      });
    }

    servicesInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        triggerSearch();
      }
    });

    if (locationInput) {
      locationInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          triggerSearch();
        }
      });
    }

    // If search parameters are present in URL on load, trigger search immediately
    if (paramQ || paramLoc || paramCategory) {
      triggerSearch();
    }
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearch);
  } else {
    initSearch();
  }

})(window, document);
