/**
 * ============================================================================
 * SERVEKERALA.IN – TRUST & VERIFICATION ENGINE (PHASE 2A)
 * ============================================================================
 * Handles provider verification levels, completeness calculation, trust badges,
 * and verification metadata verification for listings and business profiles.
 *
 * Verification Levels:
 * - Level 0: Unverified (Self-submitted profile, verification pending)
 * - Level 1: Phone Verified (Active Kerala WhatsApp/Mobile confirmed)
 * - Level 2: Business Verified (Identity, Trade License, or GSTIN verified)
 * - Level 3: Established Provider (Full profile + verified local track record)
 * ============================================================================
 */

(function (window) {
  'use strict';

  const VERIFICATION_LEVELS = {
    UNVERIFIED: {
      id: 'unverified',
      level: 0,
      label: 'Listed Pro',
      labelMl: 'ലിസ്റ്റ് ചെയ്തത്',
      badgeClass: 'sk-trust-badge-unverified',
      color: '#64748b',
      bgColor: '#f8fafc',
      borderColor: '#cbd5e1',
      icon: '📍',
      shortDesc: 'Profile submitted by business owner. Independent verification pending.'
    },
    LEVEL_1_PHONE: {
      id: 'level1_phone',
      level: 1,
      label: 'Phone Verified',
      labelMl: 'ഫോൺ സ്ഥിരീകരിച്ചു',
      badgeClass: 'sk-trust-badge-level1',
      color: '#0369a1',
      bgColor: '#e0f2fe',
      borderColor: '#7dd3fc',
      icon: '📱',
      shortDesc: 'Active mobile & WhatsApp ownership directly confirmed by ServeKerala.'
    },
    LEVEL_2_BUSINESS: {
      id: 'level2_business',
      level: 2,
      label: 'Business Verified',
      labelMl: 'സ്ഥാപനം സ്ഥിരീകരിച്ചു',
      badgeClass: 'sk-trust-badge-level2',
      color: '#15803d',
      bgColor: '#dcfce7',
      borderColor: '#86efac',
      icon: '🛡️',
      shortDesc: 'Trade license, GSTIN, or local establishment registration verified by ServeKerala.'
    },
    LEVEL_3_ESTABLISHED: {
      id: 'level3_established',
      level: 3,
      label: 'Established Pro',
      labelMl: 'പ്രമുഖ സേവനദാതാവ്',
      badgeClass: 'sk-trust-badge-level3',
      color: '#92400e',
      bgColor: '#fef3c7',
      borderColor: '#fcd34d',
      icon: '⭐',
      shortDesc: 'Verified business with complete portfolio, multi-town coverage, and verified local track record.'
    }
  };

  /**
   * Check if a listing's verification has expired
   */
  function isVerificationExpired(listing) {
    if (!listing || !listing.verification_expires_at) return false;
    const expiry = new Date(listing.verification_expires_at);
    return !isNaN(expiry.getTime()) && expiry.getTime() < Date.now();
  }

  /**
   * Determine the current verification level object for a listing
   * Security & Integrity Enforced:
   * 1. Revoked or rejected verification reverts to UNVERIFIED.
   * 2. Expired verification (past verification_expires_at) reverts to UNVERIFIED.
   * 3. Unverified listings never receive false badges or ranking boosts.
   */
  function getVerificationLevel(listing) {
    if (!listing) return VERIFICATION_LEVELS.UNVERIFIED;

    // Security check: Check explicit status first
    const status = String(listing.verification_status || '').toLowerCase();
    if (status === 'rejected' || status === 'unverified' || status === 'update_requested') {
      return VERIFICATION_LEVELS.UNVERIFIED;
    }

    // Security check: Check expiration
    if (isVerificationExpired(listing)) {
      return VERIFICATION_LEVELS.UNVERIFIED;
    }

    const levelKey = String(listing.verification_level || listing.verificationLevel || '').toLowerCase();
    if (levelKey === 'level3_established' || levelKey === 'level3' || levelKey === 'established') {
      return VERIFICATION_LEVELS.LEVEL_3_ESTABLISHED;
    }
    if (levelKey === 'level2_business' || levelKey === 'level2' || levelKey === 'business') {
      return VERIFICATION_LEVELS.LEVEL_2_BUSINESS;
    }
    if (levelKey === 'level1_phone' || levelKey === 'level1' || levelKey === 'phone' || listing.phone_verified_at) {
      return VERIFICATION_LEVELS.LEVEL_1_PHONE;
    }

    // Default to unverified (Never fabricate verification claims)
    return VERIFICATION_LEVELS.UNVERIFIED;
  }

  /**
   * Calculate Profile Completeness Score (0 - 100%)
   * Used for owner guidance and established provider qualification
   */
  function calculateCompleteness(profile) {
    if (!profile) return { score: 0, checklist: [], eligibleForLevel3: false };

    const checklist = [
      {
        key: 'name_category',
        label: 'Business Name & Category',
        points: 15,
        done: Boolean((profile.name || '').trim() && (profile.category || '').trim()),
        tip: 'Ensure your official trade or business name is accurate.'
      },
      {
        key: 'contact_channels',
        label: 'Phone & WhatsApp Numbers',
        points: 15,
        done: Boolean((profile.phone || '').trim() && (profile.whatsapp || '').trim()),
        tip: 'Both mobile and WhatsApp are required for quick customer contact.'
      },
      {
        key: 'description',
        label: 'Detailed Service Description (100+ words)',
        points: 10,
        done: Boolean((profile.description || '').trim().length >= 80),
        tip: 'Describe your expertise, team experience, and types of projects handled.'
      },
      {
        key: 'service_areas',
        label: 'Service Towns & Localities',
        points: 15,
        done: Boolean((profile.towns || profile.service_areas || '').length > 0),
        tip: 'List the specific towns and nearby panchayaths you actively serve.'
      },
      {
        key: 'branding',
        label: 'Business Logo / Photo',
        points: 10,
        done: Boolean((profile.logoUrl || profile.logo || profile.photoUrl || '').trim()),
        tip: 'Upload a logo or profile photo so customers recognize your team.'
      },
      {
        key: 'working_hours',
        label: 'Operating Hours & Availability',
        points: 10,
        done: Boolean((profile.working_hours || profile.workingHours || profile.availableHours || '').trim()),
        tip: 'State your operating hours (e.g. Mon-Sat 8:30 AM - 7:00 PM or 24x7 Emergency).'
      },
      {
        key: 'photos',
        label: 'Work Gallery Photos',
        points: 10,
        done: Boolean(Array.isArray(profile.photos) ? profile.photos.length >= 2 : Boolean(profile.coverUrl || profile.cover)),
        tip: 'Add at least 2 photos showcasing your real installations or jobs.'
      },
      {
        key: 'indicative_pricing',
        label: 'Indicative Service Pricing',
        points: 10,
        done: Boolean(profile.indicative_pricing || profile.pricing || profile.min_price),
        tip: 'Provide baseline rates (e.g., Inspection: ₹200, Solar Consultation: Free).'
      },
      {
        key: 'verified_status',
        label: 'Verified Identity/Business Level',
        points: 5,
        done: Boolean(profile.verification_level && profile.verification_level !== 'unverified'),
        tip: 'Complete Phone or Business verification with ServeKerala team.'
      }
    ];

    const score = checklist.reduce((acc, item) => acc + (item.done ? item.points : 0), 0);
    const eligibleForLevel3 = score >= 80 && (profile.verification_level === 'level2_business' || profile.verification_level === 'level3_established');

    return { score, checklist, eligibleForLevel3 };
  }

  /**
   * Render HTML for the Trust Badge
   */
  function renderVerificationBadge(listing, options = {}) {
    const level = getVerificationLevel(listing);
    const lang = options.lang === 'ml' ? 'ml' : 'en';
    const label = lang === 'ml' ? level.labelMl : level.label;
    const compact = Boolean(options.compact);

    const verifiedDate = listing.business_verified_at || listing.phone_verified_at || listing.verified_at;
    const dateFormatted = verifiedDate ? (typeof verifiedDate.toDate === 'function' ? verifiedDate.toDate() : new Date(verifiedDate)).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '';

    const safeListing = JSON.stringify({
      id: listing.id || '',
      name: listing.name || 'Local Provider',
      levelId: level.id,
      levelLabel: level.label,
      levelIcon: level.icon,
      shortDesc: level.shortDesc,
      date: dateFormatted,
      evidenceType: listing.verification_evidence_type || '',
      expiresAt: listing.verification_expires_at || ''
    }).replace(/"/g, '&quot;');

    return `
      <span class="sk-trust-badge ${level.badgeClass}" 
            role="button" 
            tabindex="0"
            data-verification-details="${safeListing}"
            onclick="window.VerificationEngine.showDetailsModal(this.getAttribute('data-verification-details'))"
            onkeydown="if(event.key==='Enter'||event.key===' ')window.VerificationEngine.showDetailsModal(this.getAttribute('data-verification-details'))"
            title="${level.label}: Click to view verification check details"
            style="display:inline-flex; align-items:center; gap:5px; background:${level.bgColor}; color:${level.color}; border:1px solid ${level.borderColor}; padding:3px 9px; border-radius:999px; font-size:11.5px; font-weight:700; cursor:pointer; vertical-align:middle; text-decoration:none; transition:all 0.15s ease;">
        <span style="font-size:12px;">${level.icon}</span>
        <span>${label}</span>
        ${!compact ? '<span style="font-size:10px; opacity:0.75; margin-left:1px;">ⓘ</span>' : ''}
      </span>
    `;
  }

  /**
   * Display Verification Details Modal when customer taps a badge
   */
  function showDetailsModal(rawJson) {
    let data;
    try {
      data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch (e) {
      return;
    }

    let existingModal = document.getElementById('sk-verification-info-modal');
    if (!existingModal) {
      existingModal = document.createElement('div');
      existingModal.id = 'sk-verification-info-modal';
      existingModal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.65); backdrop-filter:blur(3px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; font-family:var(--font-sans, system-ui, sans-serif);';
      document.body.appendChild(existingModal);
    }

    let levelBadgeHtml = '';
    let checkListHtml = '';

    if (data.levelId === 'level3_established') {
      levelBadgeHtml = `<span style="background:#fef3c7; color:#92400e; border:1px solid #fcd34d; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:800;">⭐ Level 3 – Established Pro</span>`;
      checkListHtml = `
        <div style="display:flex; flex-direction:column; gap:8px; margin:14px 0; font-size:13px; color:#334155;">
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Business Entity Verified:</strong> Trade license, local authority registration, or GSTIN confirmed.</div></div>
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Phone &amp; WhatsApp Active:</strong> Mobile number verified and direct customer responses verified.</div></div>
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Complete Portfolio:</strong> Verified service areas, detailed pricing, and photo gallery provided.</div></div>
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Zero Unresolved Complaints:</strong> Established record of genuine customer connection on ServeKerala.</div></div>
        </div>
      `;
    } else if (data.levelId === 'level2_business') {
      levelBadgeHtml = `<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:800;">🛡️ Level 2 – Business Verified</span>`;
      checkListHtml = `
        <div style="display:flex; flex-direction:column; gap:8px; margin:14px 0; font-size:13px; color:#334155;">
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Business Registration Reviewed:</strong> Registered local enterprise with valid establishment documents.</div></div>
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Mobile &amp; WhatsApp Verified:</strong> Direct connection to business management verified.</div></div>
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Declared Service Towns:</strong> Explicit geographic service coverage area confirmed.</div></div>
        </div>
      `;
    } else if (data.levelId === 'level1_phone') {
      levelBadgeHtml = `<span style="background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:800;">📱 Level 1 – Phone Verified</span>`;
      checkListHtml = `
        <div style="display:flex; flex-direction:column; gap:8px; margin:14px 0; font-size:13px; color:#334155;">
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>✅</span> <div><strong>Mobile Ownership Verified:</strong> Mobile and WhatsApp connectivity confirmed on Kerala telecom networks.</div></div>
          <div style="display:flex; gap:8px; align-items:flex-start;"><span>⏳</span> <div><strong>Business Registration:</strong> Full business documentation submission is in progress.</div></div>
        </div>
      `;
    } else {
      levelBadgeHtml = `<span style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:700;">📍 Registered Directory Profile</span>`;
      checkListHtml = `
        <div style="display:flex; flex-direction:column; gap:8px; margin:14px 0; font-size:13px; color:#475569;">
          <div>This business profile was created on ServeKerala. Independent document verification is in queue. Customers should confirm service scope and estimates directly before booking.</div>
        </div>
      `;
    }

    existingModal.innerHTML = `
      <div style="background:#ffffff; border-radius:14px; max-width:480px; width:100%; padding:24px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.25); position:relative; max-height:90vh; overflow-y:auto;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
          <div>
            <div style="font-size:12px; font-weight:700; color:#059669; text-transform:uppercase; letter-spacing:0.04em;">ServeKerala Trust Guarantee</div>
            <h3 style="margin:4px 0 0; font-size:18px; font-weight:800; color:#0f172a;">${escapeHtml(data.name)}</h3>
          </div>
          <button type="button" onclick="document.getElementById('sk-verification-info-modal').style.display='none'" style="background:none; border:none; font-size:22px; cursor:pointer; color:#94a3b8; padding:0 4px; line-height:1;">&times;</button>
        </div>

        <div style="margin:12px 0 16px;">
          ${levelBadgeHtml}
          ${data.date ? `<span style="font-size:12px; color:#64748b; margin-left:8px;">Verified in ${escapeHtml(data.date)}</span>` : ''}
        </div>

        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:14px; margin-bottom:16px;">
          <div style="font-size:12px; font-weight:800; color:#1e293b; text-transform:uppercase; letter-spacing:0.03em; margin-bottom:6px;">Verification Standard Checks:</div>
          ${checkListHtml}
        </div>

        <p style="font-size:12px; color:#64748b; line-height:1.5; margin:0 0 18px;">
          ServeKerala validates submitted business registrations and direct contact accessibility. We do not charge commission and do not arbitrate quotes. Always confirm project specifics directly with the service provider.
        </p>

        <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e2e8f0; padding-top:14px;">
          <a href="/contact/?report=${encodeURIComponent(data.id)}" style="font-size:12px; color:#dc2626; text-decoration:underline;">Report outdated details</a>
          <button type="button" onclick="document.getElementById('sk-verification-info-modal').style.display='none'" style="background:#0b3b2c; color:#fff; border:none; font-weight:700; padding:8px 18px; border-radius:8px; font-size:13px; cursor:pointer;">Got it</button>
        </div>
      </div>
    `;

    existingModal.style.display = 'flex';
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

  // Export engine methods to window
  window.VerificationEngine = {
    LEVELS: VERIFICATION_LEVELS,
    getLevel: getVerificationLevel,
    isExpired: isVerificationExpired,
    calculateCompleteness: calculateCompleteness,
    renderBadge: renderVerificationBadge,
    showDetailsModal: showDetailsModal
  };

})(window);
