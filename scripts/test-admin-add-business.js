// Tests for the admin "Add Business for Owner" tool.
// Part 1 (always): form validation, duplicate detection, the saved listing and the invite message.
// Part 2 (when FIRESTORE_EMULATOR_HOST is set): Firestore rules for the saved listing.
// Run part 1:  node scripts/test-admin-add-business.js
// Run both:    npx firebase emulators:exec --only firestore --project demo-servekerala "node scripts/test-admin-add-business.js"
const fs = require('fs');
const path = require('path');
const AB = require('../assets/js/admin-add-business.js');

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failures++; };

const config = {
  categories: [{ id: 'solar', name: 'Solar Installation' }, { id: 'plumbing', name: 'Plumber' }, { id: 'electrical', name: 'Electrician' }],
  services: [
    { id: 'on-grid-solar', categoryId: 'solar', name: 'On-Grid Solar Plant' },
    { id: 'solar-amc', categoryId: 'solar', name: 'Solar Maintenance & AMC' },
    { id: 'pipe-repair', categoryId: 'plumbing', name: 'Pipe Repair' },
    { id: 'house-wiring', categoryId: 'electrical', name: 'House Wiring' },
  ],
  towns: { pathanamthitta: [{ id: 'thiruvalla', name: 'Thiruvalla' }], kottayam: [{ id: 'pala', name: 'Pala' }] },
};
const good = {
  name: '  Sunrise   Solar  ', categoryId: 'solar', serviceIds: ['on-grid-solar', 'solar-amc'],
  districtId: 'pathanamthitta', townId: 'thiruvalla', phone: '+91 98470 12345', whatsapp: '',
  ownerEmail: ' Owner@Gmail.com ', shortDescription: 'Solar in Thiruvalla', description: 'Rooftop solar.',
  address: 'MC Road', pincode: '689101', website: 'https://sunrise.example', mapUrl: '', publish: true,
};

// --- validation ---
let { errors, clean } = AB.validate(good);
ok(Object.keys(errors).length === 0, 'a complete form has no errors');
ok(clean.name === 'Sunrise Solar' && clean.phone === '9847012345' && clean.whatsapp === '9847012345', 'name tidied, phone normalised, WhatsApp defaults to phone');
ok(clean.ownerEmail === 'owner@gmail.com', 'owner email is trimmed and lower-cased (dashboard matches lower-case)');

errors = AB.validate({}).errors;
ok(['name', 'categoryId', 'districtId', 'townId', 'phone'].every(f => errors[f]), 'required fields are reported');
ok(AB.validate({ ...good, phone: '12345' }).errors.phone, 'short phone number rejected');
ok(AB.validate({ ...good, phone: '0471234567' }).errors.phone, 'landline-style number rejected (mobile needed for WhatsApp)');
ok(AB.validate({ ...good, ownerEmail: 'not-an-email' }).errors.ownerEmail, 'bad email rejected');
ok(!AB.validate({ ...good, ownerEmail: '' }).errors.ownerEmail, 'owner email is optional');
ok(AB.validate({ ...good, pincode: '560001' }).errors.pincode, 'non-Kerala PIN rejected');
ok(AB.validate({ ...good, website: 'javascript:alert(1)' }).errors.website, 'javascript: website link rejected');
ok(AB.validate({ ...good, mapUrl: 'maps.google.com' }).errors.mapUrl, 'map link without http(s) rejected');

// --- locations (live data shape: page_generator_config.service_directory, flat cms towns list) ---
const locs = AB.normalizeLocations(
  { towns: ['Thiruvalla', 'Kottayam'], districts: ['Kottayam'] },
  { service_directory: { Pathanamthitta: ['Thiruvalla', 'Adoor'], Kottayam: ['Kottayam', 'Pala'] } });
ok(locs.pathanamthitta.map(t => t.id).join() === 'thiruvalla,adoor' && locs.kottayam[1].name === 'Pala', 'towns grouped by district from the page-generator data');
ok(Object.keys(locs).length === 14 && Array.isArray(locs.malappuram) && locs.malappuram.length === 0, 'all 14 Kerala districts offered, even with no towns listed');
ok(AB.normalizeLocations({}, {}).kottayam.some(t => t.id === 'pala'), 'falls back to built-in towns when settings are empty');
let other = AB.validate({ ...good, districtId: 'malappuram', townId: '__other__', townOther: '  Perinthal  manna ' });
ok(!Object.keys(other.errors).length && other.clean.townId === 'perinthal-manna' && other.clean.townName === 'Perinthal manna', '"Other town" typed by hand becomes the town');
ok(AB.validate({ ...good, townId: '__other__', townOther: '' }).errors.townOther, '"Other town" needs a name');
const otherL = AB.buildListing(other.clean, { ...config, towns: locs }, [], { __ts: true });
ok(otherL.towns === 'Perinthal manna' && otherL.townId === 'perinthal-manna' && otherL.district === 'malappuram', 'listing in a new town/district saved correctly');

// --- duplicates ---
const listings = [
  { id: 'a', name: 'Sunrise Solar', districtId: 'pathanamthitta', phone: '9000000000', status: 'approved', slug: 'sunrise-solar' },
  { id: 'b', name: 'Other Co', district: 'Kottayam', phone: '0091 98470 12345', status: 'pending' },
  { id: 'c', name: 'Old Co', phone: '9847012345', status: 'rejected' },
];
const d = AB.findDuplicates(clean, listings).map(x => x.id).sort();
ok(d.join() === 'a,b', 'duplicates found by same name+district and by phone; archived ones ignored');
ok(AB.findDuplicates({ ...clean, name: 'Brand New', phone: '9123456789', whatsapp: '9123456789' }, listings).length === 0, 'a new business has no duplicates');

// --- saved listing ---
const TS = { __ts: true };
const L = AB.buildListing(clean, config, listings, TS);
ok(L.status === 'approved' && L.approvedAt === TS, 'published listing is approved with approvedAt');
ok(AB.buildListing({ ...clean, publish: false }, config, listings, TS).status === 'pending', 'unchecked "Publish now" leaves it pending');
ok(L.slug === 'sunrise-solar-2', 'profile slug is unique (sunrise-solar already used)');
ok(L.category === 'solar' && L.categoryId === 'solar', 'category saved in both fields used by search');
ok(L.district === 'pathanamthitta' && L.districtId === 'pathanamthitta' && L.towns === 'Thiruvalla' && L.townId === 'thiruvalla', 'district and town saved the way search and filters expect');
ok(L.servicesOffered === 'On-Grid Solar Plant\nSolar Maintenance & AMC' && L.serviceIds.length === 2, 'services saved as ids and names');
ok(L.email === 'owner@gmail.com' && L.ownerEmail === 'owner@gmail.com', 'owner email saved so the owner dashboard finds it');
ok(!('ownerEmail' in AB.buildListing({ ...clean, ownerEmail: '' }, config, listings, TS)), 'no ownerEmail field when none given');
ok(L.source === 'admin_assisted' && L.addedByAdmin === true, 'listing is marked as added by admin');
ok(L.locationDetails.pincode === '689101' && L.whatsapp === '9847012345', 'PIN and WhatsApp saved');

// --- "Also offers" (extra categories) ---
ok(Array.isArray(L.additionalCategories) && L.additionalCategories.length === 0, 'no extra categories by default');
const combo = AB.validate({ ...good, categoryId: 'plumbing', additionalCategories: ['electrical', 'plumbing', 'electrical'], serviceIds: ['pipe-repair', 'house-wiring'] });
ok(!Object.keys(combo.errors).length && combo.clean.additionalCategories.join() === 'electrical', 'extra categories de-duplicated and the main category dropped');
const comboL = AB.buildListing(combo.clean, config, [], TS);
ok(comboL.category === 'plumbing' && comboL.additionalCategories.join() === 'electrical', 'plumber who also does electrical saved with both');
ok(comboL.servicesOffered === ['Pipe Repair', 'House Wiring'].join(String.fromCharCode(10)),'services from the main and extra categories are saved');
ok(AB.validate({ ...good, additionalCategories: ['a', 'b', 'c', 'd'] }).errors.additionalCategories, 'more than 3 extra categories rejected');

// --- the pages and matching code find a listing by its extra category ---
const listingDoc = { ...comboL, status: 'approved', towns: 'Thiruvalla', district: 'pathanamthitta' };
const SE = fs.readFileSync(path.resolve(__dirname, '../assets/js/search-engine.js'), 'utf8');
ok(/additionalCategories/.test(SE), 'search engine reads additionalCategories');
const tpl = fs.readFileSync(path.resolve(__dirname, '../scripts/seo-template.html'), 'utf8');
ok(!/where\('category'/.test(tpl) && !/where\('district'/.test(tpl) && /additionalCategories/.test(tpl), 'town page loader matches category/district in the browser, including extra categories');
ok(!/\$\{item\.(name|address|website|description)\}/.test(tpl), 'town page loader escapes business text');
const loader = fs.readFileSync(path.resolve(__dirname, '../assets/js/listings-loader.js'), 'utf8');
ok(!/where\('category'/.test(loader) && !/where\('district'/.test(loader) && /additionalCategories/.test(loader), 'service/district page loader matches extra categories and any district case');
// Same rule the town page template and listings-loader now use:
const lc = v => String(v || '').toLowerCase().trim();
const pageMatch = (d, cat, dist) => [d.category, ...(d.additionalCategories || [])].map(lc).includes(cat) && lc(d.district) === dist;
ok(pageMatch(listingDoc, 'electrical', 'pathanamthitta') && pageMatch(listingDoc, 'plumbing', 'pathanamthitta'), 'listing shows on both the plumber and electrician pages');
ok(pageMatch({ ...listingDoc, district: 'Pathanamthitta' }, 'electrical', 'pathanamthitta'), 'capitalised district from older listings still matches');
ok(!pageMatch(listingDoc, 'solar', 'pathanamthitta'), 'listing does not show on unrelated service pages');
const LB = require('../assets/js/listed-businesses.js');
ok(/Plumbing · Electrical/.test(LB.cardHTML(listingDoc, '/biz/x/')), 'business card lists the extra trade');

// --- invite ---
const msg = AB.inviteMessage(L, 'doc123');
ok(msg.includes('https://www.servekerala.in/listing/doc123/'), 'invite has the listing link');
ok(msg.includes('/dashboard/') && msg.includes('owner@gmail.com'), 'invite says how to manage it with their Gmail');
const msgNoEmail = AB.inviteMessage({ ...L, ownerEmail: undefined }, 'doc123');
ok(/reply with your Gmail/.test(msgNoEmail) && !msgNoEmail.includes('/dashboard/'), 'without an email, invite asks for their Gmail');
ok(/after a quick review/.test(AB.inviteMessage({ ...L, status: 'pending' }, 'x')), 'pending invite does not claim it is live');
const wa = AB.waLink('98470 12345', msg);
ok(wa.startsWith('https://wa.me/919847012345?text=') && decodeURIComponent(wa.split('text=')[1]) === msg, 'WhatsApp link goes to +91 number with the message');

// --- Firestore rules (emulator only) ---
async function rules() {
  const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
  const { doc, getDoc, addDoc, updateDoc, collection, query, where, getDocs, serverTimestamp } = require('firebase/firestore');
  const env = await initializeTestEnvironment({
    projectId: 'demo-servekerala',
    firestore: { rules: fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8') },
  });
  await env.clearFirestore();
  const as = (uid, email) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
  const check = async (desc, pass, fn) => {
    try { await (pass ? assertSucceeds(fn()) : assertFails(fn())); console.log(`PASS ${desc}`); }
    catch (e) { failures++; console.log(`FAIL ${desc} — ${e.message}`); }
  };
  const listing = AB.buildListing(clean, config, [], serverTimestamp());
  const admin = as('admin', 'servekerala.in@gmail.com');
  const owner = as('owner', 'owner@gmail.com');
  const stranger = as('x', 'someone@gmail.com');

  await check('signed-in non-admin cannot add an approved listing for someone', false, () => addDoc(collection(stranger, 'listings'), listing));
  let ref;
  await check('admin can save the listing', true, async () => { ref = await addDoc(collection(admin, 'listings'), listing); });
  await check('public can read it', true, () => getDoc(doc(env.unauthenticatedContext().firestore(), 'listings', ref.id)));
  await check('owner dashboard query by email finds it', true, async () => {
    const s = await getDocs(query(collection(owner, 'listings'), where('email', '==', 'owner@gmail.com')));
    if (s.size !== 1) throw new Error(`found ${s.size}`);
  });
  await check('owner (signed in with that Gmail) can edit description and photos', true, () => updateDoc(doc(owner, 'listings', ref.id), { description: 'Updated by owner', logo: 'https://res.cloudinary.com/x.png', updatedAt: serverTimestamp() }));
  await check('owner cannot change status or move the listing', false, () => updateDoc(doc(owner, 'listings', ref.id), { status: 'approved', district: 'Kollam' }));
  await check('another account cannot edit it', false, () => updateDoc(doc(stranger, 'listings', ref.id), { description: 'hijack' }));
  await env.cleanup();
}

(async () => {
  if (process.env.FIRESTORE_EMULATOR_HOST) await rules();
  else console.log('(Firestore emulator not running: rules checks skipped)');
  console.log(failures ? `\n${failures} FAILED` : '\nAll add-business tests passed.');
  process.exit(failures ? 1 : 0);
})();
