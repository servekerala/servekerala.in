/**
 * ============================================================================
 * SERVEKERALA.IN — PHASE 2C: CUSTOMER REQUEST A SERVICE ENGINE
 * ============================================================================
 * Handles:
 * - Bilingual customer service enquiry form validation & sanitization
 * - Indian 10-digit mobile number validation
 * - Anti-spam (honeypot, rate-limit, duplicate fingerprinting)
 * - Controlled provider matching (exact category, town, service areas, verification)
 * - Anonymous analytics tracking (zero PII exposed)
 * - Unique reference ID generation (SK-REQ-YYYY-XXXX)
 * ============================================================================
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RequestServiceEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RATE_LIMIT_KEY = 'sk_req_rate_limit_v1';
  const RATE_LIMIT_MS = 120 * 1000; // 2 minutes between submissions

  /**
   * Sanitize user string to prevent XSS / script injection
   */
  function sanitizeText(str, maxLength = 1000) {
    if (!str) return '';
    return String(str)
      .replace(/<[^>]*>?/gm, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .trim()
      .slice(0, maxLength);
  }

  /**
   * Validate Indian 10-digit mobile number
   * Accepts: 9847012345, +919847012345, 09847012345, 98470 12345
   */
  function validateIndianMobile(rawPhone) {
    if (!rawPhone) return { valid: false, normalized: '', error: 'Mobile number is required.' };
    let digits = String(rawPhone).replace(/\D/g, '');
    if (digits.startsWith('91') && digits.length === 12) {
      digits = digits.slice(2);
    } else if (digits.startsWith('0') && digits.length === 11) {
      digits = digits.slice(1);
    }

    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        normalized: digits,
        error: 'Please enter a valid 10-digit Kerala/Indian mobile number starting with 6-9.'
      };
    }

    return { valid: true, normalized: digits, error: null };
  }

  /**
   * Generate unique customer-facing Enquiry Reference ID
   */
  function generateReferenceId() {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const suffix = chars.charAt(Math.floor(Math.random() * chars.length)) +
                   chars.charAt(Math.floor(Math.random() * chars.length));
    return `SK-REQ-${year}-${rand}${suffix}`;
  }

  /**
   * Generate duplicate fingerprint hash (client-side protection)
   */
  function generateDuplicateHash(category, town, phone) {
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const cleanTown = String(town || '').toLowerCase().trim();
    const cleanCat = String(category || '').toLowerCase().trim();
    const dateKey = new Date().toISOString().slice(0, 13); // Year-Month-DayTHour
    return `${cleanCat}|${cleanTown}|${cleanPhone}|${dateKey}`;
  }

  /**
   * Check local rate limit & duplicate submission guard
   */
  function checkRateLimit(fingerprint) {
    try {
      const raw = localStorage.getItem(RATE_LIMIT_KEY);
      if (!raw) return { allowed: true };
      const record = JSON.parse(raw);
      const elapsed = Date.now() - (record.timestamp || 0);

      if (record.fingerprint === fingerprint && elapsed < 3600 * 1000) {
        return {
          allowed: false,
          isDuplicate: true,
          reason: 'A similar request was already submitted recently. Reference ID: ' + (record.referenceId || 'Recorded')
        };
      }

      if (elapsed < RATE_LIMIT_MS) {
        const waitSec = Math.ceil((RATE_LIMIT_MS - elapsed) / 1000);
        return {
          allowed: false,
          isDuplicate: false,
          reason: `Please wait ${waitSec} seconds before submitting another request.`
        };
      }

      return { allowed: true };
    } catch (_) {
      return { allowed: true };
    }
  }

  function recordSubmissionLock(fingerprint, referenceId) {
    try {
      localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({
        timestamp: Date.now(),
        fingerprint,
        referenceId
      }));
    } catch (_) {}
  }

  /**
   * Validate full customer request payload
   */
  function validateRequestPayload(data) {
    const errors = [];

    // Honeypot check
    if (data.honeypot && String(data.honeypot).trim() !== '') {
      return { valid: false, errors: ['Spam check failed.'], isSpam: true };
    }

    const category = sanitizeText(data.category, 80);
    const description = sanitizeText(data.description, 1500);
    const district = sanitizeText(data.district, 60);
    const town = sanitizeText(data.town, 80);
    const customerName = sanitizeText(data.customerName, 80);

    if (!category) errors.push('Please select a service category.');
    if (!description || description.length < 10) errors.push('Please describe your requirement (at least 10 characters).');
    if (!district) errors.push('Please select your district.');
    if (!town || town.length < 2) errors.push('Please enter your town or locality.');
    if (!customerName || customerName.length < 2) errors.push('Please enter your name.');

    const phoneCheck = validateIndianMobile(data.customerPhone);
    if (!phoneCheck.valid) {
      errors.push(phoneCheck.error);
    }

    let whatsappNormalized = '';
    if (data.customerWhatsapp && String(data.customerWhatsapp).trim() !== '') {
      const waCheck = validateIndianMobile(data.customerWhatsapp);
      if (!waCheck.valid) {
        errors.push('Optional WhatsApp number is invalid. Please enter a 10-digit number or leave blank.');
      } else {
        whatsappNormalized = waCheck.normalized;
      }
    } else {
      whatsappNormalized = phoneCheck.normalized;
    }

    if (data.consentGiven !== true) {
      errors.push('You must consent to being contacted regarding this service request.');
    }

    if (errors.length > 0) {
      return { valid: false, errors, isSpam: false };
    }

    const sanitizedPayload = {
      category,
      categorySlug: sanitizeText(data.categorySlug || category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 80),
      description,
      district,
      town,
      customerName,
      customerPhone: phoneCheck.normalized,
      customerWhatsapp: whatsappNormalized,
      preferredContact: ['call', 'whatsapp', 'either'].includes(data.preferredContact) ? data.preferredContact : 'either',
      preferredTime: sanitizeText(data.preferredTime || '', 120),
      photoUrl: sanitizeText(data.photoUrl || '', 500),
      consentGiven: true,
      consentTimestamp: new Date().toISOString()
    };

    return { valid: true, errors: [], payload: sanitizedPayload, isSpam: false };
  }

  /**
   * Controlled Provider Matching Engine
   * Matches approved listings against:
   * 1. Exact service category
   * 2. Requested town
   * 3. Provider service-area coverage
   * 4. District
   * 5. Active verification status
   *
   * Returns top 5 matched provider IDs sorted by match quality (does NOT auto-assign or spam everyone)
   */
  function matchProviders(listings, category, district, town) {
    if (!Array.isArray(listings) || listings.length === 0) return [];

    const norm = s => String(s || '').toLowerCase().trim();
    const targetCat = norm(category);
    const targetDist = norm(district);
    const targetTown = norm(town);

    const candidates = [];

    for (const item of listings) {
      if (item.status !== 'approved') continue;

      const itemCat = norm(item.category);
      const itemServices = norm(item.servicesOffered || '');
      const itemExtraCats = (Array.isArray(item.additionalCategories) ? item.additionalCategories : []).map(norm);
      const catMatch = (itemCat === targetCat) || itemExtraCats.includes(targetCat) || itemServices.includes(targetCat);
      if (!catMatch) continue;

      const itemDist = norm(item.district);
      const itemTowns = Array.isArray(item.towns)
        ? item.towns.map(norm)
        : String(item.towns || '').split(/[,;|]/).map(norm).filter(Boolean);
      const itemAreas = Array.isArray(item.service_areas)
        ? item.service_areas.map(norm)
        : String(item.service_areas || '').split(/[,;|]/).map(norm).filter(Boolean);

      let score = 0;

      // Exact Town Match
      if (itemTowns.some(t => t === targetTown || t.includes(targetTown) || targetTown.includes(t))) {
        score += 100;
      } else if (itemAreas.some(a => a === targetTown || a.includes(targetTown))) {
        score += 75;
      } else if (itemDist === targetDist) {
        score += 40;
      } else {
        // Out of district -> do not match
        continue;
      }

      // Active Verification Bonus (Using VerificationEngine if available)
      let verifLevel = 'unverified';
      if (typeof window !== 'undefined' && window.VerificationEngine && typeof window.VerificationEngine.getLevel === 'function') {
        verifLevel = window.VerificationEngine.getLevel(item).id;
      } else {
        const status = norm(item.verification_status);
        const expires = item.verification_expires_at ? new Date(item.verification_expires_at) : null;
        const expired = expires && !isNaN(expires.getTime()) && expires.getTime() < Date.now();
        if (status === 'verified' && !expired) {
          verifLevel = norm(item.verification_level || 'unverified');
        }
      }

      if (verifLevel === 'level3_established') score += 30;
      else if (verifLevel === 'level2_business') score += 20;
      else if (verifLevel === 'level1_phone') score += 10;

      candidates.push({
        id: item.id,
        name: item.name,
        ownerEmail: item.ownerEmail || item.email || '',
        score,
        verifLevel
      });
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, 5);
  }

  /**
   * Privacy-safe Analytics Dispatcher (NEVER sends customer PII)
   */
  function trackEnquiryAnalytics(eventName, meta = {}) {
    try {
      const safeMeta = {
        enquiry_ref: meta.referenceId || 'anonymous',
        category: meta.category || '',
        district: meta.district || '',
        town: meta.town || '',
        status: meta.status || ''
      };
      // Strictly strip any accidental PII keys
      delete safeMeta.customerName;
      delete safeMeta.customerPhone;
      delete safeMeta.description;

      if (typeof window !== 'undefined' && typeof window.pushAnalyticsEvent === 'function') {
        window.pushAnalyticsEvent(eventName, safeMeta);
      }
    } catch (_) {}
  }

  /**
   * Initialize the /request-service/ Browser Form UI
   */
  function initBrowserForm() {
    if (typeof document === 'undefined') return;
    const form = document.getElementById('request-service-form');
    if (!form) return;

    const dict = window.SearchDictionary;
    const urlParams = new URLSearchParams(window.location.search);

    const catSelect = document.getElementById('req-category');
    const distSelect = document.getElementById('req-district');
    const townInput = document.getElementById('req-town');
    const descInput = document.getElementById('req-description');
    const nameInput = document.getElementById('req-name');
    const phoneInput = document.getElementById('req-phone');
    const waInput = document.getElementById('req-whatsapp');
    const prefContactSelect = document.getElementById('req-preferred-contact');
    const prefTimeInput = document.getElementById('req-preferred-time');
    const photoInput = document.getElementById('req-photo-url');
    const consentCheck = document.getElementById('req-consent');
    const honeypotInput = document.getElementById('req-website-url');

    const submitBtn = document.getElementById('req-submit-btn');
    const errorBanner = document.getElementById('req-error-banner');
    const formContainer = document.getElementById('req-form-card');
    const successContainer = document.getElementById('req-success-card');
    const refIdSpan = document.getElementById('req-success-ref');
    const successSummary = document.getElementById('req-success-summary');

    // Track form view
    trackEnquiryAnalytics('request_form_view', {
      category: urlParams.get('q') || '',
      town: urlParams.get('location') || ''
    });

    // Track form start on first input
    let formStarted = false;
    let formSubmitted = false;
    form.addEventListener('input', () => {
      if (!formStarted) {
        formStarted = true;
        trackEnquiryAnalytics('request_form_start', {
          category: catSelect ? catSelect.value : '',
          district: distSelect ? distSelect.value : ''
        });
      }
    });

    // Track abandoned form if started and left without submitting
    window.addEventListener('beforeunload', () => {
      if (formStarted && !formSubmitted) {
        trackEnquiryAnalytics('request_form_abandoned', {
          category: catSelect ? catSelect.value : '',
          district: distSelect ? distSelect.value : ''
        });
      }
    });

    // Pre-fill from URL parameters if any (e.g. from Smart Search empty state)
    const preQ = urlParams.get('q');
    const preLoc = urlParams.get('location');
    if (preQ && dict) {
      const parsed = dict.parseQuery(preQ);
      if (parsed.service && catSelect) {
        catSelect.value = parsed.service.category;
      }
      if (parsed.location) {
        if (distSelect && parsed.location.district) distSelect.value = parsed.location.district;
        if (townInput && parsed.location.town) townInput.value = parsed.location.town;
      }
    }
    if (preLoc && dict) {
      const locMatch = dict.matchLocation(preLoc);
      if (locMatch) {
        if (distSelect && locMatch.district) distSelect.value = locMatch.district;
        if (townInput && (locMatch.town || locMatch.name)) townInput.value = locMatch.town || locMatch.name;
      } else if (townInput) {
        townInput.value = preLoc;
      }
    }

    // Populate town datalist when district changes
    const townDatalist = document.getElementById('req-town-datalist');
    function updateTownSuggestions() {
      if (!distSelect || !townDatalist || !dict) return;
      const selectedDist = distSelect.value;
      const distObj = dict.DISTRICTS.find(d => d.name === selectedDist);
      townDatalist.innerHTML = '';
      if (distObj && distObj.towns) {
        distObj.towns.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t.name;
          townDatalist.appendChild(opt);
        });
      }
    }
    if (distSelect) {
      distSelect.addEventListener('change', updateTownSuggestions);
      updateTownSuggestions();
    }

    // Handle Form Submit
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errorBanner) {
        errorBanner.style.display = 'none';
        errorBanner.textContent = '';
      }

      const rawData = {
        category: catSelect ? catSelect.value : '',
        description: descInput ? descInput.value : '',
        district: distSelect ? distSelect.value : '',
        town: townInput ? townInput.value : '',
        customerName: nameInput ? nameInput.value : '',
        customerPhone: phoneInput ? phoneInput.value : '',
        customerWhatsapp: waInput ? waInput.value : '',
        preferredContact: prefContactSelect ? prefContactSelect.value : 'either',
        preferredTime: prefTimeInput ? prefTimeInput.value : '',
        photoUrl: photoInput ? photoInput.value : '',
        consentGiven: consentCheck ? consentCheck.checked : false,
        honeypot: honeypotInput ? honeypotInput.value : ''
      };

      const validation = validateRequestPayload(rawData);
      if (!validation.valid) {
        if (errorBanner) {
          errorBanner.innerHTML = validation.errors.map(err => `<div>⚠️ ${err}</div>`).join('');
          errorBanner.style.display = 'block';
          errorBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }

      const payload = validation.payload;
      const fingerprint = generateDuplicateHash(payload.category, payload.town, payload.customerPhone);
      const rateCheck = checkRateLimit(fingerprint);

      if (!rateCheck.allowed) {
        if (errorBanner) {
          errorBanner.innerHTML = `<div>⏳ ${rateCheck.reason}</div>`;
          errorBanner.style.display = 'block';
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting Request...';
      }

      try {
        const db = window.db || (window.firebase && window.firebase.firestore ? window.firebase.firestore() : null);
        if (!db) throw new Error('Database connection unavailable. Please try again.');

        // Find matching approved providers (for admin matching queue)
        let matchedIds = [];
        try {
          const snap = await db.collection('listings')
            .where('status', '==', 'approved')
            .where('district', '==', payload.district)
            .get();
          const districtListings = [];
          snap.forEach(doc => districtListings.push({ id: doc.id, ...doc.data() }));
          const matched = matchProviders(districtListings, payload.category, payload.district, payload.town);
          matchedIds = matched.map(m => m.id);
        } catch (matchErr) {
          console.warn('Provider matching deferred:', matchErr.message);
        }

        const referenceId = generateReferenceId();
        const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(); // 30 days retention

        const docData = {
          referenceId,
          ...payload,
          status: 'new',
          matchedProviderIds: matchedIds,
          assignedProviderIds: [],
          assignedOwnerEmails: [],
          providerResponses: {},
          adminNotes: '',
          isDuplicate: false,
          duplicateFingerprint: fingerprint,
          expiresAt,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        await db.collection('service_requests').add(docData);
        formSubmitted = true;
        recordSubmissionLock(fingerprint, referenceId);

        // Anonymous analytics (zero PII)
        trackEnquiryAnalytics('request_submitted', {
          referenceId,
          category: payload.category,
          district: payload.district,
          town: payload.town,
          status: 'new'
        });

        // Show friendly confirmation screen
        if (formContainer) formContainer.style.display = 'none';
        if (successContainer) successContainer.style.display = 'block';
        if (refIdSpan) refIdSpan.textContent = referenceId;
        if (successSummary) {
          successSummary.innerHTML = `
            <div><strong>Service:</strong> ${payload.category}</div>
            <div><strong>Location:</strong> ${payload.town}, ${payload.district}</div>
            <div><strong>Preferred Contact:</strong> ${payload.preferredContact.toUpperCase()}</div>
            <div><strong>Matched Local Pros Found:</strong> ${matchedIds.length} candidate(s) queued for verification</div>
          `;
        }
      } catch (err) {
        console.error('Failed to submit service request:', err);
        if (errorBanner) {
          errorBanner.innerHTML = `<div>❌ Failed to submit request: ${err.message || 'Please try again.'}</div>`;
          errorBanner.style.display = 'block';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Service Request';
        }
      }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBrowserForm);
    } else {
      initBrowserForm();
    }
  }

  return {
    sanitizeText,
    validateIndianMobile,
    generateReferenceId,
    generateDuplicateHash,
    validateRequestPayload,
    matchProviders,
    trackEnquiryAnalytics
  };
}));
