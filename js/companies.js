/**
 * Directory of well-known companies that can be picked as vendors.
 *
 * It holds public facts only: name, category and head-office city. Contact
 * people, phone numbers, contracts and ratings are left for the user to add,
 * because they depend on your own agreement with the company. Being listed
 * doesn't mean a company supplies SwiftSupply or is linked to OpsDesk.
 *
 * To add one, put "Name|City|Country" on a new line under its category.
 */
(function (global) {
  'use strict';

  const DATA = {
    IT: `
      Microsoft|Redmond|United States
      Google|Mountain View|United States
      Amazon Web Services|Seattle|United States
      Oracle|Austin|United States
      SAP|Walldorf|Germany
      IBM|Armonk|United States
      Salesforce|San Francisco|United States
      Adobe|San Jose|United States
      Cisco|San Jose|United States
      Dell Technologies|Round Rock|United States
      HP|Palo Alto|United States
      Hewlett Packard Enterprise|Spring|United States
      Lenovo|Beijing|China
      Intel|Santa Clara|United States
      AMD|Santa Clara|United States
      NVIDIA|Santa Clara|United States
      Qualcomm|San Diego|United States
      ServiceNow|Santa Clara|United States
      Atlassian|Sydney|Australia
      Zoho|Chennai|India
      Infosys|Bengaluru|India
      Tata Consultancy Services|Mumbai|India
      Wipro|Bengaluru|India
      HCLTech|Noida|India
      Tech Mahindra|Pune|India
      Capgemini|Paris|France
      Cognizant|Teaneck|United States
      NEC|Tokyo|Japan
      ASUS|Taipei|Taiwan
      Acer|New Taipei|Taiwan
      TSMC|Hsinchu|Taiwan
      Meta|Menlo Park|United States
      Tencent|Shenzhen|China
      Shopify|Ottawa|Canada
      Zoom|San Jose|United States
      Cloudflare|San Francisco|United States
      Dropbox|San Francisco|United States`,
    Electronics: `
      Apple|Cupertino|United States
      Samsung Electronics|Suwon|South Korea
      Sony|Tokyo|Japan
      LG Electronics|Seoul|South Korea
      Panasonic|Kadoma|Japan
      Huawei|Shenzhen|China
      Xiaomi|Beijing|China
      Philips|Amsterdam|Netherlands
      Bosch|Gerlingen|Germany
      Canon|Tokyo|Japan
      Nikon|Tokyo|Japan
      Logitech|Lausanne|Switzerland
      Foxconn|New Taipei|Taiwan
      Epson|Suwa|Japan
      Garmin|Olathe|United States
      Whirlpool|Benton Harbor|United States
      Haier|Qingdao|China
      Dyson|Singapore|Singapore`,
    Logistics: `
      DHL|Bonn|Germany
      FedEx|Memphis|United States
      UPS|Atlanta|United States
      Maersk|Copenhagen|Denmark
      MSC Mediterranean Shipping Company|Geneva|Switzerland
      CMA CGM|Marseille|France
      Hapag-Lloyd|Hamburg|Germany
      COSCO Shipping|Shanghai|China
      Evergreen Marine|Taoyuan|Taiwan
      Ocean Network Express|Singapore|Singapore
      Kuehne+Nagel|Schindellegi|Switzerland
      DSV|Hedehusene|Denmark
      XPO|Greenwich|United States
      GXO Logistics|Greenwich|United States
      C.H. Robinson|Eden Prairie|United States
      DP World|Dubai|United Arab Emirates
      Aramex|Dubai|United Arab Emirates
      Emirates SkyCargo|Dubai|United Arab Emirates
      Blue Dart|Mumbai|India
      Delhivery|Gurugram|India
      SF Express|Shenzhen|China
      Nippon Express|Tokyo|Japan
      Yamato Transport|Tokyo|Japan
      Toll Group|Melbourne|Australia
      Australia Post|Melbourne|Australia
      Royal Mail|London|United Kingdom`,
    Packaging: `
      Amcor|Zurich|Switzerland
      Smurfit Westrock|Dublin|Ireland
      International Paper|Memphis|United States
      Tetra Pak|Lausanne|Switzerland
      Sealed Air|Charlotte|United States
      Mondi|Weybridge|United Kingdom
      Ball Corporation|Westminster|United States
      Crown Holdings|Tampa|United States
      Stora Enso|Helsinki|Finland
      Huhtamaki|Espoo|Finland
      Avery Dennison|Mentor|United States
      Packaging Corporation of America|Lake Forest|United States
      Graphic Packaging|Atlanta|United States
      Sonoco|Hartsville|United States
      UFlex|Noida|India
      Visy|Melbourne|Australia
      Orora|Melbourne|Australia`,
    'Raw Material': `
      BASF|Ludwigshafen|Germany
      Dow|Midland|United States
      DuPont|Wilmington|United States
      LyondellBasell|Houston|United States
      SABIC|Riyadh|Saudi Arabia
      Linde|Woking|United Kingdom
      LG Chem|Seoul|South Korea
      ArcelorMittal|Luxembourg City|Luxembourg
      Tata Steel|Mumbai|India
      JSW Steel|Mumbai|India
      Hindalco|Mumbai|India
      Nippon Steel|Tokyo|Japan
      POSCO|Pohang|South Korea
      China Baowu Steel|Shanghai|China
      Alcoa|Pittsburgh|United States
      BHP|Melbourne|Australia
      Rio Tinto|London|United Kingdom
      Vale|Rio de Janeiro|Brazil
      Glencore|Baar|Switzerland
      Saint-Gobain|Courbevoie|France
      Holcim|Zug|Switzerland
      Cemex|San Pedro Garza García|Mexico
      UltraTech Cement|Mumbai|India
      Corning|Corning|United States`,
    'Office Supplies': `
      Staples|Framingham|United States
      Office Depot|Boca Raton|United States
      Officeworks|Melbourne|Australia
      3M|Saint Paul|United States
      Xerox|Norwalk|United States
      Ricoh|Tokyo|Japan
      Brother|Nagoya|Japan
      IKEA|Delft|Netherlands
      Steelcase|Grand Rapids|United States
      MillerKnoll|Zeeland|United States
      ACCO Brands|Lake Zurich|United States
      BIC|Clichy|France
      Pilot|Tokyo|Japan
      Kokuyo|Osaka|Japan
      Faber-Castell|Stein|Germany
      Staedtler|Nuremberg|Germany
      Moleskine|Milan|Italy`,
    Maintenance: `
      Siemens|Munich|Germany
      Honeywell|Charlotte|United States
      ABB|Zurich|Switzerland
      Schneider Electric|Rueil-Malmaison|France
      Caterpillar|Irving|United States
      Komatsu|Tokyo|Japan
      Hitachi|Tokyo|Japan
      Mitsubishi Electric|Tokyo|Japan
      John Deere|Moline|United States
      JCB|Rocester|United Kingdom
      Larsen & Toubro|Mumbai|India
      Hilti|Schaan|Liechtenstein
      Makita|Anjo|Japan
      Stanley Black & Decker|New Britain|United States
      Grainger|Lake Forest|United States
      Fastenal|Winona|United States
      Würth|Künzelsau|Germany
      Atlas Copco|Nacka|Sweden
      SKF|Gothenburg|Sweden
      Emerson|St. Louis|United States
      Rockwell Automation|Milwaukee|United States
      Otis|Farmington|United States
      KONE|Espoo|Finland
      Schindler|Ebikon|Switzerland
      Carrier|Palm Beach Gardens|United States
      Daikin|Osaka|Japan
      Johnson Controls|Cork|Ireland`,
    Services: `
      Accenture|Dublin|Ireland
      Deloitte|London|United Kingdom
      PwC|London|United Kingdom
      EY|London|United Kingdom
      KPMG|London|United Kingdom
      McKinsey & Company|New York|United States
      Boston Consulting Group|Boston|United States
      Bain & Company|Boston|United States
      ADP|Roseland|United States
      Adecco|Zurich|Switzerland
      Randstad|Diemen|Netherlands
      ManpowerGroup|Milwaukee|United States
      Sodexo|Issy-les-Moulineaux|France
      Compass Group|Chertsey|United Kingdom
      Aramark|Philadelphia|United States
      ISS|Copenhagen|Denmark
      Cintas|Mason|United States
      Ecolab|Saint Paul|United States
      Iron Mountain|Portsmouth|United States
      Securitas|Stockholm|Sweden
      CBRE|Dallas|United States
      JLL|Chicago|United States
      WPP|London|United Kingdom
      Marriott International|Bethesda|United States
      Hilton|McLean|United States
      Airbnb|San Francisco|United States
      Uber|San Francisco|United States`,
    'Food & Beverage': `
      Coca-Cola|Atlanta|United States
      PepsiCo|Purchase|United States
      Nestlé|Vevey|Switzerland
      Unilever|London|United Kingdom
      Danone|Paris|France
      Mondelez International|Chicago|United States
      Kraft Heinz|Chicago|United States
      General Mills|Minneapolis|United States
      Mars|McLean|United States
      Starbucks|Seattle|United States
      McDonald's|Chicago|United States
      Heineken|Amsterdam|Netherlands
      AB InBev|Leuven|Belgium
      Diageo|London|United Kingdom
      Red Bull|Fuschl am See|Austria
      Lavazza|Turin|Italy
      Barilla|Parma|Italy
      Lindt & Sprüngli|Kilchberg|Switzerland
      Cargill|Minnetonka|United States
      Tyson Foods|Springdale|United States
      JBS|São Paulo|Brazil
      Fonterra|Auckland|New Zealand
      Amul|Anand|India
      Britannia Industries|Bengaluru|India`,
    Automotive: `
      Toyota|Toyota City|Japan
      Volkswagen|Wolfsburg|Germany
      Mercedes-Benz|Stuttgart|Germany
      BMW|Munich|Germany
      Porsche|Stuttgart|Germany
      Ford|Dearborn|United States
      General Motors|Detroit|United States
      Tesla|Austin|United States
      Honda|Tokyo|Japan
      Nissan|Yokohama|Japan
      Isuzu|Yokohama|Japan
      Hyundai|Seoul|South Korea
      Kia|Seoul|South Korea
      BYD|Shenzhen|China
      Volvo Group|Gothenburg|Sweden
      Scania|Södertälje|Sweden
      Renault|Boulogne-Billancourt|France
      Stellantis|Hoofddorp|Netherlands
      Ferrari|Maranello|Italy
      Tata Motors|Mumbai|India
      Mahindra & Mahindra|Mumbai|India
      Maruti Suzuki|New Delhi|India
      Michelin|Clermont-Ferrand|France
      Bridgestone|Tokyo|Japan
      Goodyear|Akron|United States
      Continental|Hanover|Germany
      Airbus|Toulouse|France
      Boeing|Arlington|United States
      Rolls-Royce|London|United Kingdom`,
    Retail: `
      Amazon|Seattle|United States
      Walmart|Bentonville|United States
      Costco|Issaquah|United States
      Target|Minneapolis|United States
      The Home Depot|Atlanta|United States
      Lowe's|Mooresville|United States
      Best Buy|Richfield|United States
      eBay|San Jose|United States
      Alibaba|Hangzhou|China
      JD.com|Beijing|China
      Flipkart|Bengaluru|India
      Reliance Retail|Mumbai|India
      Mercado Libre|Montevideo|Uruguay
      Carrefour|Massy|France
      Tesco|Welwyn Garden City|United Kingdom
      Aldi|Essen|Germany
      Lidl|Neckarsulm|Germany
      Woolworths Group|Sydney|Australia
      Bunnings|Melbourne|Australia
      Nike|Beaverton|United States
      Adidas|Herzogenaurach|Germany
      Puma|Herzogenaurach|Germany
      H&M|Stockholm|Sweden
      Inditex (Zara)|Arteixo|Spain
      LVMH|Paris|France
      Procter & Gamble|Cincinnati|United States
      L'Oréal|Clichy|France
      Colgate-Palmolive|New York|United States
      Kimberly-Clark|Irving|United States
      Henkel|Düsseldorf|Germany`,
    Energy: `
      Shell|London|United Kingdom
      BP|London|United Kingdom
      ExxonMobil|Spring|United States
      Chevron|Houston|United States
      TotalEnergies|Courbevoie|France
      Saudi Aramco|Dhahran|Saudi Arabia
      ADNOC|Abu Dhabi|United Arab Emirates
      Reliance Industries|Mumbai|India
      Indian Oil|New Delhi|India
      Adani Group|Ahmedabad|India
      Petronas|Kuala Lumpur|Malaysia
      PetroChina|Beijing|China
      Sinopec|Beijing|China
      Petrobras|Rio de Janeiro|Brazil
      Equinor|Stavanger|Norway
      Eni|Rome|Italy
      Enel|Rome|Italy
      EDF|Paris|France
      Iberdrola|Bilbao|Spain
      Ørsted|Fredericia|Denmark
      Vestas|Aarhus|Denmark
      Siemens Energy|Munich|Germany
      GE Vernova|Cambridge|United States
      SLB|Houston|United States
      NextEra Energy|Juno Beach|United States
      Duke Energy|Charlotte|United States`,
    Healthcare: `
      Johnson & Johnson|New Brunswick|United States
      Pfizer|New York|United States
      Merck & Co.|Rahway|United States
      Eli Lilly|Indianapolis|United States
      Moderna|Cambridge|United States
      Abbott|Abbott Park|United States
      Thermo Fisher Scientific|Waltham|United States
      BD|Franklin Lakes|United States
      Stryker|Portage|United States
      GE HealthCare|Chicago|United States
      CVS Health|Woonsocket|United States
      Roche|Basel|Switzerland
      Novartis|Basel|Switzerland
      Bayer|Leverkusen|Germany
      Siemens Healthineers|Erlangen|Germany
      GSK|London|United Kingdom
      AstraZeneca|Cambridge|United Kingdom
      Sanofi|Paris|France
      Novo Nordisk|Bagsværd|Denmark
      Takeda|Tokyo|Japan
      CSL|Melbourne|Australia
      Sun Pharma|Mumbai|India
      Cipla|Mumbai|India
      Dr. Reddy's|Hyderabad|India
      Serum Institute of India|Pune|India`,
    Telecom: `
      AT&T|Dallas|United States
      Verizon|New York|United States
      T-Mobile US|Bellevue|United States
      Vodafone|London|United Kingdom
      BT Group|London|United Kingdom
      Deutsche Telekom|Bonn|Germany
      Orange|Issy-les-Moulineaux|France
      Telefónica|Madrid|Spain
      Ericsson|Stockholm|Sweden
      Nokia|Espoo|Finland
      China Mobile|Beijing|China
      NTT|Tokyo|Japan
      SoftBank|Tokyo|Japan
      Singtel|Singapore|Singapore
      Reliance Jio|Mumbai|India
      Bharti Airtel|New Delhi|India
      Telstra|Melbourne|Australia
      Optus|Sydney|Australia
      e& (Etisalat)|Abu Dhabi|United Arab Emirates
      América Móvil|Mexico City|Mexico
      MTN Group|Johannesburg|South Africa`,
    Finance: `
      Visa|San Francisco|United States
      Mastercard|Purchase|United States
      American Express|New York|United States
      PayPal|San Jose|United States
      Stripe|South San Francisco|United States
      JPMorgan Chase|New York|United States
      Citi|New York|United States
      Goldman Sachs|New York|United States
      Bank of America|Charlotte|United States
      Wells Fargo|San Francisco|United States
      HSBC|London|United Kingdom
      Standard Chartered|London|United Kingdom
      UBS|Zurich|Switzerland
      Zurich Insurance|Zurich|Switzerland
      Deutsche Bank|Frankfurt|Germany
      Allianz|Munich|Germany
      AXA|Paris|France
      BNP Paribas|Paris|France
      Santander|Madrid|Spain
      MUFG|Tokyo|Japan
      DBS Bank|Singapore|Singapore
      Commonwealth Bank|Sydney|Australia
      State Bank of India|Mumbai|India
      HDFC Bank|Mumbai|India
      ICICI Bank|Mumbai|India
      Razorpay|Bengaluru|India`,
  };

  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  const all = Object.entries(DATA)
    .flatMap(([category, lines]) =>
      lines
        .trim()
        .split('\n')
        .map((line) => {
          const [name, city, country] = line.trim().split('|');
          return { name, category, city, country };
        })
    )
    .sort(byName);

  /** Lower case without accents, so "nestle" finds Nestlé. */
  const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  global.Companies = {
    CATEGORIES: Object.keys(DATA),
    count: all.length,
    get: (name) => all.find((c) => c.name === name) || null,
    place: (c) => (c.city === c.country ? c.city : `${c.city}, ${c.country}`),

    /** Companies matching the text and category that aren't already in the vendor list. */
    available({ q = '', category = '' } = {}) {
      const taken = new Set(Store.list('vendors').map((v) => v.name.toLowerCase()));
      const text = plain(q);
      return all.filter(
        (c) =>
          !taken.has(c.name.toLowerCase()) &&
          (!category || c.category === category) &&
          (!text || plain([c.name, c.category, c.city, c.country].join(' ')).includes(text))
      );
    },
  };
})(window);
