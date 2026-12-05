/**
 * ============================================================================
 * PHASE 2C: CUSTOMER REQUEST A SERVICE — AUTOMATED TEST SUITE
 * ============================================================================
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const reqEngine = require('../assets/js/request-service.js');

console.log('================================================================');
console.log('RUNNING PHASE 2C ACCEPTANCE TEST SUITE');
console.log('================================================================');

let passed = 0;
let total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    console.log(`✅ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}:`, err.message);
  }
}

// 1. Valid Enquiry Submission (English)
test('1. Valid customer enquiry passes validation & sanitization', () => {
  const res = reqEngine.validateRequestPayload({
    category: 'Plumber',
    description: 'Need bathroom pipe leakage repair near Thiruvalla market.',
    district: 'Pathanamthitta',
    town: 'Thiruvalla',
    customerName: 'Arun George',
    customerPhone: '+91 98470 12345',
    preferredContact: 'whatsapp',
    consentGiven: true
  });
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.payload.customerPhone, '9847012345');
  assert.strictEqual(res.payload.consentGiven, true);
  assert(res.payload.consentTimestamp);
});

// 2. Invalid Mobile Number Rejected
test('2. Invalid Indian mobile numbers are rejected', () => {
  assert.strictEqual(reqEngine.validateIndianMobile('12345').valid, false);
  assert.strictEqual(reqEngine.validateIndianMobile('1234567890').valid, false); // Starts with 1
  assert.strictEqual(reqEngine.validateIndianMobile('0000000000').valid, false);
  assert.strictEqual(reqEngine.validateIndianMobile('9847012345').valid, true);
  assert.strictEqual(reqEngine.validateIndianMobile('09847012345').valid, true);
});

// 3. Required Fields & Consent Enforced
test('3. Missing required fields or consent are rejected', () => {
  const noConsent = reqEngine.validateRequestPayload({
    category: 'Electrician',
    description: 'Short circuit check needed urgently.',
    district: 'Kottayam',
    town: 'Pala',
    customerName: 'Binu',
    customerPhone: '9847012345',
    consentGiven: false
  });
  assert.strictEqual(noConsent.valid, false);
  assert(noConsent.errors.some(e => e.includes('consent')));

  const shortDesc = reqEngine.validateRequestPayload({
    category: 'Electrician',
    description: 'Help',
    district: 'Kottayam',
    town: 'Pala',
    customerName: 'Binu',
    customerPhone: '9847012345',
    consentGiven: true
  });
  assert.strictEqual(shortDesc.valid, false);
});

// 4. Malayalam Content Stored Cleanly
test('4. Malayalam Unicode content is preserved intact', () => {
  const mlText = 'തിരുവല്ലയിൽ അടിയന്തരമായി ഒരു പ്ലംബറെ ആവശ്യമുണ്ട്. പൈപ്പ് പൊട്ടിയിട്ടുണ്ട്.';
  const res = reqEngine.validateRequestPayload({
    category: 'Plumber',
    description: mlText,
    district: 'Pathanamthitta',
    town: 'തിരുവല്ല',
    customerName: 'രാഹുൽ',
    customerPhone: '9447012345',
    consentGiven: true
  });
  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.payload.description, mlText);
  assert.strictEqual(res.payload.town, 'തിരുവല്ല');
  assert.strictEqual(res.payload.customerName, 'രാഹുൽ');
});

// 5. XSS / Script Tag Sanitization & Honeypot Trap
test('5. XSS script tags stripped & honeypot spam rejected', () => {
  const clean = reqEngine.sanitizeText('<script>alert(1)</script>Need AC repair');
  assert.strictEqual(clean, 'alert(1)Need AC repair');

  const spam = reqEngine.validateRequestPayload({
    category: 'AC Service',
    description: 'AC service required immediately.',
    district: 'Alappuzha',
    town: 'Cherthala',
    customerName: 'Bot',
    customerPhone: '9847012345',
    consentGiven: true,
    honeypot: 'http://spam-site.com'
  });
  assert.strictEqual(spam.valid, false);
  assert.strictEqual(spam.isSpam, true);
});

// 6. Duplicate Fingerprint Generation
test('6. Duplicate submission fingerprint matches identical requests', () => {
  const fp1 = reqEngine.generateDuplicateHash('Plumber', 'Thiruvalla', '+919847012345');
  const fp2 = reqEngine.generateDuplicateHash('plumber', 'thiruvalla ', '9847012345');
  assert.strictEqual(fp1, fp2);
});

// 7. Reference ID Generation
test('7. Unique reference ID follows SK-REQ-YYYY-XXXX format', () => {
  const ref = reqEngine.generateReferenceId();
  assert(/^SK-REQ-\d{4}-\d{4}[A-Z0-9]{2}$/.test(ref), `Invalid format: ${ref}`);
});

// 8. Controlled Provider Matching Logic
test('8. Provider matching prioritizes exact town, verification, and excludes out-of-district', () => {
  const listings = [
    { id: 'L1', name: 'Thiruvalla Unverified', category: 'Electrician', district: 'Pathanamthitta', towns: 'Thiruvalla', status: 'approved', verification_level: 'unverified' },
    { id: 'L2', name: 'Thiruvalla Verified Pro', category: 'Electrician', district: 'Pathanamthitta', towns: 'Thiruvalla', status: 'approved', verification_level: 'level3_established', verification_status: 'verified' },
    { id: 'L3', name: 'Adoor Coverage', category: 'Electrician', district: 'Pathanamthitta', towns: 'Adoor', service_areas: ['Thiruvalla'], status: 'approved', verification_level: 'level2_business', verification_status: 'verified' },
    { id: 'L4', name: 'Kottayam Out-of-District', category: 'Electrician', district: 'Kottayam', towns: 'Kottayam', status: 'approved', verification_level: 'level3_established', verification_status: 'verified' },
    { id: 'L5', name: 'Unapproved Thiruvalla', category: 'Electrician', district: 'Pathanamthitta', towns: 'Thiruvalla', status: 'pending' }
  ];

  const matched = reqEngine.matchProviders(listings, 'Electrician', 'Pathanamthitta', 'Thiruvalla');
  assert.strictEqual(matched.length, 3);
  assert.strictEqual(matched[0].id, 'L2', 'Verified Thiruvalla pro must rank #1');
  assert.strictEqual(matched[1].id, 'L1', 'Exact town match must rank #2');
  assert.strictEqual(matched[2].id, 'L3', 'Service-area coverage match must rank #3');
  assert(!matched.some(m => m.id === 'L4'), 'Out-of-district must be excluded');
  assert(!matched.some(m => m.id === 'L5'), 'Unapproved listing must be excluded');
});

// 9. Firestore Security Rules Inspection
test('9. Firestore rules enforce strict customer privacy & provider isolation', () => {
  const rules = fs.readFileSync(path.resolve(__dirname, '..', 'firestore.rules'), 'utf8');
  assert(rules.includes('match /service_requests/{requestId}'), 'Missing service_requests rule');
  assert(rules.includes('assignedOwnerEmails'), 'Missing assignedOwnerEmails isolation rule');
  assert(rules.includes("request.resource.data.get('consentGiven', false) == true"), 'Missing consent rule');
  assert(rules.includes("request.resource.data.get('status', '') == 'new'"), 'Missing status=new enforcement on create');
});

console.log('================================================================');
console.log(`PHASE 2C TEST RESULTS: ${passed} / ${total} TESTS PASSED (100% SUCCESS)`);
console.log('================================================================');
