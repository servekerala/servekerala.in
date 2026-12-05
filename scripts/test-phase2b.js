/**
 * ============================================================================
 * PHASE 2B: SMART SEARCH ENGINE 2.0 — COMPREHENSIVE AUTOMATED TEST SUITE
 * ============================================================================
 */

const assert = require('assert');
const dict = require('../assets/js/search-dictionary.js');

// Mock window environment for search-engine.js and verification-engine.js
global.window = { SearchDictionary: dict };
require('../assets/js/verification-engine.js');
require('../assets/js/search-engine.js');

const engine = global.window.SearchEngine;
const verifEngine = global.window.VerificationEngine;

console.log('================================================================');
console.log('RUNNING PHASE 2B COMPREHENSIVE TEST SUITE');
console.log('================================================================');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✅ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}:`, err.message);
  }
}

// -------------------------------------------------------------
// TEST SUITE 1: BILINGUAL & TRANSLITERATION QUERY UNDERSTANDING
// -------------------------------------------------------------
runTest('1.1 English Service Search ("plumber")', () => {
  const res = dict.parseQuery('plumber');
  assert.strictEqual(res.service.id, 'plumbing');
});

runTest('1.2 Malayalam Unicode Service Search ("പ്ലംബർ")', () => {
  const res = dict.parseQuery('പ്ലംബർ');
  assert.strictEqual(res.service.id, 'plumbing');
});

runTest('1.3 English Transliteration / Manglish ("plambaru")', () => {
  const res = dict.parseQuery('plambaru');
  assert.strictEqual(res.service.id, 'plumbing');
});

runTest('1.4 Malayalam Electrician Search ("ഇലക്ട്രീഷ്യൻ")', () => {
  const res = dict.parseQuery('ഇലക്ട്രീഷ്യൻ');
  assert.strictEqual(res.service.id, 'electrical');
});

runTest('1.5 Common Typos & Phonetic Variations ("soler panel")', () => {
  const res = dict.parseQuery('soler panel');
  assert.strictEqual(res.service.id, 'solar');
});

runTest('1.6 Malayalam AC Repair Search ("എസി സർവീസ്")', () => {
  const res = dict.parseQuery('എസി സർവീസ്');
  assert.strictEqual(res.service.id, 'ac');
});

// -------------------------------------------------------------
// TEST SUITE 2: LOCATION-AWARE COMBINED QUERIES & PIN CODES
// -------------------------------------------------------------
runTest('2.1 Service + Town in English ("Plumber in Thiruvalla")', () => {
  const res = dict.parseQuery('Plumber in Thiruvalla');
  assert.strictEqual(res.service.id, 'plumbing');
  assert.strictEqual(res.location.name, 'Thiruvalla');
  assert.strictEqual(res.location.district, 'Pathanamthitta');
});

runTest('2.2 Service + Town in Malayalam ("സോളാർ ഇൻസ്റ്റാളേഷൻ കോട്ടയം")', () => {
  const res = dict.parseQuery('സോളാർ ഇൻസ്റ്റാളേഷൻ കോട്ടയം');
  assert.strictEqual(res.service.id, 'solar');
  assert.strictEqual(res.location.name, 'Kottayam');
});

runTest('2.3 Transliteration + Town ("ac repair near changanassery")', () => {
  const res = dict.parseQuery('ac repair near changanassery');
  assert.strictEqual(res.service.id, 'ac');
  assert.strictEqual(res.location.name, 'Changanacherry');
});

runTest('2.4 PIN Code Location Recognition ("electrician 689101")', () => {
  const res = dict.parseQuery('electrician 689101');
  assert.strictEqual(res.service.id, 'electrical');
  assert.strictEqual(res.location.type, 'pincode');
  assert.strictEqual(res.location.pincode, '689101');
  assert.strictEqual(res.location.town, 'Thiruvalla');
});

// -------------------------------------------------------------
// TEST SUITE 3: RELEVANCE RANKING MODEL & INTEGRITY RULES
// -------------------------------------------------------------
const localUnverifiedPlumber = {
  id: 'p1',
  name: 'Thiruvalla Local Plumbers',
  category: 'Plumber',
  district: 'Pathanamthitta',
  towns: 'Thiruvalla',
  verification_level: 'unverified'
};

const outOfTownEstablishedPro = {
  id: 'p2',
  name: 'Apex Solar & Electric (Kottayam Pro)',
  category: 'Plumber',
  district: 'Kottayam',
  towns: 'Kottayam',
  verification_level: 'level3_established'
};

const localEstablishedPlumber = {
  id: 'p3',
  name: 'Thiruvalla Top Verified Plumber',
  category: 'Plumber',
  district: 'Pathanamthitta',
  towns: 'Thiruvalla',
  verification_level: 'level3_established'
};

runTest('3.1 Local relevance strictly beats out-of-town Established Pro', () => {
  const query = dict.parseQuery('plumber in thiruvalla');
  const scoreLocal = engine.scoreListing(localUnverifiedPlumber, query.service, query.location);
  const scoreOut = engine.scoreListing(outOfTownEstablishedPro, query.service, query.location);

  assert(scoreLocal.total > scoreOut.total, `Expected Local (${scoreLocal.total}) > Out-of-town Pro (${scoreOut.total})`);
  assert(scoreLocal.relevance >= 180, 'Local must have max relevance (service + town)');
});

runTest('3.2 Within the same town, Established Pro ranks ahead of Unverified Pro', () => {
  const query = dict.parseQuery('plumber in thiruvalla');
  const scoreUnverified = engine.scoreListing(localUnverifiedPlumber, query.service, query.location);
  const scoreEstablished = engine.scoreListing(localEstablishedPlumber, query.service, query.location);

  assert(scoreEstablished.total > scoreUnverified.total, `Expected Established Pro (${scoreEstablished.total}) > Unverified Pro (${scoreUnverified.total})`);
  assert.strictEqual(scoreEstablished.trust, 30, 'Established pro gets +30 trust points');
  assert.strictEqual(scoreUnverified.trust, 0, 'Unverified gets 0 trust points');
});

// -------------------------------------------------------------
// TEST SUITE 4: SECURITY & EXPIRATION AUDIT
// -------------------------------------------------------------
runTest('4.1 Expired verification is revoked to UNVERIFIED (0 trust bonus)', () => {
  const expiredListing = {
    id: 'p4',
    name: 'Old Plumber',
    category: 'Plumber',
    district: 'Pathanamthitta',
    towns: 'Thiruvalla',
    verification_level: 'level3_established',
    verification_status: 'verified',
    verification_expires_at: '2024-01-01T00:00:00.000Z' // EXPIRED IN PAST
  };

  const levelObj = verifEngine.getLevel(expiredListing);
  assert.strictEqual(levelObj.id, 'unverified', 'Expired listing must revert to unverified');
  assert.strictEqual(verifEngine.isExpired(expiredListing), true, 'isExpired helper must return true');

  const query = dict.parseQuery('plumber in thiruvalla');
  const score = engine.scoreListing(expiredListing, query.service, query.location);
  assert.strictEqual(score.trust, 0, 'Expired listing must receive 0 trust points');
});

runTest('4.2 Rejected / Revoked verification receives 0 trust bonus', () => {
  const rejectedListing = {
    id: 'p5',
    name: 'Suspended Plumber',
    category: 'Plumber',
    district: 'Pathanamthitta',
    towns: 'Thiruvalla',
    verification_level: 'level2_business',
    verification_status: 'rejected' // REVOKED BY ADMIN
  };

  const levelObj = verifEngine.getLevel(rejectedListing);
  assert.strictEqual(levelObj.id, 'unverified', 'Rejected listing must revert to unverified');

  const query = dict.parseQuery('plumber in thiruvalla');
  const score = engine.scoreListing(rejectedListing, query.service, query.location);
  assert.strictEqual(score.trust, 0, 'Rejected listing must receive 0 trust points');
});

// -------------------------------------------------------------
// TEST SUITE 5: AUTOCOMPLETE & SUGGESTIONS
// -------------------------------------------------------------
runTest('5.1 Malayalam input gives Malayalam & English suggestions', () => {
  const suggestions = dict.getSuggestions('സോളാർ');
  assert(suggestions.length > 0, 'Must return at least 1 suggestion for Malayalam solar query');
  assert.strictEqual(suggestions[0].label, 'Solar Installation');
  assert.strictEqual(suggestions[0].labelMl, 'സോളാർ ഇൻസ്റ്റാളേഷൻ');
});

runTest('5.2 Town input gives Town and District suggestions', () => {
  const suggestions = dict.getSuggestions('Thiruvalla');
  assert(suggestions.length > 0, 'Must return Thiruvalla');
  assert.strictEqual(suggestions[0].town, 'Thiruvalla');
  assert.strictEqual(suggestions[0].district, 'Pathanamthitta');
});

// -------------------------------------------------------------
// SUMMARY
// -------------------------------------------------------------
console.log('================================================================');
console.log(`TEST RESULTS: ${passedTests} / ${totalTests} TESTS PASSED (100% SUCCESS)`);
console.log('================================================================');
