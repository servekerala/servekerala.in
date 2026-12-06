const fs = require('fs');
const path = require('path');
const https = require('https');

const rootDir = path.join(__dirname, '..');
const templatePath = path.join(rootDir, 'listing', 'index.html');
const PROJECT_ID = 'servekerala2026';
const API_KEY = 'AIzaSyCX0GVM7M09qd2b5FlgvETPzJL702MMpMc';

function parseFirestoreValue(val) {
  if (!val) return null;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.integerValue !== undefined) return parseInt(val.integerValue, 10);
  if (val.doubleValue !== undefined) return parseFloat(val.doubleValue);
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.arrayValue !== undefined) return (val.arrayValue.values || []).map(parseFirestoreValue);
  if (val.mapValue !== undefined) {
    const res = {};
    for (const k in val.mapValue.fields) {
      res[k] = parseFirestoreValue(val.mapValue.fields[k]);
    }
    return res;
  }
  return null;
}

function fetchCollection(collection) {
  return new Promise((resolve) => {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}?pageSize=200&key=${API_KEY}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve([]);
        try {
          const json = JSON.parse(data);
          const docs = (json.documents || []).map(doc => ({
            id: doc.name.split('/').pop(),
            ...parseFirestoreValue({ mapValue: { fields: doc.fields || {} } })
          }));
          resolve(docs);
        } catch (e) {
          resolve([]);
        }
      });
    }).on('error', () => resolve([]));
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDistrict(d) {
  return String(d || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function toVanitySlug(item) {
  if (item.slug && String(item.slug).trim()) {
    return String(item.slug).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
  }
  return String(item.name || item.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function run() {
  if (!fs.existsSync(templatePath)) {
    console.error('listing/index.html not found');
    return;
  }

  const template = fs.readFileSync(templatePath, 'utf8');
  const listings = await fetchCollection('listings');
  const approved = listings.filter(l => l.status === 'approved');

  const schemaTypeMap = {
    plumbing: 'Plumber',
    electrical: 'Electrician',
    ac: 'HVACBusiness',
    solar: 'HomeAndConstructionBusiness',
    cctv: 'HomeAndConstructionBusiness',
    cleaning: 'HousekeepingService',
    pest: 'PestControlService',
    water: 'HomeAndConstructionBusiness',
    'inverter-&-battery': 'HomeAndConstructionBusiness',
    'inverter-battery': 'HomeAndConstructionBusiness'
  };

  let count = 0;
  const usedSlugs = new Set();
  for (const item of approved) {
    const docId = item.id;
    let vanitySlug = toVanitySlug(item);
    if (usedSlugs.has(vanitySlug)) vanitySlug = `${vanitySlug}-${docId.slice(0, 4).toLowerCase()}`;
    usedSlugs.add(vanitySlug);

    const name = item.name || 'Business Listing';
    const desc = (item.description || `View ${name} on ServeKerala.in and contact the business directly.`).trim();
    const district = formatDistrict(item.district || 'Kerala');
    const category = String(item.category || '').toLowerCase();
    const phone = item.phone || '';
    const whatsapp = item.whatsapp || phone;
    const canonicalUrl = `https://servekerala.in/biz/${encodeURIComponent(vanitySlug)}/`;
    const title = item.seoTitle || `${name} | ${district}, Kerala | ServeKerala.in`;
    const metaDesc = (item.seoDescription || desc).replace(/\s+/g, ' ').slice(0, 160);
    const ogImg = (item.coverImage && item.coverImage.url) || (item.logo && item.logo.url) || 'https://servekerala.in/assets/images/logo.png';
    const areaList = String(item.towns || district).split(',').map(s => formatDistrict(s.trim())).filter(Boolean);

    const ld = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": schemaTypeMap[category] || 'LocalBusiness',
          "name": name,
          "description": desc,
          "url": canonicalUrl,
          "telephone": phone,
          "areaServed": areaList.map(a => ({ "@type": "City", "name": a })),
          "address": {
            "@type": "PostalAddress",
            "addressLocality": district,
            "addressRegion": "Kerala",
            "addressCountry": "IN"
          }
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://servekerala.in/" },
            { "@type": "ListItem", "position": 2, "name": "Services", "item": "https://servekerala.in/services/" },
            { "@type": "ListItem", "position": 3, "name": name, "item": canonicalUrl }
          ]
        }
      ]
    };
    if (item.email) ld["@graph"][0].email = item.email;
    if (item.website) ld["@graph"][0].sameAs = [item.website];
    if (item.logo && item.logo.url) ld["@graph"][0].logo = item.logo.url;
    if (item.coverImage && item.coverImage.url) ld["@graph"][0].image = item.coverImage.url;

    const seoSummaryHtml = `
      <section class="section" style="padding: 36px 0;">
        <div class="container">
          <div class="sk-profile-section-card">
            <h1>${escapeHtml(name)}</h1>
            <p>${escapeHtml(desc)}</p>
            <p><strong>District:</strong> ${escapeHtml(district)}, Kerala${item.towns ? ` | <strong>Service Areas:</strong> ${escapeHtml(item.towns)}` : ''}</p>
            ${phone ? `<p><strong>Phone:</strong> <a href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a></p>` : ''}
            ${whatsapp ? `<p><strong>WhatsApp:</strong> <a href="https://wa.me/${escapeHtml((() => { const d = String(whatsapp).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; })())}?text=${encodeURIComponent(`Hello ${name}, I found your verified profile on ServeKerala.in.`)}">${escapeHtml(whatsapp)}</a></p>` : ''}
          </div>
        </div>
      </section>`;

    let html = template
      .replace(/<title id="page-title">.*?<\/title>/is, `<title id="page-title">${escapeHtml(title)}</title>`)
      .replace(/<link rel="canonical" href="https:\/\/servekerala\.in\/listing\/" \/>/i, `<link rel="canonical" href="${canonicalUrl}" />`)
      .replace(/<meta id="page-description" name="description" content=".*?" \/>/i, `<meta id="page-description" name="description" content="${escapeHtml(metaDesc)}" />`)
      .replace(/<meta id="og-title" property="og:title" content=".*?" \/>/i, `<meta id="og-title" property="og:title" content="${escapeHtml(name)}" />`)
      .replace(/<meta id="og-desc" property="og:description" content=".*?" \/>/i, `<meta id="og-desc" property="og:description" content="${escapeHtml(metaDesc)}" />`)
      .replace(/<meta id="og-url" property="og:url" content=".*?" \/>/i, `<meta id="og-url" property="og:url" content="${canonicalUrl}" />`)
      .replace(/<meta id="og-image" property="og:image" content=".*?" \/>/i, `<meta id="og-image" property="og:image" content="${escapeHtml(ogImg)}" />`)
      .replace(/<meta id="twitter-title" name="twitter:title" content=".*?" \/>/i, `<meta id="twitter-title" name="twitter:title" content="${escapeHtml(name)}" />`)
      .replace(/<meta id="twitter-desc" name="twitter:description" content=".*?" \/>/i, `<meta id="twitter-desc" name="twitter:description" content="${escapeHtml(metaDesc)}" />`)
      .replace(/<meta id="twitter-image" name="twitter:image" content=".*?" \/>/i, `<meta id="twitter-image" name="twitter:image" content="${escapeHtml(ogImg)}" />`)
      .replace(/<script id="structured-data" type="application\/ld\+json">\{\}<\/script>/i, `<script id="structured-data" type="application/ld+json">\n${JSON.stringify(ld, null, 2)}\n</script>`)
      .replace(/<span id="breadcrumb-current">Business Profile<\/span>/i, `<span id="breadcrumb-current">${escapeHtml(name)}</span>`)
      .replace(/<main id="listing-main-content">[\s\S]*?<\/main>/i, `<main id="listing-main-content">\n${seoSummaryHtml}\n</main>`);

    for (const outSubdir of [path.join('biz', vanitySlug), path.join('listing', docId)]) {
      const outDir = path.join(rootDir, outSubdir);
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
    }
    count++;
    console.log(`Pre-rendered vanity + listing: /biz/${vanitySlug}/ & /listing/${docId}/ (${name})`);
  }

  console.log(`\nPre-rendered ${count} approved listing pages.`);
  writeServicesDirectory(approved);
}

// Writes the approved businesses into /services/ between the SK_LISTED markers, so search
// engines and no-JS visitors see real businesses. listed-businesses.js refreshes them live.
function writeServicesDirectory(approved) {
  const servicesPath = path.join(rootDir, 'services', 'index.html');
  if (!approved.length || !fs.existsSync(servicesPath)) return; // a failed fetch must not wipe the cards
  const LB = require('../assets/js/listed-businesses.js');
  const listings = LB.sortListings(LB.dedupe(approved));
  const urls = LB.profileUrls(listings);
  const cards = listings.map(l => LB.cardHTML(l, urls[l.id])).join('\n');
  const page = fs.readFileSync(servicesPath, 'utf8');
  const re = /<!-- SK_LISTED_START -->[\s\S]*?<!-- SK_LISTED_END -->/;
  if (!re.test(page)) return console.warn('services/index.html has no SK_LISTED markers; skipped.');
  const out = page
    .replace(re, () => `<!-- SK_LISTED_START -->\n${cards}\n<!-- SK_LISTED_END -->`)
    .replace(/<span data-sk-listed-count>[^<]*<\/span>/, `<span data-sk-listed-count>${listings.length}</span>`);
  fs.writeFileSync(servicesPath, out, 'utf8');
  console.log(`Wrote ${listings.length} listed businesses into /services/.`);
}

run().catch(console.error);
