import { ic } from '../icons.js';
import { t } from '../i18n.js';
import { produceCardHTML } from './marketplace.js';

export function homeView() {
  const lang = window.state?.lang || 'en';

  // Strings not yet in i18n dict — inline bilingual
  const heroH1 = lang === 'hi'
    ? `किसानों को उचित दाम।<br>रिटेलर्स को <span class="accent">भरोसेमंद आपूर्ति।</span>`
    : `Fair prices for <span class="accent">farmers.</span><br>Reliable supply for <span class="accent">retailers.</span>`;
  const heroLede = lang === 'hi'
    ? 'कृषि कार्य भारतीय खेतों को सीधे खरीदारों से जोड़ता है,<br>हर फसल पर रोग, पकने और गुणवत्ता की एआई जाँच के साथ।'
    : 'Krishi Karya connects Indian farms directly with buyers,<br>with AI checks for disease, ripeness and quality on every crop.';
  const heroBadge  = lang === 'hi' ? 'एआई-सक्षम कृषि समाधान' : 'AI-powered agricultural solutions';
  const heroBtn1   = lang === 'hi' ? 'बाज़ार एक्सप्लोर करें →' : 'Explore Marketplace →';
  const heroBtn2   = lang === 'hi' ? `${ic('sparkle')} डेमो देखें` : `${ic('sparkle')} Watch Demo`;

  const moreToolsH = lang === 'hi' ? 'और टूल्स' : 'More Tools';
  const moreToolsP = lang === 'hi'
    ? 'आपूर्ति और खरीद निर्णयों को बेहतर बनाने के लिए डेटा-संचालित टूल्स।'
    : 'Data-driven tools to optimise supply and procurement decisions.';

  const demandH  = lang === 'hi' ? 'मांग पूर्वानुमान'       : 'Demand Forecasting';
  const demandP  = lang === 'hi' ? 'भविष्य की उपज मांग का अनुमान लगाएं ताकि खरीद की योजना बना सकें।' : 'Predict future produce demand to plan procurement and manage inventory better.';
  const demandBtn= lang === 'hi' ? 'पूर्वानुमान देखें →'    : 'View forecast →';

  const matchH   = lang === 'hi' ? 'किसान–रिटेलर मिलान'     : 'Farmer–Retailer Matching';
  const matchP   = lang === 'hi' ? 'मात्रा, ग्रेड और स्थान के आधार पर सर्वश्रेष्ठ किसान खोजें।' : 'Find the best-matched farmers for your produce needs based on quantity, grade and location.';
  const matchBtn = lang === 'hi' ? 'मिलान खोजें →'           : 'Find matches →';

  const logistH  = lang === 'hi' ? 'पैन-इंडिया लॉजिस्टिक्स' : 'Pan-India Logistics';
  const logistP  = lang === 'hi' ? 'खेत से दुकान तक कोल्ड-चेन और अंतिम-मील डिलीवरी ट्रैक की जाती है। जल्द आ रहा है।' : 'Cold-chain and last-mile delivery tracked from farm gate to store. Coming soon.';
  const logistBtn= lang === 'hi' ? 'अधिक जानें →'            : 'Learn more →';

  return `
  <section class="hero">
    <div class="hero-bg">
      <img
        src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1600&q=80&fit=crop&crop=right"
        alt="Farmer in field"
        onerror="this.style.display='none'"
      >
    </div>
    <div class="hero-scrim"></div>
    <div class="hero-inner">
      <div class="hero-badge">${ic('leaf')} ${heroBadge}</div>
      <h1>${heroH1}</h1>
      <p class="lede">${heroLede}</p>
      <div class="hero-ctas">
        <button class="btn btn-primary" onclick="go('marketplace')">${heroBtn1}</button>
        <button class="btn btn-outline" onclick="go('ai-quality')">${heroBtn2}</button>
      </div>
    </div>
  </section>

  <div class="feature-strip-wrap">
    <div class="container">
      <div class="feature-strip">
        <div class="feature-item">
          <div class="feature-icon">${ic('people')}</div>
          <h4>${t('feat1_h')}</h4><p>${t('feat1_p')}</p>
        </div>
        <div class="feature-item">
          <div class="feature-icon">${ic('truck')}</div>
          <h4>${t('feat2_h')}</h4><p>${t('feat2_p')}</p>
        </div>
        <div class="feature-item">
          <div class="feature-icon">${ic('shield')}</div>
          <h4>${t('feat3_h')}</h4><p>${t('feat3_p')}</p>
        </div>
        <div class="feature-item">
          <div class="feature-icon">${ic('sparkle')}</div>
          <h4>${t('feat4_h')}</h4><p>${t('feat4_p')}</p>
        </div>
      </div>
    </div>
  </div>

  <section class="section">
    <div class="container">
      <div class="section-head">
        <div><h2>${t('fresh_h')}</h2><p>${t('fresh_p')}</p></div>
        <a class="view-all" href="#" onclick="event.preventDefault();go('marketplace')">${t('view_all')} ${ic('arrowRight')}</a>
      </div>
      <div class="grid-4">
        ${(window.state.produceListings || []).slice(0,4).map(p => produceCardHTML(p)).join('')}
      </div>
    </div>
  </section>

  <section class="section alt">
    <div class="container">
      <div class="section-head">
        <div><h2>${t('tools_h')}</h2><p>${t('tools_p')}</p></div>
      </div>
      <div class="grid-3">
        <div class="tool-card">
          <div class="circle-icon">${ic('bug')}</div>
          <h3>${t('ai_disease')}</h3>
          <p>${lang==='hi'
            ? 'हमारा एआई मॉडल पत्तियों, तनों और फलों में झुलसा, सड़न, कीट क्षति और फंगल संक्रमण जैसे रोगों की पहचान करता है। आउटपुट: रोग का नाम, गंभीरता स्तर, प्रसार जोखिम और उपचार सिफ़ारिश।'
            : 'Our AI model identifies diseases like blight, rot, pest damage and fungal infections in leaves, stems and fruits. Output: disease name, severity level, spread risk and treatment recommendation.'}</p>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('sparkle')}</div>
          <h3>${t('ai_ripeness')}</h3>
          <p>${lang==='hi'
            ? 'फसल की फोटो से पकने की सटीक अवस्था जानें। आउटपुट: पकने का चरण (कच्चा / लगभग पका / पूरा पका / अधिक पका), कटाई की अनुशंसित अवधि और अनुमानित शर्करा स्तर।'
            : 'Know the precise ripeness stage of your crop from a photo. Output: ripeness stage (raw / near-ripe / ripe / overripe), recommended harvest window and estimated sugar content.'}</p>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('scan')}</div>
          <h3>${t('ai_quality')}</h3>
          <p>${lang==='hi'
            ? 'आकार, रंग और सतह गुणवत्ता के आधार पर वस्तुनिष्ठ बाज़ार ग्रेड प्राप्त करें। आउटपुट: ग्रेड A/B/C, आकार एकरूपता स्कोर, सतह दोष विश्लेषण और अनुमानित बाज़ार मूल्य।'
            : 'Get an objective market grade based on size, colour and surface quality. Output: Grade A/B/C, size uniformity score, surface defect analysis and estimated market price.'}</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="container">
      <div class="section-head">
        <div><h2>${moreToolsH}</h2><p>${moreToolsP}</p></div>
      </div>
      <div class="grid-3">
        <div class="tool-card">
          <div class="circle-icon">${ic('sparkle')}</div>
          <h3>${demandH}</h3>
          <p>${lang==='hi'
            ? 'हमारा ML मॉडल दिल्ली, मुंबई जैसे प्रमुख शहरों में 20+ फसलों के लिए अगले 7–14 दिनों की दैनिक मांग का पूर्वानुमान लगाता है। आउटपुट: दैनिक अपेक्षित मांग (किग्रा), मांग प्रवृत्ति और एआई अंतर्दृष्टि।'
            : 'Our ML model forecasts daily demand for 20+ crops in major cities like Delhi and Mumbai for the next 7–14 days. Output: daily expected demand (kg), demand trend and AI insight.'}</p>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('people')}</div>
          <h3>${matchH}</h3>
          <p>${lang==='hi'
            ? 'मात्रा, ग्रेड और स्थान के आधार पर सर्वश्रेष्ठ किसानों से मिलान करें। आउटपुट: शीर्ष 5 किसानों की सूची जिसमें मिलान स्कोर, स्टॉक, कीमत और स्थान शामिल है।'
            : 'Match with the best farmers based on quantity, grade and location. Output: top 5 matched farmers with match score, stock availability, price and location details.'}</p>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('truck')}</div>
          <h3>${logistH}</h3>
          <p>${lang==='hi'
            ? 'खेत से दुकान तक कोल्ड-चेन और अंतिम-मील डिलीवरी ट्रैक करें। ऑर्डर की स्थिति, डिलीवरी मार्ग और अनुमानित समय की जानकारी एक ही जगह।'
            : 'Track cold-chain and last-mile delivery from farm gate to your store. Order status, delivery route and estimated arrival time — all in one place. Coming soon.'}</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="container">
      <div class="dual-cta">
        <div class="dual-cta-card farmer">
          <h3>${t('cta_farmer_h')}</h3>
          <p>${t('cta_farmer_p')}</p>
          <button class="btn" onclick="showToastGlobal(window.state?.lang==='hi' ? '🌾 अपनी उपज बेचने के लिए किसान के रूप में लॉगिन करें' : '🌾 Please login as a Farmer to sell your produce')">
            ${t('cta_farmer_btn')}
          </button>
        </div>
        <div class="dual-cta-card retailer">
          <h3>${t('cta_retailer_h')}</h3>
          <p>${t('cta_retailer_p')}</p>
          <button class="btn" onclick="go('marketplace')">${t('cta_retailer_btn')}</button>
        </div>
      </div>
    </div>
  </section>`;
}
