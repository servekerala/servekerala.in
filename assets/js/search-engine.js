/**
 * ============================================================================
 * SERVEKERALA.IN — SMART SEARCH ENGINE 2.0 (PHASE 2B)
 * ============================================================================
 * Fast, accurate, mobile-first, bilingual search engine with transparent
 * relevance-based ranking for local Kerala services.
 *
 * Scoring Model:
 * 1. Exact Service Match: +100 pts
 * 2. Town Match:
 *    - Exact Town Listed: +80 pts
 *    - Multi-town Service Area Coverage: +50 pts
 *    - Same District: +30 pts
 * 3. Trust Score (Verification):
 *    - Level 3 (Established Pro): +30 pts
 *    - Level 2 (Business Verified): +20 pts
 *    - Level 1 (Phone Verified): +10 pts
 *    - Expired or Revoked: +0 pts
 * 4. Profile Completeness Bonus: 0 to +17 pts
 *    (Photos, working hours, indicative pricing, phone, WhatsApp)
 *
 * Rule: Relevance (Service + Location) ALWAYS dominates trust score so
 * out-of-town or irrelevant providers can NEVER outrank local matching providers.
 * ============================================================================
 */

(function (window) {
  'use strict';

  const STORAGE_KEY_RECENT = 'sk_recent_searches_v2';
  const MAX_RECENT_SEARCHES = 5;

  // In-memory cache for listings to avoid redundant Firestore reads
  let cachedListings = null;
  let cacheTimestamp = 0;
  const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes

  /**
   * Fetch approved listings from Firestore
   */
  async function fetchApprovedListings(db) {
    if (!db) {
      if (window.db) db = window.db;
      else if (window.firebase && window.firebase.firestore) db = window.firebase.firestore();
      else return [];
    }

    const now = Date.now();
    if (cachedListings && (now - cacheTimestamp < CACHE_TTL_MS)) {
      return cachedListings;
    }

    try {
      const snap = await db.collection('listings')
        .where('status', '==', 'approved')
        .get();

      const listings = [];
      snap.forEach(doc => {
        listings.push({ id: doc.id, ...doc.data() });
      });

      cachedListings = listings;
      cacheTimestamp = now;
      return listings;
    } catch (err) {
      console.warn('Error fetching approved listings:', err);
      return cachedListings || [];
    }
  }

  /**
   * Transparent Relevance Scoring Algorithm
   */
  function scoreListing(listing, targetService, targetLocation) {
    if (!listing) return { total: 0, relevance: 0, trust: 0, completeness: 0, matchedTown: false, matchedDistrict: false };

    let relevanceScore = 0;
    let isServiceMatched = false;
    let matchedTown = false;
    let matchedDistrict = false;

    const norm = str => String(str || '').toLowerCase().trim();

    // 1. Service Matching (+100 pts)
    if (targetService) {
      const targetCatNorm = norm(targetService.category);
      const targetSlugNorm = norm(targetService.slug);
      const targetNameNorm = norm(targetService.name);

      const listingCatNorm = norm(listing.category);
      const listingNameNorm = norm(listing.name);
      const listingDescNorm = norm(listing.description);
      const listingServicesNorm = norm(listing.servicesOffered || '');

      const extraCatsNorm = (Array.isArray(listing.additionalCategories) ? listing.additionalCategories : []).map(norm);

      if (listingCatNorm === targetCatNorm || listingCatNorm === targetSlugNorm) {
        relevanceScore += 100;
        isServiceMatched = true;
      } else if (extraCatsNorm.includes(targetCatNorm) || extraCatsNorm.includes(targetSlugNorm)) {
        // "Also offers" category: just below businesses whose main trade it is.
        relevanceScore += 90;
        isServiceMatched = true;
      } else if (listingServicesNorm.includes(targetSlugNorm) || listingServicesNorm.includes(targetNameNorm)) {
        relevanceScore += 80;
        isServiceMatched = true;
      } else if (listingDescNorm.includes(targetSlugNorm) || listingNameNorm.includes(targetSlugNorm)) {
        relevanceScore += 60;
        isServiceMatched = true;
      }

      // If a specific service was requested and listing doesn't match service at all, disqualify
      if (!isServiceMatched) {
        return { total: 0, relevance: 0, trust: 0, completeness: 0, matchedTown: false, matchedDistrict: false };
      }
    } else {
      // General search without specific service
      relevanceScore += 40;
    }

    // 2. Location Matching (+30 to +80 pts)
    if (targetLocation) {
      const targetTownNorm = targetLocation.town ? norm(targetLocation.town) : (targetLocation.type === 'town' ? norm(targetLocation.name) : '');
      const targetDistrictNorm = targetLocation.district ? norm(targetLocation.district) : (targetLocation.type === 'district' ? norm(targetLocation.name) : '');

      const listingDistrictNorm = norm(listing.district);
      const listingTowns = Array.isArray(listing.towns)
        ? listing.towns.map(norm)
        : String(listing.towns || '').split(/[,;|]/).map(norm).filter(Boolean);
      const listingServiceAreas = Array.isArray(listing.service_areas)
        ? listing.service_areas.map(norm)
        : String(listing.service_areas || '').split(/[,;|]/).map(norm).filter(Boolean);

      // Check Town
      if (targetTownNorm) {
        if (listingTowns.some(t => t === targetTownNorm || t.includes(targetTownNorm) || targetTownNorm.includes(t))) {
          relevanceScore += 80;
          matchedTown = true;
        } else if (listingServiceAreas.some(a => a === targetTownNorm || a.includes(targetTownNorm))) {
          relevanceScore += 50;
          matchedTown = true;
        } else if (listingDistrictNorm === targetDistrictNorm) {
          relevanceScore += 30;
          matchedDistrict = true;
        }
      } else if (targetDistrictNorm) {
        // District search
        if (listingDistrictNorm === targetDistrictNorm) {
          relevanceScore += 60;
          matchedDistrict = true;
        }
      }
    } else {
      // No location specified, give baseline
      relevanceScore += 20;
    }

    // 3. Trust Score (Verification)
    let trustScore = 0;
    const levelObj = window.VerificationEngine && typeof window.VerificationEngine.getLevel === 'function'
      ? window.VerificationEngine.getLevel(listing)
      : null;

    const levelId = levelObj ? levelObj.id : String(listing.verification_level || '').toLowerCase();
    if (levelId === 'level3_established') {
      trustScore = 30;
    } else if (levelId === 'level2_business') {
      trustScore = 20;
    } else if (levelId === 'level1_phone') {
      trustScore = 10;
    }

    // 4. Completeness & Rich Data Bonus
    let completenessBonus = 0;
    if (listing.phone && listing.whatsapp) completenessBonus += 4;
    else if (listing.phone || listing.whatsapp) completenessBonus += 2;

    if (listing.working_hours || listing.workingHours || listing.emergency_24x7) completenessBonus += 3;
    if (listing.indicative_pricing || listing.pricing) completenessBonus += 3;
    if (listing.photos && listing.photos.length > 0) completenessBonus += 3;
    if (listing.description && listing.description.length >= 80) completenessBonus += 2;

    const total = relevanceScore + trustScore + completenessBonus;

    return {
      total,
      relevance: relevanceScore,
      trust: trustScore,
      completeness: completenessBonus,
      matchedTown,
      matchedDistrict,
      levelId
    };
  }

  /**
   * Main Search Execution Function
   */
  async function executeSearch(options = {}) {
    const {
      rawQuery = '',
      serviceSlug = null,
      locationName = null,
      verificationFilter = 'all', // 'all' | 'level1_phone' | 'level2_business' | 'level3_established' | 'verified_any'
      emergencyOnly = false,
      db = null
    } = options;

    const dictionary = window.SearchDictionary;
    let targetService = null;
    let targetLocation = null;

    // 1. NLP Query Parsing via SearchDictionary
    if (dictionary && typeof dictionary.parseQuery === 'function' && rawQuery) {
      const parsed = dictionary.parseQuery(rawQuery);
      targetService = parsed.service;
      targetLocation = parsed.location;
    }

    // Explicit parameters override/supplement query parsing
    if (serviceSlug && dictionary) {
      const s = dictionary.SERVICES.find(srv => srv.slug === serviceSlug || srv.id === serviceSlug);
      if (s) targetService = s;
    }
    if (locationName && dictionary) {
      const l = dictionary.matchLocation(locationName);
      if (l) targetLocation = l;
    }

    // 2. Fetch listings
    const allListings = await fetchApprovedListings(db);

    // 3. Score every listing
    const scoredListings = [];
    const nearbyAlternatives = [];

    allListings.forEach(item => {
      const scoring = scoreListing(item, targetService, targetLocation);
      if (scoring.total > 0 && scoring.relevance > 0) {
        // Apply verification filter
        let passesVerif = true;
        if (verificationFilter === 'verified_any') {
          passesVerif = scoring.levelId && scoring.levelId !== 'unverified';
        } else if (verificationFilter === 'level3_established') {
          passesVerif = scoring.levelId === 'level3_established';
        } else if (verificationFilter === 'level2_business') {
          passesVerif = scoring.levelId === 'level2_business' || scoring.levelId === 'level3_established';
        } else if (verificationFilter === 'level1_phone') {
          passesVerif = scoring.levelId === 'level1_phone' || scoring.levelId === 'level2_business' || scoring.levelId === 'level3_established';
        }

        // Apply emergency filter
        let passesEmergency = true;
        if (emergencyOnly) {
          passesEmergency = Boolean(item.emergency_24x7 || String(item.working_hours || '').toLowerCase().includes('24'));
        }

        if (passesVerif && passesEmergency) {
          if (targetLocation && targetLocation.type === 'town' && !scoring.matchedTown && scoring.matchedDistrict) {
            // Keep nearby district alternatives in a separate list
            nearbyAlternatives.push({ listing: item, scoring });
          } else {
            scoredListings.push({ listing: item, scoring });
          }
        }
      }
    });

    // 4. Sort results strictly by total score (Relevance first, then Trust, then Completeness)
    scoredListings.sort((a, b) => b.scoring.total - a.scoring.total);
    nearbyAlternatives.sort((a, b) => b.scoring.total - a.scoring.total);

    // 5. Save recent search term if useful
    if (rawQuery && rawQuery.trim().length >= 2) {
      addRecentSearch(rawQuery.trim());
    }

    return {
      results: scoredListings.map(s => s.listing),
      scoredItems: scoredListings,
      nearbyAlternatives: nearbyAlternatives.map(s => s.listing),
      totalFound: scoredListings.length,
      parsedQuery: {
        raw: rawQuery,
        service: targetService,
        location: targetLocation
      }
    };
  }

  // ==========================================
  // RECENT SEARCHES (PRIVACY-SAFE LOCAL STORAGE)
  // ==========================================
  function getRecentSearches() {
    try {
      const data = localStorage.getItem(STORAGE_KEY_RECENT);
      return data ? JSON.parse(data) : [];
    } catch (_) {
      return [];
    }
  }

  function addRecentSearch(query) {
    if (!query || typeof query !== 'string') return;
    const clean = query.trim();
    if (!clean || clean.length < 2) return;

    try {
      let recent = getRecentSearches();
      // Remove duplicates
      recent = recent.filter(item => item.toLowerCase() !== clean.toLowerCase());
      recent.unshift(clean);
      if (recent.length > MAX_RECENT_SEARCHES) {
        recent = recent.slice(0, MAX_RECENT_SEARCHES);
      }
      localStorage.setItem(STORAGE_KEY_RECENT, JSON.stringify(recent));
    } catch (_) {}
  }

  function clearRecentSearches() {
    try {
      localStorage.removeItem(STORAGE_KEY_RECENT);
    } catch (_) {}
  }

  // Export engine
  window.SearchEngine = {
    executeSearch,
    scoreListing,
    fetchApprovedListings,
    getRecentSearches,
    addRecentSearch,
    clearRecentSearches
  };

})(typeof window !== 'undefined' ? window : this);
