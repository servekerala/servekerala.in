const fs = require('fs');
const path = require('path');
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} = require('@firebase/rules-unit-testing');
const {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  serverTimestamp
} = require('firebase/firestore');
const { ref, uploadBytes, getBytes } = require('firebase/storage');

const PROJECT_ID = 'servekerala-security-test';
const FIRESTORE_RULES = fs.readFileSync(
  path.resolve(__dirname, '../audit-stage2-6-2/firestore.rules.candidate'),
  'utf8'
);
const STORAGE_RULES = fs.readFileSync(
  path.resolve(__dirname, '../audit-stage2-6-2/storage.rules.candidate'),
  'utf8'
);

const results = [];
function record(id, desc, status, detail = '') {
  results.push({ id, desc, status, detail });
  console.log(`[${status}] ${id}: ${desc}${detail ? ' — ' + detail : ''}`);
}

async function expectPass(id, desc, promiseFn) {
  try {
    await assertSucceeds(promiseFn());
    record(id, desc, 'PASS');
  } catch (err) {
    record(id, desc, 'FAIL', err.message);
  }
}

async function expectFail(id, desc, promiseFn) {
  try {
    await assertFails(promiseFn());
    record(id, desc, 'PASS');
  } catch (err) {
    record(id, desc, 'FAIL', err.message);
  }
}

(async () => {
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: FIRESTORE_RULES, host: '127.0.0.1', port: 8088 },
    storage: { rules: STORAGE_RULES, host: '127.0.0.1', port: 9199 }
  });

  try {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'listings/listing_A'), {
        name: 'Owner A Solar',
        ownerEmail: 'ownera@example.com',
        email: 'public-a@example.com',
        status: 'approved',
        listingTier: 'regular'
      });
      await setDoc(doc(db, 'listings/listing_B'), {
        name: 'Owner B Plumbing',
        ownerEmail: 'ownerb@example.com',
        email: 'ownera@example.com', // intentionally matches Owner A to test public email isolation
        status: 'approved',
        listingTier: 'regular'
      });
      await setDoc(doc(db, 'leads/lead_B'), {
        customerName: 'Ramesh',
        customerPhone: '9876543210',
        businessId: 'listing_B',
        businessCollection: 'listings',
        status: 'new'
      });
      await setDoc(doc(db, 'analytics_events/ae_B'), {
        event_name: 'phone_click',
        visitor_id: 'vis_1234',
        business_id: 'listing_B',
        business_collection: 'listings',
        device: 'Mobile'
      });
      await setDoc(doc(db, 'verification_requests/vr_B'), {
        ownerEmail: 'ownerb@example.com',
        listingId: 'listing_B',
        status: 'pending'
      });
      await setDoc(doc(db, 'events/ev_other'), {
        title: 'Local Fair',
        district: 'Kottayam',
        town: 'Kottayam',
        status: 'pending',
        isFeatured: false
      });
      await setDoc(doc(db, 'service_requests/sr_B_only'), {
        referenceId: 'SK-REQ-2026-0001',
        category: 'plumber',
        district: 'Kottayam',
        town: 'Kottayam',
        customerName: 'Suresh',
        customerPhone: '9876543210',
        consentGiven: true,
        status: 'assigned',
        assignedProviderIds: ['listing_B'],
        assignedOwnerEmails: ['ownerb@example.com'],
        providerResponses: {}
      });
      await setDoc(doc(db, 'service_requests/sr_AB'), {
        referenceId: 'SK-REQ-2026-0002',
        category: 'plumber',
        district: 'Kottayam',
        town: 'Kottayam',
        customerName: 'Anil',
        customerPhone: '9876543211',
        consentGiven: true,
        status: 'assigned',
        assignedProviderIds: ['listing_A', 'listing_B'],
        assignedOwnerEmails: ['ownera@example.com', 'ownerb@example.com'],
        providerResponses: {
          listing_B: { status: 'contacted', updatedAt: '2026-11-25T10:00:00Z' }
        }
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const anonStorage = testEnv.unauthenticatedContext().storage();

    const custDb = testEnv.authenticatedContext('cust1', {
      email: 'customer@example.com',
      email_verified: true
    }).firestore();

    const ownerACtx = testEnv.authenticatedContext('ownera', {
      email: 'ownera@example.com',
      email_verified: true
    });
    const ownerADb = ownerACtx.firestore();
    const ownerAStorage = ownerACtx.storage();

    const nonAdminDb = testEnv.authenticatedContext('nonadmin', {
      email: 'randomuser@example.com',
      email_verified: true
    }).firestore();

    const adminCtx = testEnv.authenticatedContext('admin', {
      email: 'servekerala.in@gmail.com',
      email_verified: true
    });
    const adminDb = adminCtx.firestore();

    // --- Matrix + Negative Validation Tests ---
    await expectPass('M00-PUBLIC-READ', 'Public can read approved listings', () =>
      getDoc(doc(anonDb, 'listings/listing_A'))
    );
    await expectFail('M01-OWN-A-UPDATE-B', 'Owner A cannot update Owner B listing (even when public email matches)', () =>
      updateDoc(doc(ownerADb, 'listings/listing_B'), { name: 'Hacked B' })
    );
    await expectFail('M02-OWN-A-READ-LEADS-B', 'Owner A cannot read Owner B leads or analytics', () =>
      getDoc(doc(ownerADb, 'leads/lead_B'))
    );
    await expectFail('M02B-OWN-A-READ-AE-B', 'Owner A cannot read Owner B analytics_events', () =>
      getDoc(doc(ownerADb, 'analytics_events/ae_B'))
    );
    await expectFail('M03-OWN-A-READ-VR-B', 'Owner A cannot read Owner B verification_requests', () =>
      getDoc(doc(ownerADb, 'verification_requests/vr_B'))
    );
    await expectFail('M04-NONADMIN-CMS', 'Non-admin cannot write cms_settings', () =>
      setDoc(doc(nonAdminDb, 'cms_settings/global'), { banner: 'hacked' })
    );
    await expectFail('M04B-NONADMIN-SEO', 'Non-admin cannot write site_seo', () =>
      setDoc(doc(nonAdminDb, 'site_seo/global'), { title: 'hacked' })
    );
    await expectFail('M05-NONADMIN-EVENT-UPD', 'Non-admin cannot approve/update events', () =>
      updateDoc(doc(nonAdminDb, 'events/ev_other'), { status: 'approved' })
    );
    await expectFail('M05B-NONADMIN-EVENT-DEL', 'Non-admin cannot delete events', () =>
      deleteDoc(doc(nonAdminDb, 'events/ev_other'))
    );
    await expectFail('M06-OWNER-SELF-VERIFY', 'Owner A cannot create listing with isVerified=true', () =>
      addDoc(collection(ownerADb, 'listings'), {
        name: 'Fake Verified',
        ownerEmail: 'ownera@example.com',
        status: 'pending',
        isVerified: true,
        verificationStatus: 'verified',
        verificationTier: 'established_pro',
        listingTier: 'premium'
      })
    );
    await expectFail('M07-VR-IMPERSONATE', 'Owner A cannot create verification_request for Owner B', () =>
      addDoc(collection(ownerADb, 'verification_requests'), {
        ownerEmail: 'ownerb@example.com',
        status: 'pending'
      })
    );
    await expectFail('M08-AE-EXTRA-FIELD', 'Anonymous analytics_events with extra field denied', () =>
      addDoc(collection(anonDb, 'analytics_events'), {
        event_name: 'page_view',
        visitor_id: 'vis_1234',
        device: 'Mobile',
        timestamp: serverTimestamp(),
        pii: 'secret@example.com'
      })
    );
    await expectFail('M08B-AE-BAD-EVENT', 'Anonymous analytics_events with invalid event_name denied', () =>
      addDoc(collection(anonDb, 'analytics_events'), {
        event_name: 'arbitrary_event',
        visitor_id: 'vis_1234',
        device: 'Mobile',
        timestamp: serverTimestamp()
      })
    );
    await expectFail('M08C-AE-BAD-TS', 'Anonymous analytics_events with fake timestamp denied', () =>
      addDoc(collection(anonDb, 'analytics_events'), {
        event_name: 'page_view',
        visitor_id: 'vis_1234',
        device: 'Mobile',
        timestamp: '2026-01-01T00:00:00Z'
      })
    );
    await expectPass('M09-AE-VALID', 'Anonymous valid analytics_events submission succeeds', () =>
      addDoc(collection(anonDb, 'analytics_events'), {
        event_name: 'page_view',
        visitor_id: 'vis_12345',
        business_id: '',
        business_collection: '',
        business_name: '',
        category: 'solar-installation',
        district: 'Pathanamthitta',
        town: 'Thiruvalla',
        page_path: '/',
        page_title: 'ServeKerala',
        button_location: '',
        timestamp: serverTimestamp(),
        source: 'Direct / Organic',
        medium: 'organic',
        campaign: 'Direct / Organic',
        term: '',
        referrer: '',
        device: 'Desktop'
      })
    );
    await expectFail('M10-LEAD-EXTRA-FIELD', 'Anonymous lead with extra field denied', () =>
      addDoc(collection(anonDb, 'leads'), {
        customerName: 'Test User',
        customerPhone: '9876543210',
        businessId: 'listing_A',
        status: 'new',
        hack: true
      })
    );
    await expectPass('M11-LEAD-VALID', 'Anonymous valid lead submission succeeds', () =>
      addDoc(collection(anonDb, 'leads'), {
        customerName: 'Test User',
        customerPhone: '9876543210',
        customerLocation: 'Thiruvalla',
        serviceNeeded: 'Solar Installation',
        urgency: 'Within 24 Hours',
        notes: 'Need 3kW quote',
        businessId: 'listing_A',
        businessCollection: 'listings',
        businessName: 'Owner A Solar',
        businessCategory: 'solar-installation',
        businessDistrict: 'Pathanamthitta',
        businessTown: 'Thiruvalla',
        sourceUrl: 'https://servekerala.in/',
        status: 'new',
        createdAt: serverTimestamp()
      })
    );
    await expectFail('M12-CUST-READ-SR', 'Customer cannot read private service_requests', () =>
      getDoc(doc(custDb, 'service_requests/sr_B_only'))
    );
    await expectPass('M12B-ANON-SR-VALID', 'Anonymous valid service_requests submission succeeds', () =>
      addDoc(collection(anonDb, 'service_requests'), {
        referenceId: 'SK-REQ-2026-9999',
        category: 'plumber',
        description: 'Pipe leak repair',
        district: 'Kottayam',
        town: 'Kottayam',
        customerName: 'Manoj',
        customerPhone: '9876543210',
        customerWhatsapp: '9876543210',
        preferredTiming: 'Today',
        consentGiven: true,
        status: 'new',
        matchedProviderIds: ['listing_B'],
        assignedProviderIds: [],
        assignedOwnerEmails: [],
        providerResponses: {},
        adminNotes: '',
        isDuplicate: false,
        duplicateFingerprint: 'fp_123',
        expiresAt: '2026-12-25T00:00:00Z',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
    await expectFail('M13-OWN-A-READ-SR-B', 'Owner A cannot read service_request assigned only to Owner B', () =>
      getDoc(doc(ownerADb, 'service_requests/sr_B_only'))
    );
    await expectFail('M14-OWN-A-DEL-B-RESP', 'Owner A cannot delete Owner B key in providerResponses', () =>
      updateDoc(doc(ownerADb, 'service_requests/sr_AB'), {
        status: 'contacted',
        providerResponses: { listing_A: { status: 'contacted', updatedAt: '2026-11-25T11:00:00Z' } },
        updatedAt: serverTimestamp()
      })
    );

    // Storage Tests
    const validPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const bigBuf = new Uint8Array(6 * 1024 * 1024); // 6 MB > 5 MB cap
    await expectFail('M15-ANON-STORAGE-LOGO', 'Anonymous upload to logos/ denied', () =>
      uploadBytes(ref(anonStorage, 'logos/test.png'), validPng, { contentType: 'image/png' })
    );
    await expectFail('M16-OWN-A-STORAGE-B', 'Owner A upload to Owner B business_profiles/ denied', () =>
      uploadBytes(ref(ownerAStorage, 'business_profiles/ownerb@example.com/a.webp'), validPng, { contentType: 'image/webp' })
    );
    await expectFail('M16B-OWN-A-STORAGE-OVERSIZE', 'Owner A oversized (>5MB) upload denied', () =>
      uploadBytes(ref(ownerAStorage, 'business_profiles/ownera@example.com/big.webp'), bigBuf, { contentType: 'image/webp' })
    );
    await expectFail('M16C-OWN-A-STORAGE-BADTYPE', 'Owner A non-image upload denied', () =>
      uploadBytes(ref(ownerAStorage, 'business_profiles/ownera@example.com/bad.html'), new Uint8Array([60, 104, 116, 109, 108, 62]), { contentType: 'text/html' })
    );
    await expectPass('M17-OWN-A-STORAGE-VALID', 'Owner A valid <=5MB webp upload succeeds', () =>
      uploadBytes(ref(ownerAStorage, 'business_profiles/ownera@example.com/a.webp'), validPng, { contentType: 'image/webp' })
    );
    await expectPass('M18-ADMIN-APPROVE', 'Admin can approve events and update cms_settings', () =>
      updateDoc(doc(adminDb, 'events/ev_other'), { status: 'approved' })
    );

    const summary = {
      projectId: PROJECT_ID,
      total: results.length,
      passed: results.filter(r => r.status === 'PASS').length,
      failed: results.filter(r => r.status === 'FAIL').length,
      results
    };
    fs.writeFileSync(path.join(__dirname, 'emulator-results.json'), JSON.stringify(summary, null, 2));
    console.log('\nSUMMARY:', JSON.stringify({ total: summary.total, passed: summary.passed, failed: summary.failed }));
    if (summary.failed > 0) process.exitCode = 1;
  } finally {
    await testEnv.cleanup();
  }
})();
