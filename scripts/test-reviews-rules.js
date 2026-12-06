// Firestore security-rule tests for reviews and the admin-only collections.
// Run: npx firebase emulators:exec --only firestore --project demo-servekerala "node scripts/test-reviews-rules.js"
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, serverTimestamp } = require('firebase/firestore');

const ADMIN = 'servekerala.in@gmail.com';
let failures = 0;
async function check(desc, shouldPass, fn) {
  try {
    await (shouldPass ? assertSucceeds(fn()) : assertFails(fn()));
    console.log(`PASS ${desc}`);
  } catch (err) {
    failures++;
    console.log(`FAIL ${desc} — ${err.message}`);
  }
}

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-servekerala',
    firestore: { rules: fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8') },
  });

  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'listings/biz1'), { name: 'Solar Co', status: 'approved', ownerEmail: 'owner@test.in' });
    await setDoc(doc(db, 'business_pages/page1'), { name: 'Page Co', email: 'pageowner@test.in' });
    await setDoc(doc(db, 'reviews/biz1__hiddenUser'), {
      businessId: 'biz1', businessCollection: 'listings', rating: 1, comment: 'spam', reviewerName: 'X',
      reviewerUid: 'hiddenUser', status: 'hidden', createdAt: new Date(), updatedAt: new Date(),
    });
    await setDoc(doc(db, 'cms_settings/global'), { heroTitle: 'Original' });
    await setDoc(doc(db, 'events/ev1'), { title: 'Onam', status: 'approved' });
  });

  const as = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
  const customer = as('cust1', 'customer@test.in');
  const unverified = as('cust2', 'nobody@test.in', false);
  const owner = as('own1', 'owner@test.in');
  const pageOwner = as('own2', 'pageowner@test.in');
  const admin = as('adm', ADMIN);
  const anon = env.unauthenticatedContext().firestore();

  const review = (uid, extra = {}) => ({
    businessId: 'biz1', businessCollection: 'listings', rating: 5, comment: 'Great work', reviewerName: 'Anu K.',
    reviewerUid: uid, status: 'published', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra,
  });

  // --- Creating reviews ---
  await check('verified customer can post a review', true, () => setDoc(doc(customer, 'reviews/biz1__cust1'), review('cust1')));
  await check('cannot post under another user id', false, () => setDoc(doc(customer, 'reviews/biz1__someoneElse'), review('cust1')));
  await check('cannot fake reviewerUid', false, () => setDoc(doc(customer, 'reviews/biz1__cust1x'), review('cust1x')));
  await check('signed-out visitor cannot post', false, () => setDoc(doc(anon, 'reviews/biz1__anon'), review('anon')));
  await check('unverified email cannot post', false, () => setDoc(doc(unverified, 'reviews/biz1__cust2'), review('cust2')));
  await check('listing owner cannot review own business', false, () => setDoc(doc(owner, 'reviews/biz1__own1'), review('own1')));
  await check('business page owner cannot review own page', false, () =>
    setDoc(doc(pageOwner, 'reviews/page1__own2'), review('own2', { businessId: 'page1', businessCollection: 'business_pages' })));
  await check('page owner CAN review a different business', true, () => setDoc(doc(pageOwner, 'reviews/biz1__own2'), review('own2')));
  await check('rating 6 rejected', false, () => setDoc(doc(as('c3', 'c3@test.in'), 'reviews/biz1__c3'), review('c3', { rating: 6 })));
  await check('rating 4.5 rejected', false, () => setDoc(doc(as('c4', 'c4@test.in'), 'reviews/biz1__c4'), review('c4', { rating: 4.5 })));
  await check('cannot self-publish as hidden/other status', false, () => setDoc(doc(as('c5', 'c5@test.in'), 'reviews/biz1__c5'), review('c5', { status: 'featured' })));
  await check('cannot add extra fields', false, () => setDoc(doc(as('c6', 'c6@test.in'), 'reviews/biz1__c6'), review('c6', { verifiedPurchase: true })));
  await check('comment over 1000 chars rejected', false, () => setDoc(doc(as('c7', 'c7@test.in'), 'reviews/biz1__c7'), review('c7', { comment: 'x'.repeat(1001) })));
  await check('backdated createdAt rejected', false, () => setDoc(doc(as('c8', 'c8@test.in'), 'reviews/biz1__c8'), review('c8', { createdAt: new Date('2020-01-01') })));

  // --- Reading ---
  await check('public can list published reviews of a business', true, () =>
    getDocs(query(collection(anon, 'reviews'), where('businessId', '==', 'biz1'), where('status', '==', 'published'))));
  await check('public cannot list without status filter', false, () =>
    getDocs(query(collection(anon, 'reviews'), where('businessId', '==', 'biz1'))));
  await check('public cannot read a hidden review', false, () => getDoc(doc(anon, 'reviews/biz1__hiddenUser')));
  await check('admin can read everything', true, () => getDocs(collection(admin, 'reviews')));

  // --- Editing / moderation ---
  await check('reviewer can edit own rating and comment', true, () =>
    updateDoc(doc(customer, 'reviews/biz1__cust1'), { rating: 4, comment: 'Good', updatedAt: serverTimestamp() }));
  await check('reviewer cannot change status', false, () =>
    updateDoc(doc(customer, 'reviews/biz1__cust1'), { status: 'hidden', updatedAt: serverTimestamp() }));
  await check('other user cannot edit the review', false, () =>
    updateDoc(doc(pageOwner, 'reviews/biz1__cust1'), { rating: 1, updatedAt: serverTimestamp() }));
  await check('business owner cannot delete a bad review', false, () => deleteDoc(doc(owner, 'reviews/biz1__cust1')));
  await check('admin can hide a review', true, () => updateDoc(doc(admin, 'reviews/biz1__cust1'), { status: 'hidden' }));
  await check('reviewer cannot edit after admin hid it', false, () =>
    updateDoc(doc(customer, 'reviews/biz1__cust1'), { rating: 5, updatedAt: serverTimestamp() }));
  await check('reviewer can delete own review', true, () => deleteDoc(doc(customer, 'reviews/biz1__cust1')));

  // --- Security fixes: admin-only collections ---
  await check('signed-in owner can NO LONGER change site settings', false, () => setDoc(doc(owner, 'cms_settings/global'), { heroTitle: 'Hacked' }));
  await check('signed-in owner can NO LONGER change SEO settings', false, () => setDoc(doc(owner, 'site_seo/global'), { title: 'Hacked' }));
  await check('signed-in owner can NO LONGER change page generator', false, () => setDoc(doc(owner, 'page_generator_config/global'), { x: 1 }));
  await check('admin can still change site settings', true, () => setDoc(doc(admin, 'cms_settings/global'), { heroTitle: 'New' }));
  await check('public can still read site settings', true, () => getDoc(doc(anon, 'cms_settings/global')));
  await check('signed-in owner can NO LONGER edit events', false, () => updateDoc(doc(owner, 'events/ev1'), { title: 'Hacked' }));
  await check('signed-in owner can NO LONGER delete events', false, () => deleteDoc(doc(owner, 'events/ev1')));
  await check('signed-in owner can NO LONGER publish approved events', false, () => addDoc(collection(owner, 'events'), { title: 'Spam', status: 'approved' }));
  await check('public can still submit a pending event', true, () => addDoc(collection(anon, 'events'), { title: 'Temple fest', status: 'pending' }));
  await check('admin can still approve events', true, () => updateDoc(doc(admin, 'events/ev1'), { status: 'approved' }));

  await env.cleanup();
  console.log(failures ? `\n${failures} FAILED` : '\nAll rule tests passed.');
  process.exit(failures ? 1 : 0);
})();
