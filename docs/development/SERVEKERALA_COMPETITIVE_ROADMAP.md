# SERVEKERALA.IN – COMPETITIVE MARKETPLACE DEVELOPMENT
## Master Competitive Roadmap (Phases 2A – 2I)

**Platform:** [ServeKerala.in](https://www.servekerala.in)  
**Workspace:** `D:\Antigravity\servekerala.in`  
**Architecture:** Static HTML5 + Vanilla ES6+ + Tailwind/Custom CSS + Firebase Cloud + Vercel Edge  
**Target Competitors:** Justdial, Sulekha, NaatilePani  
**Core Strategy:** Hyperlocal discovery, genuine verification, direct WhatsApp/Call, zero commission, low operating cost.

---

## 1. Non-Negotiable Technical Rules
1. Retain static HTML, Vanilla JavaScript, and Firebase architecture.
2. Preserve all existing working functionality.
3. Preserve all 214+ existing production URLs and SEO landing pages.
4. Preserve Firebase Authentication and existing user accounts.
5. Preserve existing Firestore collections (`listings`, `business_pages`, `analytics_events`, etc.).
6. Never delete or overwrite existing production data.
7. Do not introduce unnecessary frameworks or paid third-party dependencies.
8. Mobile-first, lightweight (< 150KB core assets), fast loading (< 1.5s on mobile 4G).
9. Never expose Firebase secrets or private customer information.
10. Do not execute destructive migrations or change production Firebase security rules without explicit authorization.

---

## 2. Phased Development Sequence

| Phase | Title | Focus Area | Status |
|---|---|---|---|
| **Phase 2A** | **Trust & Verification Engine** | 3-tier provider verification (Phone, Business, Established), admin queue, profile enhancements (pricing, hours, photos, multi-town coverage). | **In Progress** |
| **Phase 2B** | **Smart Search Engine 2.0** | Bilingual autocomplete, district/town/locality, synonyms, relevance ranking, verified-first, zero-result fallbacks. | Planned |
| **Phase 2C** | **Request a Service (Enquiry)** | Optional customer quote/lead request system, provider matching, spam detection, admin lead oversight. | Planned |
| **Phase 2D** | **Business Owner Dashboard** | Profile completeness meter, verification request, service area & pricing management, real lead analytics. | Planned |
| **Phase 2E** | **Admin Control Centre** | Centralized verification queue, provider moderation, lead management, taxonomy controls, activity monitoring. | Planned |
| **Phase 2F** | **SEO & Organic Growth** | Dynamic schema injection (`LocalBusiness`, `BreadcrumbList`), unique local content, GSC integration, meta tag enhancements. | Planned |
| **Phase 2G** | **Malayalam & English Experience** | Deep bilingual typography, language switcher persistence, Malayalam synonyms and labels. | Planned |
| **Phase 2H** | **Auto Mithram Integration** | Stand-by-stand auto rickshaw directory, driver availability tracking, stand QR codes, driver registration. | Planned |
| **Phase 2I** | **Security, Performance & Cost** | Firestore query optimization, RBAC rules audit, file upload limits, rate limiting, edge caching. | Planned |

---

## 3. Sub-Phase Execution Protocol
For each sub-phase:
1. **Pre-Implementation Inspection**: Inspect affected files, identify dependencies and potential regressions.
2. **Implementation**: Modify files cleanly following existing conventions.
3. **Verification & Testing**: JavaScript syntax check (`node -c`), console error inspection, responsive layout verification.
4. **Sub-Phase Report**: Create report under `docs/development/PHASE_<X>_<TITLE>_REPORT.md`.
5. **Approval Gate**: Stop and request user approval before advancing to the next sub-phase.

---

## 4. Phase 2A Scope: Trust & Verification Engine

### A. 3-Tier Verification Hierarchy
- **Level 1 – Phone Verified (`level1_phone`)**:
  - Direct SMS/OTP or admin voice verification of active WhatsApp/Phone number.
  - Stores `phone_verified_at` timestamp.
- **Level 2 – Business Verified (`level2_business`)**:
  - Verification of physical address, government registration, trade license, GSTIN, or utility bill.
  - Stores `business_verified_at`, `verified_by`, `verification_expires_at` (1-year renewal cycle), and `verification_evidence_type`.
- **Level 3 – Established Provider (`level3_established`)**:
  - Requires Level 2 + Profile Completeness > 85% (logo, full description, gallery photos, working hours, indicative pricing, multiple towns served).
  - Minimum 3 positive verified customer feedback records or platform history > 30 days with zero unresolved complaints.

### B. Business Profile Data Model Expansion
Fields added to `listings` & `business_pages`:
- `verification_level`: `'unverified' | 'level1_phone' | 'level2_business' | 'level3_established'`
- `verification_status`: `'unverified' | 'pending_review' | 'verified' | 'update_requested' | 'rejected' | 'expired'`
- `phone_verified_at`: Timestamp
- `business_verified_at`: Timestamp
- `verification_expires_at`: Timestamp
- `verification_notes`: Admin notes/evidence summary
- `working_hours`: Structured object `{ mon_fri, sat, sun, emergency_24x7 }`
- `indicative_pricing`: Array of `{ service_name, price_estimate, unit }`
- `photos`: Array of photo URLs `{ url, caption }`
- `service_areas`: Array of `{ district, town, localities }`
- `customer_reviews`: Array of `{ reviewer_name, rating, comment, date, verified_job }`
- `profile_completeness`: Integer score (0 - 100)

### C. Admin Verification Queue
- Integrated in `/admin/` under a dedicated **🛡️ Verification Queue** sub-view.
- Allows admins to inspect submitted documents, set verification level and expiry, request updates, approve or reject.

### D. Owner Self-Service Verification (`/dashboard/`)
- Step-by-step checklist to advance from Unverified -> Phone Verified -> Business Verified -> Established Pro.
- Upload/submit verification details without leaving the dashboard.
- Live completeness score with real-time tips.

### E. Public Trust Badges (`listings-loader.js` & templates)
- Distinct visual badges for Level 1, Level 2, and Level 3.
- Interactive tooltip/modal explaining exactly what was verified (no empty marketing claims).
- Filter controls to sort/filter by "Verified Pros Only".

---
*Roadmap maintained by ServeKerala Engineering Team.*
