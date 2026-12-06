const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const templatePath = path.join(__dirname, 'seo-template.html');
const districtTemplatePath = path.join(__dirname, 'district-seo-template.html');
const districtServiceTemplatePath = path.join(__dirname, 'district-service-seo-template.html');
const townHubTemplatePath = path.join(__dirname, 'town-hub-seo-template.html');
const sitemapPath = path.join(rootDir, 'sitemap.xml');


const https = require('https');
const PROJECT_ID = 'servekerala2026';
const API_KEY = 'AIzaSyCX0GVM7M09qd2b5FlgvETPzJL702MMpMc';
const URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/page_generator_config/global?key=${API_KEY}`;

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

function fetchApprovedListings() {
  return new Promise((resolve) => {
    const listingsUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/listings?pageSize=200&key=${API_KEY}`;
    https.get(listingsUrl, (res) => {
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
          resolve(docs.filter(d => d.status === 'approved'));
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
    .replace(/"/g, '&quot;');
}

function fetchConfig() {
  return new Promise((resolve, reject) => {
    https.get(URL, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 200) {
          console.warn('Could not fetch Page Generator settings from Firebase. Using defaults. Status:', res.statusCode);
          return resolve(null);
        }
        try {
          const response = JSON.parse(data);
          if (!response.fields || !response.fields.service_directory) return resolve(null);
          
          // Parse the JSON string from the Firestore field if it's stored as a string,
          // but wait, in admin.js I set it as an object!
          // Actually, in admin.js we parsed it into an object and set it in Firestore.
          // Firestore stores maps. To parse it from REST API is annoying.
          // Let me just fetch it, but wait, the REST API returns deeply nested mapValue objects.
          // Let's create a recursive parser, or just use the default hardcoded data if it's too complex.
          // Wait, actually, admin.js saves it as a complex object.
          // Let me use a recursive parser for Firestore REST fields.
          function parseFirestoreValue(val) {
            if (val.stringValue !== undefined) return val.stringValue;
            if (val.integerValue !== undefined) return parseInt(val.integerValue, 10);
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
          
          const config = parseFirestoreValue({ mapValue: { fields: response.fields } });
          resolve(config.service_directory);
        } catch (err) {
          console.error('Error parsing config:', err);
          resolve(null);
        }
      });
    }).on('error', err => resolve(null));
  });
}

// Configuration
let districtsWithTowns = {
  'Kottayam': ['Kottayam', 'Changanacherry', 'Ettumanoor', 'Pala'],
  'Pathanamthitta': ['Thiruvalla', 'Adoor', 'Ranni', 'Kozhencherry', 'Pandalam'],
  'Alappuzha': ['Alappuzha', 'Chengannur', 'Cherthala', 'Kayamkulam'],
  'Kollam': ['Kollam', 'Karunagappally', 'Kottarakkara', 'Punalur'],
  'Malappuram': ['Malappuram', 'Kottakkal', 'Tirur', 'Perinthalmanna', 'Manjeri']
};

const services = [
  { id: 'solar', slug: 'solar-installation', name: 'Solar Installation', plural: 'Solar Installers' },
  { id: 'plumbing', slug: 'plumber', name: 'Plumber', plural: 'Plumbers' },
  { id: 'electrical', slug: 'electrician', name: 'Electrician', plural: 'Electricians' },
  { id: 'ac', slug: 'ac-service', name: 'AC Service', plural: 'AC Service Technicians' },
  { id: 'cctv', slug: 'cctv-installation', name: 'CCTV Installation', plural: 'CCTV Technicians' },
  { id: 'cleaning', slug: 'home-cleaning', name: 'Home Cleaning', plural: 'Home Cleaners' },
  { id: 'pest', slug: 'pest-control', name: 'Pest Control', plural: 'Pest Control Services' },
  { id: 'water', slug: 'water-purifier-service', name: 'Water Purifier Service', plural: 'Water Purifier Technicians' },
  { id: 'inverter-&-battery', aliases: ['inverter-battery', 'inverter'], slug: 'inverter-battery', name: 'Inverter & Battery', plural: 'Inverter & Battery Dealers' }
];

function buildSocialTags(title, desc, url) {
  return `
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:image" content="https://www.servekerala.in/assets/images/logo.png" />
  <meta property="og:url" content="${url}" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${desc}" />
  <meta name="twitter:image" content="https://www.servekerala.in/assets/images/logo.png" />`;
}

function buildBreadcrumbSchema(items) {
  return {
    "@type": "BreadcrumbList",
    "itemListElement": items.map((item, idx) => ({
      "@type": "ListItem",
      "position": idx + 1,
      "name": item.name,
      "item": item.url
    }))
  };
}

function injectJsonLd(html, graphItems) {
  const schemaScript = `<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@graph": graphItems }, null, 2)}\n</script>`;
  return html.replace('</head>', `  ${schemaScript}\n</head>`);
}

function generateFaqs(servicePlural, town, district) {
  return `
    <details style="background: var(--bg-surface); padding: 16px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border-color); cursor: pointer;">
      <summary style="font-weight: 600; color: var(--text-main); font-size: 16px;">How should I confirm a provider is right for my job?</summary>
      <p style="color: var(--text-muted); margin-top: 12px; line-height: 1.6; font-size: 15px;">Review the provider's profile and contact them directly to confirm service coverage, availability, pricing, and any qualifications needed for your job.</p>
    </details>
    <details style="background: var(--bg-surface); padding: 16px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border-color); cursor: pointer;">
      <summary style="font-weight: 600; color: var(--text-main); font-size: 16px;">How do I contact a provider?</summary>
      <p style="color: var(--text-muted); margin-top: 12px; line-height: 1.6; font-size: 15px;">When a listing is available, use its call or WhatsApp option to contact the business directly. If no listing appears yet, browse a nearby town or check back later.</p>
    </details>
    <details style="background: var(--bg-surface); padding: 16px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border-color); cursor: pointer;">
      <summary style="font-weight: 600; color: var(--text-main); font-size: 16px;">Do you charge any commission for booking?</summary>
      <p style="color: var(--text-muted); margin-top: 12px; line-height: 1.6; font-size: 15px;">No, ServeKerala is an open local lead marketplace. We do not charge customers or professionals any commission. You negotiate and pay the professional directly.</p>
    </details>
  `;
}

function generateNearbyTowns(currentTown, allTownsInDistrict, districtId, serviceSlug, district) {
  let list = allTownsInDistrict
    .filter(t => t !== currentTown)
    .map(t => `<li><a href="/${districtId}/${serviceSlug}/${t.toLowerCase()}/" style="color: var(--primary); text-decoration: none;">➜ ${t}</a></li>`)
    .join('');
  
  if (district) {
    list = `<li><a href="/${districtId}/${serviceSlug}/" style="color: var(--primary); text-decoration: none; font-weight: bold;">➜ All ${district} Towns</a></li>` + list;
  }
  return list;
}

function generateRelatedServices(currentServiceSlug, districtId, townSlug) {
  return services
    .filter(s => s.slug !== currentServiceSlug)
    .map(s => `<li><a href="/${districtId}/${s.slug}/${townSlug}/" style="color: var(--primary); text-decoration: none;">➜ ${s.name}</a></li>`)
    .join('');
}

async function generatePages(approvedListings = []) {
  console.log('Starting Deep Town-Level SEO page generation...');
  
  if (!fs.existsSync(templatePath)) {
    console.error('Template not found at', templatePath);
    return;
  }
  
  const template = fs.readFileSync(templatePath, 'utf8');
  const districtTemplate = fs.existsSync(districtTemplatePath) ? fs.readFileSync(districtTemplatePath, 'utf8') : '';
  const districtServiceTemplate = fs.existsSync(districtServiceTemplatePath) ? fs.readFileSync(districtServiceTemplatePath, 'utf8') : '';
  const townHubTemplate = fs.existsSync(townHubTemplatePath) ? fs.readFileSync(townHubTemplatePath, 'utf8') : '';
  const generatedUrls = [];

  for (const [district, towns] of Object.entries(districtsWithTowns)) {
    const districtId = district.toLowerCase();
    
    for (const service of services) {
      const { id: serviceId, slug: serviceSlug, name: serviceName, plural: servicePlural } = service;
      
      const displayService = (serviceId === 'solar' || serviceId === 'cctv' || serviceId === 'ac' || serviceId === 'cleaning' || serviceId === 'pest' || serviceId === 'water') ? serviceName : servicePlural;

      // Generate District-Service Middle Hub
      if (districtServiceTemplate) {
        const middleDir = path.join(rootDir, districtId, serviceSlug);
        if (!fs.existsSync(middleDir)) fs.mkdirSync(middleDir, { recursive: true });
        
        const middleFile = path.join(middleDir, 'index.html');
        
        const title = `${displayService} in ${district} | ServeKerala`;
        const metaDesc = `Browse ${servicePlural.toLowerCase()} by town in ${district}. View available business profiles and contact providers directly.`;
        const h1 = `${servicePlural} in ${district}`;
        const introText = `Browse towns in ${district} to find local ${servicePlural.toLowerCase()}. Listing availability varies by town; contact each provider directly to confirm service coverage and availability.`;
        
        const districtTownsHtml = towns.map(t => {
          return `
          <a href="/${districtId}/${serviceSlug}/${t.toLowerCase()}/" class="card" style="padding: 24px; text-align: center; height: auto; border-radius: 16px; border: 1px solid var(--border-color); text-decoration: none;">
            <h3 style="font-size: 18px; color: var(--primary); margin: 0;">${t}</h3>
          </a>
          `;
        }).join('');
        
        const middleUrl = `https://www.servekerala.in/${districtId}/${serviceSlug}/`;
        let html = districtServiceTemplate
          .replace(/\{\{TITLE\}\}/g, title)
          .replace(/\{\{META_DESCRIPTION\}\}/g, metaDesc)
          .replace(/\{\{H1_HEADING\}\}/g, h1)
          .replace(/\{\{SEO_INTRO\}\}/g, introText)
          .replace(/\{\{DISTRICT_NAME\}\}/g, district)
          .replace(/\{\{DISTRICT_ID\}\}/g, districtId)
          .replace(/\{\{SERVICE_NAME\}\}/g, serviceName)
          .replace(/\{\{SERVICE_SLUG\}\}/g, serviceSlug)
          .replace(/\{\{DISTRICT_TOWNS_HTML\}\}/g, districtTownsHtml)
          .replace(/\{\{CANONICAL_TAG\}\}/g, `<link rel="canonical" href="${middleUrl}" />`)
          .replace(/\{\{OG_TAGS\}\}/g, buildSocialTags(title, metaDesc, middleUrl));

        html = injectJsonLd(html, [
          { "@type": "CollectionPage", "name": h1, "description": metaDesc, "url": middleUrl },
          buildBreadcrumbSchema([
            { name: "Home", url: "https://www.servekerala.in/" },
            { name: district, url: `https://www.servekerala.in/${districtId}/` },
            { name: `${district} ${serviceName}`, url: middleUrl }
          ])
        ]);
          
        fs.writeFileSync(middleFile, html, 'utf8');
        console.log(`Generated Middle Hub: /${districtId}/${serviceSlug}/`);
        generatedUrls.push(`https://www.servekerala.in/${districtId}/${serviceSlug}/`);
      }
      
      for (const town of towns) {
        const townSlug = town.toLowerCase();
        
        const targetDir = path.join(rootDir, districtId, serviceSlug, townSlug);
        
        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        
        const targetFile = path.join(targetDir, 'index.html');
        
        // Replacements
        const displayServiceTown = (serviceId === 'solar' || serviceId === 'cctv' || serviceId === 'ac' || serviceId === 'cleaning' || serviceId === 'pest' || serviceId === 'water') ? serviceName : servicePlural;
        
        const titleTown = `${displayServiceTown} in ${town} | ServeKerala`;
        const placeName = town.toLowerCase() === district.toLowerCase() ? town : `${town}, ${district}`;
        const metaDesc = `Browse local ${servicePlural.toLowerCase()} in ${town}. View available business profiles and contact providers directly.`;
        const h1 = `${servicePlural} in ${town}`;
        
        // Unique Intro to avoid thin content
        const introText = `
          <p style="margin-bottom: 16px;">
            Browse local <strong>${servicePlural.toLowerCase()} in ${placeName}</strong>. Check each profile for the services and contact options provided by the business.
          </p>
          <p style="margin-bottom: 16px;">
            Listings may vary by area. Contact a provider directly to confirm service coverage, availability, pricing, and any qualifications needed for your project. ServeKerala does not charge customers a booking commission.
          </p>
        `;
        
        const faqs = generateFaqs(servicePlural, town, district);
        const nearbyTowns = generateNearbyTowns(town, towns, districtId, serviceSlug, district);
        const relatedServices = generateRelatedServices(serviceSlug, districtId, townSlug);
        
        
        const pageUrl = `https://www.servekerala.in/${districtId}/${serviceSlug}/${townSlug}/`;
        const faqItems = [
          {
            q: "How should I confirm a provider is right for my job?",
            a: "Review the provider's profile and contact them directly to confirm service coverage, availability, pricing, and any qualifications needed for your job."
          },
          {
            q: "How do I contact a provider?",
            a: "When a listing is available, use its call or WhatsApp option to contact the business directly. If no listing appears yet, browse a nearby town or check back later."
          },
          {
            q: "Do you charge any commission for booking?",
            a: "No, ServeKerala is an open local lead marketplace. We do not charge customers or professionals any commission. You negotiate and pay the professional directly."
          }
        ];

        let html = template
          .replace(/\{\{TITLE\}\}/g, titleTown)
          .replace(/\{\{META_DESCRIPTION\}\}/g, metaDesc)
          .replace(/\{\{H1_HEADING\}\}/g, h1)
          .replace(/\{\{SEO_INTRO\}\}/g, introText)
          .replace(/\{\{SEO_FAQS\}\}/g, faqs)
          .replace(/\{\{SEO_NEARBY_TOWNS\}\}/g, nearbyTowns)
          .replace(/\{\{SEO_RELATED_SERVICES\}\}/g, relatedServices)
          .replace(/\{\{SERVICE_NAME\}\}/g, serviceName)
          .replace(/\{\{SERVICE_SLUG\}\}/g, serviceSlug)
          .replace(/\{\{TOWN_NAME\}\}/g, town)
          .replace(/\{\{DISTRICT_NAME\}\}/g, district)
          .replace(/\{\{SERVICE_ID\}\}/g, serviceId)
          .replace(/\{\{SERVICE_ALIASES_JSON\}\}/g, () => JSON.stringify((Array.isArray(service.aliases) ? service.aliases : []).map(String).filter(a => /^[a-z0-9&_-]+$/i.test(a))))
          .replace(/\{\{DISTRICT_ID\}\}/g, districtId)
          .replace(/\{\{CANONICAL_TAG\}\}/g, `<link rel="canonical" href="${pageUrl}" />`)
          .replace(/\{\{OG_TAGS\}\}/g, buildSocialTags(titleTown, metaDesc, pageUrl));

        const matchingListings = approvedListings.filter(item => {
          const aliases = Array.isArray(service.aliases) ? service.aliases : [];
          const itemCats = [item.category, ...(Array.isArray(item.additionalCategories) ? item.additionalCategories : [])]
            .map(c => String(c || '').toLowerCase()).filter(Boolean);
          const catMatch = itemCats.some(c => c === serviceId || aliases.includes(c));
          const distMatch = String(item.district || '').toLowerCase() === districtId;
          if (!catMatch || !distMatch) return false;
          const townsStr = String(item.towns || '').toLowerCase();
          return townSlug === districtId || townsStr.includes(townSlug);
        });

        const graphItems = [
          {
            "@type": "CollectionPage",
            "name": `${servicePlural} in ${placeName}`,
            "description": metaDesc,
            "url": pageUrl
          },
          buildBreadcrumbSchema([
            { name: "Home", url: "https://www.servekerala.in/" },
            { name: `${district} ${serviceName}s`, url: `https://www.servekerala.in/${districtId}/${serviceSlug}/` },
            { name: town, url: pageUrl }
          ]),
          {
            "@type": "FAQPage",
            "mainEntity": faqItems.map(item => ({
              "@type": "Question",
              "name": item.q,
              "acceptedAnswer": { "@type": "Answer", "text": item.a }
            }))
          }
        ];

        if (matchingListings.length > 0) {
          graphItems.push({
            "@type": "ItemList",
            "name": `${servicePlural} in ${placeName}`,
            "numberOfItems": matchingListings.length,
            "itemListElement": matchingListings.map((item, idx) => ({
              "@type": "ListItem",
              "position": idx + 1,
              "name": item.name || 'Local Provider',
              "url": `https://www.servekerala.in/listing/${encodeURIComponent(item.id)}/`
            }))
          });
        }

        html = injectJsonLd(html, graphItems);

        if (matchingListings.length === 0) {
          html = html.replace('</head>', `  <meta name="robots" content="noindex, follow" />\n</head>`);
        } else {
          const staticCardsHtml = matchingListings.map(item => {
            const profileUrl = `/listing/${encodeURIComponent(item.id)}/`;
            const telHref = item.phone ? `<a href="tel:${escapeHtml(String(item.phone).replace(/[^0-9+]/g, ''))}" class="btn btn-primary" style="flex:1;text-align:center;">📞 Call</a>` : '';
            const waDigits = String(item.whatsapp || '').replace(/\D/g, '');
            const waNum = waDigits.length === 10 ? `91${waDigits}` : waDigits;
            const waText = encodeURIComponent(`Hello ${item.name || ''}, I found your verified profile on ServeKerala.in for ${serviceName} in ${town}.`);
            const waHref = waNum ? `<a href="https://wa.me/${escapeHtml(waNum)}?text=${waText}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="flex:1;text-align:center;">💬 WhatsApp</a>` : '';
            return `<div class="info-box" style="width: 100%;"><h3><a href="${profileUrl}" style="color:inherit;text-decoration:none;">${escapeHtml(item.name || 'Local Provider')}</a> <span class="verified-badge">Listed</span></h3><div class="provider-meta" style="margin-top: 12px; font-size: 14px; color: var(--text-main);"><div class="provider-meta-item"><strong>Location:</strong> ${escapeHtml(item.towns || item.district || town)}</div></div><div style="font-size: 14px; color: var(--text-muted); margin-top: 12px; line-height: 1.5; max-height: 80px; overflow: hidden;">${escapeHtml((item.description || 'Contact this business directly.').slice(0, 180))}</div><div class="action-buttons" style="margin-top: 20px; display: flex; gap: 10px;">${telHref}${waHref}</div></div>`;
          }).join('\n');
          html = html.replace('<p style="color: var(--text-muted);">Loading local listings...</p>', staticCardsHtml);
        }

          
        fs.writeFileSync(targetFile, html, 'utf8');
        console.log(`Generated: /${districtId}/${serviceSlug}/${townSlug}/`);
        
        generatedUrls.push(`https://www.servekerala.in/${districtId}/${serviceSlug}/${townSlug}/`);
      }
    }
    
    // Generate Town Hub Pages
    if (townHubTemplate) {
      for (const town of towns) {
        const townSlug = town.toLowerCase();
        const targetDir = path.join(rootDir, districtId, townSlug);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        const targetFile = path.join(targetDir, 'index.html');
        const title = `Local Services in ${town} | ServeKerala`;
        const metaDesc = `Browse local service categories and provider listings in ${town}, ${district}. Contact businesses directly to confirm availability.`;
        const h1 = `Local Services in ${town}`;
        const introText = `Browse service categories and available local business listings in ${town}, ${district}. Contact providers directly to confirm coverage and availability.`;
        
        let townServicesHtml = services.map(s => {
          return `
          <a href="/${districtId}/${s.slug}/${townSlug}/" class="card" style="padding: 24px; text-align: left; height: auto; border-radius: 16px; border: 1px solid var(--border-color); text-decoration: none;">
            <h3 style="font-size: 18px; color: var(--primary); margin-bottom: 8px;">${s.name}</h3>
            <p style="color: var(--text-muted); font-size: 14px; margin: 0;">Find ${s.plural.toLowerCase()} in ${town}</p>
          </a>
          `;
        }).join('');
        
        const townUrl = `https://www.servekerala.in/${districtId}/${townSlug}/`;
        let html = townHubTemplate
          .replace(/\{\{TITLE\}\}/g, title)
          .replace(/\{\{META_DESCRIPTION\}\}/g, metaDesc)
          .replace(/\{\{H1_HEADING\}\}/g, h1)
          .replace(/\{\{SEO_INTRO\}\}/g, introText)
          .replace(/\{\{TOWN_NAME\}\}/g, town)
          .replace(/\{\{DISTRICT_NAME\}\}/g, district)
          .replace(/\{\{DISTRICT_ID\}\}/g, districtId)
          .replace(/\{\{TOWN_SERVICES_HTML\}\}/g, townServicesHtml)
          .replace(/\{\{CANONICAL_TAG\}\}/g, `<link rel="canonical" href="${townUrl}" />`)
          .replace(/\{\{OG_TAGS\}\}/g, buildSocialTags(title, metaDesc, townUrl));

        html = injectJsonLd(html, [
          { "@type": "CollectionPage", "name": h1, "description": metaDesc, "url": townUrl },
          buildBreadcrumbSchema([
            { name: "Home", url: "https://www.servekerala.in/" },
            { name: district, url: `https://www.servekerala.in/${districtId}/` },
            { name: town, url: townUrl }
          ])
        ]);
          
        fs.writeFileSync(targetFile, html, 'utf8');
        console.log(`Generated Town Hub: /${districtId}/${townSlug}/`);
        generatedUrls.push(`https://www.servekerala.in/${districtId}/${townSlug}/`);
      }
    }
    
    // Generate District Hub Page
    if (districtTemplate) {
      const targetDir = path.join(rootDir, districtId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const targetFile = path.join(targetDir, 'index.html');
      const title = `Local Services in ${district} | ServeKerala`;
      const metaDesc = `Browse local service categories and provider listings in ${district}. Contact businesses directly to confirm availability.`;
      const h1 = `Local Services in ${district}`;
      const introText = `Browse service categories and available local business listings across ${district}. Select a town or service to view current listings.`;
      
      let districtServicesHtml = services.map(s => {
        return `
        <a href="/${districtId}/${s.slug}/" class="card" style="padding: 24px; text-align: left; height: auto; border-radius: 16px; border: 1px solid var(--border-color); text-decoration: none;">
          <h3 style="font-size: 18px; color: var(--primary); margin-bottom: 8px;">${s.name}</h3>
          <p style="color: var(--text-muted); font-size: 14px; margin: 0;">Find ${s.plural.toLowerCase()} in ${district}</p>
        </a>
        `;
      }).join('');
      
      const districtTownsHtml = towns.map(t => {
        return `<li><a href="/${districtId}/${t.toLowerCase()}/" style="color: var(--primary); text-decoration: none;">➜ ${t}</a></li>`;
      }).join('');
      
      const districtUrl = `https://www.servekerala.in/${districtId}/`;
      let html = districtTemplate
        .replace(/\{\{TITLE\}\}/g, title)
        .replace(/\{\{META_DESCRIPTION\}\}/g, metaDesc)
        .replace(/\{\{H1_HEADING\}\}/g, h1)
        .replace(/\{\{SEO_INTRO\}\}/g, introText)
        .replace(/\{\{DISTRICT_NAME\}\}/g, district)
        .replace(/\{\{DISTRICT_ID\}\}/g, districtId)
        .replace(/\{\{DISTRICT_SERVICES_HTML\}\}/g, districtServicesHtml)
        .replace(/\{\{DISTRICT_TOWNS_HTML\}\}/g, districtTownsHtml)
        .replace(/\{\{CANONICAL_TAG\}\}/g, `<link rel="canonical" href="${districtUrl}" />`)
        .replace(/\{\{OG_TAGS\}\}/g, buildSocialTags(title, metaDesc, districtUrl));

      html = injectJsonLd(html, [
        { "@type": "CollectionPage", "name": h1, "description": metaDesc, "url": districtUrl },
        buildBreadcrumbSchema([
          { name: "Home", url: "https://www.servekerala.in/" },
          { name: district, url: districtUrl }
        ])
      ]);
        
      fs.writeFileSync(targetFile, html, 'utf8');
      console.log(`Generated District Hub: /${districtId}/`);
      generatedUrls.push(`https://www.servekerala.in/${districtId}/`);
    }
  }
  
  console.log(`\nSuccessfully generated ${generatedUrls.length} deep town-level pages.`);
}

Promise.all([fetchConfig(), fetchApprovedListings()]).then(([remoteConfig, approvedListings]) => {
  if (remoteConfig) {
    console.log('Using Remote Service Configuration from Firebase!');
    districtsWithTowns = { ...districtsWithTowns, ...remoteConfig };
  }
  console.log(`Fetched ${approvedListings.length} approved listings for static SEO hydration.`);
  generatePages(approvedListings).catch(console.error);
});
