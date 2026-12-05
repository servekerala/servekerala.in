/**
 * ============================================================================
 * SERVEKERALA.IN — BILINGUAL SEARCH DICTIONARY & NLP QUERY PARSER
 * ============================================================================
 * Supports English, Malayalam Unicode, phonetic Manglish transliterations,
 * common spelling variations, and Kerala geographical taxonomy (Districts,
 * Towns, and PIN Codes).
 * ============================================================================
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SearchDictionary = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ==========================================
  // 1. MASTER SERVICES TAXONOMY & SYNONYMS
  // ==========================================
  const SERVICES = [
    {
      id: 'solar',
      slug: 'solar-installation',
      path: '/services/solar-installation/',
      name: 'Solar Installation',
      nameMl: 'സോളാർ ഇൻസ്റ്റാളേഷൻ',
      category: 'Solar Installation',
      keywordsEn: [
        'solar', 'solar panel', 'rooftop solar', 'solar installation', 'solar energy',
        'inverter', 'on grid solar', 'off grid solar', 'surya ghar', 'pm surya ghar',
        'solar plant', 'solar battery', 'solar water heater', 'solar subsidy',
        'solor', 'soler', 'solur' // common typos
      ],
      keywordsMl: [
        'സോളാർ', 'സൗരോർജ്ജം', 'സോളാർ പാനൽ', 'ഇൻവെർട്ടർ', 'റൂഫ് ടോപ്പ്',
        'സോളാർ ഇൻസ്റ്റലേഷൻ', 'സോളാർ പ്ലാന്റ്', 'സോളാർ സിസ്റ്റം', 'സൗരോർജ്ജ പാനൽ'
      ],
      transliterations: [
        'solar', 'souroorjam', 'inverter', 'invarter', 'rooftop solar', 'solarpower'
      ]
    },
    {
      id: 'plumbing',
      slug: 'plumber',
      path: '/services/plumber/',
      name: 'Plumber & Sanitary',
      nameMl: 'പ്ലംബർ & പ്ലംബിംഗ്',
      category: 'Plumber',
      keywordsEn: [
        'plumber', 'plumbing', 'pipe', 'leak', 'pipe leakage', 'tap repair',
        'bathroom fitting', 'sanitary', 'water tank', 'tank cleaning',
        'drainage', 'blockage', 'motor repair', 'water pump', 'pipe fitting',
        'plamber', 'plambing', 'plambaru' // common typos & transliterations
      ],
      keywordsMl: [
        'പ്ലംബർ', 'പ്ലംബിംഗ്', 'പൈപ്പ്', 'പൈപ്പ് ലീക്ക്', 'ടാപ്പ്',
        'വാട്ടർ ടാങ്ക്', 'ഡ്രെയിനേജ്', 'സാനിറ്ററി', 'മോട്ടോർ പമ്പ്'
      ],
      transliterations: [
        'plumber', 'plumberu', 'plambaru', 'plambing', 'pipe repair', 'water fitting'
      ]
    },
    {
      id: 'electrical',
      slug: 'electrician',
      path: '/services/electrician/',
      name: 'Electrician & House Wiring',
      nameMl: 'ഇലക്ട്രീഷ്യൻ & വയറിംഗ്',
      category: 'Electrician',
      keywordsEn: [
        'electrician', 'electrical', 'wiring', 'house wiring', 'fuse',
        'short circuit', 'mcb', 'switchboard', 'fan repair', 'lighting',
        'power failure', 'generator', 'inverter wiring', 'earthing',
        'electric', 'electritian', 'electrishan' // common typos
      ],
      keywordsMl: [
        'ഇലക്ട്രീഷ്യൻ', 'വയറിംഗ്', 'വൈദ്യുതി', 'ഫ്യൂസ്', 'സ്വിച്ച് ബോർഡ്',
        'ഷോർട്ട് സർക്യൂട്ട്', 'ഇലക്ട്രിക്കൽ', 'ഫാൻ റിപ്പയർ', 'ലൈറ്റിംഗ്'
      ],
      transliterations: [
        'electrician', 'electrishiyan', 'wiring', 'veedu wiring', 'kurrent pani'
      ]
    },
    {
      id: 'ac',
      slug: 'ac-service',
      path: '/services/ac-service/',
      name: 'AC Service & Repair',
      nameMl: 'എസി സർവീസ് & റിപ്പയർ',
      category: 'AC Service',
      keywordsEn: [
        'ac', 'ac service', 'ac repair', 'air conditioner', 'cooling',
        'gas charging', 'ac gas filling', 'ac installation', 'split ac',
        'inverter ac', 'ac leakage', 'ac not cooling', 'compressor',
        'air conditioning', 'a/c'
      ],
      keywordsMl: [
        'എസി', 'എസി സർവീസ്', 'എയർ കണ്ടീഷണർ', 'കൂളിംഗ്', 'എസി റിപ്പയർ',
        'ഗ്യാസ് ചാർജിംഗ്', 'എസി ഇൻസ്റ്റാളേഷൻ', 'എസി ഗ്യാസ് നിറയ്ക്കൽ'
      ],
      transliterations: [
        'ac service', 'ac repair', 'esi repair', 'air conditioner', 'ac cool'
      ]
    },
    {
      id: 'cctv',
      slug: 'cctv-installation',
      path: '/services/cctv-installation/',
      name: 'CCTV Installation & Security',
      nameMl: 'സിസിടിവി ഇൻസ്റ്റാളേഷൻ & സെക്യൂരിറ്റി',
      category: 'CCTV Installation',
      keywordsEn: [
        'cctv', 'cctv camera', 'security camera', 'surveillance', 'ip camera',
        'dvr', 'nvr', 'night vision', 'wifi camera', 'cctv repair',
        'camera installation', 'cctv maintenance'
      ],
      keywordsMl: [
        'സിസിടിവി', 'ക്യാമറ', 'സെക്യൂരിറ്റി ക്യാമറ', 'സിസിടിവി ക്യാമറ',
        'സിസിടിവി ഇൻസ്റ്റലേഷൻ', 'നിരീക്ഷണ ക്യാമറ'
      ],
      transliterations: [
        'cctv camera', 'security camera', 'camera fitting', 'cctv fitting'
      ]
    },
    {
      id: 'cleaning',
      slug: 'home-cleaning',
      path: '/services/home-cleaning/',
      name: 'Home Deep Cleaning',
      nameMl: 'ഹോം ഡീപ് ക്ലീനിങ്',
      category: 'Home Cleaning',
      keywordsEn: [
        'cleaning', 'home cleaning', 'deep clean', 'house cleaning',
        'bathroom cleaning', 'sofa cleaning', 'kitchen cleaning', 'water tank cleaning',
        'sanitization', 'floor scrubbing', 'housekeeping', 'klining'
      ],
      keywordsMl: [
        'ക്ലീനിങ്', 'വീട് വൃത്തിയാക്കൽ', 'ഹോം ക്ലീനിങ്', 'ഡീപ് ക്ലീനിംഗ്',
        'ബാത്ത്റൂം ക്ലീനിങ്', 'വാട്ടർ ടാങ്ക് വൃത്തിയാക്കൽ', 'സോഫ ക്ലീനിങ്'
      ],
      transliterations: [
        'cleaning', 'klining', 'veedu cleaning', 'veedu vrithiyakkal'
      ]
    },
    {
      id: 'pest',
      slug: 'pest-control',
      path: '/services/pest-control/',
      name: 'Pest Control & Termite Treatment',
      nameMl: 'കീടനിയന്ത്രണം & ചിതൽ നിവാരണം',
      category: 'Pest Control',
      keywordsEn: [
        'pest control', 'termite', 'cockroach', 'bed bugs', 'rodent',
        'rat control', 'mosquito control', 'anti termite', 'pest inspection',
        'disinfection', 'wood borer', 'pest'
      ],
      keywordsMl: [
        'കീടനിയന്ത്രണം', 'ചിതൽ', 'പാറ്റ', 'മൂട്ട', 'എലി',
        'ചിതൽ നിവാരണം', 'പെസ്റ്റ് കൺട്രോൾ'
      ],
      transliterations: [
        'pest control', 'chithal', 'paatta', 'mootta', 'eli marunnu'
      ]
    },
    {
      id: 'water',
      slug: 'water-purifier-service',
      path: '/services/water-purifier-service/',
      name: 'Water Purifier & RO Service',
      nameMl: 'വാട്ടർ പ്യൂരിഫയർ & ആർഒ സർവീസ്',
      category: 'Water Purifier Service',
      keywordsEn: [
        'water purifier', 'ro', 'ro service', 'filter replacement',
        'water filter', 'aquaguard', 'kent', 'alkaline water', 'uv purifier',
        'water purifier repair', 'tds meter'
      ],
      keywordsMl: [
        'വാട്ടർ പ്യൂരിഫയർ', 'ആർഒ', 'ഫിൽട്ടർ', 'കുടിവെള്ളം',
        'വാട്ടർ ഫിൽട്ടർ സർവീസ്', 'ആർഒ സർവീസ്'
      ],
      transliterations: [
        'water purifier', 'water filter', 'ro service', 'filter maattal'
      ]
    },
    {
      id: 'battery',
      slug: 'battery-dealers',
      path: '/services/',
      name: 'Inverter & Automotive Battery',
      nameMl: 'ഇൻവെർട്ടർ & ബാറ്ററി ഡീലേഴ്സ്',
      category: 'Battery Dealers',
      keywordsEn: [
        'battery', 'inverter battery', 'car battery', 'ups battery', 'amaron', 'exide',
        'tubular battery', 'battery jump start', 'battery replacement'
      ],
      keywordsMl: [
        'ബാറ്ററി', 'ഇൻവെർട്ടർ ബാറ്ററി', 'കാർ ബാറ്ററി', 'യുപിഎസ് ബാറ്ററി'
      ],
      transliterations: [
        'battery', 'inverter battery', 'vandi battery'
      ]
    }
  ];

  // ==========================================
  // 2. KERALA GEOGRAPHY TAXONOMY (DISTRICTS & TOWNS)
  // ==========================================
  const DISTRICTS = [
    {
      id: 'pathanamthitta',
      name: 'Pathanamthitta',
      nameMl: 'പത്തനംതിട്ട',
      aliases: ['pta', 'pathanamthita', 'pathanamthitta district'],
      towns: [
        { name: 'Thiruvalla', nameMl: 'തിരുവല്ല', aliases: ['tiruvalla', 'thiruvalla town', 'thiruvalla municipality'], pincodes: ['689101', '689102', '689105', '689107', '689111'] },
        { name: 'Adoor', nameMl: 'അടൂർ', aliases: ['adur', 'adoor municipality'], pincodes: ['691523', '691524'] },
        { name: 'Ranni', nameMl: 'റാന്നി', aliases: ['ranny'], pincodes: ['689672', '689673'] },
        { name: 'Kozhencherry', nameMl: 'കോഴഞ്ചേരി', aliases: ['kozhencheri'], pincodes: ['689641'] },
        { name: 'Pandalam', nameMl: 'പന്തളം', aliases: ['pandalam municipality'], pincodes: ['689501'] },
        { name: 'Konni', nameMl: 'കോന്നി', aliases: ['koni'], pincodes: ['689691'] },
        { name: 'Mallappally', nameMl: 'മല്ലപ്പള്ളി', aliases: ['mallapally'], pincodes: ['689585'] }
      ]
    },
    {
      id: 'kottayam',
      name: 'Kottayam',
      nameMl: 'കോട്ടയം',
      aliases: ['ktm', 'kottayam district'],
      towns: [
        { name: 'Kottayam', nameMl: 'കോട്ടയം', aliases: ['kottayam town'], pincodes: ['686001', '686002', '686004'] },
        { name: 'Changanacherry', nameMl: 'ചങ്ങനാശ്ശേരി', aliases: ['changanassery', 'changanasserry', 'changanacheri'], pincodes: ['686101', '686102', '686104'] },
        { name: 'Ettumanoor', nameMl: 'ഏറ്റുമാനൂർ', aliases: ['ettumanur'], pincodes: ['686631'] },
        { name: 'Pala', nameMl: 'പാലാ', aliases: ['palai'], pincodes: ['686575'] },
        { name: 'Vaikom', nameMl: 'വൈക്കം', aliases: ['vaikkom'], pincodes: ['686141'] },
        { name: 'Kanjirappally', nameMl: 'കാഞ്ഞിരപ്പള്ളി', aliases: ['kanjirapally'], pincodes: ['686507'] }
      ]
    },
    {
      id: 'alappuzha',
      name: 'Alappuzha',
      nameMl: 'ആലപ്പുഴ',
      aliases: ['alleppey', 'alappuzha district'],
      towns: [
        { name: 'Alappuzha', nameMl: 'ആലപ്പുഴ', aliases: ['alleppey town'], pincodes: ['688001', '688002', '688007'] },
        { name: 'Cherthala', nameMl: 'ചേർത്തല', aliases: ['shertallai', 'chertala'], pincodes: ['688524', '688539'] },
        { name: 'Chengannur', nameMl: 'ചെങ്ങന്നൂർ', aliases: ['chenganur'], pincodes: ['689121'] },
        { name: 'Haripad', nameMl: 'ഹരിപ്പാട്', aliases: ['harippad'], pincodes: ['690514'] },
        { name: 'Kayamkulam', nameMl: 'കായംകുളം', aliases: ['kayankulam'], pincodes: ['690502'] },
        { name: 'Mavelikkara', nameMl: 'മാവേലിക്കര', aliases: ['mavelikara'], pincodes: ['690101'] }
      ]
    },
    {
      id: 'kollam',
      name: 'Kollam',
      nameMl: 'കൊല്ലം',
      aliases: ['quilon', 'kollam district'],
      towns: [
        { name: 'Kollam', nameMl: 'കൊല്ലം', aliases: ['quilon town'], pincodes: ['691001', '691009', '691013'] },
        { name: 'Karunagappally', nameMl: 'കരുനാഗപ്പള്ളി', aliases: ['karunagapally'], pincodes: ['690518'] },
        { name: 'Kottarakkara', nameMl: 'കൊട്ടാരക്കര', aliases: ['kottarakara'], pincodes: ['691506'] },
        { name: 'Punalur', nameMl: 'പുനലൂർ', aliases: ['punaloor'], pincodes: ['691305'] },
        { name: 'Paravur', nameMl: 'പരവൂർ', aliases: ['south paravur'], pincodes: ['691301'] }
      ]
    },
    {
      id: 'ernakulam',
      name: 'Ernakulam',
      nameMl: 'എറണാകുളം',
      aliases: ['kochi', 'cochin', 'ekm'],
      towns: [
        { name: 'Kochi', nameMl: 'കൊച്ചി', aliases: ['cochin', 'ernakulam city'], pincodes: ['682001', '682011', '682016', '682035'] },
        { name: 'Aluva', nameMl: 'ആലുവ', aliases: ['alwaye'], pincodes: ['683101'] },
        { name: 'Angamaly', nameMl: 'അങ്കമാലി', aliases: [], pincodes: ['683572'] },
        { name: 'Perumbavoor', nameMl: 'പെരുമ്പാവൂർ', aliases: [], pincodes: ['683542'] },
        { name: 'Muvattupuzha', nameMl: 'മൂവാറ്റുപുഴ', aliases: [], pincodes: ['686661'] },
        { name: 'Thripunithura', nameMl: 'തൃപ്പൂണിത്തുറ', aliases: ['tripunithura'], pincodes: ['682301'] },
        { name: 'Kakkanad', nameMl: 'കാക്കനാട്', aliases: ['infopark'], pincodes: ['682030', '682042'] }
      ]
    },
    {
      id: 'thrissur',
      name: 'Thrissur',
      nameMl: 'തൃശ്ശൂർ',
      aliases: ['trichur', 'tsr'],
      towns: [
        { name: 'Thrissur', nameMl: 'തൃശ്ശൂർ', aliases: ['trichur town'], pincodes: ['680001', '680004'] },
        { name: 'Chalakudy', nameMl: 'ചാലക്കുടി', aliases: [], pincodes: ['680307'] },
        { name: 'Kodungallur', nameMl: 'കൊടുങ്ങല്ലൂർ', aliases: ['cranganore'], pincodes: ['680664'] },
        { name: 'Guruvayur', nameMl: 'ഗുരുവായൂർ', aliases: [], pincodes: ['680101'] },
        { name: 'Kunnamkulam', nameMl: 'കുന്നംകുളം', aliases: [], pincodes: ['680503'] }
      ]
    },
    {
      id: 'thiruvananthapuram',
      name: 'Thiruvananthapuram',
      nameMl: 'തിരുവനന്തപുരം',
      aliases: ['trivandrum', 'tvm'],
      towns: [
        { name: 'Thiruvananthapuram', nameMl: 'തിരുവനന്തപുരം', aliases: ['trivandrum city'], pincodes: ['695001', '695004', '695014'] },
        { name: 'Neyyattinkara', nameMl: 'നെയ്യാറ്റിൻകര', aliases: [], pincodes: ['695121'] },
        { name: 'Attingal', nameMl: 'ആറ്റിങ്ങൽ', aliases: [], pincodes: ['695101'] },
        { name: 'Varkala', nameMl: 'വർക്കല', aliases: [], pincodes: ['695141'] },
        { name: 'Nedumangad', nameMl: 'നെടുമങ്ങാട്', aliases: [], pincodes: ['695541'] }
      ]
    },
    {
      id: 'kozhikode',
      name: 'Kozhikode',
      nameMl: 'കോഴിക്കോട്',
      aliases: ['calicut', 'clt'],
      towns: [
        { name: 'Kozhikode', nameMl: 'കോഴിക്കോട്', aliases: ['calicut city'], pincodes: ['673001', '673004'] },
        { name: 'Vadakara', nameMl: 'വടകര', aliases: ['badagara'], pincodes: ['673101'] },
        { name: 'Koyilandy', nameMl: 'കൊയിലാണ്ടി', aliases: [], pincodes: ['673305'] }
      ]
    },
    {
      id: 'malappuram',
      name: 'Malappuram',
      nameMl: 'മലപ്പുറം',
      aliases: ['mlp'],
      towns: [
        { name: 'Malappuram', nameMl: 'മലപ്പുറം', aliases: [], pincodes: ['676505'] },
        { name: 'Manjeri', nameMl: 'മഞ്ചേരി', aliases: [], pincodes: ['676121'] },
        { name: 'Tirur', nameMl: 'തിരൂർ', aliases: [], pincodes: ['676101'] },
        { name: 'Perinthalmanna', nameMl: 'പെരിന്തൽമണ്ണ', aliases: [], pincodes: ['679322'] }
      ]
    },
    {
      id: 'palakkad',
      name: 'Palakkad',
      nameMl: 'പാലക്കാട്',
      aliases: ['palghat', 'pgt'],
      towns: [
        { name: 'Palakkad', nameMl: 'പാലക്കാട്', aliases: ['palghat town'], pincodes: ['678001'] },
        { name: 'Ottapalam', nameMl: 'ഒറ്റപ്പാലം', aliases: [], pincodes: ['679101'] },
        { name: 'Chittur', nameMl: 'ചിറ്റൂർ', aliases: [], pincodes: ['678101'] }
      ]
    },
    {
      id: 'kannur',
      name: 'Kannur',
      nameMl: 'കണ്ണൂർ',
      aliases: ['cannanore', 'knr'],
      towns: [
        { name: 'Kannur', nameMl: 'കണ്ണൂർ', aliases: ['cannanore town'], pincodes: ['670001'] },
        { name: 'Thalassery', nameMl: 'തലശ്ശേരി', aliases: ['tellicherry'], pincodes: ['670101'] },
        { name: 'Payyanur', nameMl: 'പയ്യന്നൂർ', aliases: [], pincodes: ['670307'] }
      ]
    },
    {
      id: 'idukki',
      name: 'Idukki',
      nameMl: 'ഇടുക്കി',
      aliases: ['idk'],
      towns: [
        { name: 'Thodupuzha', nameMl: 'തൊടുപുഴ', aliases: [], pincodes: ['685584'] },
        { name: 'Kattappana', nameMl: 'കട്ടപ്പന', aliases: [], pincodes: ['685508'] },
        { name: 'Munnar', nameMl: 'മൂന്നാർ', aliases: [], pincodes: ['685612'] }
      ]
    },
    {
      id: 'wayanad',
      name: 'Wayanad',
      nameMl: 'വയനാട്',
      aliases: ['wyn'],
      towns: [
        { name: 'Kalpetta', nameMl: 'കൽപ്പറ്റ', aliases: [], pincodes: ['673121'] },
        { name: 'Sulthan Bathery', nameMl: 'സുൽത്താൻ ബത്തേരി', aliases: ['sultan battery'], pincodes: ['673592'] },
        { name: 'Mananthavady', nameMl: 'മാനന്തവാടി', aliases: [], pincodes: ['670645'] }
      ]
    },
    {
      id: 'kasaragod',
      name: 'Kasaragod',
      nameMl: 'കാസർഗോഡ്',
      aliases: ['kasargod', 'ksd'],
      towns: [
        { name: 'Kasaragod', nameMl: 'കാസർഗോഡ്', aliases: [], pincodes: ['671121'] },
        { name: 'Kanhangad', nameMl: 'കാഞ്ഞങ്ങാട്', aliases: [], pincodes: ['671315'] }
      ]
    }
  ];

  // Specific Verified Business Profiles in Directory
  const BUSINESSES = [
    {
      name: 'Aqua Wellness (KYK Water Purifiers)',
      slug: 'aquawellness',
      path: '/business/aquawellness/',
      category: 'Water Purifier Service',
      town: 'Thiruvalla',
      district: 'Pathanamthitta',
      keywords: ['aquawellness', 'aqua wellness', 'kyk', 'alkaline', 'kyk water purifier', 'water purifier thiruvalla']
    },
    {
      name: 'Battery House (Thiruvalla)',
      slug: 'battery-house-thiruvalla',
      path: '/business/battery-house-thiruvalla/',
      category: 'Battery Dealers',
      town: 'Thiruvalla',
      district: 'Pathanamthitta',
      keywords: ['battery house', 'battery house thiruvalla', 'car battery thiruvalla', 'inverter battery thiruvalla']
    }
  ];

  // ==========================================
  // 3. UTILITY FUNCTIONS & TEXT NORMALIZATION
  // ==========================================
  function normalize(str) {
    if (!str) return '';
    return String(str)
      .normalize('NFC')
      .toLowerCase()
      .replace(/[,\-_./\\]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Common stop words to strip during query parsing
  const STOP_WORDS = new Set([
    'in', 'at', 'near', 'nearby', 'for', 'and', 'the', 'best', 'top', 'find',
    'service', 'services', 'pro', 'pros', 'need', 'urgent', 'emergency',
    'ൽ', 'ഇൽ', 'അടുത്ത്', 'ഉള്ള', 'സേവനം'
  ]);

  /**
   * Match raw query tokens against service taxonomy
   */
  function matchService(query) {
    const q = normalize(query);
    if (!q) return null;

    let bestMatch = null;
    let maxScore = 0;

    for (const service of SERVICES) {
      let score = 0;

      // Exact name match
      if (normalize(service.name) === q || normalize(service.nameMl) === q) {
        score = 100;
      } else if (service.slug === q || service.id === q) {
        score = 90;
      } else {
        // Keyword checks (English)
        for (const kw of service.keywordsEn) {
          const normKw = normalize(kw);
          if (q === normKw) {
            score = Math.max(score, 85);
          } else if (q.includes(normKw) || normKw.includes(q)) {
            score = Math.max(score, 70);
          }
        }

        // Keyword checks (Malayalam)
        for (const kw of service.keywordsMl) {
          const normKw = normalize(kw);
          if (q === normKw) {
            score = Math.max(score, 90);
          } else if (q.includes(normKw) || normKw.includes(q)) {
            score = Math.max(score, 75);
          }
        }

        // Transliterations
        for (const tr of service.transliterations) {
          const normTr = normalize(tr);
          if (q === normTr) {
            score = Math.max(score, 80);
          } else if (q.includes(normTr) || normTr.includes(q)) {
            score = Math.max(score, 65);
          }
        }
      }

      if (score > maxScore) {
        maxScore = score;
        bestMatch = { service, score };
      }
    }

    return maxScore >= 60 ? bestMatch : null;
  }

  /**
   * Match raw query tokens against Kerala geography (Districts, Towns, PIN Codes)
   */
  function matchLocation(query, options = {}) {
    const q = normalize(query);
    if (!q) return null;
    const exactOnly = Boolean(options.exactOnly);

    // Check PIN code first (6 digits)
    const pinMatch = q.match(/\b\d{6}\b/);
    if (pinMatch) {
      const pin = pinMatch[0];
      for (const dist of DISTRICTS) {
        for (const town of dist.towns) {
          if (town.pincodes && town.pincodes.includes(pin)) {
            return {
              type: 'pincode',
              pincode: pin,
              name: town.name,
              nameMl: town.nameMl,
              town: town.name,
              townMl: town.nameMl,
              district: dist.name,
              districtMl: dist.nameMl,
              score: 100
            };
          }
        }
      }
    }

    let bestMatch = null;
    let maxScore = 0;

    // Check Towns
    for (const dist of DISTRICTS) {
      for (const town of dist.towns) {
        let score = 0;
        const normTown = normalize(town.name);
        const normTownMl = normalize(town.nameMl);

        if (q === normTown || q === normTownMl) {
          score = 100;
        } else if (town.aliases && town.aliases.some(a => normalize(a) === q)) {
          score = 95;
        } else if (!exactOnly) {
          if (q.includes(normTown) || q.includes(normTownMl)) {
            score = 85;
          } else if (town.aliases && town.aliases.some(a => q.includes(normalize(a)))) {
            score = 80;
          }
        }

        if (score > maxScore) {
          maxScore = score;
          bestMatch = {
            type: 'town',
            name: town.name,
            nameMl: town.nameMl,
            town: town.name,
            townMl: town.nameMl,
            district: dist.name,
            districtMl: dist.nameMl,
            score
          };
        }
      }

      // Check District
      let distScore = 0;
      const normDist = normalize(dist.name);
      const normDistMl = normalize(dist.nameMl);

      if (q === normDist || q === normDistMl) {
        distScore = 95;
      } else if (dist.aliases && dist.aliases.some(a => normalize(a) === q)) {
        distScore = 90;
      } else if (!exactOnly) {
        if (q.includes(normDist) || q.includes(normDistMl)) {
          distScore = 80;
        } else if (dist.aliases && dist.aliases.some(a => q.includes(normalize(a)))) {
          distScore = 75;
        }
      }

      if (distScore > maxScore) {
        maxScore = distScore;
        bestMatch = {
          type: 'district',
          name: dist.name,
          nameMl: dist.nameMl,
          district: dist.name,
          districtMl: dist.nameMl,
          score: distScore
        };
      }
    }

    return maxScore >= (exactOnly ? 90 : 65) ? bestMatch : null;
  }

  /**
   * Intelligently parses a combined multi-word query (e.g. "Plumber in Thiruvalla" or "സോളാർ ഇൻസ്റ്റാളേഷൻ കോട്ടയം")
   * into { service, location, business, original }
   */
  function parseQuery(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) return { service: null, location: null, business: null, original: '' };

    const norm = normalize(raw);

    // 1. Direct Business Match
    for (const b of BUSINESSES) {
      if (normalize(b.name) === norm || b.keywords.some(k => norm.includes(normalize(k)))) {
        return {
          service: SERVICES.find(s => s.category === b.category) || null,
          location: { type: 'town', name: b.town, district: b.district },
          business: b,
          original: raw
        };
      }
    }

    let detectedService = null;
    let detectedLocation = null;
    let cleanNorm = norm;

    // Check PIN code first
    const pinMatch = norm.match(/\b\d{6}\b/);
    if (pinMatch) {
      const pinLoc = matchLocation(pinMatch[0]);
      if (pinLoc) {
        detectedLocation = pinLoc;
        cleanNorm = norm.replace(pinMatch[0], ' ').trim();
      }
    }

    // 2. Tokenize into words
    const tokens = cleanNorm.split(' ').filter(t => !STOP_WORDS.has(t) && t.length > 0);

    // If cleanNorm is empty and PIN was matched
    if (tokens.length === 0 && detectedLocation) {
      return { service: null, location: detectedLocation, business: null, original: raw };
    }

    // Check full clean query for service or location
    const fullService = matchService(cleanNorm);
    const fullLocation = !detectedLocation ? matchLocation(cleanNorm, { exactOnly: true }) : null;

    if (fullService && fullService.score >= 90 && !fullLocation && !detectedLocation) {
      return { service: fullService.service, location: null, business: null, original: raw };
    }
    if (fullLocation && fullLocation.score >= 90 && !fullService) {
      return { service: null, location: fullLocation, business: null, original: raw };
    }

    // Check tokens for location matches using exactOnly
    const remainingTokens = [...tokens];
    for (let len = Math.min(3, remainingTokens.length); len >= 1; len--) {
      for (let i = 0; i <= remainingTokens.length - len; i++) {
        const slice = remainingTokens.slice(i, i + len).join(' ');
        const loc = matchLocation(slice, { exactOnly: true });
        if (loc) {
          detectedLocation = loc;
          remainingTokens.splice(i, len);
          break;
        }
      }
      if (detectedLocation) break;
    }

    // Check remaining tokens for service
    if (remainingTokens.length > 0) {
      const remainingText = remainingTokens.join(' ');
      const s = matchService(remainingText);
      if (s) {
        detectedService = s.service;
      }
    }

    // If still no service detected, try single token matching
    if (!detectedService) {
      for (const tok of remainingTokens) {
        const s = matchService(tok);
        if (s) {
          detectedService = s.service;
          break;
        }
      }
    }

    // Fallback: If no location was found via exactOnly, try fuzzy location match on remaining tokens
    if (!detectedLocation && remainingTokens.length > 0) {
      const loc = matchLocation(remainingTokens.join(' '));
      if (loc && (!detectedService || loc.name.toLowerCase() !== detectedService.name.toLowerCase())) {
        detectedLocation = loc;
      }
    }

    return {
      service: detectedService,
      location: detectedLocation,
      business: null,
      original: raw
    };
  }

  /**
   * Get suggestions for search autocomplete (Services, Towns, Districts)
   */
  function getSuggestions(query, limit = 8) {
    const q = normalize(query);
    if (!q || q.length < 1) return [];

    const results = [];

    // 1. Service matches
    for (const s of SERVICES) {
      const matchName = normalize(s.name).includes(q);
      const matchNameMl = normalize(s.nameMl).includes(q);
      const matchKw = s.keywordsEn.some(k => normalize(k).includes(q));
      const matchKwMl = s.keywordsMl.some(k => normalize(k).includes(q));
      const matchTr = s.transliterations.some(t => normalize(t).includes(q));

      if (matchName || matchNameMl || matchKw || matchKwMl || matchTr) {
        results.push({
          type: 'service',
          label: s.name,
          labelMl: s.nameMl,
          path: s.path,
          category: s.category,
          serviceId: s.id,
          icon: '🔧'
        });
      }
    }

    // 2. Town & District matches
    for (const dist of DISTRICTS) {
      const matchDist = normalize(dist.name).includes(q) || normalize(dist.nameMl).includes(q);
      if (matchDist) {
        results.push({
          type: 'district',
          label: `${dist.name} District`,
          labelMl: `${dist.nameMl} ജില്ല`,
          district: dist.name,
          path: `/services/?location=${encodeURIComponent(dist.name)}`,
          icon: '📍'
        });
      }

      for (const town of dist.towns) {
        const matchTown = normalize(town.name).includes(q) || normalize(town.nameMl).includes(q) || (town.aliases && town.aliases.some(a => normalize(a).includes(q)));
        const matchPin = town.pincodes && town.pincodes.some(p => p.startsWith(q));

        if (matchTown || matchPin) {
          results.push({
            type: 'town',
            label: `${town.name}, ${dist.name}`,
            labelMl: `${town.nameMl}, ${dist.nameMl}`,
            town: town.name,
            district: dist.name,
            pincode: town.pincodes ? town.pincodes[0] : null,
            path: `/services/?location=${encodeURIComponent(town.name)}`,
            icon: '🏙️'
          });
        }
      }
    }

    // 3. Business matches
    for (const b of BUSINESSES) {
      if (normalize(b.name).includes(q) || b.keywords.some(k => normalize(k).includes(q))) {
        results.push({
          type: 'business',
          label: b.name,
          labelMl: b.name,
          town: b.town,
          path: b.path,
          icon: '🏢'
        });
      }
    }

    return results.slice(0, limit);
  }

  // Export module API
  return {
    SERVICES,
    DISTRICTS,
    BUSINESSES,
    normalize,
    matchService,
    matchLocation,
    parseQuery,
    getSuggestions
  };
}));
