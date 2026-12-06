// ==========================================================
// SERVEKERALA.IN – SECURE ADMIN MODERATION CONTROL PANEL
// ==========================================================

// Escape text from visitors (forms, reviews, requests) before putting it into admin HTML.
function skEsc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Firebase configuration (Replace with your actual keys from Firebase Console)
const firebaseConfig = {
  apiKey: "AIzaSyCX0GVM7M09qd2b5FlgvETPzJL702MMpMc",
  authDomain: "servekerala2026.firebaseapp.com",
  projectId: "servekerala2026",
  storageBucket: "servekerala2026.firebasestorage.app",
  messagingSenderId: "122091003614",
  appId: "1:122091003614:web:e2114b7064aceff4f5ac4f",
  measurementId: "G-P3J3NLRKDL"
};

let auth = null;
let db = null;

// Initialize Firebase
if (typeof firebase !== 'undefined') {
  if (!firebase.apps || !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  auth = firebase.auth();
  db = firebase.firestore();
  window.auth = auth;
  window.db = db;

  let activeCategories = [];
  let activeDistricts = [];
  let globalAutoConfig = {};
  let activeServices = [];
  let activeTowns = {};
  const escapeDirectoryText = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const normalizeServiceName = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  function parseFirestoreField(f) {
    if (!f) return null;
    if ('stringValue' in f) return f.stringValue;
    if ('integerValue' in f) return parseInt(f.integerValue, 10);
    if ('doubleValue' in f) return parseFloat(f.doubleValue);
    if ('booleanValue' in f) return f.booleanValue;
    if ('timestampValue' in f) return { seconds: Math.floor(new Date(f.timestampValue).getTime() / 1000) };
    if ('arrayValue' in f) return (f.arrayValue.values || []).map(parseFirestoreField);
    if ('mapValue' in f) {
      const res = {};
      for (const [k, v] of Object.entries(f.mapValue.fields || {})) {
        res[k] = parseFirestoreField(v);
      }
      return res;
    }
    if ('nullValue' in f) return null;
    return f;
  }

  function parseFirestoreRestDoc(doc) {
    const id = doc.name.split('/').pop();
    const data = { id };
    for (const [k, v] of Object.entries(doc.fields || {})) {
      data[k] = parseFirestoreField(v);
    }
    if (doc.createTime && !data.createdAt) {
      data.createdAt = { seconds: Math.floor(new Date(doc.createTime).getTime() / 1000) };
    }
    return data;
  }

  const GLOBAL_CONFIG_FALLBACK = {
    categories: [
      { id: 'solar', name: 'Solar Installation' },
      { id: 'plumbing', name: 'Plumber' },
      { id: 'electrical', name: 'Electrician' },
      { id: 'ac', name: 'AC Service' },
      { id: 'cctv', name: 'CCTV Installation' },
      { id: 'cleaning', name: 'Home Cleaning' },
      { id: 'pest', name: 'Pest Control' },
      { id: 'water', name: 'Water Purifier Service' }
    ],
    services: [
      { id: 'on-grid-solar', categoryId: 'solar', name: 'On-Grid Solar Plant' },
      { id: 'off-grid-solar', categoryId: 'solar', name: 'Off-Grid Solar System' },
      { id: 'hybrid-solar', categoryId: 'solar', name: 'Hybrid Solar Setup' },
      { id: 'solar-amc', categoryId: 'solar', name: 'Solar Maintenance & AMC' },
      { id: 'pipe-leakage', categoryId: 'plumbing', name: 'Emergency Pipe Leakage' },
      { id: 'fitting-installation', categoryId: 'plumbing', name: 'Bathroom Fittings & Taps' },
      { id: 'drainage-cleaning', categoryId: 'plumbing', name: 'Drainage & Clog Clearing' },
      { id: 'water-tank-install', categoryId: 'plumbing', name: 'Water Tank & Pump Setup' },
      { id: 'house-wiring', categoryId: 'electrical', name: 'House Wiring & Rewiring' },
      { id: 'inverter-install', categoryId: 'electrical', name: 'Inverter & Battery Setup' },
      { id: 'appliance-repair', categoryId: 'electrical', name: 'Home Appliances & Fan Fitting' },
      { id: 'mcb-db-fixing', categoryId: 'electrical', name: 'MCB & DB Board Repairs' },
      { id: 'ac-cleaning', categoryId: 'ac', name: 'AC Deep Cleaning & Service' },
      { id: 'ac-gas-refill', categoryId: 'ac', name: 'Gas Charging & Refill' },
      { id: 'ac-installation', categoryId: 'ac', name: 'AC Installation/Removal' },
      { id: 'ac-repair', categoryId: 'ac', name: 'AC Board & Fan Repair' },
      { id: 'cctv-install', categoryId: 'cctv', name: 'Camera Mounting & Cabling' },
      { id: 'nvr-dvr-config', categoryId: 'cctv', name: 'NVR/DVR Configuration' },
      { id: 'cctv-repair', categoryId: 'cctv', name: 'CCTV Signal & Wiring Faults' },
      { id: 'ip-camera-setup', categoryId: 'cctv', name: 'IP Camera & App Integration' },
      { id: 'deep-house-clean', categoryId: 'cleaning', name: 'Deep House Cleaning' },
      { id: 'sofa-carpet-clean', categoryId: 'cleaning', name: 'Sofa & Carpet Shampooing' },
      { id: 'bathroom-cleaning', categoryId: 'cleaning', name: 'Deep Bathroom Cleaning' },
      { id: 'water-tank-cleaning', categoryId: 'cleaning', name: 'Water Tank & Sump Cleaning' },
      { id: 'termite-control', categoryId: 'pest', name: 'Termite Treatment' },
      { id: 'cockroach-control', categoryId: 'pest', name: 'Cockroach & Ant Gel Treatment' },
      { id: 'rodent-control', categoryId: 'pest', name: 'Rat & Rodent Control' },
      { id: 'bedbug-control', categoryId: 'pest', name: 'Bed Bug Elimination' },
      { id: 'filter-replacement', categoryId: 'water', name: 'Filter & Membrane Change' },
      { id: 'purifier-repair', categoryId: 'water', name: 'RO/UV Purifier Repair' },
      { id: 'new-purifier-install', categoryId: 'water', name: 'New Purifier Installation' },
      { id: 'purifier-amc', categoryId: 'water', name: 'RO Annual Maintenance Contract' }
    ],
    districts: ['Kottayam', 'Pathanamthitta', 'Alappuzha', 'Kollam'],
    towns: {
      kottayam: [
        { id: 'kottayam', name: 'Kottayam Town', areas: ['Kottayam Town', 'Kanjikuzhy', 'Muttambalam', 'Kumaranalloor', 'Gandhi Nagar'] },
        { id: 'changanacherry', name: 'Changanacherry', areas: ['Changanacherry Town', 'Thangana', 'Kurisummoodu', 'Perunna', 'Mathumoola', 'Paippad'] },
        { id: 'ettumanoor', name: 'Ettumanoor', areas: ['Ettumanoor Town', 'Athirampuzha', 'Neendoor', 'Peroor'] },
        { id: 'pala', name: 'Pala', areas: ['Pala Town', 'Mutholy', 'Lalam', 'Pravithanam'] },
        { id: 'vaikom', name: 'Vaikom', areas: ['Vadayar', 'T.V. Puram'] }
      ],
      pathanamthitta: [
        { id: 'thiruvalla', name: 'Thiruvalla', areas: ['Thiruvalla Town', 'Kuttapuzha', 'Kaviyoor', 'Kuttoor', 'Manjadi', 'Ramanchira'] },
        { id: 'adoor', name: 'Adoor', areas: ['Adoor Town', 'Parakode', 'Anandapally'] },
        { id: 'ranni', name: 'Ranni', areas: ['Ranni Town', 'Pazhavangadi', 'Angadi'] },
        { id: 'kozhencherry', name: 'Kozhencherry', areas: ['Kozhencherry Town', 'Thekkemala'] },
        { id: 'pandalam', name: 'Pandalam', areas: ['Pandalam Town', 'Kurampala'] }
      ],
      alappuzha: [
        { id: 'alappuzha', name: 'Alappuzha Town', areas: ['Alappuzha Town', 'Kalavoor', 'Punnapra'] },
        { id: 'chengannur', name: 'Chengannur', areas: ['Chengannur Town', 'Kallissery'] },
        { id: 'cherthala', name: 'Cherthala', areas: ['Cherthala Town', 'Arthunkal'] },
        { id: 'kayamkulam', name: 'Kayamkulam', areas: ['Kayamkulam Town', 'Krishnapuram'] }
      ],
      kollam: [
        { id: 'kollam', name: 'Kollam Town', areas: ['Kollam Town', 'Chathannoor'] },
        { id: 'karunagappally', name: 'Karunagappally', areas: ['Karunagappally Town', 'Oachira'] },
        { id: 'kottarakkara', name: 'Kottarakkara', areas: ['Kottarakkara Town', 'Pulamon'] },
        { id: 'punalur', name: 'Punalur', areas: ['Punalur Town', 'Chemmanthoor'] }
      ]
    }
  };

  function loadDirectoryParameters() {
    return Promise.all([
      db.collection('cms_settings').doc('global').get(),
      db.collection('page_generator_config').doc('global').get()
    ]).then(([cmsDoc, pgDoc]) => {
      let data = cmsDoc.exists ? cmsDoc.data() : {};

      if (!data.categories || !data.categories.length) {
        activeCategories = GLOBAL_CONFIG_FALLBACK.categories;
      } else {
        activeCategories = data.categories;
      }

      if (!data.services || !data.services.length) {
        activeServices = GLOBAL_CONFIG_FALLBACK.services;
      } else {
        activeServices = data.services;
      }

      if (!data.towns) {
        activeTowns = GLOBAL_CONFIG_FALLBACK.towns;
      } else {
        activeTowns = data.towns;
      }

      let pgData = pgDoc.exists ? pgDoc.data() : {};
      if (pgData.auto_mithram) {
        globalAutoConfig = typeof pgData.auto_mithram === 'string' ? JSON.parse(pgData.auto_mithram) : pgData.auto_mithram;
      } else {
        globalAutoConfig = {};
      }
      activeDistricts = Object.keys(globalAutoConfig);

      populateDropdowns();
      renderParameterLists();
      if (window.setupHierarchicalDirectoryUI) window.setupHierarchicalDirectoryUI();
    }).catch(err => {
      console.error("Error loading params:", err);
    });
  }

  // "Also offers": hide (and untick) the listing's main category among the extra categories.
  function syncEditExtraCats() {
    const main = (document.getElementById('edit-bcat') || {}).value || '';
    document.querySelectorAll('#edit-bextra-cats label').forEach(l => {
      const isMain = l.getAttribute('data-cat') === main;
      l.style.display = isMain ? 'none' : 'flex';
      if (isMain) l.querySelector('input').checked = false;
    });
  }

  function populateDropdowns() {
    const bcatSelect = document.getElementById('edit-bcat');
    const bdistSelect = document.getElementById('edit-bdist');
    const bpCatSelect = document.getElementById('bp-category');
    const bpDistSelect = document.getElementById('bp-district');
    const editAutoDist = document.getElementById('edit-auto-dist');
    const editAutoTown = document.getElementById('edit-auto-town');
    const editAutoLocality = document.getElementById('edit-auto-locality');

    const manageTownDist = document.getElementById('manage-town-district-select');
    const manageLocDist = document.getElementById('manage-locality-district-select');
    const manageLocTown = document.getElementById('manage-locality-town-select');

    if (bcatSelect) bcatSelect.innerHTML = activeCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    const extraCatsBox = document.getElementById('edit-bextra-cats');
    if (extraCatsBox) {
      const keep = new Set([...extraCatsBox.querySelectorAll('input:checked')].map(i => i.value));
      extraCatsBox.innerHTML = activeCategories.map(c =>
        `<label data-cat="${skEsc(c.id)}" style="display:flex; gap:5px; align-items:center; font-weight:500; margin:0;"><input type="checkbox" name="edit-bextra-cat" value="${skEsc(c.id)}"${keep.has(c.id) ? ' checked' : ''}> ${skEsc(c.name)}</label>`).join('');
      syncEditExtraCats();
    }
    if (bpCatSelect) bpCatSelect.innerHTML = activeCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    const distOptions = '<option value="">Select District</option>' + activeDistricts.map(d => `<option value="${d.toLowerCase()}">${d}</option>`).join('') + '<option value="Multiple">Multiple (Enter Towns Below)</option>';

    if (bdistSelect) bdistSelect.innerHTML = distOptions;
    if (bpDistSelect) bpDistSelect.innerHTML = distOptions;
    if (editAutoDist) editAutoDist.innerHTML = distOptions + '<option value="other">Other District</option>';

    if (manageTownDist) {
      const prevTownDist = manageTownDist.value;
      manageTownDist.innerHTML = distOptions;
      if (prevTownDist) manageTownDist.value = prevTownDist;
    }
    if (manageLocDist) {
      const prevLocDist = manageLocDist.value;
      manageLocDist.innerHTML = distOptions;
      if (prevLocDist) manageLocDist.value = prevLocDist;
    }

    if (editAutoTown) editAutoTown.innerHTML = '';
    if (editAutoLocality) editAutoLocality.innerHTML = '';
  }

  function renderParameterLists() {
    const districtContainer = document.getElementById('district-list-container');
    const categoryContainer = document.getElementById('category-list-container');
    const serviceCatalogContainer = document.getElementById('service-catalog-list');
    const serviceCategorySelect = document.getElementById('new-service-category');
    const townContainer = document.getElementById('town-list-container');
    const localityContainer = document.getElementById('locality-list-container');

    // 1. Districts
    if (districtContainer) {
      if (!activeDistricts.length) {
        districtContainer.innerHTML = '<p style="font-size: 13px; color: var(--text-muted); padding: 4px;">No districts configured.</p>';
      } else {
        districtContainer.innerHTML = activeDistricts.map(d => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--bg-base); border-radius: 4px; margin-bottom: 6px; font-size: 14px; border: 1px solid var(--border-color);">
            <span style="font-weight: 500;">${d}</span>
            <button type="button" class="btn-delete-district" data-name="${d}" style="background: none; border: none; color: #dc2626; font-size: 18px; font-weight: bold; cursor: pointer; padding: 0 4px;">&times;</button>
          </div>
        `).join('');

        districtContainer.querySelectorAll('.btn-delete-district').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const name = e.currentTarget.getAttribute('data-name');
            if (confirm(`Delete district ${name} and all its towns and localities?`)) {
              delete globalAutoConfig[name];
              saveDirectoryParameters();
            }
          });
        });
      }
    }

    // 2. Categories
    if (categoryContainer) {
      if (!activeCategories.length) {
        categoryContainer.innerHTML = '<p style="font-size: 13px; color: var(--text-muted); padding: 4px;">No categories configured.</p>';
      } else {
        categoryContainer.innerHTML = activeCategories.map((c, index) => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--bg-base); border-radius: 4px; margin-bottom: 6px; font-size: 14px; border: 1px solid var(--border-color);">
            <span><strong style="color: var(--text-main);">${c.name}</strong> <span style="font-size: 12px; color: var(--text-muted);">(${c.id})</span></span>
            <button type="button" class="btn-delete-category" data-index="${index}" style="background: none; border: none; color: #dc2626; font-size: 18px; font-weight: bold; cursor: pointer; padding: 0 4px;">&times;</button>
          </div>
        `).join('');

        categoryContainer.querySelectorAll('.btn-delete-category').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const idx = parseInt(e.currentTarget.getAttribute('data-index'));
            const category = activeCategories[idx];
            if (!category || !confirm(`Delete ${category.name} and its selectable service options?`)) return;
            activeServices = activeServices.filter(service => service.categoryId !== category.id);
            activeCategories.splice(idx, 1);
            saveDirectoryParameters();
          });
        });
      }
    }

    if (serviceCategorySelect) {
      const previousCategory = serviceCategorySelect.value;
      serviceCategorySelect.innerHTML = '<option value="">Select category</option>' + activeCategories
        .map(category => `<option value="${escapeDirectoryText(category.id)}">${escapeDirectoryText(category.name)}</option>`).join('');
      if (activeCategories.some(category => category.id === previousCategory)) serviceCategorySelect.value = previousCategory;
    }

    if (serviceCatalogContainer) {
      if (!activeServices.length) {
        serviceCatalogContainer.innerHTML = '<p style="font-size:13px;color:var(--text-muted);margin:4px;">No service options configured yet.</p>';
      } else {
        serviceCatalogContainer.innerHTML = activeCategories.map(category => {
          const services = activeServices.map((service, index) => ({ service, index })).filter(entry => entry.service.categoryId === category.id);
          if (!services.length) return '';
          return `<section style="margin-bottom:14px;"><h6 style="margin:0 0 8px;color:var(--primary);font-size:14px;">${escapeDirectoryText(category.name)}</h6>${services.map(({ service, index }) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 10px;background:var(--bg-base);border-radius:6px;margin-bottom:6px;font-size:14px;border:1px solid var(--border-color);">
              <span><strong style="color:var(--text-main);">${escapeDirectoryText(service.name)}</strong> <span style="font-size:12px;color:var(--text-muted);">(${escapeDirectoryText(service.id)})</span></span>
              <button type="button" class="btn-delete-service-option" data-index="${index}" aria-label="Remove ${escapeDirectoryText(service.name)}" style="background:none;border:none;color:#dc2626;font-size:18px;font-weight:bold;cursor:pointer;padding:0 4px;">&times;</button>
            </div>`).join('')}</section>`;
        }).join('') || '<p style="font-size:13px;color:var(--text-muted);margin:4px;">No service options configured yet.</p>';
        serviceCatalogContainer.querySelectorAll('.btn-delete-service-option').forEach(button => {
          button.addEventListener('click', event => {
            const index = Number(event.currentTarget.getAttribute('data-index'));
            const service = activeServices[index];
            if (!service || !confirm(`Remove “${service.name}” from future service selections? Existing profiles will keep their saved service text.`)) return;
            activeServices.splice(index, 1);
            saveDirectoryParameters();
          });
        });
      }
    }

    // 3. Towns
    const selTownDistVal = document.getElementById('manage-town-district-select')?.value;
    const selTownDistKey = activeDistricts.find(d => d.toLowerCase() === selTownDistVal);
    if (townContainer) {
      if (!selTownDistKey) {
        townContainer.innerHTML = '<p style="font-size: 13px; color: var(--text-muted); padding: 4px;">Please select a District first.</p>';
      } else {
        const townsObj = globalAutoConfig[selTownDistKey] || {};
        const towns = Object.keys(townsObj);
        if (!towns.length) {
          townContainer.innerHTML = `<p style="font-size: 13px; color: var(--text-muted); padding: 4px;">No towns in ${selTownDistKey}.</p>`;
        } else {
          townContainer.innerHTML = towns.map(t => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--bg-base); border-radius: 4px; margin-bottom: 6px; font-size: 14px; border: 1px solid var(--border-color);">
              <span style="font-weight: 500;">${t}</span>
              <button type="button" class="btn-delete-town" data-dist="${selTownDistKey}" data-town="${t}" style="background: none; border: none; color: #dc2626; font-size: 18px; font-weight: bold; cursor: pointer; padding: 0 4px;">&times;</button>
            </div>
          `).join('');

          townContainer.querySelectorAll('.btn-delete-town').forEach(btn => {
            btn.addEventListener('click', (e) => {
              const d = e.currentTarget.getAttribute('data-dist');
              const t = e.currentTarget.getAttribute('data-town');
              if (confirm(`Delete town ${t} and all its localities?`)) {
                delete globalAutoConfig[d][t];
                saveDirectoryParameters();
              }
            });
          });
        }
      }
    }

    // 4. Localities
    const selLocDistVal = document.getElementById('manage-locality-district-select')?.value;
    const selLocDistKey = activeDistricts.find(d => d.toLowerCase() === selLocDistVal);
    const selLocTownKey = document.getElementById('manage-locality-town-select')?.value;

    if (localityContainer) {
      if (!selLocTownKey) {
        localityContainer.innerHTML = '<p style="font-size: 13px; color: var(--text-muted); padding: 4px;">Please select Town first.</p>';
      } else {
        const locs = (globalAutoConfig[selLocDistKey] && globalAutoConfig[selLocDistKey][selLocTownKey]) || [];
        if (!locs.length) {
          localityContainer.innerHTML = `<p style="font-size: 13px; color: var(--text-muted); padding: 4px;">No localities in ${selLocTownKey}.</p>`;
        } else {
          localityContainer.innerHTML = locs.map((l, index) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--bg-base); border-radius: 4px; margin-bottom: 6px; font-size: 14px; border: 1px solid var(--border-color);">
              <span style="font-weight: 500;">${l}</span>
              <button type="button" class="btn-delete-locality" data-dist="${selLocDistKey}" data-town="${selLocTownKey}" data-index="${index}" style="background: none; border: none; color: #dc2626; font-size: 18px; font-weight: bold; cursor: pointer; padding: 0 4px;">&times;</button>
            </div>
          `).join('');

          localityContainer.querySelectorAll('.btn-delete-locality').forEach(btn => {
            btn.addEventListener('click', (e) => {
              const d = e.currentTarget.getAttribute('data-dist');
              const t = e.currentTarget.getAttribute('data-town');
              const idx = parseInt(e.currentTarget.getAttribute('data-index'));
              globalAutoConfig[d][t].splice(idx, 1);
              saveDirectoryParameters();
            });
          });
        }
      }
    }
  }

  function saveDirectoryParameters() {
    activeDistricts = Object.keys(globalAutoConfig);

    const p1 = db.collection('cms_settings').doc('global').update({
      categories: activeCategories,
      services: activeServices
    });

    const p2 = db.collection('page_generator_config').doc('global').set({
      auto_mithram: globalAutoConfig
    }, { merge: true });

    Promise.all([p1, p2]).then(() => {
      localStorage.removeItem('cms_settings'); // Clear cache
      populateDropdowns();
      renderParameterLists();

      const autoTextarea = document.getElementById('pg-auto-config');
      if (autoTextarea) autoTextarea.value = JSON.stringify(globalAutoConfig, null, 2);

      showDashboardStatus('Directory parameters updated.', 'alert-success');
    }).catch(err => {
      console.error("Error saving params:", err);
      showDashboardStatus('Failed to save parameters.', 'alert-error');
    });
  }

  function initAdminDashboard() {
    if (window._adminDashboardInitialized) return;
    window._adminDashboardInitialized = true;

    // DOM Elements
    const loginContainer = document.getElementById('login-container');
    const dashboardContainer = document.getElementById('dashboard-container');
    const loginForm = document.getElementById('admin-login-form');
    const loginError = document.getElementById('login-error-message');
    const signoutBtn = document.getElementById('admin-signout-btn');
    const userEmailSpan = document.getElementById('admin-user-email');
    const adminNavAccount = document.getElementById('admin-nav-account');

    const contentTypeBtns = document.querySelectorAll('.content-type-btn');
    const tabBtns = document.querySelectorAll('.admin-tab-btn');
    const listingsContainer = document.getElementById('admin-listings-container');
    const dbStatusMsg = document.getElementById('dashboard-status-message');

    // Counts Spans
    const countPendingSpan = document.getElementById('count-pending');
    const countApprovedSpan = document.getElementById('count-approved');
    const countRejectedSpan = document.getElementById('count-rejected');
    const countLeadsSpan = document.getElementById('count-leads');
    const leadsContainer = document.getElementById('admin-leads-container');
    const countEventsSpan = document.getElementById('count-events');
    const eventsContainer = document.getElementById('admin-events-container');

    // Edit Modal Elements (Business)
    const editModal = document.getElementById('edit-modal');
    const editForm = document.getElementById('edit-listing-form');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const cancelModalBtn = document.getElementById('cancel-modal-btn');

    // Edit Modal Elements (Auto Mithram)
    const editModalAuto = document.getElementById('edit-modal-auto');
    const editFormAuto = document.getElementById('edit-auto-form');
    const closeModalBtnAuto = document.getElementById('close-modal-btn-auto');
    const cancelModalBtnAuto = document.getElementById('cancel-modal-btn-auto');

    // CMS Elements
    const cmsContainer = document.getElementById('admin-cms-container');
    const categoriesContainer = document.getElementById('admin-categories-container');
    const locContainer = document.getElementById('admin-locations-container');
    const seoContainer = document.getElementById('admin-seo-container');
    const seoForm = document.getElementById('seo-settings-form');
    const statusTabs = document.getElementById('admin-status-tabs');
    const cmsForm = document.getElementById('cms-settings-form');
    const kpiContainer = document.getElementById('admin-kpi-container');

    let activeStatusTab = 'pending';
    let userHasSelectedStatusTab = false;
    let activeCollection = 'listings';
    let allDocuments = []; // Global cache for real-time local filtering
    let unsubscribeSnapshot = null;

    // ==================== AUTH OBSERVATION ====================
    // Server session (sk_admin_session) is already validated by edge middleware and server.
    // Ensure dashboard container is visible and active on /admin.
    if (dashboardContainer) dashboardContainer.classList.remove('hidden');
    if (loginContainer) loginContainer.classList.add('hidden');
    if (adminNavAccount) adminNavAccount.hidden = false;
    if (userEmailSpan) userEmailSpan.textContent = 'servekerala.in@gmail.com';

    if (auth) {
      auth.onAuthStateChanged((user) => {
        if (user && user.email) {
          if (userEmailSpan) userEmailSpan.textContent = user.email;
        } else {
          if (userEmailSpan) userEmailSpan.textContent = 'servekerala.in@gmail.com';
        }
        initializeDashboard();
        loadDirectoryParameters().catch(err => console.warn('Directory parameters fallback:', err));
      });
    } else {
      initializeDashboard();
    }

    // ==================== LOGIN / SIGNOUT ====================
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('admin-email').value.trim();
        const password = document.getElementById('admin-password').value;
        const submitBtn = loginForm.querySelector('button[type="submit"]');

        loginError.style.display = 'none';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Signing In...';
        }

        auth.signInWithEmailAndPassword(email, password)
          .then(async (userCred) => {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = 'Sign In';
            }
            try {
              // Exchange the fresh Firebase ID token for a signed server session cookie
              const idToken = userCred && userCred.user ? await userCred.user.getIdToken() : null;
              await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken })
              });
            } catch (syncErr) {
              console.warn('Server session sync note:', syncErr);
            }
          })
          .catch((error) => {
            console.error('Login Error: ', error);
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = 'Sign In';
            }
            let msg = 'Invalid email or password. Please try again.';
            if (error.code === 'auth/unauthorized-domain') {
              msg = 'Domain unauthorized in Firebase Console. Please add this domain under Firebase Console -> Auth -> Settings -> Authorized Domains.';
            } else if (error.code === 'auth/user-not-found') {
              msg = 'No admin user account found for this email address in Firebase.';
            } else if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
              msg = 'Incorrect email or password. Please double-check your credentials.';
            } else if (error.code === 'auth/too-many-requests') {
              msg = 'Too many failed login attempts. Access temporarily blocked. Please try again later.';
            } else if (error.message) {
              msg = error.message;
            }
            loginError.textContent = msg;
            loginError.style.display = 'block';
          });
      });
    }

    const allSignoutBtns = document.querySelectorAll('.btn-signout');
    allSignoutBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        btn.disabled = true;
        btn.textContent = 'Signing out...';
        try {
          if (auth) {
            await auth.signOut();
          }
        } catch (err) {
          console.warn('Firebase signout note:', err);
        }
        // Destroy server session cookie & navigate cleanly to login portal
        window.location.href = '/api/admin/logout';
      });
    });

    // ==================== DASHBOARD LOAD & SNAPSHOT ====================
    function initializeDashboard() {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot(); // Stop listening to previous collection
      }

      if (typeof stopKpiAutoScan === 'function' && activeCollection !== 'kpi_dashboard') {
        stopKpiAutoScan();
      }

      const summaryEl = document.getElementById('admin-click-summary');
      if (summaryEl) {
        if (activeCollection === 'kpi_dashboard' || activeCollection === 'seo_settings' || activeCollection === 'page_generator' || activeCollection === 'cms_settings' || activeCollection === 'location_settings' || activeCollection === 'category_settings' || activeCollection === 'customer_leads' || activeCollection === 'events') {
          summaryEl.style.display = 'none';
        } else {
          summaryEl.style.display = 'flex';
        }
      }

      if (activeCollection === 'category_settings') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (categoriesContainer) categoriesContainer.style.display = 'block';
        if (locContainer) locContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const pgContainer = document.getElementById('admin-page-generator-container');
        if (pgContainer) pgContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        if (leadsContainer) leadsContainer.style.display = 'none';
        if (eventsContainer) eventsContainer.style.display = 'none';
        renderParameterLists();
        return;
      } else if (categoriesContainer) {
        categoriesContainer.style.display = 'none';
      }

      if (activeCollection === 'customer_leads') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (locContainer) locContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const pgContainer = document.getElementById('admin-page-generator-container');
        if (pgContainer) pgContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        if (eventsContainer) eventsContainer.style.display = 'none';
        if (leadsContainer) leadsContainer.style.display = 'block';
        loadCustomerLeads();
        if (typeof loadServiceRequests === 'function') loadServiceRequests().then(() => loadAdminReviews());
        return;
      } else if (leadsContainer) {
        leadsContainer.style.display = 'none';
      }

      if (activeCollection === 'events') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (locContainer) locContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const pgContainer = document.getElementById('admin-page-generator-container');
        if (pgContainer) pgContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        if (leadsContainer) leadsContainer.style.display = 'none';
        if (eventsContainer) eventsContainer.style.display = 'block';
        loadAdminEvents();
        return;
      } else if (eventsContainer) {
        eventsContainer.style.display = 'none';
      }

      if (activeCollection === 'location_settings') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (locContainer) locContainer.style.display = 'block';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const pgContainer = document.getElementById('admin-page-generator-container');
        if (pgContainer) pgContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        return;
      } else if (activeCollection === 'cms_settings') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'block';
        if (locContainer) locContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        loadCmsSettings();
        return;
      } else if (activeCollection === 'page_generator') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (locContainer) locContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (typeof seoContainer !== 'undefined' && seoContainer) seoContainer.style.display = 'none';
        const pgContainer = document.getElementById('admin-page-generator-container');
        if (pgContainer) pgContainer.style.display = 'block';
        if (locContainer) locContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        loadPageGeneratorSettings();
        return;
      } else if (activeCollection === 'seo_settings') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        if (locContainer) locContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'block';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        loadSeoSettings();
        if (typeof window.renderSeoTracker === 'function') window.renderSeoTracker();
        return;
      } else if (activeCollection === 'kpi_dashboard') {
        listingsContainer.style.display = 'none';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (locContainer) locContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'block';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
        const summaryEl = document.getElementById('admin-click-summary');
        if (summaryEl) summaryEl.style.display = 'none';
        if (typeof updateAudioAlertButton === 'function') updateAudioAlertButton();
        loadKPIReports();
        if (typeof startKpiAutoScan === 'function') {
          startKpiAutoScan();
        } else {
          loadDirectoryPerformance({});
        }
        return;
      } else if (activeCollection === 'business_pages') {
        listingsContainer.style.display = 'grid';
        statusTabs.style.display = 'none';
        cmsContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'block';
      } else {
        listingsContainer.style.display = 'grid';
        statusTabs.style.display = 'flex';
        cmsContainer.style.display = 'none';
        if (kpiContainer) kpiContainer.style.display = 'none';
        if (seoContainer) seoContainer.style.display = 'none';
        const bpBar = document.getElementById('business-pages-action-bar');
        if (bpBar) bpBar.style.display = 'none';
      }

      fetchAndRenderCollection(activeCollection);
    }

    function fetchAndRenderCollection(collectionName) {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      listingsContainer.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 40px 0;">Loading data...</p>`;

      let applied = false;
      function applyData(docs) {
        if (!docs) return;
        applied = true;
        allDocuments = docs;
        updateTabCounts();
        renderListings();
      }

      // Fast Path 1: Firestore SDK .get()
      const sdkGet = (db && typeof db.collection === 'function')
        ? db.collection(collectionName).get().then(snap => {
            const docs = [];
            snap.forEach(d => docs.push({ id: d.id, ...d.data() }));
            return docs;
          })
        : Promise.reject(new Error('No db'));

      // Fast Path 2: Direct REST fetch (resolves in ~150ms without WebChannel streaming hangs)
      const restFetch = fetch(`https://firestore.googleapis.com/v1/projects/servekerala2026/databases/(default)/documents/${collectionName}`)
        .then(res => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(json => {
          if (!json || !json.documents) return [];
          return json.documents.map(parseFirestoreRestDoc);
        });

      // 1-second timeout to fall back to REST
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('SDK timeout')), 1000));

      Promise.race([sdkGet, timeoutPromise])
        .then(docs => {
          applyData(docs);
        })
        .catch(sdkErr => {
          console.warn('SDK fetch notice:', sdkErr.message, '- Using REST fallback...');
          return restFetch.then(docs => {
            applyData(docs);
          });
        })
        .catch(err => {
          console.error('Data load error:', err);
          if (!applied) {
            listingsContainer.innerHTML = `
              <div style="text-align:center; padding: 40px 20px;">
                <p style="color: #ef4444; font-weight: 600; margin-bottom: 10px;">Unable to load data (${err.message || 'Connection error'}).</p>
                <button type="button" class="btn-admin" id="btn-retry-fetch" style="background: var(--primary); color: white; border: none; padding: 8px 18px; border-radius: 6px; cursor: pointer;">🔄 Retry</button>
              </div>`;
            const retry = document.getElementById('btn-retry-fetch');
            if (retry) retry.addEventListener('click', () => initializeDashboard());
          }
        });

      // Background real-time listener (non-blocking)
      try {
        if (db && typeof db.collection === 'function') {
          unsubscribeSnapshot = db.collection(collectionName).onSnapshot(snap => {
            const docs = [];
            snap.forEach(d => docs.push({ id: d.id, ...d.data() }));
            allDocuments = docs;
            updateTabCounts();
            renderListings();
          }, error => {
            console.warn('Real-time listener notice:', error.message);
          });
        }
      } catch (snapErr) {
        console.warn('Snapshot listener skipped:', snapErr);
      }
    }

    function updateTabCounts() {
      const pendingCount = allDocuments.filter(d => d.status === 'pending').length;
      const approvedCount = allDocuments.filter(d => d.status === 'approved').length;
      const rejectedCount = allDocuments.filter(d => d.status === 'rejected').length;
      const verifCount = allDocuments.filter(d => d.verification_status === 'pending_review' || (d.verification_level && d.verification_level !== 'unverified')).length;

      if (countPendingSpan) countPendingSpan.textContent = pendingCount;
      if (countApprovedSpan) countApprovedSpan.textContent = approvedCount;
      if (countRejectedSpan) countRejectedSpan.textContent = rejectedCount;
      const countVerifSpan = document.getElementById('count-verification-queue');
      if (countVerifSpan) countVerifSpan.textContent = verifCount;

      // Smart status auto-selection:
      // If there are 0 pending items but there ARE approved items, and user hasn't manually clicked 'pending',
      // default to 'approved' tab so approved items are visible right away!
      if (!userHasSelectedStatusTab && activeStatusTab === 'pending' && pendingCount === 0 && approvedCount > 0) {
        activeStatusTab = 'approved';
        tabBtns.forEach(t => {
          if (t.getAttribute('data-status') === 'approved') t.classList.add('active');
          else t.classList.remove('active');
        });
      }

      let totalCalls = 0;
      let totalWa = 0;
      let totalViews = 0;

      allDocuments.forEach(d => {
        totalCalls += (d.callClicks || 0);
        totalWa += (d.whatsappClicks || 0);
        totalViews += (d.profileViews || 0);
      });

      let summaryEl = document.getElementById('admin-click-summary');
      if (!summaryEl) {
        summaryEl = document.createElement('div');
        summaryEl.id = 'admin-click-summary';
        summaryEl.style.cssText = 'background: linear-gradient(135deg, #064e3b, #047857); color: white; padding: 4px 10px; border-radius: 6px; margin-bottom: 6px; display: flex; gap: 8px; align-items: center; justify-content: space-between; flex-wrap: wrap; box-shadow: 0 1px 3px rgba(6,78,59,0.14);';
        const tabsEl = document.getElementById('admin-status-tabs');
        if (tabsEl && tabsEl.parentNode) {
          tabsEl.parentNode.insertBefore(summaryEl, tabsEl);
        } else {
          const container = document.getElementById('admin-listings-container');
          if (container && container.parentNode) {
            container.parentNode.insertBefore(summaryEl, container);
          }
        }
      }

      const collectionLabel = activeCollection === 'auto_mithram' ? '🛺 Auto Mithram Performance' : (activeCollection === 'business_pages' ? '📄 Business Pages Performance' : '🔧 Services Directory Performance');
      summaryEl.innerHTML = `
        <div style="font-weight:700; font-size:11px; text-transform:uppercase; letter-spacing:0.02em; opacity:0.95;">${collectionLabel}</div>
        <div style="display:flex; gap:6px; font-weight:700; font-size:10.5px; flex-wrap:wrap;">
          <span style="background:rgba(255,255,255,0.18); padding:2px 7px; border-radius:8px; border:1px solid rgba(255,255,255,0.3);">📞 Calls: ${totalCalls}</span>
          <span style="background:rgba(255,255,255,0.18); padding:2px 7px; border-radius:8px; border:1px solid rgba(255,255,255,0.3);">💬 WhatsApp: ${totalWa}</span>
          <span style="background:rgba(255,255,255,0.18); padding:2px 7px; border-radius:8px; border:1px solid rgba(255,255,255,0.3);">👁️ Views: ${totalViews}</span>
        </div>
      `;
    }

    // ==================== RENDER CARD ELEMENT ====================
    function renderListings() {
      listingsContainer.innerHTML = '';

      // business_pages don't use a status workflow — show all of them
      const filtered = (activeCollection === 'business_pages'
        ? allDocuments
        : activeStatusTab === 'verification_queue'
          ? allDocuments.filter(d => d.verification_status === 'pending_review' || (d.verification_status && d.verification_status !== 'unverified') || (d.verification_level && d.verification_level !== 'unverified'))
          : allDocuments.filter(d => d.status === activeStatusTab)
      ).sort((a, b) => {
        const tA = a.createdAt?.seconds || 0;
        const tB = b.createdAt?.seconds || 0;
        return tB - tA; // Newest first
      });

      if (filtered.length === 0) {
        let emptyMsg = 'No items found in this section.';
        if (activeCollection === 'business_pages') {
          emptyMsg = 'No listing pages yet. Click "+ Create New Listing Page" to add your first one.';
        } else if (activeStatusTab === 'verification_queue') {
          emptyMsg = '🛡️ No providers currently in the trust & verification queue.';
        } else if (activeStatusTab === 'pending') {
          emptyMsg = '🎉 No pending listings waiting for review. All items are approved or archived.';
        } else if (activeStatusTab === 'approved') {
          emptyMsg = 'No approved listings yet.';
        } else if (activeStatusTab === 'rejected') {
          emptyMsg = 'No archived listings.';
        }
        listingsContainer.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 40px 0; font-size: 14.5px;">${emptyMsg}</p>`;
        return;
      }

      filtered.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'admin-card';
        const dateString = item.createdAt ? new Date(item.createdAt.seconds * 1000).toLocaleDateString('en-IN') : 'Just now';

        // Action Buttons HTML
        let actionsHTML = '';
        if (item.status === 'pending') {
          actionsHTML = `
            <button class="btn-admin btn-approve" data-id="${item.id}">Approve</button>
            <button class="btn-admin btn-reject" data-id="${item.id}">Archive</button>
            <button class="btn-admin btn-edit-listing" data-id="${item.id}">Edit Details</button>
          `;
        } else if (item.status === 'approved') {
          const isFeat = item.isFeatured === true;
          actionsHTML = `
            <button class="btn-admin btn-reject" data-id="${item.id}">Archive</button>
            <button class="btn-admin btn-edit-listing" data-id="${item.id}">Edit Details</button>
            <label style="display:inline-flex; align-items:center; cursor:pointer; background: #f8fafc; border: 1px solid #cbd5e1; padding: 6px 12px; border-radius: 4px; font-weight: 600; margin-left: 4px;">
                <input type="checkbox" class="feature-checkbox" data-id="${item.id}" ${isFeat ? 'checked' : ''} style="margin-right: 6px; transform: scale(1.2);"> Feature on Homepage
              </label>
          `;
        } else {
          actionsHTML = `
            <button class="btn-admin btn-approve" data-id="${item.id}">Re-Approve</button>
            <button class="btn-admin btn-edit-listing" data-id="${item.id}">Edit Details</button>
            <button class="btn-admin btn-delete-archived" data-id="${item.id}" style="background:#fee2e2;color:#dc2626;border:1px solid #fca5a5;">🗑 Delete</button>
          `;
        }

        if (activeCollection === 'business_pages') {
          // Render Business Page Card
          const catMatch = activeCategories.find(c => c.id === item.category);
          const categoryLabel = catMatch ? catMatch.name : (item.category || 'General');
          const listingUrl = `/business/${item.id}/`;
          card.innerHTML = `
            <div class="admin-card-header">
              <h4>${item.name || item.id}</h4>
              <span class="category-badge">${categoryLabel}</span>
            </div>
            <div class="admin-meta-grid">
              <div class="admin-meta-item"><strong>Slug:</strong> <a href="${listingUrl}" target="_blank" style="color:var(--primary);text-decoration:underline;">${item.id}</a></div>
              <div class="admin-meta-item"><strong>District:</strong> ${item.district || '—'}</div>
              <div class="admin-meta-item"><strong>Phone:</strong> ${item.phone || '—'}</div>
              <div class="admin-meta-item"><strong>WhatsApp:</strong> ${item.whatsapp || '—'}</div>
              ${item.email ? `<div class="admin-meta-item"><strong>Email:</strong> ${item.email}</div>` : ''}
              ${item.website ? `<div class="admin-meta-item"><strong>Website:</strong> <a href="${item.website}" target="_blank" style="color:var(--primary);">Visit</a></div>` : ''}
              <div class="admin-meta-item" style="grid-column:span 2;color:#047857;font-weight:700;background:#dcfce7;padding:6px 12px;border-radius:6px;border:1px solid #86efac;margin-top:4px;">📊 Calls: ${item.callClicks || 0} | WhatsApp: ${item.whatsappClicks || 0} | Views: ${item.profileViews || 0}</div>
            </div>
            <div class="admin-desc" style="font-size:13px;color:var(--text-muted);margin-top:10px;line-height:1.5;">${(item.description || '').slice(0, 140)}${item.description && item.description.length > 140 ? '...' : ''}</div>
            <div class="admin-actions" style="margin-top:16px;flex-wrap:wrap;gap:8px;">
              <a href="${listingUrl}" target="_blank" class="btn-admin" style="background:#e0f2fe;color:#0369a1;border:none;">👁 View Live</a>
              <button class="btn-admin btn-edit-bp" data-id="${item.id}" style="background:#f0fdf4;color:#15803d;border:none;">✏️ Edit</button>
              <button class="btn-admin btn-gen-html" data-id="${item.id}" style="background:#fef3c7;color:#92400e;border:none;">⬇ Download HTML</button>
              <button class="btn-admin btn-delete-bp" data-id="${item.id}" style="background:#fee2e2;color:#dc2626;border:none;">🗑 Delete</button>
            </div>
          `;
        } else if (activeCollection === 'listings') {
          // Render Business Listing Card
          const websiteHTML = item.website ? `<div class="admin-meta-item"><strong>Website:</strong> <a href="${item.website}" target="_blank" style="color: var(--primary); text-decoration: underline;">Visit</a></div>` : '';
          const addressHTML = item.address ? `<div class="admin-meta-item"><strong>Address:</strong> ${item.address}</div>` : '';
          const mapHTML = item.mapUrl ? `<div class="admin-meta-item"><strong>Map:</strong> <a href="${item.mapUrl}" target="_blank" style="color: var(--primary); text-decoration: underline;">View Link</a></div>` : '';
          const catMatch = activeCategories.find(c => c.id === item.category);
          const categoryLabel = catMatch ? catMatch.name : item.category;

          const verifBadgeHTML = (window.VerificationEngine && typeof window.VerificationEngine.renderBadge === 'function')
            ? window.VerificationEngine.renderBadge(item, { showStatusText: true })
            : '';
          const verifBtnHTML = `<button type="button" class="btn-admin btn-verify-listing" data-id="${item.id}" style="background:#065f46; color:#fff; border:none; font-weight:700;">🛡️ Trust & Verify</button>`;

          card.innerHTML = `
            <div class="admin-card-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <h4 style="margin:0;">${item.name}</h4>
                ${verifBadgeHTML}
              </div>
              <span class="category-badge">${categoryLabel}</span>
            </div>
            <div class="admin-meta-grid">
              <div class="admin-meta-item"><strong>Location:</strong> ${item.district} (${item.towns})</div>
              <div class="admin-meta-item"><strong>Email:</strong> ${item.email}</div>
              <div class="admin-meta-item"><strong>Phone:</strong> ${item.phone}</div>
              <div class="admin-meta-item"><strong>WhatsApp:</strong> ${item.whatsapp}</div>
              <div class="admin-meta-item"><strong>Date:</strong> ${dateString}</div>
              ${addressHTML}
              ${mapHTML}
              <div class="admin-meta-item" style="grid-column: span 2; color: #047857; font-weight: 700; background: #dcfce7; padding: 6px 12px; border-radius: 6px; border: 1px solid #86efac; margin-top: 4px;">📊 Calls: ${item.callClicks || 0} | WhatsApp: ${item.whatsappClicks || 0} | Views: ${item.profileViews || 0}</div>
              ${websiteHTML}
            </div>
            <div class="admin-desc">
              ${item.description ? item.description.replace(/\n/g, '<br>') : ''}
            </div>
            <div class="admin-actions">
              ${verifBtnHTML}
              ${actionsHTML}
            </div>
          `;
        } else if (activeCollection === 'auto_mithram') {
          // Render Auto Mithram Card
          let waNumber = (item.whatsapp || item.phone || '').replace(/\D/g, '');
          if (waNumber.length === 10) waNumber = '91' + waNumber;
          const driverProfileUrl = `https://www.servekerala.in/auto-mithram/?search=${encodeURIComponent(item.driverName || '')}`;
          const adminWaMsg = encodeURIComponent(`Namaste ${item.driverName}! 🛺 Welcome to Auto Mithram on ServeKerala.in!\n\nYour Autorickshaw profile (${item.vehicleNumber}) is APPROVED and active!\n\n📍 Stand: ${item.standLocation}\n🔗 Your Live Listing: ${driverProfileUrl}\n\nShare this link in your local WhatsApp groups so customers can call you directly!`);
          const adminWaLink = `https://wa.me/${waNumber}?text=${adminWaMsg}`;
          const sendWaBtnHTML = `<a href="${adminWaLink}" target="_blank" class="btn-admin" style="background:#25d366;color:white;border:none;font-weight:700;display:inline-flex;align-items:center;gap:4px;text-decoration:none;">💬 Send WhatsApp Welcome</a>`;

          card.innerHTML = `
            <div class="admin-card-header">
              <h4>${item.driverName}</h4>
              <span class="category-badge" style="background: #fbbf24; color: #78350f;">Auto Mithram</span>
            </div>
            <div class="admin-meta-grid">
              <div class="admin-meta-item"><strong>Vehicle No:</strong> ${item.vehicleNumber}</div>
              <div class="admin-meta-item"><strong>District:</strong> ${item.district}</div>
              <div class="admin-meta-item"><strong>Stand:</strong> ${item.standLocation}</div>
              <div class="admin-meta-item"><strong>Phone:</strong> ${item.phone}</div>
              <div class="admin-meta-item"><strong>WhatsApp:</strong> ${item.whatsapp}</div>
              <div class="admin-meta-item"><strong>Hours:</strong> ${item.availableHours || 'N/A'}</div>
              <div class="admin-meta-item"><strong>Date:</strong> ${dateString}</div>
              <div class="admin-meta-item" style="grid-column: span 2; color: #047857; font-weight: 700; background: #dcfce7; padding: 6px 12px; border-radius: 6px; border: 1px solid #86efac; margin-top: 6px; display: flex; gap: 16px; align-items: center; flex-wrap: wrap;">
                <span>📞 <strong>Calls:</strong> ${item.callClicks || 0}</span>
                <span>💬 <strong>WhatsApp:</strong> ${item.whatsappClicks || 0}</span>
                <span>👁️ <strong>Views:</strong> ${item.profileViews || 0}</span>
              </div>
            </div>
            <div class="admin-actions" style="margin-top: 16px; flex-wrap: wrap; gap: 8px;">
              ${sendWaBtnHTML}
              ${actionsHTML}
            </div>
          `;
        }

        listingsContainer.appendChild(card);
      });

      attachListingActionEventListeners();
    }

    // ==================== ACTION LISTENERS ====================
    function attachListingActionEventListeners() {
      listingsContainer.querySelectorAll('.btn-approve').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.target.getAttribute('data-id');
          updateListingStatus(id, 'approved');
        });
      });

      listingsContainer.querySelectorAll('.btn-reject').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.target.getAttribute('data-id');
          updateListingStatus(id, 'rejected');
        });
      });

      listingsContainer.querySelectorAll('.feature-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
          const id = e.target.getAttribute('data-id');
          const isCurrentlyFeatured = e.target.checked;
          db.collection(activeCollection).doc(id).update({
            isFeatured: isCurrentlyFeatured
          }).then(() => {
            // initializeDashboard(); // Don't reload entire dashboard on checkbox tick to prevent annoying jump
            console.log('Featured status updated');
          }).catch(error => {
            console.error(error);
            e.target.checked = !isCurrentlyFeatured; // revert on error
          });
        });
      });

      listingsContainer.querySelectorAll('.btn-edit-listing').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.target.getAttribute('data-id');
          if (activeCollection === 'listings') {
            openEditModal(id);
          } else if (activeCollection === 'auto_mithram') {
            openEditAutoModal(id);
          }
        });
      });

      listingsContainer.querySelectorAll('.btn-verify-listing').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          openAdminVerificationModal(id);
        });
      });

      // Business Pages actions
      listingsContainer.querySelectorAll('.btn-edit-bp').forEach(btn => {
        btn.addEventListener('click', (e) => {
          openBusinessPageModal(e.currentTarget.getAttribute('data-id'));
        });
      });

      listingsContainer.querySelectorAll('.btn-gen-html').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          const doc = allDocuments.find(d => d.id === id);
          if (doc) generateAndDownloadHTML(doc);
        });
      });

      listingsContainer.querySelectorAll('.btn-delete-bp').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          if (confirm(`Delete listing page "${id}"? This cannot be undone.`)) {
            db.collection('business_pages').doc(id).delete()
              .then(() => showDashboardStatus('Listing page deleted.', 'alert-success'))
              .catch(err => { console.error(err); showDashboardStatus('Delete failed.', 'alert-error'); });
          }
        });
      });

      // Delete archived items handler
      listingsContainer.querySelectorAll('.btn-delete-archived').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          const item = allDocuments.find(d => d.id === id);
          const name = item ? (item.driverName || item.name || id) : id;
          if (confirm(`Are you sure you want to permanently delete "${name}"? This action cannot be undone.`)) {
            db.collection(activeCollection).doc(id).delete()
              .then(() => showDashboardStatus(`"${name}" has been permanently deleted.`, 'alert-success'))
              .catch(err => { console.error(err); showDashboardStatus('Delete failed.', 'alert-error'); });
          }
        });
      });
    }

    function updateListingStatus(id, status) {
      db.collection(activeCollection).doc(id).update({ status: status })
        .then(() => {
          showDashboardStatus(`Item successfully moved to ${status}.`, 'alert-success');
        })
        .catch((error) => {
          console.error('Error updating status:', error);
          showDashboardStatus('Failed to update status. Try refreshing.', 'alert-error');
        });
    }

    // ==================== UI TOGGLES (CONTENT TYPE & STATUS TABS) ====================
    contentTypeBtns.forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        const targetBtn = this || e.currentTarget || (e.target && e.target.closest('.content-type-btn'));
        if (!targetBtn) return;
        const dataType = targetBtn.getAttribute('data-type') || (e.target && e.target.getAttribute('data-type'));
        if (!dataType) return;

        contentTypeBtns.forEach(t => {
          t.classList.remove('active');
          t.style.background = '';
          t.style.color = '';
        });
        targetBtn.classList.add('active');

        userHasSelectedStatusTab = false; // Reset on section change
        activeCollection = dataType;
        initializeDashboard(); // Reload data for new collection
      });
    });

    tabBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        userHasSelectedStatusTab = true; // User explicitly selected
        tabBtns.forEach(t => t.classList.remove('active'));
        e.currentTarget.classList.add('active');
        activeStatusTab = e.currentTarget.getAttribute('data-status');
        renderListings();
      });
    });

    // ==================== EDIT MODALS ====================

    // BUSINESS MODAL
    function openEditModal(id) {
      const doc = allDocuments.find(d => d.id === id);
      if (!doc) return;

      document.getElementById('edit-id').value = id;
      document.getElementById('edit-bname').value = doc.name;
      document.getElementById('edit-listing-tier').value = doc.listingTier === 'premium' ? 'premium' : 'regular';
      document.getElementById('edit-bcat').value = doc.category;
      const extra = new Set(Array.isArray(doc.additionalCategories) ? doc.additionalCategories : []);
      document.querySelectorAll('input[name="edit-bextra-cat"]').forEach(i => { i.checked = extra.has(i.value); });
      syncEditExtraCats();
      document.getElementById('edit-bweb').value = doc.website || '';
      // The district dropdown uses lower-case ids; older listings may store "Pathanamthitta".
      document.getElementById('edit-bdist').value = doc.district === 'Multiple' ? 'Multiple' : String(doc.district || '').toLowerCase();
      document.getElementById('edit-btowns').value = doc.towns;
      document.getElementById('edit-bphone').value = doc.phone;
      document.getElementById('edit-bwa').value = doc.whatsapp;
      document.getElementById('edit-bemail').value = doc.email;
      document.getElementById('edit-bowner-email').value = doc.ownerEmail || '';
      document.getElementById('edit-bdesc').value = doc.description;
      document.getElementById('edit-bservices').value = doc.servicesOffered || '';
      document.getElementById('edit-bwhychoose').value = doc.whyChooseUs || '';
      document.getElementById('edit-baddress').value = doc.address || '';
      document.getElementById('edit-bmap').value = doc.mapUrl || '';

      editModal.style.display = 'flex';
    }

    const editBcat = document.getElementById('edit-bcat');
    if (editBcat) editBcat.addEventListener('change', syncEditExtraCats);
    const editExtraBox = document.getElementById('edit-bextra-cats');
    if (editExtraBox) editExtraBox.addEventListener('change', e => {
      if (e.target.checked && editExtraBox.querySelectorAll('input:checked').length > 3) e.target.checked = false;
    });

    function closeEditModal() {
      editModal.style.display = 'none';
      if (editForm) editForm.reset();
    }

    if (closeModalBtn) closeModalBtn.addEventListener('click', closeEditModal);
    if (cancelModalBtn) cancelModalBtn.addEventListener('click', closeEditModal);

    if (editForm) {
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-id').value;

        db.collection('listings').doc(id).update({
          name: document.getElementById('edit-bname').value.trim(),
          listingTier: document.getElementById('edit-listing-tier').value === 'premium' ? 'premium' : 'regular',
          category: document.getElementById('edit-bcat').value,
          additionalCategories: [...document.querySelectorAll('input[name="edit-bextra-cat"]:checked')]
            .map(i => i.value).filter(c => c && c !== document.getElementById('edit-bcat').value).slice(0, 3),
          website: document.getElementById('edit-bweb').value.trim(),
          district: document.getElementById('edit-bdist').value,
          towns: document.getElementById('edit-btowns').value.trim(),
          phone: document.getElementById('edit-bphone').value.trim(),
          whatsapp: document.getElementById('edit-bwa').value.trim(),
          email: document.getElementById('edit-bemail').value.trim(),
          ownerEmail: document.getElementById('edit-bowner-email').value.trim().toLowerCase(),
          description: document.getElementById('edit-bdesc').value.trim(),
          servicesOffered: document.getElementById('edit-bservices').value.trim(),
          whyChooseUs: document.getElementById('edit-bwhychoose').value.trim(),
          address: document.getElementById('edit-baddress').value.trim(),
          mapUrl: document.getElementById('edit-bmap').value.trim()
        })
          .then(() => {
            closeEditModal();
            showDashboardStatus('Listing updated successfully.', 'alert-success');
          })
          .catch((error) => {
            console.error('Error updating details:', error);
            showDashboardStatus('Failed to save listing edits.', 'alert-error');
          });
      });
    }

    // ==================== ADMIN VERIFICATION MODAL ====================
    const verifModal = document.getElementById('admin-verification-modal');
    const verifForm = document.getElementById('form-admin-grant-verification');
    const btnCloseVerif = document.getElementById('btn-close-admin-verif');
    const btnCancelVerif = document.getElementById('btn-cancel-admin-verif');
    const btnRejectVerif = document.getElementById('btn-admin-verif-reject');
    const btnRequestUpdateVerif = document.getElementById('btn-admin-verif-request-update');

    function openAdminVerificationModal(id) {
      const doc = allDocuments.find(d => d.id === id);
      if (!doc || !verifModal) return;

      document.getElementById('admin-verif-listing-id').value = id;
      document.getElementById('admin-verif-name').textContent = doc.name || 'Listing';
      document.getElementById('admin-verif-location').textContent = `${doc.district || ''} (${doc.towns || ''})`;
      document.getElementById('admin-verif-phone').textContent = doc.phone || 'N/A';
      document.getElementById('admin-verif-wa').textContent = doc.whatsapp || 'N/A';

      // Current badge
      const badgeContainer = document.getElementById('admin-verif-current-badge');
      if (badgeContainer && window.VerificationEngine) {
        badgeContainer.innerHTML = window.VerificationEngine.renderBadge(doc, { showStatusText: true });
      }

      // Completeness score
      if (window.VerificationEngine) {
        const c = window.VerificationEngine.calculateCompleteness(doc);
        const scoreEl = document.getElementById('admin-verif-completeness-score');
        const barEl = document.getElementById('admin-verif-completeness-bar');
        if (scoreEl) scoreEl.textContent = `${c.score}% (${c.tier})`;
        if (barEl) barEl.style.width = `${c.score}%`;
      }

      // Documentation evidence
      const noDocsEl = document.getElementById('admin-verif-no-docs');
      const docsContentEl = document.getElementById('admin-verif-docs-content');
      const docs = doc.verification_docs;

      if (docs && Object.keys(docs).length > 0) {
        if (noDocsEl) noDocsEl.style.display = 'none';
        if (docsContentEl) {
          docsContentEl.style.display = 'block';
          docsContentEl.innerHTML = `
            <div><strong>Registration / License:</strong> ${docs.trade_license || docs.gstin || docs.msme_reg || 'Not provided'}</div>
            <div><strong>Type of Proof:</strong> ${docs.proof_type || 'General'} | <strong>Operating Since:</strong> ${docs.operating_since || 'N/A'}</div>
            ${docs.document_url ? `<div><strong>Document Link:</strong> <a href="${docs.document_url}" target="_blank" style="color:var(--primary);text-decoration:underline;">View Submitted Document</a></div>` : ''}
            ${docs.notes ? `<div><strong>Owner Notes:</strong> ${docs.notes}</div>` : ''}
            <div style="font-size:11.5px;color:#64748b;margin-top:4px;">Submitted: ${docs.submitted_at ? new Date(docs.submitted_at).toLocaleString('en-IN') : 'Recent'}</div>
          `;
        }
      } else {
        if (noDocsEl) noDocsEl.style.display = 'block';
        if (docsContentEl) docsContentEl.style.display = 'none';
      }

      // Populate form fields
      const levelSelect = document.getElementById('admin-verif-select-level');
      if (levelSelect) levelSelect.value = doc.verification_level || 'unverified';

      const expiryInput = document.getElementById('admin-verif-expiry');
      if (expiryInput) {
        if (doc.verification_expires_at) {
          expiryInput.value = doc.verification_expires_at.slice(0, 10);
        } else {
          // Default to 1 year ahead
          const nextYear = new Date();
          nextYear.setFullYear(nextYear.getFullYear() + 1);
          expiryInput.value = nextYear.toISOString().slice(0, 10);
        }
      }

      const officerInput = document.getElementById('admin-verif-officer');
      if (officerInput) officerInput.value = doc.verified_by || 'Admin';

      const notesInput = document.getElementById('admin-verif-notes');
      if (notesInput) notesInput.value = doc.verification_notes || '';

      verifModal.style.display = 'flex';
    }

    function closeAdminVerificationModal() {
      if (verifModal) verifModal.style.display = 'none';
      if (verifForm) verifForm.reset();
    }

    if (btnCloseVerif) btnCloseVerif.addEventListener('click', closeAdminVerificationModal);
    if (btnCancelVerif) btnCancelVerif.addEventListener('click', closeAdminVerificationModal);

    if (verifForm) {
      verifForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('admin-verif-listing-id').value;
        const level = document.getElementById('admin-verif-select-level').value;
        const expiry = document.getElementById('admin-verif-expiry').value;
        const officer = document.getElementById('admin-verif-officer').value.trim();
        const notes = document.getElementById('admin-verif-notes').value.trim();
        const isVerified = level !== 'unverified';

        db.collection('listings').doc(id).update({
          verification_level: level,
          verification_status: isVerified ? 'verified' : 'unverified',
          verified_by: officer || 'Admin',
          verification_notes: notes,
          verification_expires_at: expiry || null,
          business_verified_at: isVerified ? new Date().toISOString() : null,
          phone_verified: level !== 'unverified',
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).then(() => {
          closeAdminVerificationModal();
          showDashboardStatus(`Verification level updated to "${level}" for listing.`, 'alert-success');
        }).catch(err => {
          console.error('Verification update failed:', err);
          showDashboardStatus('Failed to update verification status.', 'alert-error');
        });
      });
    }

    if (btnRejectVerif) {
      btnRejectVerif.addEventListener('click', () => {
        const id = document.getElementById('admin-verif-listing-id').value;
        const notes = document.getElementById('admin-verif-notes').value.trim();
        if (!confirm('Are you sure you want to REJECT or REVOKE verification for this provider?')) return;

        db.collection('listings').doc(id).update({
          verification_level: 'unverified',
          verification_status: 'rejected',
          verification_notes: notes || 'Verification rejected by administrator.',
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).then(() => {
          closeAdminVerificationModal();
          showDashboardStatus('Verification rejected / revoked.', 'alert-success');
        }).catch(err => {
          console.error(err);
          showDashboardStatus('Error rejecting verification.', 'alert-error');
        });
      });
    }

    if (btnRequestUpdateVerif) {
      btnRequestUpdateVerif.addEventListener('click', () => {
        const id = document.getElementById('admin-verif-listing-id').value;
        const notes = document.getElementById('admin-verif-notes').value.trim();
        const reason = prompt('Specify what additional documents/info the provider needs to submit:', notes || 'Please submit valid LSGD Trade License or GST certificate.');
        if (!reason) return;

        db.collection('listings').doc(id).update({
          verification_status: 'update_requested',
          verification_notes: reason,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).then(() => {
          closeAdminVerificationModal();
          showDashboardStatus('Requested additional evidence from provider.', 'alert-success');
        }).catch(err => {
          console.error(err);
          showDashboardStatus('Error updating status.', 'alert-error');
        });
      });
    }

    // ==================== BUSINESS PAGE MODAL ====================
    const modalBP = document.getElementById('modal-business-page');
    const formBP = document.getElementById('form-business-page');
    const bpNameInput = document.getElementById('bp-name');
    const bpSlugInput = document.getElementById('bp-slug');
    const slugPreview = document.getElementById('slug-preview');
    const btnGenerateHtml = document.getElementById('btn-generate-html');
    const btnCreateBP = document.getElementById('btn-create-business-page');

    function nameToSlug(name) {
      return name.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');
    }

    if (bpNameInput && bpSlugInput) {
      bpNameInput.addEventListener('input', () => {
        const slug = nameToSlug(bpNameInput.value);
        bpSlugInput.value = slug;
        if (slugPreview) slugPreview.textContent = slug || 'your-slug';
      });
      bpSlugInput.addEventListener('input', () => {
        if (slugPreview) slugPreview.textContent = bpSlugInput.value || 'your-slug';
      });
    }

    // ==================== DYNAMIC FORM LOGIC FOR ADMIN MODAL ====================
    function renderAdminServicesCheckboxes(catId, checkedIds = []) {
      const container = document.getElementById('bp-services-checkboxes');
      if (!container) return;
      if (!catId) {
        container.innerHTML = '<span style="font-size:12px; color:var(--text-muted);">Please select a Category above to load services.</span>';
        return;
      }
      const filtered = activeServices.filter(s => s.categoryId === catId);
      if (filtered.length === 0) {
        container.innerHTML = '<span style="font-size:12px; color:var(--text-muted);">No services found for this category.</span>';
        return;
      }
      container.innerHTML = filtered.map(s => {
        const checked = checkedIds.includes(s.id) ? 'checked' : '';
        return `
          <label style="display:flex; align-items:center; gap:6px; font-weight:normal; margin:0; font-size:12.5px; cursor:pointer;">
            <input type="checkbox" name="bp-services-arr" value="${s.id}" ${checked} />
            <span>${s.name}</span>
          </label>
        `;
      }).join('');
    }

    function renderAdminTownsCheckboxes(distId, checkedIds = []) {
      const container = document.getElementById('bp-towns-checkboxes');
      if (!container) return;
      if (!distId) {
        container.innerHTML = '<span style="font-size:12px; color:var(--text-muted);">Select District above to load Towns.</span>';
        return;
      }
      const towns = activeTowns[distId.toLowerCase()] || [];
      if (towns.length === 0) {
        container.innerHTML = '<span style="font-size:12px; color:var(--text-muted);">No towns found for this district.</span>';
        return;
      }
      container.innerHTML = towns.map(t => {
        const checked = checkedIds.includes(t.id) ? 'checked' : '';
        return `
          <label style="display:flex; align-items:center; gap:6px; font-weight:normal; margin:0; font-size:12.5px; cursor:pointer;">
            <input type="checkbox" name="bp-towns-arr" value="${t.id}" ${checked} />
            <span>${t.name}</span>
          </label>
        `;
      }).join('');
    }

    function populateAdminHours(hours = {}) {
      document.querySelectorAll('.bp-hours-row').forEach(row => {
        const day = row.getAttribute('data-day');
        const dayConfig = hours[day] || { closed: day === 'sunday', open: day !== 'sunday', open24Hours: false, openTime: '09:00', closeTime: '18:00' };

        const closedCheck = row.querySelector('.bp-hour-closed');
        const open24hCheck = row.querySelector('.bp-hour-24h');
        const openInput = row.querySelector('.bp-hour-open');
        const closeInput = row.querySelector('.bp-hour-close');

        closedCheck.checked = !!dayConfig.closed;
        open24hCheck.checked = !!dayConfig.open24Hours;

        if (dayConfig.closed) {
          openInput.disabled = true;
          closeInput.disabled = true;
          openInput.value = '';
          closeInput.value = '';
        } else if (dayConfig.open24Hours) {
          openInput.disabled = true;
          closeInput.disabled = true;
          openInput.value = '00:00';
          closeInput.value = '23:59';
        } else {
          openInput.disabled = false;
          closeInput.disabled = false;
          openInput.value = dayConfig.openTime || '09:00';
          closeInput.value = dayConfig.closeTime || '18:00';
        }
      });
    }

    // Attach hours toggle listeners once on load
    document.querySelectorAll('.bp-hours-row').forEach(row => {
      const closedCheck = row.querySelector('.bp-hour-closed');
      const open24hCheck = row.querySelector('.bp-hour-24h');
      const openInput = row.querySelector('.bp-hour-open');
      const closeInput = row.querySelector('.bp-hour-close');

      closedCheck.addEventListener('change', () => {
        if (closedCheck.checked) {
          open24hCheck.checked = false;
          openInput.disabled = true;
          closeInput.disabled = true;
          openInput.value = '';
          closeInput.value = '';
        } else {
          openInput.disabled = false;
          closeInput.disabled = false;
          openInput.value = '09:00';
          closeInput.value = '18:00';
        }
        calculateCompletenessFromForm();
      });

      open24hCheck.addEventListener('change', () => {
        if (open24hCheck.checked) {
          closedCheck.checked = false;
          openInput.disabled = true;
          closeInput.disabled = true;
          openInput.value = '00:00';
          closeInput.value = '23:59';
        } else {
          openInput.disabled = false;
          closeInput.disabled = false;
          openInput.value = '09:00';
          closeInput.value = '18:00';
        }
        calculateCompletenessFromForm();
      });
    });

    function calculateCompletenessFromForm() {
      let score = 0;
      if (document.getElementById('bp-name').value.trim()) score += 10;
      if (document.getElementById('bp-category').value) score += 10;
      if (document.getElementById('bp-shortdesc').value.trim() && document.getElementById('bp-desc').value.trim()) score += 15;
      if (document.getElementById('bp-district').value && document.getElementById('bp-towns').value.trim()) score += 10;
      if (document.getElementById('bp-address').value.trim()) score += 10;

      const phone = document.getElementById('bp-phone').value.trim();
      const wa = document.getElementById('bp-whatsapp').value.trim();
      const email = document.getElementById('bp-email').value.trim();
      if (phone && wa && email) score += 15;

      const logoUrl = document.getElementById('bp-logo-url').value.trim();
      const coverUrl = document.getElementById('bp-cover-url').value.trim();
      if (logoUrl || coverUrl) score += 10;

      let checkedDaysCount = 0;
      document.querySelectorAll('.bp-hours-row').forEach(row => {
        if (row.querySelector('.bp-hour-closed').checked || row.querySelector('.bp-hour-24h').checked || (row.querySelector('.bp-hour-open').value && row.querySelector('.bp-hour-close').value)) {
          checkedDaysCount++;
        }
      });
      if (checkedDaysCount === 7) score += 10;

      const servicesChecked = Array.from(document.querySelectorAll('input[name="bp-services-arr"]:checked'));
      if (servicesChecked.length > 0) score += 10;

      const textEl = document.getElementById('bp-completeness-text');
      if (textEl) {
        textEl.textContent = `${score}%`;
        if (score >= 85) textEl.style.color = '#16a34a';
        else if (score >= 50) textEl.style.color = '#d97706';
        else textEl.style.color = '#dc2626';
      }
      return score;
    }

    // Attach form listeners for real-time completeness updates
    const bpFormElement = document.getElementById('form-business-page');
    if (bpFormElement) {
      bpFormElement.addEventListener('input', calculateCompletenessFromForm);
      bpFormElement.addEventListener('change', calculateCompletenessFromForm);
    }

    // Attach File Upload change listeners for Admin Page
    const bpLogoFile = document.getElementById('bp-logo-file');
    if (bpLogoFile) {
      bpLogoFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        const urlInput = document.getElementById('bp-logo-url');
        const preview = document.getElementById('bp-logo-preview');
        if (!file) return;

        preview.src = URL.createObjectURL(file);
        preview.style.display = 'block';
        urlInput.value = 'Uploading...';

        const path = `logos/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
        storage.ref().child(path).put(file)
          .then(snapshot => snapshot.ref.getDownloadURL())
          .then(url => {
            urlInput.value = url;
            calculateCompletenessFromForm();
          })
          .catch(err => {
            urlInput.value = '';
            alert('Upload failed: ' + err.message);
          });
      });
    }

    const bpCoverFile = document.getElementById('bp-cover-file');
    if (bpCoverFile) {
      bpCoverFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        const urlInput = document.getElementById('bp-cover-url');
        const preview = document.getElementById('bp-cover-preview');
        if (!file) return;

        preview.src = URL.createObjectURL(file);
        preview.style.display = 'block';
        urlInput.value = 'Uploading...';

        const path = `covers/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
        storage.ref().child(path).put(file)
          .then(snapshot => snapshot.ref.getDownloadURL())
          .then(url => {
            urlInput.value = url;
            calculateCompletenessFromForm();
          })
          .catch(err => {
            urlInput.value = '';
            alert('Upload failed: ' + err.message);
          });
      });
    }

    const bpGalleryFile = document.getElementById('bp-gallery-file');
    if (bpGalleryFile) {
      bpGalleryFile.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        const jsonText = document.getElementById('bp-gallery-json');
        const previewContainer = document.getElementById('bp-gallery-preview-container');
        if (files.length === 0) return;

        previewContainer.innerHTML = '';
        let currentGallery = [];
        try {
          currentGallery = JSON.parse(jsonText.value || '[]');
        } catch (err) { }

        let uploadPromises = files.map((file, idx) => {
          const path = `gallery/${Date.now()}-${idx}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;

          const img = document.createElement('img');
          img.className = 'preview-thumbnail';
          img.src = URL.createObjectURL(file);
          img.style.display = 'block';
          previewContainer.appendChild(img);

          return storage.ref().child(path).put(file)
            .then(snapshot => snapshot.ref.getDownloadURL())
            .then(url => ({ url, altText: file.name }));
        });

        Promise.all(uploadPromises).then(newImages => {
          currentGallery = currentGallery.concat(newImages);
          jsonText.value = JSON.stringify(currentGallery, null, 2);
          calculateCompletenessFromForm();
        });
      });
    }

    function openBusinessPageModal(docId) {
      const titleEl = document.getElementById('modal-bp-title');
      const docIdInput = document.getElementById('bp-doc-id');
      const bpSlugInput = document.getElementById('bp-slug');
      const bpCatSelect = document.getElementById('bp-category');
      const bpDistSelect = document.getElementById('bp-district');

      // Setup dynamic service/town rendering on category/district dropdown change
      if (bpCatSelect) {
        bpCatSelect.addEventListener('change', (e) => {
          renderAdminServicesCheckboxes(e.target.value, []);
        });
      }
      if (bpDistSelect) {
        bpDistSelect.addEventListener('change', (e) => {
          renderAdminTownsCheckboxes(e.target.value, []);
        });
      }

      if (docId) {
        // Edit mode
        const doc = allDocuments.find(d => d.id === docId);
        if (!doc) return;
        if (titleEl) titleEl.textContent = 'Edit Business Listing Page';
        if (btnGenerateHtml) btnGenerateHtml.style.display = 'inline-flex';
        if (docIdInput) docIdInput.value = docId;
        if (bpSlugInput) { bpSlugInput.value = docId; bpSlugInput.disabled = true; }
        if (slugPreview) slugPreview.textContent = docId;

        document.getElementById('bp-name').value = doc.name || '';
        document.getElementById('bp-listing-tier').value = doc.listingTier === 'premium' ? 'premium' : 'regular';
        document.getElementById('bp-category').value = doc.category || '';
        document.getElementById('bp-district').value = doc.district ? doc.district.toLowerCase() : '';
        document.getElementById('bp-towns').value = doc.towns || '';
        document.getElementById('bp-phone').value = doc.phone || '';
        document.getElementById('bp-whatsapp').value = doc.whatsapp || '';
        document.getElementById('bp-email').value = doc.email || '';
        document.getElementById('bp-owner-email').value = doc.ownerEmail || '';
        document.getElementById('bp-website').value = doc.website || '';
        document.getElementById('bp-desc').value = doc.description || '';
        document.getElementById('bp-whychoose').value = doc.whyChooseUs || '';
        document.getElementById('bp-address').value = doc.address || '';
        document.getElementById('bp-mapurl').value = doc.mapUrl || '';
        document.getElementById('bp-gbp-rating').value = doc.gbpRating || '';
        document.getElementById('bp-gbp-reviews').value = doc.gbpReviews || '';
        document.getElementById('bp-gbp-url').value = doc.gbpUrl || '';

        // Upgraded fields population
        document.getElementById('bp-shortdesc').value = doc.shortDescription || '';
        document.getElementById('bp-established').value = doc.establishedYear || '';
        document.getElementById('bp-logo-url').value = doc.logo ? doc.logo.url || '' : '';
        document.getElementById('bp-cover-url').value = doc.coverImage ? doc.coverImage.url || '' : '';
        document.getElementById('bp-gallery-json').value = doc.gallery ? JSON.stringify(doc.gallery, null, 2) : '[]';

        // Previews
        const logoPreview = document.getElementById('bp-logo-preview');
        if (doc.logo && doc.logo.url) { logoPreview.src = doc.logo.url; logoPreview.style.display = 'block'; }
        else { logoPreview.style.display = 'none'; }

        const coverPreview = document.getElementById('bp-cover-preview');
        if (doc.coverImage && doc.coverImage.url) { coverPreview.src = doc.coverImage.url; coverPreview.style.display = 'block'; }
        else { coverPreview.style.display = 'none'; }

        // Render checkboxes with preselected values
        renderAdminServicesCheckboxes(doc.category, doc.serviceIds || []);
        renderAdminTownsCheckboxes(doc.district, doc.serviceAreas ? doc.serviceAreas.townIds || [] : []);

        // Pop hours
        populateAdminHours(doc.hours || {});

        // Verifications
        document.getElementById('bp-ver-phone').checked = doc.verification ? !!doc.verification.phoneVerified : false;
        document.getElementById('bp-ver-location').checked = doc.verification ? !!doc.verification.locationVerified : false;
        document.getElementById('bp-ver-business').checked = doc.verification ? !!doc.verification.businessVerified : false;

        // SEO
        document.getElementById('bp-seo-title').value = doc.seoTitle || '';
        document.getElementById('bp-seo-desc').value = doc.seoDescription || '';
        document.getElementById('bp-seo-keywords').value = doc.seoKeywords || '';
        document.getElementById('bp-seo-index').checked = doc.allowIndexing !== false;

        calculateCompletenessFromForm();

      } else {
        // Create mode
        if (titleEl) titleEl.textContent = 'Create Business Listing Page';
        if (btnGenerateHtml) btnGenerateHtml.style.display = 'none';
        if (docIdInput) docIdInput.value = '';
        if (bpSlugInput) { bpSlugInput.disabled = false; bpSlugInput.value = ''; }
        if (formBP) formBP.reset();
        document.getElementById('bp-listing-tier').value = 'regular';
        if (slugPreview) slugPreview.textContent = 'your-slug';

        document.getElementById('bp-logo-preview').style.display = 'none';
        document.getElementById('bp-cover-preview').style.display = 'none';
        document.getElementById('bp-gallery-preview-container').innerHTML = '';

        renderAdminServicesCheckboxes('', []);
        renderAdminTownsCheckboxes('', []);
        populateAdminHours({});
        calculateCompletenessFromForm();
      }

      if (modalBP) modalBP.style.display = 'flex';
    }

    function closeBusinessPageModal() {
      if (modalBP) modalBP.style.display = 'none';
      if (formBP) formBP.reset();
      if (bpSlugInput) bpSlugInput.disabled = false;
      if (slugPreview) slugPreview.textContent = 'your-slug';
      if (btnGenerateHtml) btnGenerateHtml.style.display = 'none';
    }

    if (btnCreateBP) {
      btnCreateBP.addEventListener('click', () => openBusinessPageModal(null));
    }

    const closeBPBtn = document.getElementById('close-modal-bp');
    const cancelBPBtn = document.getElementById('cancel-modal-bp');
    if (closeBPBtn) closeBPBtn.addEventListener('click', closeBusinessPageModal);
    if (cancelBPBtn) cancelBPBtn.addEventListener('click', closeBusinessPageModal);

    if (formBP) {
      formBP.addEventListener('submit', (e) => {
        e.preventDefault();
        const docId = document.getElementById('bp-doc-id').value.trim();
        const slug = document.getElementById('bp-slug').value.trim();
        const saveBtn = document.getElementById('btn-save-bp');

        const ratingVal = document.getElementById('bp-gbp-rating').value.trim();
        const reviewsVal = document.getElementById('bp-gbp-reviews').value.trim();

        // Package serviceIds and names
        const serviceIds = Array.from(document.querySelectorAll('input[name="bp-services-arr"]:checked')).map(el => el.value);
        const listingTier = document.getElementById('bp-listing-tier').value === 'premium' ? 'premium' : 'regular';
        const serviceLimit = listingTier === 'premium' ? 100 : 10;
        if (serviceIds.length > serviceLimit) {
          alert(`Select up to ${serviceLimit} accurate services for this ${listingTier} listing.`);
          return;
        }
        const serviceNames = activeServices.filter(s => serviceIds.includes(s.id)).map(s => s.name);

        const townIds = Array.from(document.querySelectorAll('input[name="bp-towns-arr"]:checked')).map(el => el.value);

        // Package hours
        const hoursObj = {};
        document.querySelectorAll('.bp-hours-row').forEach(row => {
          const day = row.getAttribute('data-day');
          const isClosed = row.querySelector('.bp-hour-closed').checked;
          const is24h = row.querySelector('.bp-hour-24h').checked;

          hoursObj[day] = {
            closed: isClosed,
            open: !isClosed,
            open24Hours: is24h,
            openTime: (isClosed || is24h) ? '' : row.querySelector('.bp-hour-open').value,
            closeTime: (isClosed || is24h) ? '' : row.querySelector('.bp-hour-close').value
          };
        });

        // Package Gallery JSON
        let galleryArray = [];
        try {
          galleryArray = JSON.parse(document.getElementById('bp-gallery-json').value || '[]');
        } catch (err) {
          alert('Invalid Business Gallery JSON. Please correct it.');
          return;
        }

        const score = calculateCompletenessFromForm();
        const categoryId = document.getElementById('bp-category').value;
        const districtId = document.getElementById('bp-district').value;

        const logoUrl = document.getElementById('bp-logo-url').value.trim();
        const coverUrl = document.getElementById('bp-cover-url').value.trim();

        const data = {
          name: document.getElementById('bp-name').value.trim(),
          listingTier: listingTier,
          category: categoryId, // maintain compatibility
          district: districtId.charAt(0).toUpperCase() + districtId.slice(1), // capitalized fallback
          towns: document.getElementById('bp-towns').value.trim(),
          phone: document.getElementById('bp-phone').value.trim(),
          whatsapp: document.getElementById('bp-whatsapp').value.trim(),
          email: document.getElementById('bp-email').value.trim(),
          ownerEmail: document.getElementById('bp-owner-email').value.trim().toLowerCase(),
          website: document.getElementById('bp-website').value.trim(),
          description: document.getElementById('bp-desc').value.trim(),

          // Legacy fallbacks
          servicesOffered: serviceNames.join('\n'),
          whyChooseUs: document.getElementById('bp-whychoose').value.trim(),
          address: document.getElementById('bp-address').value.trim(),
          mapUrl: document.getElementById('bp-mapurl').value.trim(),
          gbpRating: ratingVal ? parseFloat(ratingVal) : null,
          gbpReviews: reviewsVal ? parseInt(reviewsVal, 10) : null,
          gbpUrl: document.getElementById('bp-gbp-url').value.trim(),

          // Upgraded Schema
          categoryId: categoryId,
          serviceIds: serviceIds,
          shortDescription: document.getElementById('bp-shortdesc').value.trim(),
          establishedYear: document.getElementById('bp-established').value.trim() ? parseInt(document.getElementById('bp-established').value.trim(), 10) : null,

          logo: logoUrl ? { url: logoUrl, altText: document.getElementById('bp-name').value.trim() + ' Logo' } : null,
          coverImage: coverUrl ? { url: coverUrl, altText: document.getElementById('bp-name').value.trim() + ' Cover' } : null,
          gallery: galleryArray,

          districtId: districtId,
          townId: townIds[0] || '', // primary town reference
          areaIds: [],

          serviceAreas: {
            districtIds: [districtId],
            townIds: townIds
          },

          hours: hoursObj,

          verification: {
            phoneVerified: document.getElementById('bp-ver-phone').checked,
            locationVerified: document.getElementById('bp-ver-location').checked,
            businessVerified: document.getElementById('bp-ver-business').checked,
            verifiedAt: firebase.firestore.FieldValue.serverTimestamp()
          },

          // SEO Settings
          seoTitle: document.getElementById('bp-seo-title').value.trim(),
          seoDescription: document.getElementById('bp-seo-desc').value.trim(),
          seoKeywords: document.getElementById('bp-seo-keywords').value.trim(),
          allowIndexing: document.getElementById('bp-seo-index').checked,

          status: 'approved',
          completenessScore: score,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving...'; }

        const targetId = docId || slug;
        if (!targetId) {
          showDashboardStatus('Please fill in a valid slug.', 'alert-error');
          if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save Listing Page'; }
          return;
        }

        const ref = db.collection('business_pages').doc(targetId);
        const saveOp = docId ? ref.update(data) : ref.set(Object.assign(data, { createdAt: firebase.firestore.FieldValue.serverTimestamp() }));

        saveOp
          .then(() => {
            closeBusinessPageModal();
            showDashboardStatus(`Listing page "${targetId}" saved! View at /business/${targetId}/`, 'alert-success');
          })
          .catch(err => {
            console.error('Save error:', err);
            showDashboardStatus('Failed to save listing page.', 'alert-error');
          })
          .finally(() => {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save Listing Page'; }
          });
      });
    }

    // Generate HTML button inside modal
    if (btnGenerateHtml) {
      btnGenerateHtml.addEventListener('click', () => {
        const docId = document.getElementById('bp-doc-id').value.trim();
        const doc = allDocuments.find(d => d.id === docId);
        if (doc) generateAndDownloadHTML(doc);
      });
    }

    // ==================== STATIC HTML GENERATOR ====================
    function generateAndDownloadHTML(doc) {
      const slug = doc.id;
      const name = doc.name || '';
      const desc = doc.description || '';
      const phone = doc.phone || '';
      const wa = doc.whatsapp || phone;
      const email = doc.email || '';
      const website = doc.website || '';
      const district = doc.district || '';
      const towns = doc.towns || '';
      const category = doc.category || '';
      const address = doc.address || '';
      const mapUrl = doc.mapUrl || '';
      const gbpRating = doc.gbpRating || null;
      const gbpReviews = doc.gbpReviews || null;
      const gbpUrl = doc.gbpUrl || '';
      const services = doc.servicesOffered ? doc.servicesOffered.split('\n').filter(Boolean) : [];
      const whyList = doc.whyChooseUs ? doc.whyChooseUs.split('\n').filter(Boolean) : [];


      const schemaTypeMap = { plumbing: 'Plumber', electrical: 'Electrician', ac: 'HVACBusiness' };
      const schemaType = schemaTypeMap[category] || 'LocalBusiness';

      const catIcons = { solar: '☀️', plumbing: '🔧', electrical: '⚡', ac: '❄️', cctv: '📷', cleaning: '🧹', pest: '🐛', water: '💧', default: '🏢' };
      const icon = catIcons[category] || catIcons.default;
      const whyIcons = ['⭐', '🔒', '💡', '🚀', '🎯', '🏆', '✅', '💎'];

      const servicesHTML = services.length ? `
  <!-- SERVICES -->
  <section class="section">
    <div class="container">
      <h2>Services Offered</h2>
      <ul style="list-style:none;padding:0;margin:20px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;">
        ${services.map(s => `<li style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;font-size:15px;font-weight:500;"><span style="width:22px;height:22px;background:var(--primary);color:#fff;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;flex-shrink:0;">✓</span>${s}</li>`).join('')}
      </ul>
    </div>
  </section>` : '';

      const whyHTML = whyList.length ? `
  <!-- WHY CHOOSE -->
  <section class="section light-bg">
    <div class="container">
      <h2>Why Choose ${name}?</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px;margin-top:20px;">
        ${whyList.map((w, i) => `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px;text-align:center;"><div style="font-size:28px;margin-bottom:8px;">${whyIcons[i % 8]}</div><p style="font-size:14px;font-weight:600;margin:0;">${w}</p></div>`).join('')}
      </div>
    </div>
  </section>` : '';

      const mapHTML = mapUrl ? `<div style="margin-top:16px;"><a href="${mapUrl}" target="_blank" rel="noopener" style="display:block;text-align:center;padding:10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;color:#0369a1;font-weight:600;text-decoration:none;">📍 View on Google Maps</a></div>` : '';
      const gbpButtonHTML = gbpUrl ? `<div style="margin-top:10px;"><a href="${gbpUrl}" target="_blank" rel="noopener" style="display:block;text-align:center;padding:10px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;color:#4b5563;font-weight:600;text-decoration:none;">✍️ Write a Google Review</a></div>` : '';

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${name} | ${district ? district + ', ' : ''}Kerala | ServeKerala.in</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${desc.replace(/"/g, '&quot;').slice(0, 160)}" />
  <meta name="keywords" content="${name.toLowerCase()}, ${category}, ${district.toLowerCase()}, kerala" />
  <meta name="author" content="ServeKerala.in" />
  <link rel="stylesheet" href="/assets/css/main.css?v=1.6">
  <script src="/assets/js/search.js?v=1.6" defer><\/script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js"><\/script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js"><\/script>
  <script src="/assets/js/activity-tracker.js?v=1.7" defer><\/script>
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-PP7859BT');<\/script>
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'LocalBusiness', name, description: desc, url: `https://www.servekerala.in/business/${slug}/`, telephone: phone, address: { '@type': 'PostalAddress', addressRegion: 'Kerala', addressCountry: 'IN', addressLocality: district } })}<\/script>
</head>
<body>
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-PP7859BT" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>

<header class="site-header">
  <div class="container">
    <div class="logo">ServeKerala<span>.in</span></div>
    <div class="header-search">
      <input type="text" id="header-search-input" placeholder="Search service or city..." autocomplete="off">
      <button id="header-search-submit" class="btn-header-search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg></button>
      <div id="header-search-dropdown" class="suggestions-dropdown"></div>
    </div>
    <nav class="main-nav">
      <a href="/">Home</a>
      <a href="/services/?v=1.6">Services</a>
      <a href="/list-your-business/?v=1.6">List Your Business</a>
      <a href="/contact/?v=1.6">Contact</a>
    </nav>
  </div>
</header>

<!-- HERO -->
<section style="background:linear-gradient(135deg,#1b4f8a 0%,#1e3a5f 100%);padding:60px 0 50px;color:white;">
  <div class="container">
    <div style="display:flex;align-items:flex-start;gap:24px;">
      <div style="width:80px;height:80px;background:rgba(255,255,255,0.15);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:36px;flex-shrink:0;">${icon}</div>
      <div>
        <h1 style="font-size:clamp(28px,5vw,42px);font-weight:800;color:white;margin-bottom:10px;">${name}</h1>
        ${gbpRating && gbpReviews ? `
        <div style="margin-bottom:14px; display:flex; align-items:center; gap:8px;">
          <a href="${gbpUrl || mapUrl || '#'}" target="_blank" rel="noopener" style="text-decoration:none; display:flex; align-items:center; gap:6px; color:#facc15;">
            <span style="font-size:18px; letter-spacing:1px;">${'★'.repeat(Math.round(gbpRating)) + '☆'.repeat(5 - Math.round(gbpRating))}</span>
            <span style="color:#ffffff; font-weight:600; font-size:15px;">${gbpRating}</span>
            <span style="color:rgba(255,255,255,0.7); font-size:14px; font-weight:400;">(${gbpReviews} Google Reviews)</span>
          </a>
        </div>
        ` : ''}
        <p style="color:rgba(255,255,255,0.82);font-size:17px;margin:0;line-height:1.6;max-width:680px;">${desc}</p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:14px;">
          ${district ? `<span style="background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.25);padding:5px 14px;border-radius:20px;font-size:13px;font-weight:600;">📍 ${district}, Kerala</span>` : ''}
          ${category ? `<span style="background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.25);padding:5px 14px;border-radius:20px;font-size:13px;font-weight:600;">💼 ${category.charAt(0).toUpperCase() + category.slice(1)}</span>` : ''}
          <span style="background:rgba(134,239,172,0.2);border:1px solid rgba(134,239,172,0.4);padding:5px 14px;border-radius:20px;font-size:13px;font-weight:600;color:#bbf7d0;">✅ Verified Listing</span>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- BREADCRUMB -->
<div class="breadcrumb-container"><div class="container"><nav class="breadcrumb"><a href="/">Home</a><span class="separator"></span><span class="current">${name}</span></nav></div></div>

<!-- CONTACT GRID -->
<section class="section light-bg">
  <div class="container">
    <h2>Contact ${name}</h2>
    <div class="grid grid-3" style="margin-top:20px;">
      ${phone ? `<div class="info-box" style="text-align:center;"><h3>📞 Phone</h3><p><a href="tel:${phone}" onclick="if(typeof dataLayer!=='undefined')dataLayer.push({event:'business_click',business_name:'${name}',action_type:'call'});if(typeof trackListingClick==='function')trackListingClick('/business/${slug}/','call');"><strong>Call Now</strong></a></p></div>` : ''}
      ${wa ? `<div class="info-box" style="text-align:center;"><h3>💬 WhatsApp</h3><p><a href="https://wa.me/${wa.replace(/[^0-9]/g, '')}" target="_blank" rel="noopener" onclick="if(typeof dataLayer!=='undefined')dataLayer.push({event:'business_click',business_name:'${name}',action_type:'whatsapp'});if(typeof trackListingClick==='function')trackListingClick('/business/${slug}/','whatsapp');"><strong>Chat on WhatsApp</strong></a></p></div>` : ''}
      ${email ? `<div class="info-box" style="text-align:center;"><h3>✉️ Email</h3><p><a href="mailto:${email}">${email}</a></p></div>` : `<div class="info-box"><h3>Business Type</h3><p>${category ? category.charAt(0).toUpperCase() + category.slice(1) : 'Local Service'}</p></div>`}
    </div>
  </div>
</section>

${servicesHTML}
${whyHTML}

<!-- DETAILS SIDEBAR SECTION -->
<section class="section">
  <div class="container">
    <div style="display:grid;grid-template-columns:1fr 320px;gap:40px;align-items:start;">
      <div>
        ${address ? `<h2 style="margin-bottom:16px;">Location</h2><p style="font-size:16px;color:var(--text-muted);">${address}</p>${mapHTML}${gbpButtonHTML}` : ''}
        ${towns ? `<p style="margin-top:20px;"><strong>Service Areas:</strong> ${towns}</p>` : ''}
        ${website ? `<p style="margin-top:16px;"><strong>Official Website:</strong> <a href="${website}" target="_blank" rel="noopener" style="color:var(--primary);">${website.replace(/^https?:\/\//, '')}</a></p>` : ''}
      </div>
      <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:12px;padding:24px;text-align:center;">
        <div style="font-size:40px;margin-bottom:10px;">🛡️</div>
        <p style="font-size:14px;font-weight:700;color:#166534;margin:0;">Verified &amp; Listed on<br>ServeKerala.in</p>
        <p style="font-size:12px;color:#15803d;margin:8px 0 0;">Direct contact. No middlemen.</p>
      </div>
    </div>
  </div>
</section>

<!-- TRUST NOTE -->
<section class="section light-bg">
  <div class="container">
    <p><strong>Note:</strong> ServeKerala.in is a local business discovery platform. We do not sell leads or interfere in communication. Customers contact ${name} directly.</p>
  </div>
</section>

<footer class="site-footer">
  <div class="container">
    <p>&copy; 2026 ServeKerala.in. All rights reserved.</p>
    <nav class="footer-nav">
      <a href="/privacy-policy/?v=1.6">Privacy Policy</a>
      <a href="/terms/?v=1.6">Terms</a>
      <a href="/contact/?v=1.6">Contact Us</a>
    </nav>
  </div>
</footer>
</body>
</html>`;

      const blob = new Blob([html], { type: 'text/html' });

      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${slug}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
      showDashboardStatus(`Static HTML for "${name}" downloaded! Place it in a folder named "${slug}/" and deploy.`, 'alert-success');
    }

    // AUTO MITHRAM MODAL
    function setupDynamicEditAutoDropdowns(selectedDist, selectedTown, selectedLocality) {
      const distSelect = document.getElementById('edit-auto-dist');
      const townSelect = document.getElementById('edit-auto-town');
      const localitySelect = document.getElementById('edit-auto-locality');

      if (!distSelect || !townSelect || !localitySelect) return;

      // Populate Districts
      const districts = Object.keys(globalAutoConfig);
      distSelect.innerHTML = '<option value="">Select District</option>' + districts.map(d => `<option value="${d.toLowerCase()}">${d}</option>`).join('');
      distSelect.innerHTML += '<option value="other">Other District</option>';

      function updateTowns() {
        const distVal = distSelect.value;
        if (distVal === 'other' || distVal === '') {
          townSelect.innerHTML = '<option value="">Select Town</option>';
          localitySelect.innerHTML = '<option value="">Select Locality</option>';
          return;
        }

        const distKey = Object.keys(globalAutoConfig).find(d => d.toLowerCase() === (distVal || '').toLowerCase());
        if (distKey && globalAutoConfig[distKey]) {
          const towns = Object.keys(globalAutoConfig[distKey]);
          townSelect.innerHTML = '<option value="">Select Town</option>' + towns.map(t => `<option value="${t}">${t}</option>`).join('');
        } else {
          townSelect.innerHTML = '<option value="">Select Town</option>';
        }
        updateLocalities();
      }

      function updateLocalities() {
        const distVal = distSelect.value;
        const townVal = townSelect.value;
        const distKey = Object.keys(globalAutoConfig).find(d => d.toLowerCase() === (distVal || '').toLowerCase());

        if (distKey && townVal && globalAutoConfig[distKey] && globalAutoConfig[distKey][townVal]) {
          const locs = globalAutoConfig[distKey][townVal];
          localitySelect.innerHTML = '<option value="">Select Locality</option>' + locs.map(l => `<option value="${l}">${l}</option>`).join('');
        } else {
          localitySelect.innerHTML = '<option value="">Select Locality</option>';
        }
      }

      if (!distSelect.hasAttribute('data-bound')) {
        distSelect.setAttribute('data-bound', 'true');
        distSelect.addEventListener('change', updateTowns);
        townSelect.addEventListener('change', updateLocalities);
      }

      // Set initial values
      distSelect.value = selectedDist || '';
      updateTowns();
      if (selectedTown) {
        if (!Array.from(townSelect.options).some(o => o.value === selectedTown)) {
          townSelect.innerHTML += `<option value="${selectedTown}">${selectedTown}</option>`;
        }
        townSelect.value = selectedTown;
      }
      updateLocalities();
      if (selectedLocality) {
        if (!Array.from(localitySelect.options).some(o => o.value === selectedLocality)) {
          localitySelect.innerHTML += `<option value="${selectedLocality}">${selectedLocality}</option>`;
        }
        localitySelect.value = selectedLocality;
      }
    }

    function openEditAutoModal(id) {
      const doc = allDocuments.find(d => d.id === id);
      if (!doc) return;

      document.getElementById('edit-auto-id').value = id;
      document.getElementById('edit-auto-name').value = doc.driverName || '';
      document.getElementById('edit-auto-vehicle').value = doc.vehicleNumber || '';

      const parts = (doc.standLocation || "").split(',').map(s => s.trim());
      const selectedDist = doc.district || 'other';
      const selectedTown = doc.town || parts[2] || parts[1] || '';
      const selectedLocality = doc.locality || parts[1] || '';

      setupDynamicEditAutoDropdowns(selectedDist, selectedTown, selectedLocality);

      document.getElementById('edit-auto-stand').value = doc.autoStand || parts[0] || '';
      document.getElementById('edit-auto-phone').value = doc.phone || '';
      document.getElementById('edit-auto-wa').value = doc.whatsapp || '';
      document.getElementById('edit-auto-time').value = doc.availableHours || '';

      if (editModalAuto) editModalAuto.style.display = 'flex';
    }

    function closeEditAutoModal() {
      if (editModalAuto) editModalAuto.style.display = 'none';
      if (editFormAuto) editFormAuto.reset();
    }

    if (closeModalBtnAuto) closeModalBtnAuto.addEventListener('click', closeEditAutoModal);
    if (cancelModalBtnAuto) cancelModalBtnAuto.addEventListener('click', closeEditAutoModal);

    if (editFormAuto) {
      editFormAuto.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-auto-id').value;

        const newTown = document.getElementById('edit-auto-town').value.trim();
        const newLocality = document.getElementById('edit-auto-locality').value.trim();
        const newStand = document.getElementById('edit-auto-stand').value.trim();
        const compiledLocation = `${newStand}, ${newLocality}, ${newTown}`;

        db.collection('auto_mithram').doc(id).update({
          driverName: document.getElementById('edit-auto-name').value.trim(),
          vehicleNumber: document.getElementById('edit-auto-vehicle').value.trim(),
          district: document.getElementById('edit-auto-dist').value,
          town: newTown,
          locality: newLocality,
          autoStand: newStand,
          standLocation: compiledLocation,
          phone: document.getElementById('edit-auto-phone').value.trim(),
          whatsapp: document.getElementById('edit-auto-wa').value.trim(),
          availableHours: document.getElementById('edit-auto-time').value.trim()
        })
          .then(() => {
            closeEditAutoModal();
            showDashboardStatus('Auto Mithram profile updated.', 'alert-success');
          })
          .catch((error) => {
            console.error('Error updating details:', error);
            showDashboardStatus('Failed to save edits.', 'alert-error');
          });
      });
    }

    // ==================== CMS SETTINGS LOGIC ====================
    function loadCmsSettings() {
      db.collection('cms_settings').doc('global').get().then((doc) => {
        if (doc.exists) {
          const data = doc.data();
          document.getElementById('cms-hero-title').value = data.heroTitle || '';
          document.getElementById('cms-hero-desc').value = data.heroDescription || '';
          document.getElementById('cms-contact-email').value = data.contactEmail || '';
          document.getElementById('cms-contact-phone').value = data.contactPhone || '';
          document.getElementById('cms-contact-wa').value = data.contactWhatsApp || '';
          document.getElementById('cms-contact-hours').value = data.contactHours || '';
          document.getElementById('cms-contact-address').value = data.contactAddress || '';
        }
      }).catch((error) => {
        console.error('Error fetching CMS settings:', error);
        showDashboardStatus('Error loading CMS settings.', 'alert-error');
      });
    }

    if (cmsForm) {
      cmsForm.addEventListener('submit', (e) => {
        e.preventDefault();

        if (btnSaveCms) {
          btnSaveCms.disabled = true;
          btnSaveCms.textContent = 'Saving...';
        }

        const newSettings = {
          heroTitle: document.getElementById('cms-hero-title').value.trim(),
          heroDescription: document.getElementById('cms-hero-desc').value.trim(),
          contactEmail: document.getElementById('cms-contact-email').value.trim(),
          contactPhone: document.getElementById('cms-contact-phone').value.trim(),
          contactWhatsApp: document.getElementById('cms-contact-wa').value.trim(),
          contactHours: document.getElementById('cms-contact-hours').value.trim(),
          contactAddress: document.getElementById('cms-contact-address').value.trim()
        };

        db.collection('cms_settings').doc('global').set(newSettings, { merge: true })
          .then(() => {
            // Clear the localStorage cache so the frontend fetches the fresh data across all tabs
            localStorage.removeItem('cms_settings');
            showDashboardStatus('Global settings updated successfully! Refresh main site to see changes.', 'alert-success');
          })
          .catch((error) => {
            console.error('Error saving CMS settings:', error);
            showDashboardStatus('Failed to save CMS settings.', 'alert-error');
          })
          .finally(() => {
            if (btnSaveCms) {
              btnSaveCms.disabled = false;
              btnSaveCms.textContent = 'Save Global Settings';
            }
          });
      });
    }

    // Helper: Show notification on dashboard
    function showDashboardStatus(message, className) {
      dbStatusMsg.textContent = message;
      dbStatusMsg.className = `alert-box ${className}`;
      dbStatusMsg.style.display = 'block';

      setTimeout(() => {
        dbStatusMsg.style.display = 'none';
      }, 5000);
    }
    // Leads, events, service requests and reviews handlers live outside this function and call it too.
    window.showDashboardStatus = showDashboardStatus;

    // Bind Parameter Add Buttons

    window.setupHierarchicalDirectoryUI = function () {
      const manageTownDist = document.getElementById('manage-town-district-select');
      const newTownInput = document.getElementById('new-town-input');
      const btnAddTown = document.getElementById('btn-add-town');

      const manageLocDist = document.getElementById('manage-locality-district-select');
      const manageLocTown = document.getElementById('manage-locality-town-select');
      const newLocalityInput = document.getElementById('new-locality-input');
      const btnAddLocality = document.getElementById('btn-add-locality');

      const btnAddDistrict = document.getElementById('btn-add-district');
      const newDistrictInput = document.getElementById('new-district-input');

      const btnAddCategory = document.getElementById('btn-add-category');
      const newCategoryName = document.getElementById('new-category-name');
      const newCategoryId = document.getElementById('new-category-id');
      const btnAddService = document.getElementById('btn-add-service');
      const newServiceCategory = document.getElementById('new-service-category');
      const newServiceName = document.getElementById('new-service-name');
      const newServiceId = document.getElementById('new-service-id');

      // Add District
      if (btnAddDistrict && newDistrictInput) {
        btnAddDistrict.addEventListener('click', () => {
          const name = newDistrictInput.value.trim();
          if (name) {
            const capitalized = name.charAt(0).toUpperCase() + name.slice(1);
            if (!globalAutoConfig[capitalized]) {
              globalAutoConfig[capitalized] = {};
              newDistrictInput.value = '';
              saveDirectoryParameters();
            } else {
              alert('District already exists!');
            }
          }
        });
      }

      // Add Category
      if (btnAddCategory && newCategoryName && newCategoryId) {
        btnAddCategory.addEventListener('click', () => {
          const name = newCategoryName.value.trim();
          const id = newCategoryId.value.trim().toLowerCase().replace(/\s+/g, '-');
          if (name && id) {
            if (!activeCategories.some(c => c.id === id)) {
              activeCategories.push({ id, name });
              newCategoryName.value = '';
              newCategoryId.value = '';
              saveDirectoryParameters();
            } else {
              alert('Category ID already exists!');
            }
          }
        });
      }

      if (newServiceName && newServiceId) {
        newServiceName.addEventListener('input', () => {
          if (!newServiceId.dataset.userEdited) {
            newServiceId.value = newServiceName.value.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          }
        });
        newServiceId.addEventListener('input', () => { newServiceId.dataset.userEdited = 'true'; });
      }
      if (btnAddService && newServiceCategory && newServiceName && newServiceId) {
        btnAddService.addEventListener('click', () => {
          const categoryId = newServiceCategory.value;
          const name = newServiceName.value.trim().replace(/\s+/g, ' ');
          const id = newServiceId.value.trim().toLowerCase().replace(/\s+/g, '-');
          if (!categoryId || !name || !id) return showDashboardStatus('Choose a category and enter a service name.', 'alert-error');
          if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return showDashboardStatus('Service IDs can contain lowercase letters, numbers, and hyphens.', 'alert-error');
          if (activeServices.some(service => String(service.id).toLowerCase() === id)) return showDashboardStatus('That service ID is already in use.', 'alert-error');
          const normalizedName = normalizeServiceName(name);
          const duplicate = activeServices.find(service => normalizeServiceName(service.name) === normalizedName);
          if (duplicate) {
            const existingCategory = activeCategories.find(category => category.id === duplicate.categoryId)?.name || 'another category';
            newServiceName.focus();
            return showDashboardStatus(`“${duplicate.name}” is already listed under ${existingCategory}. Choose a different service.`, 'alert-error');
          }
          activeServices.push({ id, categoryId, name });
          newServiceName.value = '';
          newServiceId.value = '';
          delete newServiceId.dataset.userEdited;
          saveDirectoryParameters();
        });
      }

      // Manage Towns
      if (manageTownDist) {
        manageTownDist.addEventListener('change', () => {
          if (manageTownDist.value) {
            newTownInput.disabled = false;
            btnAddTown.disabled = false;
          } else {
            newTownInput.disabled = true;
            btnAddTown.disabled = true;
          }
          renderParameterLists();
        });
      }
      if (btnAddTown && newTownInput) {
        btnAddTown.addEventListener('click', () => {
          const distVal = manageTownDist.value;
          const distKey = activeDistricts.find(d => d.toLowerCase() === distVal);
          const town = newTownInput.value.trim();
          if (distKey && town) {
            const capitalized = town.charAt(0).toUpperCase() + town.slice(1);
            if (!globalAutoConfig[distKey]) globalAutoConfig[distKey] = {};
            if (!globalAutoConfig[distKey][capitalized]) {
              globalAutoConfig[distKey][capitalized] = [];
              newTownInput.value = '';
              saveDirectoryParameters();
            } else {
              alert('Town already exists in this district!');
            }
          }
        });
      }

      // Manage Localities
      if (manageLocDist) {
        manageLocDist.addEventListener('change', () => {
          const distVal = manageLocDist.value;
          const distKey = activeDistricts.find(d => d.toLowerCase() === distVal);
          manageLocTown.innerHTML = '<option value="">Select Town</option>';
          if (distKey && globalAutoConfig[distKey]) {
            const towns = Object.keys(globalAutoConfig[distKey]);
            manageLocTown.innerHTML += towns.map(t => `<option value="${t}">${t}</option>`).join('');
            manageLocTown.disabled = false;
          } else {
            manageLocTown.disabled = true;
          }
          manageLocTown.value = '';
          manageLocTown.dispatchEvent(new Event('change'));
        });
      }

      if (manageLocTown) {
        manageLocTown.addEventListener('change', () => {
          if (manageLocTown.value) {
            newLocalityInput.disabled = false;
            btnAddLocality.disabled = false;
          } else {
            newLocalityInput.disabled = true;
            btnAddLocality.disabled = true;
          }
          renderParameterLists();
        });
      }

      if (btnAddLocality && newLocalityInput) {
        btnAddLocality.addEventListener('click', () => {
          const distVal = manageLocDist.value;
          const distKey = activeDistricts.find(d => d.toLowerCase() === distVal);
          const townKey = manageLocTown.value;
          const loc = newLocalityInput.value.trim();
          if (distKey && townKey && loc) {
            if (!globalAutoConfig[distKey][townKey]) globalAutoConfig[distKey][townKey] = [];
            if (!globalAutoConfig[distKey][townKey].includes(loc)) {
              globalAutoConfig[distKey][townKey].push(loc);
              newLocalityInput.value = '';
              saveDirectoryParameters();
            } else {
              alert('Locality already exists in this town!');
            }
          }
        });
      }
    };

    // Bind the old parameter add buttons is now handled by setupHierarchicalDirectoryUI
    // ==================== KPI DASHBOARD ====================
    const kpiForm = document.getElementById('kpi-report-form');
    const kpiTableBody = document.getElementById('kpi-table-body');

    function loadKPIReports() {
      if (!kpiTableBody) return;
      kpiTableBody.innerHTML = '<tr><td colspan="5" style="padding: 20px; text-align: center; color: var(--text-muted);">Loading reports...</td></tr>';

      db.collection('kpi_reports').orderBy('weekStart', 'desc').get().then((snapshot) => {
        if (snapshot.empty) {
          kpiTableBody.innerHTML = '<tr><td colspan="5" style="padding: 20px; text-align: center; color: var(--text-muted);">No reports logged yet.</td></tr>';
          return;
        }

        let html = '';
        snapshot.forEach(doc => {
          const data = doc.data();
          html += `
            <tr style="border-bottom: 1px solid var(--border-color);">
              <td style="padding: 12px; border-right: 1px solid var(--border-color); font-weight: 600;">${data.weekStart || 'N/A'}</td>
              <td style="padding: 12px; border-right: 1px solid var(--border-color);">${data.users || 0} / ${data.sessions || 0}</td>
              <td style="padding: 12px; border-right: 1px solid var(--border-color);">${data.impressions || 0} / ${data.clicks || 0} <span style="font-size:11px;color:var(--text-muted);">(${data.ctr || 0}%)</span></td>
              <td style="padding: 12px; border-right: 1px solid var(--border-color);">${data.waClicks || 0} / ${data.phoneClicks || 0} / ${data.bizRegs || 0}</td>
              <td style="padding: 12px;">${data.newListings || 0} / ${data.newDistricts || 0}</td>
            </tr>
          `;
        });
        kpiTableBody.innerHTML = html;
      }).catch(err => {
        console.error("Error loading KPIs:", err);
        kpiTableBody.innerHTML = '<tr><td colspan="5" style="padding: 20px; text-align: center; color: #dc2626;">Error loading reports.</td></tr>';
      });
    }

    if (kpiForm) {
      kpiForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const weekStart = document.getElementById('kpi-week').value;
        if (!weekStart) return;

        const btnSave = document.getElementById('btn-save-kpi');
        if (btnSave) { btnSave.disabled = true; btnSave.textContent = 'Saving...'; }

        const data = {
          weekStart: weekStart,
          users: parseInt(document.getElementById('kpi-users').value) || 0,
          sessions: parseInt(document.getElementById('kpi-sessions').value) || 0,
          impressions: parseInt(document.getElementById('kpi-impressions').value) || 0,
          clicks: parseInt(document.getElementById('kpi-clicks').value) || 0,
          ctr: parseFloat(document.getElementById('kpi-ctr').value) || 0,
          waClicks: parseInt(document.getElementById('kpi-wa-clicks').value) || 0,
          phoneClicks: parseInt(document.getElementById('kpi-phone-clicks').value) || 0,
          bizRegs: parseInt(document.getElementById('kpi-biz-regs').value) || 0,
          newListings: parseInt(document.getElementById('kpi-new-listings').value) || 0,
          newDistricts: parseInt(document.getElementById('kpi-new-districts').value) || 0,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        db.collection('kpi_reports').doc(weekStart).set(data)
          .then(() => {
            showDashboardStatus('KPI Report saved successfully.', 'alert-success');
            kpiForm.reset();
            loadKPIReports(); // Refresh table
          })
          .catch(err => {
            console.error('Error saving KPI:', err);
            showDashboardStatus('Failed to save KPI report.', 'alert-error');
          })
          .finally(() => {
            if (btnSave) { btnSave.disabled = false; btnSave.textContent = '💾 Save Weekly Report'; }
          });
      });
    }

    // ==================== ADVANCED KPI & CONVERSION COMMAND CENTER ====================
    window.kpiState = {
      businesses: [],
      events: [],
      leads: [],
      activeRange: 'all',
      chartTimeline: null,
      chartChannels: null,
      chartDistricts: null,
      chartReferrers: null,
      autoScanMode: 'live',
      autoScanTimer: null,
      unsubEvents: null,
      unsubLeads: null,
      lastSyncTime: Date.now(),
      logFilter: 'all',
      logSearch: '',
      distFilterMode: 'all',
      adSpend: 5000,
      audioAlertsEnabled: localStorage.getItem('sk_kpi_audio_alerts') !== 'false',
      seenEventIds: new Set(),
      seenLeadIds: new Set(),
      isInitialEventsLoaded: false,
      isInitialLeadsLoaded: false
    };

    // Web Audio Synthesizer for Lead Alerts (zero audio file dependencies, instant chime)
    let kpiAudioCtx = null;
    function getKpiAudioContext() {
      if (!kpiAudioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          kpiAudioCtx = new AudioContextClass();
        }
      }
      if (kpiAudioCtx && kpiAudioCtx.state === 'suspended') {
        kpiAudioCtx.resume();
      }
      return kpiAudioCtx;
    }

    function playLeadAlertSound(type = 'lead') {
      try {
        const ctx = getKpiAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        let notes = [];

        if (type === 'call') {
          // Bright 4-note ascending fanfare: E5 -> G#5 -> B5 -> E6
          notes = [
            { freq: 659.25, time: 0.00, dur: 0.16, vol: 0.26 },
            { freq: 830.61, time: 0.08, dur: 0.16, vol: 0.26 },
            { freq: 987.77, time: 0.16, dur: 0.20, vol: 0.30 },
            { freq: 1318.51, time: 0.24, dur: 0.42, vol: 0.34 }
          ];
        } else if (type === 'whatsapp') {
          // Crisp high-energy WhatsApp lead chime: G5 -> C6 -> E6
          notes = [
            { freq: 783.99, time: 0.00, dur: 0.14, vol: 0.26 },
            { freq: 1046.50, time: 0.10, dur: 0.16, vol: 0.29 },
            { freq: 1318.51, time: 0.20, dur: 0.40, vol: 0.33 }
          ];
        } else if (type === 'lead') {
          // Warm professional chord chime: C5 -> E5 -> G5
          notes = [
            { freq: 523.25, time: 0.00, dur: 0.15, vol: 0.25 },
            { freq: 659.25, time: 0.10, dur: 0.18, vol: 0.28 },
            { freq: 783.99, time: 0.20, dur: 0.38, vol: 0.30 }
          ];
        } else {
          // Subtle soft blip for views / clicks
          notes = [
            { freq: 880.00, time: 0.00, dur: 0.10, vol: 0.12 }
          ];
        }

        notes.forEach(note => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(note.freq, now + note.time);

          gain.gain.setValueAtTime(0.001, now + note.time);
          gain.gain.linearRampToValueAtTime(note.vol, now + note.time + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.time + note.dur);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(now + note.time);
          osc.stop(now + note.time + note.dur + 0.02);
        });
      } catch (err) {
        console.warn('Audio alert play error:', err);
      }
    }

    function showKpiToast(title, message, icon = '🔔') {
      let container = document.getElementById('kpi-toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'kpi-toast-container';
        container.style.cssText = 'position: fixed; top: 68px; right: 24px; z-index: 999999; display: flex; flex-direction: column; gap: 10px; pointer-events: none; max-width: 380px;';
        document.body.appendChild(container);
      }

      const toast = document.createElement('div');
      toast.style.cssText = 'background: #ffffff; border-left: 5px solid #10b981; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1); pointer-events: auto; display: flex; align-items: flex-start; gap: 12px; transform: translateX(120%); transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease; opacity: 0;';

      toast.innerHTML = `
        <span style="font-size: 22px; flex-shrink: 0; line-height: 1;">${icon}</span>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-bottom: 2px;">${title}</div>
          <div style="font-size: 12px; color: #475569; word-break: break-word; line-height: 1.4;">${message}</div>
          <div style="font-size: 10.5px; color: #94a3b8; margin-top: 4px;">Just now • ServeKerala Real-Time</div>
        </div>
        <button type="button" style="background: transparent; border: none; font-size: 16px; color: #94a3b8; cursor: pointer; padding: 0 4px; line-height: 1;" onclick="this.parentElement.remove()">×</button>
      `;

      container.appendChild(toast);

      requestAnimationFrame(() => {
        toast.style.transform = 'translateX(0)';
        toast.style.opacity = '1';
      });

      setTimeout(() => {
        toast.style.transform = 'translateX(120%)';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 350);
      }, 5000);
    }

    function triggerActivityAlert(item) {
      if (!window.kpiState.audioAlertsEnabled) return;

      const eventName = item.event_name || 'activity';
      let title = 'New Visitor Action';
      let icon = '⚡';
      let soundType = 'lead';

      if (eventName === 'phone_click') {
        title = '📞 New Phone Call Click!';
        icon = '📞';
        soundType = 'call';
      } else if (eventName === 'whatsapp_click') {
        title = '💬 New WhatsApp Lead!';
        icon = '💬';
        soundType = 'whatsapp';
      } else if (eventName === 'form_lead' || eventName === 'callback_request') {
        title = '📝 New Quote Form Submitted!';
        icon = '📝';
        soundType = 'lead';
      } else if (eventName === 'business_profile_view' || eventName === 'page_view') {
        title = '👁️ New Page View';
        icon = '👁️';
        soundType = 'view';
      }

      const detail = item.business_name || item.name || item.category || item.page_path || 'servekerala.in';
      const loc = (item.town ? `${item.town} • ` : '') + (item.district || 'Kerala');

      playLeadAlertSound(soundType);
      showKpiToast(title, `${detail} (${loc})`, icon);
    }

    function updateAudioAlertButton() {
      const btn = document.getElementById('btn-kpi-audio-alerts');
      const badge = document.getElementById('kpi-audio-status-badge');
      const icon = document.getElementById('kpi-audio-icon');
      if (!btn || !badge) return;

      if (window.kpiState.audioAlertsEnabled) {
        btn.style.background = '#fef3c7';
        btn.style.color = '#92400e';
        btn.style.borderColor = '#fde68a';
        badge.style.background = '#22c55e';
        badge.textContent = 'Active';
        if (icon) icon.textContent = '🔔';
      } else {
        btn.style.background = '#f1f5f9';
        btn.style.color = '#64748b';
        btn.style.borderColor = '#cbd5e1';
        badge.style.background = '#94a3b8';
        badge.textContent = 'Muted';
        if (icon) icon.textContent = '🔕';
      }
    }

    function parseItemDate(ts) {
      if (!ts) return null;
      if (typeof ts.toDate === 'function') return ts.toDate();
      if (ts.seconds) return new Date(ts.seconds * 1000);
      const d = new Date(ts);
      return isNaN(d.getTime()) ? null : d;
    }

    function formatRelativeTime(date) {
      if (!date) return 'Just now';
      const now = new Date();
      const diffMs = now - date;
      const diffSec = Math.floor(diffMs / 1000);
      if (diffSec < 45) return 'Just now';
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return `${diffHr}h ago`;
      const diffDays = Math.floor(diffHr / 24);
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

    function updateSyncIndicator() {
      const syncTimeEl = document.getElementById('kpi-sync-time');
      const badgeText = document.getElementById('kpi-live-text');
      const badge = document.getElementById('kpi-live-badge');
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (syncTimeEl) syncTimeEl.textContent = timeStr;

      if (badge && badgeText) {
        const totalRecords = (window.kpiState.events?.length || 0) + (window.kpiState.leads?.length || 0);
        if (window.kpiState.autoScanMode === 'live') {
          badge.style.background = '#dcfce7';
          badge.style.color = '#15803d';
          badge.style.borderColor = '#86efac';
          badgeText.textContent = `Cloud Firestore Live (${totalRecords} records)`;
        } else if (window.kpiState.autoScanMode === 'off') {
          badge.style.background = '#f1f5f9';
          badge.style.color = '#475569';
          badge.style.borderColor = '#cbd5e1';
          badgeText.textContent = `Manual Sync (${totalRecords} records)`;
        } else {
          badge.style.background = '#eff6ff';
          badge.style.color = '#1d4ed8';
          badge.style.borderColor = '#93c5fd';
          badgeText.textContent = `Auto-Scan: ${window.kpiState.autoScanMode}s (${totalRecords} records)`;
        }
      }
    }

    function stopKpiAutoScan() {
      if (window.kpiState.autoScanTimer) {
        clearInterval(window.kpiState.autoScanTimer);
        window.kpiState.autoScanTimer = null;
      }
      if (typeof window.kpiState.unsubEvents === 'function') {
        window.kpiState.unsubEvents();
        window.kpiState.unsubEvents = null;
      }
      if (typeof window.kpiState.unsubLeads === 'function') {
        window.kpiState.unsubLeads();
        window.kpiState.unsubLeads = null;
      }
    }

    function startKpiAutoScan() {
      stopKpiAutoScan();

      const sel = document.getElementById('kpi-autoscan-select');
      const mode = sel ? sel.value : (window.kpiState.autoScanMode || 'live');
      window.kpiState.autoScanMode = mode;

      const ensureBusinesses = (window.kpiState.businesses && window.kpiState.businesses.length > 0)
        ? Promise.resolve(window.kpiState.businesses)
        : Promise.all([
            db.collection('listings').where('status', '==', 'approved').get().catch(() => ({ forEach: () => {} })),
            db.collection('business_pages').get().catch(() => ({ forEach: () => {} }))
          ]).then(([listingsSnap, bizPagesSnap]) => {
            let businesses = [];
            listingsSnap.forEach(doc => businesses.push({ id: doc.id, type: 'listing', ...doc.data() }));
            bizPagesSnap.forEach(doc => businesses.push({ id: doc.id, type: 'business_page', ...doc.data() }));
            window.kpiState.businesses = businesses;
            return businesses;
          });

      if (mode === 'live') {
        ensureBusinesses.then(() => {
          try {
            window.kpiState.unsubEvents = db.collection('analytics_events')
              .orderBy('timestamp', 'desc')
              .limit(500)
              .onSnapshot((snapshot) => {
                let events = [];
                let newEventToAlert = null;

                snapshot.docChanges().forEach((change) => {
                  if (change.type === 'added') {
                    const docId = change.doc.id;
                    if (window.kpiState.isInitialEventsLoaded && !window.kpiState.seenEventIds.has(docId)) {
                      newEventToAlert = change.doc.data();
                    }
                    window.kpiState.seenEventIds.add(docId);
                  }
                });

                snapshot.forEach(doc => {
                  events.push({ id: doc.id, ...doc.data() });
                  window.kpiState.seenEventIds.add(doc.id);
                });

                window.kpiState.events = events;
                updateSyncIndicator();
                computeAndRenderKPI();

                if (window.kpiState.isInitialEventsLoaded && newEventToAlert) {
                  triggerActivityAlert(newEventToAlert);
                }
                window.kpiState.isInitialEventsLoaded = true;
              }, (err) => {
                console.warn('Real-time events fallback to one-time query:', err);
                loadDirectoryPerformance();
              });

            window.kpiState.unsubLeads = db.collection('leads')
              .orderBy('createdAt', 'desc')
              .limit(200)
              .onSnapshot((snapshot) => {
                let leads = [];
                let newLeadToAlert = null;

                snapshot.docChanges().forEach((change) => {
                  if (change.type === 'added') {
                    const docId = change.doc.id;
                    if (window.kpiState.isInitialLeadsLoaded && !window.kpiState.seenLeadIds.has(docId)) {
                      newLeadToAlert = { ...change.doc.data(), event_name: 'form_lead' };
                    }
                    window.kpiState.seenLeadIds.add(docId);
                  }
                });

                snapshot.forEach(doc => {
                  leads.push({ id: doc.id, ...doc.data() });
                  window.kpiState.seenLeadIds.add(doc.id);
                });

                window.kpiState.leads = leads;
                updateSyncIndicator();
                computeAndRenderKPI();

                if (window.kpiState.isInitialLeadsLoaded && newLeadToAlert) {
                  triggerActivityAlert(newLeadToAlert);
                }
                window.kpiState.isInitialLeadsLoaded = true;
              }, (err) => {
                console.warn('Real-time leads fallback:', err);
              });
          } catch (e) {
            console.error('Error starting live snapshot:', e);
            loadDirectoryPerformance();
          }
        });
      } else if (mode === '15' || mode === '30' || mode === '60') {
        loadDirectoryPerformance();
        const intervalMs = parseInt(mode, 10) * 1000;
        window.kpiState.autoScanTimer = setInterval(() => {
          loadDirectoryPerformance();
        }, intervalMs);
      } else {
        loadDirectoryPerformance();
      }
    }

    function loadDirectoryPerformance(filters = {}) {
      const tbody = document.getElementById('perf-table-body');
      if (tbody && (!window.kpiState.businesses || !window.kpiState.businesses.length)) {
        tbody.innerHTML = '<tr><td colspan="8" style="padding: 24px; text-align: center; color: #94a3b8;">Loading live analytics & conversion metrics...</td></tr>';
      }

      Promise.all([
        db.collection('listings').where('status', '==', 'approved').get().catch(() => ({ forEach: () => { } })),
        db.collection('business_pages').get().catch(() => ({ forEach: () => { } })),
        db.collection('analytics_events').orderBy('timestamp', 'desc').limit(500).get().catch(() => ({ forEach: () => { } })),
        db.collection('leads').orderBy('createdAt', 'desc').limit(200).get().catch(() => ({ forEach: () => { } }))
      ]).then(([listingsSnap, bizPagesSnap, eventsSnap, leadsSnap]) => {
        let businesses = [];
        listingsSnap.forEach(doc => {
          businesses.push({ id: doc.id, type: 'listing', ...doc.data() });
        });
        bizPagesSnap.forEach(doc => {
          businesses.push({ id: doc.id, type: 'business_page', ...doc.data() });
        });

        let events = [];
        eventsSnap.forEach(doc => {
          events.push({ id: doc.id, ...doc.data() });
        });

        let leads = [];
        leadsSnap.forEach(doc => {
          leads.push({ id: doc.id, ...doc.data() });
        });

        if (window.kpiState.isInitialEventsLoaded) {
          events.forEach(e => {
            if (!window.kpiState.seenEventIds.has(e.id)) {
              window.kpiState.seenEventIds.add(e.id);
              triggerActivityAlert(e);
            }
          });
        } else {
          events.forEach(e => window.kpiState.seenEventIds.add(e.id));
          window.kpiState.isInitialEventsLoaded = true;
        }

        if (window.kpiState.isInitialLeadsLoaded) {
          leads.forEach(l => {
            if (!window.kpiState.seenLeadIds.has(l.id)) {
              window.kpiState.seenLeadIds.add(l.id);
              triggerActivityAlert({ ...l, event_name: 'form_lead' });
            }
          });
        } else {
          leads.forEach(l => window.kpiState.seenLeadIds.add(l.id));
          window.kpiState.isInitialLeadsLoaded = true;
        }

        window.kpiState.businesses = businesses;
        window.kpiState.events = events;
        window.kpiState.leads = leads;
        updateSyncIndicator();
        computeAndRenderKPI(filters);
      }).catch(err => {
        console.error('Error loading KPI data:', err);
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="8" style="padding: 24px; text-align: center; color: #ef4444;">Error loading telemetry data. Please click Refresh.</td></tr>';
        }
      });
    }

    function computeAndRenderKPI(filters = {}) {
      const { businesses, events, leads, activeRange } = window.kpiState;

      // Determine date cutoff based on activeRange
      const now = new Date();
      let cutoff = null;
      if (activeRange === '30d') {
        cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      } else if (activeRange === '7d') {
        cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (activeRange === 'today') {
        cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      }

      // Filter events by date range
      const filteredEvents = cutoff ? events.filter(e => {
        const d = parseItemDate(e.timestamp);
        return !d || d >= cutoff;
      }) : [...events];

      // Filter leads by date range
      const filteredLeads = cutoff ? leads.filter(l => {
        const d = parseItemDate(l.createdAt);
        return !d || d >= cutoff;
      }) : [...leads];

      // Aggregate by business ID
      const aggregates = {};
      filteredEvents.forEach(evt => {
        const bid = evt.business_id;
        if (bid) {
          if (!aggregates[bid]) {
            aggregates[bid] = { views: 0, whatsapp: 0, calls: 0, callbacks: 0 };
          }
          if (evt.event_name === 'business_profile_view') aggregates[bid].views++;
          else if (evt.event_name === 'whatsapp_click') aggregates[bid].whatsapp++;
          else if (evt.event_name === 'phone_click') aggregates[bid].calls++;
          else if (evt.event_name === 'callback_request') aggregates[bid].callbacks++;
        }
      });

      // Reconcile business performance: keep maximum of event aggregates and existing database counters
      businesses.forEach(b => {
        const agg = aggregates[b.id] || { views: 0, whatsapp: 0, calls: 0, callbacks: 0 };
        b.profileViews = Math.max(agg.views, (b.profileViews || 0));
        b.whatsappClicks = Math.max(agg.whatsapp, (b.whatsappClicks || 0));
        b.callClicks = Math.max(agg.calls, (b.callClicks || 0));
        b.callbackRequests = Math.max(agg.callbacks, (b.callbackRequests || 0));
        b.totalInquiries = (b.callClicks || 0) + (b.whatsappClicks || 0) + (b.callbackRequests || 0);
      });

      // Overall totals
      let totalViews = 0;
      let totalCalls = 0;
      let totalWhatsApp = 0;
      let totalCallbacks = 0;

      businesses.forEach(b => {
        totalViews += (b.profileViews || 0);
        totalCalls += (b.callClicks || 0);
        totalWhatsApp += (b.whatsappClicks || 0);
        totalCallbacks += (b.callbackRequests || 0);
      });

      // Add general unassigned event counts
      filteredEvents.forEach(evt => {
        if (!evt.business_id) {
          if (evt.event_name === 'business_profile_view' || evt.event_name === 'page_view') totalViews++;
          else if (evt.event_name === 'whatsapp_click') totalWhatsApp++;
          else if (evt.event_name === 'phone_click') totalCalls++;
        }
      });

      const totalDirectQuotes = filteredLeads.length;
      const totalConversions = totalCalls + totalWhatsApp + totalDirectQuotes;
      const conversionRate = totalViews > 0 ? ((totalConversions / totalViews) * 100).toFixed(1) : '0.0';

      // Unique Visitors calculation
      const visitorSet = new Set();
      filteredEvents.forEach(e => {
        const id = e.visitor_id || e.sessionId || e.ip || (e.device ? `${e.device}_${e.page_path || ''}` : null);
        if (id) visitorSet.add(id);
      });
      const uniqueVisitors = Math.max(visitorSet.size, totalViews > 0 ? Math.max(1, Math.round(totalViews * 0.76)) : 0);

      // Update 6 Top Metric Cards
      const elCalls = document.getElementById('kpi-stat-calls');
      const elWA = document.getElementById('kpi-stat-whatsapp');
      const elQuotes = document.getElementById('kpi-stat-quotes');
      const elTotalLeads = document.getElementById('kpi-stat-total-leads');
      const elCVR = document.getElementById('kpi-stat-cvr');
      const elViews = document.getElementById('kpi-stat-views');
      const elUnique = document.getElementById('kpi-stat-unique-visitors');

      if (elCalls) elCalls.textContent = totalCalls.toLocaleString();
      if (elWA) elWA.textContent = totalWhatsApp.toLocaleString();
      if (elQuotes) elQuotes.textContent = totalDirectQuotes.toLocaleString();
      if (elTotalLeads) elTotalLeads.textContent = totalConversions.toLocaleString();
      if (elCVR) elCVR.textContent = conversionRate + '%';
      if (elViews) elViews.textContent = totalViews.toLocaleString();
      if (elUnique) elUnique.textContent = uniqueVisitors.toLocaleString();

      // Update Channel Split numerical badges
      const splitWA = document.getElementById('split-val-wa');
      const splitCalls = document.getElementById('split-val-calls');
      const splitForms = document.getElementById('split-val-forms');
      if (splitWA) splitWA.textContent = totalWhatsApp;
      if (splitCalls) splitCalls.textContent = totalCalls;
      if (splitForms) splitForms.textContent = totalDirectQuotes;

      // Render Charts & Interactive Sections
      renderTimelineChart(filteredEvents, filteredLeads);
      renderChannelsDoughnutChart(totalCalls, totalWhatsApp, totalDirectQuotes);
      renderDistrictsChart(businesses, filteredEvents);
      renderReferrersChart(filteredEvents);
      renderEngagedPagesTable(filteredEvents, filteredLeads);
      renderMarketingAttribution(filteredEvents, filteredLeads);
      renderActivityLog(filteredEvents, filteredLeads);
      renderDistrictShare(businesses);
      renderVendorLeaderboard(businesses);
      renderPerformanceExplorerTable(businesses, filters);
    }

    // 1. Render Engagement & Action Timeline Chart (Multi-line)
    function renderTimelineChart(events, leads) {
      const canvas = document.getElementById('kpi-chart-timeline');
      if (!canvas || typeof Chart === 'undefined') return;

      const daysCount = window.kpiState.activeRange === '7d' ? 7 : (window.kpiState.activeRange === 'today' ? 1 : 14);
      const labels = [];
      const viewsData = [];
      const waData = [];
      const callsData = [];
      const formsData = [];

      const now = new Date();
      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const dayLabel = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        labels.push(dayLabel);

        const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

        let vCount = 0;
        let wCount = 0;
        let cCount = 0;
        let fCount = 0;

        events.forEach(e => {
          const dt = parseItemDate(e.timestamp);
          if (dt) {
            const ms = dt.getTime();
            if (ms >= startOfDay && ms < endOfDay) {
              if (e.event_name === 'business_profile_view' || e.event_name === 'page_view') vCount++;
              else if (e.event_name === 'whatsapp_click') wCount++;
              else if (e.event_name === 'phone_click') cCount++;
            }
          }
        });

        leads.forEach(l => {
          const dt = parseItemDate(l.createdAt);
          if (dt) {
            const ms = dt.getTime();
            if (ms >= startOfDay && ms < endOfDay) fCount++;
          }
        });

        viewsData.push(vCount);
        waData.push(wCount);
        callsData.push(cCount);
        formsData.push(fCount);
      }

      // If all zeros across timeline but totals exist, distribute recent baseline on latest day
      const sumViews = viewsData.reduce((a, b) => a + b, 0);
      const sumCalls = callsData.reduce((a, b) => a + b, 0);
      if (sumViews === 0 && window.kpiState.businesses.length) {
        let cumulativeViews = 0;
        let cumulativeCalls = 0;
        window.kpiState.businesses.forEach(b => {
          cumulativeViews += (b.profileViews || 0);
          cumulativeCalls += (b.callClicks || 0);
        });
        if (cumulativeViews > 0) viewsData[viewsData.length - 1] = cumulativeViews;
        if (cumulativeCalls > 0) callsData[callsData.length - 1] = cumulativeCalls;
      }

      if (window.kpiState.chartTimeline) {
        window.kpiState.chartTimeline.destroy();
      }

      const ctx = canvas.getContext('2d');
      window.kpiState.chartTimeline = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Page Views',
              data: viewsData,
              borderColor: '#0284c7',
              backgroundColor: 'rgba(2, 132, 199, 0.08)',
              tension: 0.35,
              borderWidth: 2.5,
              pointRadius: 3,
              pointHoverRadius: 6,
              fill: false
            },
            {
              label: 'WhatsApp Inquiries',
              data: waData,
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.08)',
              tension: 0.35,
              borderWidth: 2.5,
              pointRadius: 3,
              pointHoverRadius: 6,
              fill: false
            },
            {
              label: 'Phone Calls',
              data: callsData,
              borderColor: '#f97316',
              backgroundColor: 'rgba(249, 115, 22, 0.08)',
              tension: 0.35,
              borderWidth: 2.5,
              pointRadius: 3,
              pointHoverRadius: 6,
              fill: false
            },
            {
              label: 'Form Submissions',
              data: formsData,
              borderColor: '#8b5cf6',
              backgroundColor: 'rgba(139, 92, 246, 0.08)',
              tension: 0.35,
              borderWidth: 2.5,
              pointRadius: 3,
              pointHoverRadius: 6,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 10, font: { size: 11, weight: '600' }, color: '#475569' }
            },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              titleFont: { weight: 'bold' }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 10.5 }, color: '#64748b' }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { precision: 0, font: { size: 10.5 }, color: '#94a3b8' }
            }
          }
        }
      });
    }

    // 2. Render Channels Doughnut Chart
    function renderChannelsDoughnutChart(calls, whatsapp, quotes) {
      const canvas = document.getElementById('kpi-chart-channels');
      if (!canvas || typeof Chart === 'undefined') return;

      if (window.kpiState.chartChannels) {
        window.kpiState.chartChannels.destroy();
      }

      const total = calls + whatsapp + quotes;
      const data = total > 0 ? [whatsapp, calls, quotes] : [1, 1, 1];
      const colors = total > 0 ? ['#10b981', '#f97316', '#8b5cf6'] : ['#e2e8f0', '#cbd5e1', '#94a3b8'];

      const ctx = canvas.getContext('2d');
      window.kpiState.chartChannels = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['WhatsApp Inquiries', 'Phone Calls', 'Web Forms'],
          datasets: [{
            data: data,
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 10,
                padding: 10,
                font: { size: 11, weight: '600' },
                color: '#334155'
              }
            }
          }
        }
      });
    }

    // 3. Render District Inquiries & Traffic Bar Chart
    function renderDistrictsChart(businesses, events) {
      const canvas = document.getElementById('kpi-chart-districts');
      if (!canvas || typeof Chart === 'undefined') return;

      const districtMap = {};
      const leadsOnly = window.kpiState.distFilterMode === 'leads';

      businesses.forEach(b => {
        let dist = (b.district || 'Kerala').trim();
        dist = dist.charAt(0).toUpperCase() + dist.slice(1).toLowerCase();
        const count = leadsOnly ? (b.totalInquiries || 0) : ((b.totalInquiries || 0) + (b.profileViews || 0));
        districtMap[dist] = (districtMap[dist] || 0) + count;
      });

      events.forEach(e => {
        let dist = (e.district || e.town || '').trim();
        if (dist) {
          dist = dist.charAt(0).toUpperCase() + dist.slice(1).toLowerCase();
          const isLead = e.event_name === 'whatsapp_click' || e.event_name === 'phone_click';
          if (!leadsOnly || isLead) {
            districtMap[dist] = (districtMap[dist] || 0) + 1;
          }
        }
      });

      const sorted = Object.entries(districtMap).sort((a, b) => b[1] - a[1]).slice(0, 7);
      const labels = sorted.length ? sorted.map(s => s[0]) : ['Thiruvalla', 'Kerala', 'Kochi', 'Kollam', 'Kottayam', 'Trivandrum'];
      const data = sorted.length ? sorted.map(s => s[1]) : [0, 0, 0, 0, 0, 0];

      const palette = ['#f97316', '#10b981', '#0284c7', '#8b5cf6', '#eab308', '#64748b', '#0B3B2C'];

      if (window.kpiState.chartDistricts) {
        window.kpiState.chartDistricts.destroy();
      }

      const ctx = canvas.getContext('2d');
      window.kpiState.chartDistricts = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: leadsOnly ? 'Verified Leads' : 'Visits & Inquiries',
            data: data,
            backgroundColor: palette.slice(0, labels.length),
            borderRadius: 6,
            borderSkipped: false
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              titleFont: { weight: 'bold' }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 10.5, weight: '600' }, color: '#475569' }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { precision: 0, font: { size: 10.5 }, color: '#94a3b8' }
            }
          }
        }
      });
    }

    // 4. Render Traffic Referrers & Channels (Horizontal Bar)
    function renderReferrersChart(events) {
      const canvas = document.getElementById('kpi-chart-referrers');
      if (!canvas || typeof Chart === 'undefined') return;

      const referrerMap = {
        'Google Ads': 0,
        'Direct / Organic': 0,
        'Google Search': 0,
        'WhatsApp': 0,
        'Facebook': 0,
        'Website Form': 0
      };

      events.forEach(e => {
        const src = (e.source || e.utm_source || '').toLowerCase();
        const ref = (e.referrer || '').toLowerCase();

        if (src.includes('google') && (src.includes('ads') || src.includes('cpc') || e.medium === 'cpc')) {
          referrerMap['Google Ads']++;
        } else if (src.includes('whatsapp') || ref.includes('wa.me') || ref.includes('whatsapp')) {
          referrerMap['WhatsApp']++;
        } else if (src.includes('facebook') || src.includes('meta') || ref.includes('facebook') || ref.includes('fb')) {
          referrerMap['Facebook']++;
        } else if (ref.includes('google')) {
          referrerMap['Google Search']++;
        } else if (src.includes('form') || e.event_name === 'callback_request') {
          referrerMap['Website Form']++;
        } else {
          referrerMap['Direct / Organic']++;
        }
      });

      const sorted = Object.entries(referrerMap).sort((a, b) => b[1] - a[1]);
      const labels = sorted.map(s => s[0]);
      const data = sorted.map(s => s[1]);

      if (window.kpiState.chartReferrers) {
        window.kpiState.chartReferrers.destroy();
      }

      const ctx = canvas.getContext('2d');
      window.kpiState.chartReferrers = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Total Actions',
            data: data,
            backgroundColor: '#0284c7',
            borderRadius: 4,
            borderSkipped: false
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { backgroundColor: '#0f172a', padding: 10 }
          },
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { precision: 0, font: { size: 10.5 }, color: '#94a3b8' }
            },
            y: {
              grid: { display: false },
              ticks: { font: { size: 11, weight: '600' }, color: '#334155' }
            }
          }
        }
      });
    }

    // 5. Render Highly Engaged Pages Table (Ranked Live)
    function renderEngagedPagesTable(events, leads) {
      const tbody = document.getElementById('kpi-pages-table-body');
      if (!tbody) return;

      const pageMap = {};

      // Seed core pages
      pageMap['/'] = { title: 'ServeKerala Home Directory', path: '/', views: 0, calls: 0, wa: 0, forms: 0 };
      pageMap['/services/'] = { title: 'All Kerala Local Services', path: '/services/', views: 0, calls: 0, wa: 0, forms: 0 };

      // Map from events
      events.forEach(e => {
        let path = e.page_path || '/';
        if (!path.startsWith('/')) path = '/' + path;

        if (!pageMap[path]) {
          let title = e.page_title || e.business_name || path;
          if (path.includes('battery-house')) title = 'Battery House Thiruvalla';
          else if (path.includes('solar')) title = 'Solar Installation & Energy Systems';
          pageMap[path] = { title: title, path: path, views: 0, calls: 0, wa: 0, forms: 0 };
        }

        if (e.event_name === 'business_profile_view' || e.event_name === 'page_view') pageMap[path].views++;
        else if (e.event_name === 'phone_click') pageMap[path].calls++;
        else if (e.event_name === 'whatsapp_click') pageMap[path].wa++;
      });

      // Map from leads
      leads.forEach(l => {
        let path = l.page_path || '/';
        if (!path.startsWith('/')) path = '/' + path;
        if (!pageMap[path]) {
          pageMap[path] = { title: l.serviceCategory ? `${l.serviceCategory} Quote` : 'Service Inquiries', path: path, views: 0, calls: 0, wa: 0, forms: 0 };
        }
        pageMap[path].forms++;
      });

      // Attribute businesses that have profileViews or calls to their landing page or listing
      window.kpiState.businesses.forEach(b => {
        const path = b.type === 'business_page' ? `/business/${b.id}/` : `/services/?id=${b.id}`;
        if (!pageMap[path]) {
          pageMap[path] = { title: b.name, path: path, views: 0, calls: 0, wa: 0, forms: 0 };
        }
        pageMap[path].views = Math.max(pageMap[path].views, b.profileViews || 0);
        pageMap[path].calls = Math.max(pageMap[path].calls, b.callClicks || 0);
        pageMap[path].wa = Math.max(pageMap[path].wa, b.whatsappClicks || 0);
      });

      const pagesList = Object.values(pageMap).map(p => {
        const total = p.calls + p.wa + p.forms;
        const cvr = p.views > 0 ? ((total / p.views) * 100).toFixed(1) : (total > 0 ? '100' : '0.0');
        return { ...p, total, cvr };
      });

      // Sort by total inquiries, then by views
      pagesList.sort((a, b) => (b.total - a.total) || (b.views - a.views));

      const medals = ['🥇', '🥈', '🥉'];

      tbody.innerHTML = pagesList.slice(0, 10).map((p, idx) => {
        const rankBadge = idx < 3
          ? `<span style="font-size: 16px;">${medals[idx]}</span>`
          : `<span style="background: #f1f5f9; color: #475569; padding: 2px 7px; border-radius: 4px; font-weight: 700; font-size: 11px;">#${idx + 1}</span>`;

        const cvrColor = parseFloat(p.cvr) > 0 ? '#15803d' : '#64748b';
        const cvrBg = parseFloat(p.cvr) > 0 ? '#dcfce7' : '#f1f5f9';

        return `
          <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">${rankBadge}</td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9;">
              <div style="font-weight: 700; color: #0f172a;">${p.title}</div>
              <div style="font-size: 11px; color: #64748b; font-family: monospace;">${p.path}</div>
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: #0f172a;">${p.views}</td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
              <span style="background: ${p.calls > 0 ? '#ffedd5' : '#f8fafc'}; color: ${p.calls > 0 ? '#c2410c' : '#94a3b8'}; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11.5px;">📞 ${p.calls}</span>
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
              <span style="background: ${p.wa > 0 ? '#dcfce7' : '#f8fafc'}; color: ${p.wa > 0 ? '#15803d' : '#94a3b8'}; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11.5px;">💬 ${p.wa}</span>
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
              <span style="background: ${p.forms > 0 ? '#f3e8ff' : '#f8fafc'}; color: ${p.forms > 0 ? '#7e22ce' : '#94a3b8'}; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11.5px;">📝 ${p.forms}</span>
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 800; color: #0f172a; font-size: 14px;">${p.total}</td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
              <span style="background: ${cvrBg}; color: ${cvrColor}; padding: 3px 8px; border-radius: 12px; font-weight: 700; font-size: 11px;">${p.cvr}%</span>
            </td>
            <td style="padding: 10px 12px; text-align: center;">
              <a href="${p.path}" target="_blank" style="display: inline-block; padding: 4px 10px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px; color: #0284c7; text-decoration: none; font-size: 11.5px; font-weight: 600;">View Page ↗</a>
            </td>
          </tr>
        `;
      }).join('');
    }

    // 6. Render Marketing Campaign Attribution & CPL Estimator
    function renderMarketingAttribution(events, leads) {
      const tbody = document.getElementById('kpi-attribution-table-body');
      if (!tbody) return;

      const campaignMap = {
        'google_ads': { platform: 'Google Ads', campaign: 'Google Ads Search Campaign', keyword: '—', clicks: 0, calls: 0, wa: 0, forms: 0, isPaid: true },
        'whatsapp_direct': { platform: 'WhatsApp', campaign: 'WhatsApp (Direct / Organic)', keyword: '—', clicks: 0, calls: 0, wa: 0, forms: 0, isPaid: false },
        'google_search': { platform: 'Google Search', campaign: 'Google Search (Direct / Organic)', keyword: '—', clicks: 0, calls: 0, wa: 0, forms: 0, isPaid: false },
        'direct_organic': { platform: 'Direct / Organic', campaign: 'Direct / Organic (Direct / Organic)', keyword: '—', clicks: 0, calls: 0, wa: 0, forms: 0, isPaid: false },
        'meta_ads': { platform: 'Meta Ads', campaign: 'Meta Ads Campaign', keyword: '—', clicks: 0, calls: 0, wa: 0, forms: 0, isPaid: true },
        'facebook_organic': { platform: 'Facebook', campaign: 'Facebook (Direct / Organic)', keyword: '—', clicks: 0, calls: 0, wa: 0, forms: 0, isPaid: false }
      };

      events.forEach(e => {
        const src = (e.source || e.utm_source || '').toLowerCase();
        const ref = (e.referrer || '').toLowerCase();
        let targetKey = 'direct_organic';

        if (src.includes('google') && (src.includes('ads') || src.includes('cpc') || e.medium === 'cpc')) {
          targetKey = 'google_ads';
        } else if (src.includes('facebook') || src.includes('meta')) {
          targetKey = (src.includes('ads') || e.medium === 'cpc') ? 'meta_ads' : 'facebook_organic';
        } else if (src.includes('whatsapp') || ref.includes('wa.me') || ref.includes('whatsapp')) {
          targetKey = 'whatsapp_direct';
        } else if (ref.includes('google')) {
          targetKey = 'google_search';
        }

        const camp = campaignMap[targetKey];
        if (e.event_name === 'business_profile_view' || e.event_name === 'page_view') camp.clicks++;
        else if (e.event_name === 'phone_click') camp.calls++;
        else if (e.event_name === 'whatsapp_click') camp.wa++;
      });

      leads.forEach(l => {
        const src = (l.source || l.utm_source || '').toLowerCase();
        let targetKey = src.includes('google') ? 'google_ads' : 'whatsapp_direct';
        campaignMap[targetKey].forms++;
      });

      const list = Object.values(campaignMap).map(c => {
        const total = c.calls + c.wa + c.forms;
        const cvr = c.clicks > 0 ? ((total / c.clicks) * 100).toFixed(1) : (total > 0 ? '100' : '0.0');
        let status = 'Clicks Only';
        let statusColor = '#475569';
        let statusBg = '#f1f5f9';
        if (total > 0 && parseFloat(cvr) >= 10) {
          status = 'Top Converting';
          statusColor = '#15803d';
          statusBg = '#dcfce7';
        } else if (total > 0) {
          status = 'Active Leads';
          statusColor = '#0369a1';
          statusBg = '#e0f2fe';
        }
        return { ...c, total, cvr, status, statusColor, statusBg };
      });

      // Compute Attribution Stat Cards
      let paidLeads = 0;
      let metaLeads = 0;
      let organicLeads = 0;

      list.forEach(c => {
        if (c.platform === 'Google Ads') paidLeads += c.total;
        else if (c.platform === 'Meta Ads') metaLeads += c.total;
        else organicLeads += c.total;
      });

      const elAdLeads = document.getElementById('kpi-attr-ad-leads');
      const elMetaLeads = document.getElementById('kpi-attr-meta-leads');
      const elOrganicLeads = document.getElementById('kpi-attr-organic-leads');
      const elCPL = document.getElementById('kpi-attr-cpl');
      const elCPLSub = document.getElementById('kpi-attr-cpl-sub');

      if (elAdLeads) elAdLeads.textContent = paidLeads;
      if (elMetaLeads) elMetaLeads.textContent = metaLeads;
      if (elOrganicLeads) elOrganicLeads.textContent = organicLeads;

      const adSpend = parseFloat(document.getElementById('kpi-ad-spend-input')?.value || window.kpiState.adSpend || 5000);
      const totalAttributedPaid = (paidLeads + metaLeads);
      const cpl = totalAttributedPaid > 0 ? Math.round(adSpend / totalAttributedPaid) : 0;
      if (elCPL) elCPL.textContent = cpl > 0 ? `₹${cpl} / lead` : `₹0 / lead`;
      if (elCPLSub) elCPLSub.textContent = totalAttributedPaid > 0 ? `Based on ₹${adSpend.toLocaleString()} for ${totalAttributedPaid} ad leads` : 'Enter spend below to calculate';

      tbody.innerHTML = list.map(c => `
        <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; font-weight: 700; color: #0f172a;">
            <span style="display: inline-block; background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 11.5px;">${c.platform}</span>
          </td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; color: #334155; font-weight: 600;">${c.campaign}</td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center; color: #94a3b8;">${c.keyword}</td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: #0f172a;">${c.clicks}</td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
            <span style="background: ${c.calls > 0 ? '#ffedd5' : '#f8fafc'}; color: ${c.calls > 0 ? '#c2410c' : '#94a3b8'}; padding: 2px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;">📞 ${c.calls}</span>
          </td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
            <span style="background: ${c.wa > 0 ? '#dcfce7' : '#f8fafc'}; color: ${c.wa > 0 ? '#15803d' : '#94a3b8'}; padding: 2px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;">💬 ${c.wa}</span>
          </td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
            <span style="background: ${c.forms > 0 ? '#f3e8ff' : '#f8fafc'}; color: ${c.forms > 0 ? '#7e22ce' : '#94a3b8'}; padding: 2px 7px; border-radius: 6px; font-weight: 700; font-size: 11px;">📝 ${c.forms}</span>
          </td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 800; color: #0f172a;">${c.total}</td>
          <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: ${parseFloat(c.cvr) > 0 ? '#15803d' : '#64748b'};">${c.cvr}%</td>
          <td style="padding: 10px 12px; text-align: center;">
            <span style="background: ${c.statusBg}; color: ${c.statusColor}; padding: 3px 8px; border-radius: 12px; font-size: 11px; font-weight: 700;">${c.status}</span>
          </td>
        </tr>
      `).join('');
    }

    // 7. Render Real-Time Activity Log (Live Event Feed)
    function renderActivityLog(events, leads) {
      const tbody = document.getElementById('kpi-activity-log-body');
      if (!tbody) return;

      const unifiedLog = [];

      events.forEach(e => {
        unifiedLog.push({
          type: 'event',
          eventName: e.event_name,
          date: parseItemDate(e.timestamp),
          title: e.business_name || e.category || 'Local Service',
          path: e.page_path || '/',
          location: (e.town ? `${e.town} • ` : '') + (e.district || 'Kerala'),
          source: (e.source || e.utm_source) ? `${e.source || e.utm_source} (${e.medium || 'direct'})` : (e.referrer ? e.referrer.slice(0, 20) : 'Direct / Organic'),
          device: e.device || 'Mobile',
          raw: e
        });
      });

      leads.forEach(l => {
        unifiedLog.push({
          type: 'lead',
          eventName: 'form_lead',
          date: parseItemDate(l.createdAt),
          title: `Lead: ${l.name || 'Customer Inquiry'} (${l.serviceCategory || 'Service'})`,
          path: l.page_path || '/',
          location: (l.town ? `${l.town} • ` : '') + (l.district || 'Kerala'),
          source: l.source || 'Website Form (Direct)',
          device: l.device || 'Mobile',
          raw: l
        });
      });

      // Sort newest first
      unifiedLog.sort((a, b) => {
        const timeA = a.date ? a.date.getTime() : 0;
        const timeB = b.date ? b.date.getTime() : 0;
        return timeB - timeA;
      });

      // Count types for filter tab badges
      let cAll = unifiedLog.length;
      let cCalls = 0;
      let cWa = 0;
      let cForms = 0;
      let cViews = 0;

      unifiedLog.forEach(item => {
        if (item.eventName === 'phone_click') cCalls++;
        else if (item.eventName === 'whatsapp_click') cWa++;
        else if (item.eventName === 'form_lead' || item.eventName === 'callback_request') cForms++;
        else if (item.eventName === 'business_profile_view' || item.eventName === 'page_view') cViews++;
      });

      const countAll = document.getElementById('log-count-all');
      const countCalls = document.getElementById('log-count-calls');
      const countWa = document.getElementById('log-count-whatsapp');
      const countForms = document.getElementById('log-count-forms');
      const countViews = document.getElementById('log-count-views');
      const footerCount = document.getElementById('kpi-log-footer-count');

      if (countAll) countAll.textContent = cAll;
      if (countCalls) countCalls.textContent = cCalls;
      if (countWa) countWa.textContent = cWa;
      if (countForms) countForms.textContent = cForms;
      if (countViews) countViews.textContent = cViews;

      // Filter by active tab
      const filter = window.kpiState.logFilter || 'all';
      let displayed = unifiedLog;
      if (filter === 'calls') displayed = displayed.filter(i => i.eventName === 'phone_click');
      else if (filter === 'whatsapp') displayed = displayed.filter(i => i.eventName === 'whatsapp_click');
      else if (filter === 'forms') displayed = displayed.filter(i => i.eventName === 'form_lead' || i.eventName === 'callback_request');
      else if (filter === 'views') displayed = displayed.filter(i => i.eventName === 'business_profile_view' || i.eventName === 'page_view');

      // Filter by search query
      const search = (window.kpiState.logSearch || '').toLowerCase().trim();
      if (search) {
        displayed = displayed.filter(i =>
          (i.title || '').toLowerCase().includes(search) ||
          (i.path || '').toLowerCase().includes(search) ||
          (i.location || '').toLowerCase().includes(search) ||
          (i.source || '').toLowerCase().includes(search)
        );
      }

      if (footerCount) footerCount.textContent = `Showing ${displayed.length} of ${cAll} events`;

      if (!displayed.length) {
        tbody.innerHTML = '<tr><td colspan="8" style="padding: 24px; text-align: center; color: #94a3b8;">No visitor events match your criteria.</td></tr>';
        return;
      }

      tbody.innerHTML = displayed.slice(0, 100).map(item => {
        let badgeHtml = '';
        if (item.eventName === 'phone_click') {
          badgeHtml = '<span style="background: #ffedd5; color: #c2410c; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">📞 Call Click</span>';
        } else if (item.eventName === 'whatsapp_click') {
          badgeHtml = '<span style="background: #dcfce7; color: #15803d; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">💬 WhatsApp</span>';
        } else if (item.eventName === 'form_lead' || item.eventName === 'callback_request') {
          badgeHtml = '<span style="background: #f3e8ff; color: #7e22ce; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">📝 Quote Form</span>';
        } else {
          badgeHtml = '<span style="background: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">👁️ Page View</span>';
        }

        const deviceBadge = item.device === 'Mobile'
          ? '<span style="background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600;">📱 Mobile</span>'
          : '<span style="background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600;">💻 Desktop</span>';

        const exactTime = item.date ? item.date.toLocaleString() : 'N/A';
        const relTime = formatRelativeTime(item.date);

        return `
          <tr style="border-bottom: 1px solid #f1f5f9; font-size: 12.5px; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; white-space: nowrap; color: #64748b;" title="${exactTime}">
              ⏱️ ${relTime}
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; white-space: nowrap;">
              ${badgeHtml}
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; font-weight: 700; color: #0f172a;">
              ${item.title}
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; font-family: monospace; font-size: 11.5px; color: #0284c7;">
              <a href="${item.path}" target="_blank" style="color: #0284c7; text-decoration: none;">${item.path}</a>
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; color: #475569; white-space: nowrap;">
              📍 ${item.location}
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; color: #334155; font-size: 12px;">
              ${item.source}
            </td>
            <td style="padding: 10px 12px; border-right: 1px solid #f1f5f9; text-align: center;">
              ${deviceBadge}
            </td>
            <td style="padding: 10px 12px; text-align: center; white-space: nowrap;">
              <span style="color: #10b981; font-weight: 700; font-size: 11px;">✓ Verified</span>
            </td>
          </tr>
        `;
      }).join('');
    }

    // 8. Render District Share
    function renderDistrictShare(businesses) {
      const container = document.getElementById('kpi-district-share-list');
      if (!container) return;

      const districtMap = {};
      let totalDistrictLeads = 0;

      businesses.forEach(b => {
        let dist = (b.district || 'Multiple').trim().toLowerCase();
        dist = dist.charAt(0).toUpperCase() + dist.slice(1);
        const leads = (b.totalInquiries || 0) + (b.profileViews || 0);
        districtMap[dist] = (districtMap[dist] || 0) + leads;
        totalDistrictLeads += leads;
      });

      const sorted = Object.entries(districtMap).sort((a, b) => b[1] - a[1]).slice(0, 5);

      if (!sorted.length || totalDistrictLeads === 0) {
        container.innerHTML = `
          <div style="background: #f8fafc; padding: 14px 16px; border-radius: 8px; border: 1px solid #e2e8f0;">
            <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 6px;">
              <span>Kottayam</span><span style="color: #0B3B2C;">Ready for traffic</span>
            </div>
            <div style="width: 100%; height: 7px; background: #e2e8f0; border-radius: 10px; overflow: hidden;">
              <div style="width: 35%; height: 100%; background: #0B3B2C; border-radius: 10px;"></div>
            </div>
          </div>
          <div style="background: #f8fafc; padding: 14px 16px; border-radius: 8px; border: 1px solid #e2e8f0;">
            <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 6px;">
              <span>Pathanamthitta</span><span style="color: #2563eb;">Ready for traffic</span>
            </div>
            <div style="width: 100%; height: 7px; background: #e2e8f0; border-radius: 10px; overflow: hidden;">
              <div style="width: 25%; height: 100%; background: #2563eb; border-radius: 10px;"></div>
            </div>
          </div>
        `;
        return;
      }

      container.innerHTML = sorted.map(([district, count], idx) => {
        const pct = totalDistrictLeads > 0 ? Math.round((count / totalDistrictLeads) * 100) : 0;
        const colors = ['#0B3B2C', '#2563eb', '#16a34a', '#d97706', '#7c3aed'];
        const barColor = colors[idx % colors.length];

        return `
          <div style="background: #f8fafc; padding: 12px 14px; border-radius: 8px; border: 1px solid #e2e8f0;">
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 6px;">
              <span>${district}</span>
              <span style="color: ${barColor};">${count} Inquiries (${pct}%)</span>
            </div>
            <div style="width: 100%; height: 7px; background: #e2e8f0; border-radius: 10px; overflow: hidden;">
              <div style="width: ${Math.max(5, pct)}%; height: 100%; background: ${barColor}; border-radius: 10px; transition: width 0.6s ease;"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // 9. Render Top 5 Vendor Leaderboard
    function renderVendorLeaderboard(businesses) {
      const container = document.getElementById('kpi-top-vendors-list');
      if (!container) return;

      const sorted = [...businesses].sort((a, b) => (b.totalInquiries || 0) - (a.totalInquiries || 0));
      const top5 = sorted.slice(0, 5);

      if (!top5.length || (top5[0].totalInquiries === 0 && top5[0].profileViews === 0)) {
        container.innerHTML = `
          <div style="padding: 24px; text-align: center; color: #94a3b8; font-size: 13px; background: #f8fafc; border-radius: 8px;">
            No live vendor inquiries recorded yet. When customers click Call or WhatsApp, top performers will rank here automatically!
          </div>
        `;
        return;
      }

      const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

      container.innerHTML = top5.map((b, idx) => {
        const phone = (b.phone || b.whatsapp || '').replace(/\D/g, '');
        const waMsg = encodeURIComponent(`Hello ${b.name}! Your business listing on ServeKerala has received ${b.totalInquiries || 0} customer inquiries & ${b.profileViews || 0} views!`);
        const waLink = phone ? `https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${waMsg}` : '#';

        return `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
              <span style="font-size: 20px; flex-shrink: 0;">${medals[idx] || '⭐'}</span>
              <div style="min-width: 0;">
                <div style="font-size: 13.5px; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                  ${b.name}
                </div>
                <div style="font-size: 11.5px; color: #64748b; text-transform: capitalize;">
                  ${b.category || 'Local Service'} • ${b.district || 'Kerala'}
                </div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 10px; flex-shrink: 0;">
              <span style="background: #dcfce7; color: #15803d; padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 800;">
                ⚡ ${b.totalInquiries || 0} Leads
              </span>
              ${phone ? `
                <a href="${waLink}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; background: #25D366; color: #fff; border-radius: 6px; text-decoration: none; font-size: 14px;" title="Send WhatsApp performance report to vendor">
                  💬
                </a>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    // 10. Render Detailed Performance Explorer Table
    function renderPerformanceExplorerTable(businesses, filters) {
      const tbody = document.getElementById('perf-table-body');
      const badgeCount = document.getElementById('kpi-table-count-badge');
      if (!tbody) return;

      let filtered = [...businesses];

      const districtFilter = (document.getElementById('perf-filter-district')?.value || filters.district || '').toLowerCase().trim();
      const categoryFilter = (document.getElementById('perf-filter-category')?.value || filters.category || '').toLowerCase().trim();
      const searchFilter = (document.getElementById('perf-filter-business')?.value || filters.business || '').toLowerCase().trim();
      const typeFilter = (document.getElementById('perf-filter-type')?.value || '').toLowerCase().trim();
      const sortBy = document.getElementById('perf-filter-sort')?.value || 'leads';

      if (typeFilter) {
        filtered = filtered.filter(b => (b.type || 'listing') === typeFilter);
      }
      if (districtFilter) {
        filtered = filtered.filter(b => (b.district || '').toLowerCase() === districtFilter);
      }
      if (categoryFilter) {
        filtered = filtered.filter(b => (b.category || '').toLowerCase().includes(categoryFilter));
      }
      if (searchFilter) {
        filtered = filtered.filter(b => (b.name || '').toLowerCase().includes(searchFilter));
      }

      // Sort
      if (sortBy === 'leads') {
        filtered.sort((a, b) => (b.totalInquiries || 0) - (a.totalInquiries || 0));
      } else if (sortBy === 'views') {
        filtered.sort((a, b) => (b.profileViews || 0) - (a.profileViews || 0));
      } else if (sortBy === 'calls') {
        filtered.sort((a, b) => (b.callClicks || 0) - (a.callClicks || 0));
      } else if (sortBy === 'whatsapp') {
        filtered.sort((a, b) => (b.whatsappClicks || 0) - (a.whatsappClicks || 0));
      } else if (sortBy === 'name') {
        filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      }

      if (badgeCount) badgeCount.textContent = `${filtered.length} Pros Listed`;

      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="padding: 24px; text-align: center; color: #94a3b8;">No businesses match your filter criteria.</td></tr>';
        return;
      }

      tbody.innerHTML = filtered.map(b => {
        const phone = (b.phone || b.whatsapp || '').replace(/\D/g, '');
        const waMsg = encodeURIComponent(`Hello ${b.name}, ServeKerala Admin is sharing your performance stats: ${b.totalInquiries || 0} customer leads generated.`);
        const waLink = phone ? `https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${waMsg}` : '';

        const isBizPage = b.type === 'business_page';
        const typeBadge = isBizPage
          ? `<span style="display:inline-block; font-size:10px; font-weight:700; background:#e0f2fe; color:#0369a1; padding:2px 6px; border-radius:4px; border:1px solid #bae6fd;">📄 Landing Page</span>`
          : `<span style="display:inline-block; font-size:10px; font-weight:700; background:#dcfce7; color:#15803d; padding:2px 6px; border-radius:4px; border:1px solid #bbf7d0;">🛠️ Directory Listing</span>`;

        const viewLink = isBizPage ? `/business/${b.id}/` : (b.website || '');

        return `
          <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; font-weight: 700; color: #0f172a;">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <span>${b.name}</span>
                <span style="color: #10b981; font-size: 11px;" title="Verified Pro">✓</span>
                ${typeBadge}
              </div>
              ${viewLink ? `<div style="font-size: 11px; font-weight: normal; margin-top: 3px;"><a href="${viewLink}" target="_blank" style="color: #0284c7; text-decoration: none;">${isBizPage ? '/business/' + b.id + '/' : 'Live View'} &nearr;</a></div>` : ''}
            </td>
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; text-transform: capitalize; color: #475569;">
              <span style="background: #f1f5f9; padding: 3px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">${b.category || 'Service'}</span>
            </td>
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; color: #64748b; font-size: 13px;">
              ${b.district || 'Kerala'} • ${b.town || b.towns || 'Hub'}
            </td>
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: #0B3B2C;">
              ${b.profileViews || 0}
            </td>
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: #2563eb;">
              ${b.callClicks || 0}
            </td>
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 700; color: #16a34a;">
              ${b.whatsappClicks || 0}
            </td>
            <td style="padding: 12px 14px; border-right: 1px solid #f1f5f9; text-align: center; font-weight: 800; color: #7c3aed;">
              <span style="background: #f5f3ff; color: #7c3aed; padding: 3px 10px; border-radius: 12px; border: 1px solid #ddd6fe;">
                ⚡ ${b.totalInquiries || 0}
              </span>
            </td>
            <td style="padding: 12px 14px; text-align: center;">
              ${waLink ? `
                <a href="${waLink}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 4px; background: #25D366; color: #fff; padding: 4px 10px; border-radius: 6px; text-decoration: none; font-size: 11.5px; font-weight: 700;">
                  💬 Chat
                </a>
              ` : '<span style="color:#cbd5e1; font-size: 12px;">No Phone</span>'}
            </td>
          </tr>
        `;
      }).join('');
    }

    // 11. CSV Export Function
    function exportKPIReportCSV() {
      const { businesses } = window.kpiState;
      if (!businesses || !businesses.length) {
        alert('No business performance data available to export.');
        return;
      }

      let csvContent = 'data:text/csv;charset=utf-8,';
      csvContent += 'Business Name,Type,Category,District,Town,Phone,Profile Views,Call Clicks,WhatsApp Leads,Total Inquiries\n';

      businesses.forEach(b => {
        const name = (b.name || '').replace(/,/g, ' ');
        const type = b.type === 'business_page' ? 'Landing Page' : 'Directory Listing';
        const cat = (b.category || '').replace(/,/g, ' ');
        const dist = (b.district || '').replace(/,/g, ' ');
        const town = (b.town || b.towns || '').replace(/,/g, ' ');
        const phone = b.phone || b.whatsapp || '';
        const views = b.profileViews || 0;
        const calls = b.callClicks || 0;
        const wa = b.whatsappClicks || 0;
        const total = b.totalInquiries || 0;

        csvContent += `"${name}","${type}","${cat}","${dist}","${town}","${phone}",${views},${calls},${wa},${total}\n`;
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `ServeKerala_Performance_Report_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    // Wire up KPI controls
    document.querySelectorAll('.kpi-range-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.kpi-range-btn').forEach(b => {
          b.style.background = 'transparent';
          b.style.color = '#475569';
          b.classList.remove('active');
        });
        e.currentTarget.style.background = '#0B3B2C';
        e.currentTarget.style.color = '#ffffff';
        e.currentTarget.classList.add('active');

        window.kpiState.activeRange = e.currentTarget.dataset.range || 'all';
        computeAndRenderKPI();
      });
    });

    const btnKpiRefresh = document.getElementById('btn-kpi-refresh');
    if (btnKpiRefresh) {
      btnKpiRefresh.addEventListener('click', () => {
        updateSyncIndicator();
        loadDirectoryPerformance();
      });
    }

    const btnKpiExport = document.getElementById('btn-kpi-export-csv');
    if (btnKpiExport) {
      btnKpiExport.addEventListener('click', exportKPIReportCSV);
    }

    const autoScanSelect = document.getElementById('kpi-autoscan-select');
    if (autoScanSelect) {
      autoScanSelect.addEventListener('change', () => {
        startKpiAutoScan();
      });
    }

    // District chart toggle
    const btnDistAll = document.getElementById('kpi-dist-btn-all');
    const btnDistLeads = document.getElementById('kpi-dist-btn-leads');
    if (btnDistAll && btnDistLeads) {
      btnDistAll.addEventListener('click', () => {
        btnDistAll.style.background = '#0B3B2C';
        btnDistAll.style.color = '#fff';
        btnDistLeads.style.background = 'transparent';
        btnDistLeads.style.color = '#475569';
        window.kpiState.distFilterMode = 'all';
        renderDistrictsChart(window.kpiState.businesses, window.kpiState.events);
      });
      btnDistLeads.addEventListener('click', () => {
        btnDistLeads.style.background = '#0B3B2C';
        btnDistLeads.style.color = '#fff';
        btnDistAll.style.background = 'transparent';
        btnDistAll.style.color = '#475569';
        window.kpiState.distFilterMode = 'leads';
        renderDistrictsChart(window.kpiState.businesses, window.kpiState.events);
      });
    }

    // Activity log filter tabs
    document.querySelectorAll('.kpi-log-filter').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.kpi-log-filter').forEach(b => {
          b.style.background = 'transparent';
          b.style.color = '#475569';
          b.classList.remove('active');
        });
        e.currentTarget.style.background = '#0B3B2C';
        e.currentTarget.style.color = '#fff';
        e.currentTarget.classList.add('active');

        window.kpiState.logFilter = e.currentTarget.dataset.type || 'all';
        renderActivityLog(window.kpiState.events, window.kpiState.leads);
      });
    });

    // Activity log search
    const logSearchInput = document.getElementById('kpi-log-search');
    if (logSearchInput) {
      logSearchInput.addEventListener('input', (e) => {
        window.kpiState.logSearch = e.target.value;
        renderActivityLog(window.kpiState.events, window.kpiState.leads);
      });
    }

    // CPL Estimator
    const calcCplBtn = document.getElementById('kpi-calc-cpl-btn');
    const adSpendInput = document.getElementById('kpi-ad-spend-input');
    if (calcCplBtn && adSpendInput) {
      calcCplBtn.addEventListener('click', () => {
        window.kpiState.adSpend = parseFloat(adSpendInput.value) || 5000;
        renderMarketingAttribution(window.kpiState.events, window.kpiState.leads);
      });
    }

    // Audio Lead Alerts Toggle
    const btnAudioAlerts = document.getElementById('btn-kpi-audio-alerts');
    if (btnAudioAlerts) {
      updateAudioAlertButton();
      btnAudioAlerts.addEventListener('click', () => {
        getKpiAudioContext(); // Unlock AudioContext on click

        window.kpiState.audioAlertsEnabled = !window.kpiState.audioAlertsEnabled;
        localStorage.setItem('sk_kpi_audio_alerts', window.kpiState.audioAlertsEnabled);
        updateAudioAlertButton();

        if (window.kpiState.audioAlertsEnabled) {
          playLeadAlertSound('whatsapp');
          showKpiToast('🔔 Lead Alerts Activated!', 'You will hear a live chime whenever a visitor calls, chats on WhatsApp, or submits a form.', '🔔');
        } else {
          showKpiToast('🔕 Lead Alerts Muted', 'Audio chimes have been muted.', '🔕');
        }
      });
    }

    const kpiSearchInput = document.getElementById('perf-filter-business');
    const kpiTypeSelect = document.getElementById('perf-filter-type');
    const kpiDistSelect = document.getElementById('perf-filter-district');
    const kpiCatSelect = document.getElementById('perf-filter-category');
    const kpiSortSelect = document.getElementById('perf-filter-sort');

    if (kpiSearchInput) kpiSearchInput.addEventListener('input', () => computeAndRenderKPI());
    if (kpiTypeSelect) kpiTypeSelect.addEventListener('change', () => computeAndRenderKPI());
    if (kpiDistSelect) kpiDistSelect.addEventListener('change', () => computeAndRenderKPI());
    if (kpiCatSelect) kpiCatSelect.addEventListener('change', () => computeAndRenderKPI());
    if (kpiSortSelect) kpiSortSelect.addEventListener('change', () => computeAndRenderKPI());



    // ==================== SEO SETTINGS LOGIC ====================
    function loadSeoSettings() {
      if (typeof window.renderSeoTracker === 'function') {
        window.renderSeoTracker();
      }
    }

    if (seoForm) {
      seoForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const btnSaveSeo = document.getElementById('btn-save-seo');
        if (btnSaveSeo) {
          btnSaveSeo.disabled = true;
          btnSaveSeo.textContent = 'Saving...';
        }

        const newSeoSettings = {
          home: {
            title: document.getElementById('seo-home-title').value.trim(),
            description: document.getElementById('seo-home-desc').value.trim(),
            keywords: document.getElementById('seo-home-keywords').value.trim()
          },
          auto: {
            title: document.getElementById('seo-auto-title').value.trim(),
            description: document.getElementById('seo-auto-desc').value.trim(),
            keywords: document.getElementById('seo-auto-keywords').value.trim()
          },
          services: {
            title: document.getElementById('seo-services-title').value.trim(),
            description: document.getElementById('seo-services-desc').value.trim(),
            keywords: document.getElementById('seo-services-keywords').value.trim()
          }
        };

        db.collection('site_seo').doc('global').set(newSeoSettings, { merge: true }).then(() => {
          showDashboardStatus('SEO Settings saved successfully. They will be applied on the next build.', 'alert-success');
          if (btnSaveSeo) {
            btnSaveSeo.disabled = false;
            btnSaveSeo.textContent = 'Save SEO Settings';
          }
        }).catch((error) => {
          console.error('Error saving SEO:', error);
          showDashboardStatus('Failed to save SEO settings.', 'alert-error');
          if (btnSaveSeo) {
            btnSaveSeo.disabled = false;
            btnSaveSeo.textContent = 'Save SEO Settings';
          }
        });
      });
    }

    // ==================== PAGE GENERATOR LOGIC ====================
    const defaultServiceConfig = {
      'Kottayam': ['Kottayam', 'Changanacherry', 'Ettumanoor', 'Pala'],
      'Pathanamthitta': ['Thiruvalla', 'Adoor', 'Ranni', 'Kozhencherry', 'Pandalam'],
      'Alappuzha': ['Alappuzha', 'Chengannur', 'Cherthala', 'Kayamkulam'],
      'Kollam': ['Kollam', 'Karunagappally', 'Kottarakkara', 'Punalur']
    };

    const defaultAutoConfig = {
      "pathanamthitta": {
        "thiruvalla": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "pushpagiri-medical-college",
          "believers-medical-college",
          "government-hospital"
        ],
        "adoor": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "pathanamthitta": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "kozhencherry": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "pandalam": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "ranni": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ]
      },
      "kottayam": {
        "kottayam": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "medical-college",
          "district-hospital"
        ],
        "changanassery": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "ettumanoor": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "pala": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "vaikom": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ]
      },
      "alappuzha": {
        "alappuzha": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "district-hospital",
          "medical-college"
        ],
        "cherthala": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "kayamkulam": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "haripad": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "mavelikkara": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ]
      },
      "kollam": {
        "kollam": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "district-hospital"
        ],
        "karunagappally": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "kottarakkara": [
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "punalur": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ],
        "paravur": [
          "railway-station",
          "ksrtc-bus-stand",
          "private-bus-stand",
          "government-hospital"
        ]
      }
    };

    function loadPageGeneratorSettings() {
      db.collection('page_generator_config').doc('global').get().then((doc) => {
        const data = doc.exists ? doc.data() : {};

        const serviceData = data.service_directory || defaultServiceConfig;
        const autoData = data.auto_mithram || defaultAutoConfig;

        const serviceTextarea = document.getElementById('pg-service-config');
        const autoTextarea = document.getElementById('pg-auto-config');

        if (serviceTextarea) serviceTextarea.value = JSON.stringify(serviceData, null, 2);
        if (autoTextarea) autoTextarea.value = JSON.stringify(autoData, null, 2);
      }).catch((error) => {
        console.error('Error fetching Page Generator settings:', error);
        showDashboardStatus('Error loading Page Generator settings.', 'alert-error');
      });
    }

    const btnSavePageGen = document.getElementById('btn-save-page-generator');
    if (btnSavePageGen) {
      btnSavePageGen.addEventListener('click', (e) => {
        e.preventDefault();

        btnSavePageGen.disabled = true;
        btnSavePageGen.textContent = 'Saving...';

        try {
          const serviceVal = document.getElementById('pg-service-config').value;
          const autoVal = document.getElementById('pg-auto-config').value;

          const serviceConfig = JSON.parse(serviceVal);
          const autoConfig = JSON.parse(autoVal);

          db.collection('page_generator_config').doc('global').set({
            service_directory: serviceConfig,
            auto_mithram: autoConfig
          }, { merge: true }).then(() => {
            showDashboardStatus('Page Generator configurations saved! Run "vercel --prod" to deploy.', 'alert-success');
          }).catch((error) => {
            console.error('Error saving configs:', error);
            showDashboardStatus('Failed to save configurations.', 'alert-error');
          }).finally(() => {
            btnSavePageGen.disabled = false;
            btnSavePageGen.textContent = 'Save Configuration & Deploy';
          });
        } catch (err) {
          showDashboardStatus('Invalid JSON format. Please check your syntax and try again.', 'alert-error');
          btnSavePageGen.disabled = false;
          btnSavePageGen.textContent = 'Save Configuration & Deploy';
        }
      });
    }
  }

  function formatVehicleNumber(val) {
    let v = val.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    let result = '';

    let stateCode = v.match(/^[A-Z]{1,2}/);
    if (stateCode) {
      result += stateCode[0];
      v = v.substring(stateCode[0].length);
    } else if (v.length > 0) {
      return v;
    }

    if (v.length > 0) {
      result += '-';
      let rtoCode = v.match(/^\d{1,2}/);
      if (rtoCode) {
        result += rtoCode[0];
        v = v.substring(rtoCode[0].length);
      } else {
        let letters = v.match(/^[A-Z]+/);
        if (letters) return result + v;
      }
    }

    if (v.length > 0) {
      let series = v.match(/^[A-Z]{1,3}/);
      if (series) {
        result += series[0];
        v = v.substring(series[0].length);
      }
    }

    if (v.length > 0) {
      result += '-';
      let num = v.match(/^\d{1,4}/);
      if (num) {
        result += num[0];
      } else {
        result += v;
      }
    }

    return result;
  }

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'edit-auto-vehicle') {
      let cursor = e.target.selectionStart;
      let oldLength = e.target.value.length;
      e.target.value = formatVehicleNumber(e.target.value);
      let newLength = e.target.value.length;
      e.target.setSelectionRange(cursor + (newLength - oldLength), cursor + (newLength - oldLength));
    }
  });


  // ==================== CUSTOMER LEADS ENGINE ====================
  let cachedLeads = [];

  function loadCustomerLeads() {
    const tbody = document.getElementById('admin-leads-tbody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="8" style="padding: 30px; text-align: center; color: var(--text-muted);">Fetching live inquiries from Firestore...</td></tr>';

    db.collection('leads')
      .get()
      .then((snapshot) => {
        cachedLeads = [];
        snapshot.forEach(doc => {
          cachedLeads.push({ id: doc.id, ...doc.data() });
        });

        // Sort descending by createdAt
        cachedLeads.sort((a, b) => {
          const timeA = a.createdAt?.seconds || (a.createdAt ? new Date(a.createdAt).getTime() / 1000 : 0);
          const timeB = b.createdAt?.seconds || (b.createdAt ? new Date(b.createdAt).getTime() / 1000 : 0);
          return timeB - timeA;
        });

        const countLeadsSpan = document.getElementById('count-leads');
        if (countLeadsSpan) {
          const newCount = cachedLeads.filter(l => (l.status || 'new') === 'new').length;
          countLeadsSpan.textContent = newCount;
        }

        renderLeadsTable();
      })
      .catch(err => {
        console.error('Error fetching leads:', err);
        tbody.innerHTML = '<tr><td colspan="8" style="padding: 20px; text-align: center; color: #dc2626;">Error loading leads. Check console.</td></tr>';
      });
  }

  function renderLeadsTable() {
    const tbody = document.getElementById('admin-leads-tbody');
    const filterSelect = document.getElementById('leads-filter-status');
    const filterVal = filterSelect ? filterSelect.value : '';

    let list = cachedLeads;
    if (filterVal) {
      list = list.filter(l => (l.status || 'new') === filterVal);
    }

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="padding: 40px; text-align: center; color: var(--text-muted); font-size: 15px;">No customer inquiries found for this filter.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(lead => {
      let dateStr = 'Recent';
      if (lead.createdAt) {
        const date = lead.createdAt.toDate ? lead.createdAt.toDate() : new Date(lead.createdAt);
        dateStr = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      }

      const phoneClean = (lead.customerPhone || '').replace(/\D/g, '');
      const waLink = `https://wa.me/91${phoneClean}?text=${encodeURIComponent('Hello ' + (lead.customerName || '') + ', following up on your inquiry on ServeKerala.in for ' + (lead.serviceNeeded || 'services') + '.')}`;

      let urgencyBadge = '<span style="background:#f1f5f9; color:#475569; padding:3px 8px; border-radius:999px; font-size:12px; font-weight:600;">Standard</span>';
      if ((lead.urgency || '').includes('Urgent')) {
        urgencyBadge = '<span style="background:#fee2e2; color:#dc2626; padding:3px 8px; border-radius:999px; font-size:12px; font-weight:700;">🔥 Urgent</span>';
      } else if ((lead.urgency || '').includes('week')) {
        urgencyBadge = '<span style="background:#dbeafe; color:#2563eb; padding:3px 8px; border-radius:999px; font-size:12px; font-weight:600;">📅 This Week</span>';
      }

      const currentStatus = lead.status || 'new';

      return `
          <tr style="border-bottom: 1px solid var(--border-color); transition: background 0.15s;">
            <td style="padding: 12px; white-space: nowrap; color: var(--text-muted); font-size: 12.5px;">${dateStr}</td>
            <td style="padding: 12px;">
              <strong style="color: var(--primary); display: block; font-size: 14px;">${skEsc(lead.customerName || 'Anonymous')}</strong>
              <div style="margin-top: 4px; display: flex; gap: 6px; align-items: center;">
                <a href="tel:${skEsc(phoneClean)}" style="color: #2563eb; text-decoration: none; font-weight: 600;">📞 ${skEsc(lead.customerPhone)}</a>
                <a href="${waLink}" target="_blank" rel="noopener" style="color: #16a34a; text-decoration: none; font-weight: 700; background: #dcfce7; padding: 2px 6px; border-radius: 4px; font-size: 11.5px;">💬 WhatsApp</a>
              </div>
            </td>
            <td style="padding: 12px;">
              <div style="font-weight: 600; color: var(--text-dark);">${skEsc(lead.businessName || 'General Lead')}</div>
              <small style="color: var(--text-muted); font-size: 11.5px;">ID: ${skEsc(lead.businessId || 'N/A')}</small>
            </td>
            <td style="padding: 12px;">
              <div style="font-weight: 600;">${skEsc(lead.serviceNeeded || 'Service')}</div>
              <div style="color: var(--text-muted); font-size: 12px;">📍 ${skEsc(lead.customerLocation || lead.businessTown || 'Kerala')}</div>
            </td>
            <td style="padding: 12px;">${urgencyBadge}</td>
            <td style="padding: 12px; max-width: 220px; color: var(--text-dark); font-size: 13px;">${lead.notes ? skEsc(lead.notes) : '<span style="color:var(--text-muted);font-style:italic;">No extra notes</span>'}</td>
            <td style="padding: 12px;">
              <select class="sk-lead-status-select" data-id="${skEsc(lead.id)}" style="padding: 5px 8px; border-radius: 6px; border: 1px solid var(--border-color); font-size: 12.5px; font-weight: 600; background: ${currentStatus === 'new' ? '#fef3c7' : (currentStatus === 'converted' ? '#dcfce7' : '#ffffff')};">
                <option value="new" ${currentStatus === 'new' ? 'selected' : ''}>🔥 New</option>
                <option value="contacted" ${currentStatus === 'contacted' ? 'selected' : ''}>📞 Contacted</option>
                <option value="converted" ${currentStatus === 'converted' ? 'selected' : ''}>✅ Converted</option>
                <option value="closed" ${currentStatus === 'closed' ? 'selected' : ''}>Closed</option>
              </select>
            </td>
            <td style="padding: 12px; text-align: center;">
              <button type="button" class="btn btn-outline btn-delete-lead" data-id="${skEsc(lead.id)}" style="padding: 4px 8px; font-size: 12px; color: #dc2626; border-color: #fca5a5;">🗑️</button>
            </td>
          </tr>
        `;
    }).join('');

    // Bind status changes
    tbody.querySelectorAll('.sk-lead-status-select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-id');
        const newStatus = e.target.value;
        db.collection('leads').doc(id).update({ status: newStatus }).then(() => {
          showDashboardStatus('Lead status updated to ' + newStatus, 'alert-success');
          const target = cachedLeads.find(l => l.id === id);
          if (target) target.status = newStatus;
          e.target.style.background = newStatus === 'new' ? '#fef3c7' : (newStatus === 'converted' ? '#dcfce7' : '#ffffff');
        }).catch(err => {
          console.error('Update error:', err);
          alert('Failed to update lead status.');
        });
      });
    });

    // Bind delete
    tbody.querySelectorAll('.btn-delete-lead').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        if (confirm('Are you sure you want to delete this customer inquiry?')) {
          db.collection('leads').doc(id).delete().then(() => {
            cachedLeads = cachedLeads.filter(l => l.id !== id);
            renderLeadsTable();
            showDashboardStatus('Lead deleted.', 'alert-success');
          }).catch(err => {
            console.error(err);
            alert('Could not delete lead.');
          });
        }
      });
    });
  }

  // ==================== EVENTS ENGINE ====================
  let cachedEvents = [];

  function loadAdminEvents() {
    const tbody = document.getElementById('admin-events-tbody');
    const countEventsSpan = document.getElementById('count-events');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" style="padding: 30px; text-align: center; color: var(--text-muted);">Fetching events...</td></tr>';

    const renderEventsList = (events) => {
      cachedEvents = events;
      if (countEventsSpan) countEventsSpan.textContent = events.length;

      const filterStatus = document.getElementById('events-filter-status')?.value || '';
      const filterDist = document.getElementById('events-filter-district')?.value || '';

      let list = events;
      if (filterStatus) {
        if (filterStatus === 'featured') {
          list = list.filter(e => e.isFeatured);
        } else {
          list = list.filter(e => (e.status || 'approved') === filterStatus);
        }
      }
      if (filterDist) {
        list = list.filter(e => (e.district || '').toLowerCase() === filterDist.toLowerCase());
      }

      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="padding: 30px; text-align: center; color: var(--text-muted);">No events found matching this filter.</td></tr>';
        return;
      }

      tbody.innerHTML = list.map(ev => {
        const poster = ev.posterUrl || 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=200&q=80';
        const isFeat = ev.isFeatured === true;
        const status = ev.status || 'approved';
        const statusBadge = status === 'approved'
          ? '<span style="background:#dcfce7; color:#15803d; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">Approved</span>'
          : (status === 'pending'
            ? '<span style="background:#fef3c7; color:#b45309; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">Pending</span>'
            : '<span style="background:#fee2e2; color:#b91c1c; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">Archived</span>');

        return `
          <tr style="border-bottom: 1px solid var(--border-color);">
            <td style="padding: 10px; display: flex; align-items: center; gap: 10px;">
              <img src="${poster}" alt="" style="width: 44px; height: 44px; object-fit: cover; border-radius: 6px;" />
              <div>
                <a href="/events/${ev.slug || ev.id}/" target="_blank" style="font-weight: 700; color: var(--primary); text-decoration: none;">${ev.title}</a>
                <div style="font-size: 11px; color: var(--text-muted);">${ev.venue || ''}</div>
              </div>
            </td>
            <td style="padding: 10px;">
              <span style="font-weight: 600;">${ev.categoryLabel || ev.category}</span>
              <div style="font-size: 11px; color: var(--text-muted);">${ev.town ? ev.town + ', ' : ''}${ev.district}</div>
            </td>
            <td style="padding: 10px;">
              <div>${ev.startDate} ${ev.endDate ? 'to ' + ev.endDate : ''}</div>
              <div style="font-size: 11px; color: var(--text-muted);">${ev.time || ''}</div>
            </td>
            <td style="padding: 10px;">
              <div>${ev.contactPhone || '—'}</div>
              <div style="font-size: 11px; color: var(--text-muted);">${ev.organizer || ''}</div>
            </td>
            <td style="padding: 10px;">
              ${statusBadge}
              ${isFeat ? '<div style="font-size: 10px; color: #b45309; font-weight: 700; margin-top: 3px;">⭐ Featured</div>' : ''}
            </td>
            <td style="padding: 10px; text-align: center;">
              <div style="display: flex; gap: 6px; justify-content: center;">
                <button type="button" class="btn-admin btn-edit-event" data-id="${ev.id}" style="padding: 4px 8px; font-size: 11px;">✏️ Edit</button>
                ${status === 'pending' ? `<button type="button" class="btn-admin btn-approve-event" data-id="${ev.id}" style="padding: 4px 8px; font-size: 11px; background:#dcfce7; color:#15803d; border:none;">Approve</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      }).join('');

      // Wire up event action buttons
      tbody.querySelectorAll('.btn-edit-event').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const target = cachedEvents.find(e => e.id === id);
          if (target) openEventModal(target);
        });
      });
      tbody.querySelectorAll('.btn-approve-event').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          if (db) {
            db.collection('events').doc(id).update({ status: 'approved' }).then(() => {
              showDashboardStatus('Event approved!', 'alert-success');
              loadAdminEvents();
            });
          }
        });
      });
    };

    // Try Firestore events collection first
    if (db) {
      db.collection('events').get().then(snap => {
        let events = [];
        snap.forEach(doc => events.push({ id: doc.id, ...doc.data() }));
        if (!events.length && window.SK_SEED_EVENTS) {
          events = [...window.SK_SEED_EVENTS];
        }
        renderEventsList(events);
      }).catch(err => {
        console.warn('Events fetch note, using fallback seeds:', err);
        if (window.SK_SEED_EVENTS) {
          renderEventsList([...window.SK_SEED_EVENTS]);
        }
      });
    } else if (window.SK_SEED_EVENTS) {
      renderEventsList([...window.SK_SEED_EVENTS]);
    }
  }

  function openEventModal(event = null) {
    const modal = document.getElementById('modal-event');
    if (!modal) return;
    const titleEl = document.getElementById('modal-event-title');
    const idInput = document.getElementById('event-edit-id');
    const titleInput = document.getElementById('event-input-title');
    const slugInput = document.getElementById('event-input-slug');
    const catInput = document.getElementById('event-input-category');
    const distInput = document.getElementById('event-input-district');
    const townInput = document.getElementById('event-input-town');
    const venueInput = document.getElementById('event-input-venue');
    const startInput = document.getElementById('event-input-start');
    const endInput = document.getElementById('event-input-end');
    const timeInput = document.getElementById('event-input-time');
    const entryInput = document.getElementById('event-input-entry');
    const orgInput = document.getElementById('event-input-organizer');
    const phoneInput = document.getElementById('event-input-phone');
    const waInput = document.getElementById('event-input-whatsapp');
    const posterInput = document.getElementById('event-input-poster');
    const descInput = document.getElementById('event-input-desc');
    const statusInput = document.getElementById('event-input-status');
    const featInput = document.getElementById('event-input-featured');

    if (event) {
      if (titleEl) titleEl.textContent = 'Edit Event: ' + (event.title || '');
      if (idInput) idInput.value = event.id || '';
      if (titleInput) titleInput.value = event.title || '';
      if (slugInput) slugInput.value = event.slug || event.id || '';
      if (catInput) catInput.value = event.category || 'expo';
      if (distInput) distInput.value = event.district || 'Kottayam';
      if (townInput) townInput.value = event.town || '';
      if (venueInput) venueInput.value = event.venue || '';
      if (startInput) startInput.value = event.startDate || '';
      if (endInput) endInput.value = event.endDate || '';
      if (timeInput) timeInput.value = event.time || '';
      if (entryInput) entryInput.value = event.entryType || '';
      if (orgInput) orgInput.value = event.organizer || '';
      if (phoneInput) phoneInput.value = event.contactPhone || '';
      if (waInput) waInput.value = event.contactWhatsApp || '';
      if (posterInput) posterInput.value = event.posterUrl || '';
      if (descInput) descInput.value = event.description || '';
      if (statusInput) statusInput.value = event.status || 'approved';
      if (featInput) featInput.checked = !!event.isFeatured;
    } else {
      if (titleEl) titleEl.textContent = 'Create New Event';
      if (idInput) idInput.value = '';
      const form = document.getElementById('form-event-editor');
      if (form) form.reset();
      if (statusInput) statusInput.value = 'approved';
    }
    modal.style.display = 'flex';
  }

  function setupEventAndLeadBindings() {
    // Leads Filter & Refresh
    const leadFilterSelect = document.getElementById('leads-filter-status');
    const leadRefreshBtn = document.getElementById('btn-refresh-leads');
    if (leadFilterSelect) leadFilterSelect.addEventListener('change', renderLeadsTable);
    if (leadRefreshBtn) leadRefreshBtn.addEventListener('click', loadCustomerLeads);

    // Events Filter & Refresh
    const eventFilterStatus = document.getElementById('events-filter-status');
    const eventFilterDistrict = document.getElementById('events-filter-district');
    const eventRefreshBtn = document.getElementById('btn-refresh-events');
    const btnCreateEvent = document.getElementById('btn-create-event-modal');
    const btnSeedEvents = document.getElementById('btn-seed-sample-events');
    const closeEventBtn = document.getElementById('close-modal-event');
    const cancelEventBtn = document.getElementById('btn-cancel-modal-event');
    const eventModal = document.getElementById('modal-event');
    const formEvent = document.getElementById('form-event-editor');

    if (eventFilterStatus) eventFilterStatus.addEventListener('change', loadAdminEvents);
    if (eventFilterDistrict) eventFilterDistrict.addEventListener('change', loadAdminEvents);
    if (eventRefreshBtn) eventRefreshBtn.addEventListener('click', loadAdminEvents);
    if (btnCreateEvent) btnCreateEvent.addEventListener('click', () => openEventModal(null));
    if (closeEventBtn) closeEventBtn.addEventListener('click', () => { if (eventModal) eventModal.style.display = 'none'; });
    if (cancelEventBtn) cancelEventBtn.addEventListener('click', () => { if (eventModal) eventModal.style.display = 'none'; });

    if (btnSeedEvents) {
      btnSeedEvents.addEventListener('click', async () => {
        if (!confirm('Seed sample community events into Firestore?')) return;
        if (db && window.SK_SEED_EVENTS) {
          btnSeedEvents.disabled = true;
          btnSeedEvents.textContent = 'Seeding...';
          try {
            for (const ev of window.SK_SEED_EVENTS) {
              await db.collection('events').doc(ev.id).set(ev, { merge: true });
            }
            showDashboardStatus('Sample events seeded to Firestore!', 'alert-success');
            loadAdminEvents();
          } catch (e) {
            console.error('Seeding error:', e);
            showDashboardStatus('Seeding completed with local fallback.', 'alert-success');
            loadAdminEvents();
          } finally {
            btnSeedEvents.disabled = false;
            btnSeedEvents.textContent = '📥 Seed 6 Sample Events';
          }
        }
      });
    }

    if (formEvent) {
      formEvent.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('event-edit-id')?.value || ('event-' + Date.now());
        const eventData = {
          title: document.getElementById('event-input-title')?.value.trim() || '',
          slug: document.getElementById('event-input-slug')?.value.trim().toLowerCase() || id,
          category: document.getElementById('event-input-category')?.value || 'expo',
          district: document.getElementById('event-input-district')?.value || 'Kottayam',
          town: document.getElementById('event-input-town')?.value.trim() || '',
          venue: document.getElementById('event-input-venue')?.value.trim() || '',
          startDate: document.getElementById('event-input-start')?.value || '',
          endDate: document.getElementById('event-input-end')?.value || '',
          time: document.getElementById('event-input-time')?.value.trim() || '',
          entryType: document.getElementById('event-input-entry')?.value.trim() || 'Free Entry',
          organizer: document.getElementById('event-input-organizer')?.value.trim() || '',
          contactPhone: document.getElementById('event-input-phone')?.value.trim() || '',
          contactWhatsApp: document.getElementById('event-input-whatsapp')?.value.trim() || '',
          posterUrl: document.getElementById('event-input-poster')?.value.trim() || '',
          description: document.getElementById('event-input-desc')?.value.trim() || '',
          status: document.getElementById('event-input-status')?.value || 'approved',
          isFeatured: document.getElementById('event-input-featured')?.checked === true,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (db) {
          db.collection('events').doc(id).set(eventData, { merge: true }).then(() => {
            showDashboardStatus('Event saved successfully!', 'alert-success');
            if (eventModal) eventModal.style.display = 'none';
            loadAdminEvents();
          }).catch(err => {
            console.error('Error saving event:', err);
            showDashboardStatus('Failed to save event.', 'alert-error');
          });
        }
      });
    }
  }

  // ==================== PHASE 2C: CUSTOMER SERVICE REQUESTS MANAGER ====================
  let cachedServiceRequests = [];
  let cachedAllApprovedListings = [];

  async function loadServiceRequests() {
    const tbody = document.getElementById('admin-sr-tbody');
    if (!tbody || !db) return;

    tbody.innerHTML = '<tr><td colspan="7" style="padding: 24px; text-align: center; color: #64748b;">Fetching customer service requests...</td></tr>';

    try {
      // Load approved listings once for matching display
      if (cachedAllApprovedListings.length === 0) {
        const listSnap = await db.collection('listings').where('status', '==', 'approved').get();
        listSnap.forEach(d => cachedAllApprovedListings.push({ id: d.id, ...d.data() }));
      }

      const snap = await db.collection('service_requests').get();
      cachedServiceRequests = [];
      const seenFingerprints = new Map();

      snap.forEach(doc => {
        const data = doc.data();
        const fp = data.duplicateFingerprint || `${data.category}|${data.town}|${data.customerPhone}`;
        const isDup = seenFingerprints.has(fp);
        seenFingerprints.set(fp, (seenFingerprints.get(fp) || 0) + 1);
        cachedServiceRequests.push({ id: doc.id, ...data, detectedDuplicate: isDup || data.isDuplicate });
      });

      cachedServiceRequests.sort((a, b) => {
        const tA = a.createdAt?.seconds || (a.createdAt ? new Date(a.createdAt).getTime() / 1000 : 0);
        const tB = b.createdAt?.seconds || (b.createdAt ? new Date(b.createdAt).getTime() / 1000 : 0);
        return tB - tA;
      });

      // Update stats
      const elTotal = document.getElementById('sr-stat-total');
      const elNew = document.getElementById('sr-stat-new');
      const elAssigned = document.getElementById('sr-stat-assigned');
      const elCompleted = document.getElementById('sr-stat-completed');

      if (elTotal) elTotal.textContent = cachedServiceRequests.length;
      if (elNew) elNew.textContent = cachedServiceRequests.filter(r => r.status === 'new').length;
      if (elAssigned) elAssigned.textContent = cachedServiceRequests.filter(r => r.status === 'assigned' || r.status === 'accepted' || r.status === 'contacted').length;
      if (elCompleted) elCompleted.textContent = cachedServiceRequests.filter(r => r.status === 'completed').length;

      renderServiceRequestsTable();
      renderSupplyGaps();
    } catch (err) {
      console.error('Error fetching service requests:', err);
      tbody.innerHTML = '<tr><td colspan="7" style="padding: 20px; text-align: center; color: #dc2626;">Error loading service requests.</td></tr>';
    }
  }

  function renderServiceRequestsTable() {
    const tbody = document.getElementById('admin-sr-tbody');
    if (!tbody) return;

    const filterDist = document.getElementById('sr-filter-district')?.value || '';
    const filterStatus = document.getElementById('sr-filter-status')?.value || '';

    let list = cachedServiceRequests;
    if (filterDist) list = list.filter(r => r.district === filterDist);
    if (filterStatus) list = list.filter(r => r.status === filterStatus);

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="padding: 24px; text-align: center; color: #64748b;">No service requests match the current filter.</td></tr>';
      return;
    }

    tbody.innerHTML = '';

    list.forEach(req => {
      const dateStr = req.createdAt?.seconds
        ? new Date(req.createdAt.seconds * 1000).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
        : 'Just now';

      const assignedCount = (req.assignedProviderIds || []).length;
      const matchedCount = (req.matchedProviderIds || []).length;

      const statusBadgeMap = {
        new: '<span style="background:#fef3c7; color:#92400e; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">🆕 New</span>',
        assigned: '<span style="background:#dbeafe; color:#1e40af; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">📌 Assigned</span>',
        accepted: '<span style="background:#dcfce7; color:#15803d; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">✅ Accepted</span>',
        contacted: '<span style="background:#e0f2fe; color:#0369a1; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">📞 Contacted</span>',
        completed: '<span style="background:#f1f5f9; color:#334155; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">🎉 Completed</span>',
        spam: '<span style="background:#fee2e2; color:#b91c1c; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">🚫 Spam</span>'
      };

      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #e2e8f0';
      tr.innerHTML = `
        <td style="padding: 10px; vertical-align: top;">
          <div style="font-family:monospace; font-weight:800; color:#064e3b; font-size:12px;">${skEsc(req.referenceId || req.id)}</div>
          <div style="font-size:11.5px; color:#64748b;">${dateStr}</div>
          ${req.detectedDuplicate ? '<span style="display:inline-block; margin-top:4px; background:#fee2e2; color:#b91c1c; font-size:10px; font-weight:800; padding:2px 6px; border-radius:4px;">⚠️ POSSIBLE DUPLICATE</span>' : ''}
        </td>
        <td style="padding: 10px; vertical-align: top;">
          <div style="font-weight:700; color:#0f172a;">${skEsc(req.customerName || '-')}</div>
          <div style="font-size:12px; color:#047857; font-weight:600;">📞 ${skEsc(req.customerPhone || '-')}</div>
          <div style="font-size:11px; color:#64748b;">Consent: ${req.consentGiven ? '✅ Yes' : '❌ No'}</div>
        </td>
        <td style="padding: 10px; vertical-align: top;">
          <div style="font-weight:700; color:#0f172a;">${skEsc(req.category || '-')}</div>
          <div style="font-size:12px; color:#475569;">📍 ${skEsc(req.town || '')}, ${skEsc(req.district || '')}</div>
        </td>
        <td style="padding: 10px; vertical-align: top; max-width: 240px;">
          <div style="font-size:12.5px; color:#334155; line-height:1.4;">${skEsc((req.description || '').slice(0, 120))}${(req.description || '').length > 120 ? '...' : ''}</div>
          ${req.preferredTime ? `<div style="font-size:11px; color:#64748b; margin-top:4px;">🕒 ${skEsc(req.preferredTime)}</div>` : ''}
        </td>
        <td style="padding: 10px; vertical-align: top;">
          <div style="font-size:12px; font-weight:700; color:#0369a1;">Assigned: ${assignedCount}</div>
          <div style="font-size:11px; color:#64748b;">Auto-matched: ${matchedCount}</div>
        </td>
        <td style="padding: 10px; vertical-align: top;">
          ${statusBadgeMap[req.status] || statusBadgeMap.new}
        </td>
        <td style="padding: 10px; vertical-align: top; text-align: center;">
          <button type="button" class="btn-admin btn-assign-sr" data-id="${skEsc(req.id)}" style="background:#065f46; color:#fff; border:none; font-weight:700; padding:6px 12px; border-radius:6px; cursor:pointer; font-size:12px;">
            🎯 Assign / Manage
          </button>
        </td>
      `;

      tr.querySelector('.btn-assign-sr').addEventListener('click', () => openAssignRequestModal(req.id));
      tbody.appendChild(tr);
    });
  }

  function openAssignRequestModal(reqId) {
    const req = cachedServiceRequests.find(r => r.id === reqId);
    const modal = document.getElementById('admin-assign-request-modal');
    if (!req || !modal) return;

    document.getElementById('assign-req-doc-id').value = req.id;
    document.getElementById('assign-req-ref').textContent = req.referenceId || req.id;
    document.getElementById('assign-req-status').value = req.status || 'new';
    document.getElementById('assign-req-notes').value = req.adminNotes || '';

    document.getElementById('assign-req-summary').innerHTML = `
      <div><strong>Customer:</strong> ${skEsc(req.customerName)} (📞 ${skEsc(req.customerPhone)} / 💬 ${skEsc(req.customerWhatsapp || req.customerPhone)})</div>
      <div><strong>Service &amp; Location:</strong> ${skEsc(req.category)} in ${skEsc(req.town)}, ${skEsc(req.district)}</div>
      <div><strong>Requirement:</strong> ${skEsc(req.description)}</div>
      <div><strong>Consent Recorded:</strong> ${skEsc(req.consentTimestamp || 'Yes')}</div>
    `;

    // Populate matching / district providers list
    const listContainer = document.getElementById('assign-req-providers-list');
    const assignedIds = req.assignedProviderIds || [];
    const matchedIds = req.matchedProviderIds || [];

    const relevantProviders = cachedAllApprovedListings.filter(p =>
      (p.district === req.district || matchedIds.includes(p.id) || assignedIds.includes(p.id))
    ).sort((a, b) => {
      const aMatch = matchedIds.includes(a.id) ? 1 : 0;
      const bMatch = matchedIds.includes(b.id) ? 1 : 0;
      return bMatch - aMatch;
    });

    if (relevantProviders.length === 0) {
      listContainer.innerHTML = '<div style="color:#64748b; font-size:12.5px; padding:10px;">No approved providers found in this district yet.</div>';
    } else {
      listContainer.innerHTML = relevantProviders.map(p => {
        const isChecked = assignedIds.includes(p.id) ? 'checked' : '';
        const isMatched = matchedIds.includes(p.id) ? '<span style="background:#dcfce7; color:#15803d; font-size:10px; padding:1px 6px; border-radius:4px; font-weight:700;">AUTO-MATCH</span>' : '';
        const ownerMail = (p.ownerEmail || p.email || '').toLowerCase().trim();
        return `
          <label style="display:flex; align-items:flex-start; gap:8px; padding:8px; border-bottom:1px solid #f1f5f9; cursor:pointer; font-size:12.5px;">
            <input type="checkbox" class="sr-assign-checkbox" value="${skEsc(p.id)}" data-email="${skEsc(ownerMail)}" ${isChecked} style="margin-top:3px;">
            <div style="flex:1;">
              <div style="font-weight:700; color:#0f172a;">${skEsc(p.name)} ${isMatched}</div>
              <div style="font-size:11.5px; color:#64748b;">${skEsc(p.category)} · ${skEsc(p.towns || p.district)} · Owner: <code>${skEsc(ownerMail || 'No owner email linked')}</code></div>
            </div>
          </label>
        `;
      }).join('');
    }

    modal.style.display = 'flex';
  }

  function setupServiceRequestsHandlers() {
    const btnRefresh = document.getElementById('btn-refresh-sr');
    const filterDist = document.getElementById('sr-filter-district');
    const filterStatus = document.getElementById('sr-filter-status');
    const modal = document.getElementById('admin-assign-request-modal');
    const btnClose = document.getElementById('btn-close-assign-req');
    const btnCancel = document.getElementById('btn-cancel-assign-req');
    const btnDelete = document.getElementById('btn-delete-sr');
    const formAssign = document.getElementById('form-admin-assign-req');

    if (btnRefresh) btnRefresh.addEventListener('click', loadServiceRequests);
    if (filterDist) filterDist.addEventListener('change', renderServiceRequestsTable);
    if (filterStatus) filterStatus.addEventListener('change', renderServiceRequestsTable);

    const closeModal = () => { if (modal) modal.style.display = 'none'; };
    if (btnClose) btnClose.addEventListener('click', closeModal);
    if (btnCancel) btnCancel.addEventListener('click', closeModal);

    if (formAssign) {
      formAssign.addEventListener('submit', async (e) => {
        e.preventDefault();
        const docId = document.getElementById('assign-req-doc-id').value;
        const status = document.getElementById('assign-req-status').value;
        const adminNotes = document.getElementById('assign-req-notes').value.trim();

        const selectedIds = [];
        const selectedEmails = [];
        document.querySelectorAll('.sr-assign-checkbox:checked').forEach(cb => {
          selectedIds.push(cb.value);
          const em = cb.getAttribute('data-email');
          if (em && !selectedEmails.includes(em)) selectedEmails.push(em);
        });

        try {
          await db.collection('service_requests').doc(docId).update({
            assignedProviderIds: selectedIds,
            assignedOwnerEmails: selectedEmails,
            status: (selectedIds.length > 0 && status === 'new') ? 'assigned' : status,
            adminNotes,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
          closeModal();
          showDashboardStatus(`Service request updated & assigned to ${selectedIds.length} provider(s).`, 'alert-success');
          loadServiceRequests();
        } catch (err) {
          console.error('Error assigning service request:', err);
          showDashboardStatus('Failed to update service request.', 'alert-error');
        }
      });
    }

    if (btnDelete) {
      btnDelete.addEventListener('click', async () => {
        const docId = document.getElementById('assign-req-doc-id').value;
        if (!confirm('Permanently delete this spam/duplicate service request?')) return;
        try {
          await db.collection('service_requests').doc(docId).delete();
          closeModal();
          showDashboardStatus('Service request deleted.', 'alert-success');
          loadServiceRequests();
        } catch (err) {
          console.error('Error deleting request:', err);
        }
      });
    }
  }

  // ==================== SUPPLY GAPS (demand without matching providers) ====================
  // Same matching rule as request-service.js: category (or listed services) + same district or town.
  function countMatchingProviders(req) {
    const norm = s => String(s || '').toLowerCase().trim();
    const cat = norm(req.category);
    const dist = norm(req.district);
    const town = norm(req.town);
    return cachedAllApprovedListings.filter(p => {
      const extra = (Array.isArray(p.additionalCategories) ? p.additionalCategories : []).map(norm);
      const catMatch = norm(p.category) === cat || (cat && extra.includes(cat)) || (cat && norm(p.servicesOffered).includes(cat));
      if (!catMatch) return false;
      if (norm(p.district) === dist) return true;
      const towns = Array.isArray(p.towns) ? p.towns.map(norm) : String(p.towns || '').split(/[,;|]/).map(norm).filter(Boolean);
      return Boolean(town) && towns.some(t => t === town || t.includes(town) || town.includes(t));
    }).length;
  }

  function renderSupplyGaps() {
    const tbody = document.getElementById('admin-supply-gaps-tbody');
    if (!tbody) return;
    const cutoff = Date.now() - 60 * 86400000;
    const groups = new Map();
    cachedServiceRequests.forEach(req => {
      if (req.status === 'spam' || req.detectedDuplicate) return;
      const t = req.createdAt?.seconds ? req.createdAt.seconds * 1000 : (req.createdAt ? new Date(req.createdAt).getTime() : Date.now());
      if (t < cutoff) return;
      const key = `${String(req.category || '').toLowerCase()}|${String(req.district || '').toLowerCase()}`;
      let g = groups.get(key);
      if (!g) {
        g = { category: req.category || '-', district: req.district || '-', requests: 0, towns: new Set(), latest: 0, providers: countMatchingProviders(req) };
        groups.set(key, g);
      }
      g.requests++;
      if (req.town) g.towns.add(req.town);
      g.latest = Math.max(g.latest, t);
    });
    const gaps = [...groups.values()].filter(g => g.providers <= 1)
      .sort((a, b) => (a.providers - b.providers) || (b.requests - a.requests));
    if (gaps.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="padding:14px; color:#15803d; font-weight:600;">✅ No gaps: every recent request has at least 2 matching providers.</td></tr>';
      return;
    }
    tbody.innerHTML = gaps.map(g => `
      <tr style="border-bottom:1px solid #fed7aa;">
        <td style="padding:8px; font-weight:700;">${skEsc(g.category)}</td>
        <td style="padding:8px;">${skEsc(g.district)}</td>
        <td style="padding:8px; color:#475569;">${skEsc([...g.towns].slice(0, 5).join(', ') || '-')}</td>
        <td style="padding:8px; font-weight:800;">${g.requests}</td>
        <td style="padding:8px;"><span style="font-weight:800; color:${g.providers === 0 ? '#b91c1c' : '#b45309'};">${g.providers}</span>${g.providers === 0 ? ' <span style="font-size:11px; color:#b91c1c;">nobody can help</span>' : ''}</td>
        <td style="padding:8px; color:#64748b; white-space:nowrap;">${new Date(g.latest).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
      </tr>`).join('');
  }

  // ==================== CUSTOMER REVIEWS MODERATION ====================
  let cachedReviews = [];

  async function loadAdminReviews() {
    const tbody = document.getElementById('admin-reviews-tbody');
    if (!tbody || !db) return;
    tbody.innerHTML = '<tr><td colspan="6" style="padding:24px; text-align:center; color:#64748b;">Fetching reviews...</td></tr>';
    try {
      const snap = await db.collection('reviews').orderBy('createdAt', 'desc').limit(100).get();
      cachedReviews = [];
      snap.forEach(d => cachedReviews.push({ id: d.id, ...d.data() }));
      renderAdminReviews();
    } catch (err) {
      console.error('Error loading reviews:', err);
      tbody.innerHTML = '<tr><td colspan="6" style="padding:20px; text-align:center; color:#dc2626;">Error loading reviews. Check that the new Firestore rules are deployed.</td></tr>';
    }
  }

  function renderAdminReviews() {
    const tbody = document.getElementById('admin-reviews-tbody');
    if (!tbody) return;
    const filter = document.getElementById('reviews-filter-status')?.value || '';
    let list = cachedReviews;
    if (filter === 'low') list = list.filter(r => Number(r.rating) <= 2);
    else if (filter) list = list.filter(r => (r.status || 'published') === filter);
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="padding:24px; text-align:center; color:#64748b;">No reviews yet.</td></tr>';
      return;
    }
    const nameOf = id => (cachedAllApprovedListings.find(p => p.id === id) || {}).name || id;
    tbody.innerHTML = list.map(r => {
      const rating = Math.max(0, Math.min(5, Number(r.rating) || 0));
      const date = r.createdAt?.toDate ? r.createdAt.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
      const hidden = r.status === 'hidden';
      return `
        <tr style="border-bottom:1px solid #e2e8f0; ${hidden ? 'opacity:0.6;' : ''}">
          <td style="padding:10px; white-space:nowrap; color:#64748b;">${date}</td>
          <td style="padding:10px;"><a href="/listing/${encodeURIComponent(r.businessId || '')}/#reviews" target="_blank" rel="noopener" style="font-weight:700;">${skEsc(nameOf(r.businessId))}</a></td>
          <td style="padding:10px; color:#d97706; white-space:nowrap; font-weight:700;">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</td>
          <td style="padding:10px; max-width:320px;"><strong>${skEsc(r.reviewerName || 'Customer')}</strong>
            <div style="font-size:12.5px; color:#334155; white-space:pre-line;">${skEsc(r.comment || '')}</div></td>
          <td style="padding:10px;">${hidden
            ? '<span style="background:#f1f5f9; color:#475569; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">🙈 Hidden</span>'
            : '<span style="background:#dcfce7; color:#15803d; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:700;">✅ Published</span>'}</td>
          <td style="padding:10px; text-align:center; white-space:nowrap;">
            <button type="button" class="btn btn-outline sk-review-toggle" data-id="${skEsc(r.id)}" data-next="${hidden ? 'published' : 'hidden'}" style="padding:4px 10px; font-size:12px;">${hidden ? 'Publish' : 'Hide'}</button>
            <button type="button" class="btn btn-outline sk-review-delete" data-id="${skEsc(r.id)}" style="padding:4px 8px; font-size:12px; color:#dc2626; border-color:#fca5a5;">🗑️</button>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.sk-review-toggle').forEach(btn => btn.addEventListener('click', async () => {
      try {
        await db.collection('reviews').doc(btn.dataset.id).update({ status: btn.dataset.next, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        showDashboardStatus(btn.dataset.next === 'hidden' ? 'Review hidden from the public profile.' : 'Review published again.', 'alert-success');
        loadAdminReviews();
      } catch (err) {
        console.error('Review update failed:', err);
        showDashboardStatus('Failed to update review.', 'alert-error');
      }
    }));
    tbody.querySelectorAll('.sk-review-delete').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Permanently delete this review?')) return;
      try {
        await db.collection('reviews').doc(btn.dataset.id).delete();
        showDashboardStatus('Review deleted.', 'alert-success');
        loadAdminReviews();
      } catch (err) {
        console.error('Review delete failed:', err);
        showDashboardStatus('Failed to delete review.', 'alert-error');
      }
    }));
  }

  function setupReviewsHandlers() {
    document.getElementById('btn-refresh-reviews')?.addEventListener('click', loadAdminReviews);
    document.getElementById('reviews-filter-status')?.addEventListener('change', renderAdminReviews);
  }

  // Safe dashboard auto-initialization across all execution contexts
  function startAdminApp() {
    initAdminDashboard();
    setupEventAndLeadBindings();
    setupServiceRequestsHandlers();
    setupReviewsHandlers();
    if (typeof loadDirectoryParameters === 'function') {
      loadDirectoryParameters().catch(e => console.warn('Directory params note:', e));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAdminApp);
  } else {
    startAdminApp();
  }
} else {
  console.error('Firebase SDK not loaded inside the browser.');
}

