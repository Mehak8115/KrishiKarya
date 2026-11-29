/**
 * Krishi Karya — Centralized bilingual dictionary
 * Covers all UI strings + every agricultural produce item.
 * Usage:  translateProduce('Tomato', 'hi')  →  'टमाटर'
 *         translateUnit('kg', 'hi')          →  'किग्रा'
 *         translateStatus('pending', 'hi')   →  'लंबित'
 */

// ── Produce dictionary (case-insensitive match) ─────────────────
export const PRODUCE_DICT = {
  // Fruits / फल
  mango:         { en:'Mango',          hi:'आम' },
  banana:        { en:'Banana',         hi:'केला' },
  apple:         { en:'Apple',          hi:'सेब' },
  pomegranate:   { en:'Pomegranate',    hi:'अनार' },
  grapes:        { en:'Grapes',         hi:'अंगूर' },
  papaya:        { en:'Papaya',         hi:'पपीता' },
  guava:         { en:'Guava',          hi:'अमरूद' },
  orange:        { en:'Orange',         hi:'संतरा' },
  watermelon:    { en:'Watermelon',     hi:'तरबूज' },
  muskmelon:     { en:'Muskmelon',      hi:'खरबूजा' },
  pineapple:     { en:'Pineapple',      hi:'अनानास' },
  lychee:        { en:'Lychee',         hi:'लीची' },
  chikoo:        { en:'Chikoo',         hi:'चीकू' },
  sapota:        { en:'Sapota',         hi:'चीकू' },
  'custard apple':{ en:'Custard Apple', hi:'सीताफल' },

  // Vegetables / सब्जियां
  tomato:        { en:'Tomato',         hi:'टमाटर' },
  potato:        { en:'Potato',         hi:'आलू' },
  onion:         { en:'Onion',          hi:'प्याज' },
  brinjal:       { en:'Brinjal',        hi:'बैंगन' },
  eggplant:      { en:'Eggplant',       hi:'बैंगन' },
  okra:          { en:'Okra',           hi:'भिंडी' },
  ladyfinger:    { en:'Ladyfinger',     hi:'भिंडी' },
  cauliflower:   { en:'Cauliflower',    hi:'फूलगोभी' },
  cabbage:       { en:'Cabbage',        hi:'पत्तागोभी' },
  spinach:       { en:'Spinach',        hi:'पालक' },
  carrot:        { en:'Carrot',         hi:'गाजर' },
  radish:        { en:'Radish',         hi:'मूली' },
  'green peas':  { en:'Green Peas',     hi:'हरी मटर' },
  peas:          { en:'Peas',           hi:'मटर' },
  capsicum:      { en:'Capsicum',       hi:'शिमला मिर्च' },
  'bell pepper': { en:'Bell Pepper',    hi:'शिमला मिर्च' },
  'bottle gourd':{ en:'Bottle Gourd',   hi:'लौकी' },
  'bitter gourd':{ en:'Bitter Gourd',   hi:'करेला' },
  cucumber:      { en:'Cucumber',       hi:'खीरा' },
  pumpkin:       { en:'Pumpkin',        hi:'कद्दू' },
  garlic:        { en:'Garlic',         hi:'लहसुन' },
  ginger:        { en:'Ginger',         hi:'अदरक' },
  'green chili': { en:'Green Chili',    hi:'हरी मिर्च' },
  chili:         { en:'Chili',          hi:'मिर्च' },

  // Grains & Cereals / अनाज
  rice:          { en:'Rice',           hi:'चावल' },
  'basmati rice':{ en:'Basmati Rice',   hi:'बासमती चावल' },
  wheat:         { en:'Wheat',          hi:'गेहूं' },
  maize:         { en:'Maize',          hi:'मक्का' },
  corn:          { en:'Corn',           hi:'मक्का' },
  bajra:         { en:'Bajra',          hi:'बाजरा' },
  'pearl millet':{ en:'Pearl Millet',   hi:'बाजरा' },
  jowar:         { en:'Jowar',          hi:'ज्वार' },
  sorghum:       { en:'Sorghum',        hi:'ज्वार' },
  ragi:          { en:'Ragi',           hi:'रागी' },
  'finger millet':{ en:'Finger Millet', hi:'रागी' },
  barley:        { en:'Barley',         hi:'जौ' },
  oats:          { en:'Oats',           hi:'जई' },

  // Pulses & Lentils / दालें
  'toor dal':    { en:'Toor Dal',       hi:'अरहर दाल' },
  'arhar dal':   { en:'Arhar Dal',      hi:'अरहर दाल' },
  'moong dal':   { en:'Moong Dal',      hi:'मूंग दाल' },
  'chana dal':   { en:'Chana Dal',      hi:'चना दाल' },
  'masoor dal':  { en:'Masoor Dal',     hi:'मसूर दाल' },
  'urad dal':    { en:'Urad Dal',       hi:'उड़द दाल' },
  chickpeas:     { en:'Chickpeas',      hi:'काबुली चना' },
  'kabuli chana':{ en:'Kabuli Chana',   hi:'काबुली चना' },
  rajma:         { en:'Rajma',          hi:'राजमा' },
  'kidney beans':{ en:'Kidney Beans',   hi:'राजमा' },

  // Spices / मसाले
  turmeric:      { en:'Turmeric',       hi:'हल्दी' },
  cumin:         { en:'Cumin',          hi:'जीरा' },
  jeera:         { en:'Jeera',          hi:'जीरा' },
  coriander:     { en:'Coriander',      hi:'धनिया' },
  'red chili':   { en:'Red Chili',      hi:'लाल मिर्च' },
  'black pepper':{ en:'Black Pepper',   hi:'काली मिर्च' },
  cardamom:      { en:'Cardamom',       hi:'इलायची' },
  clove:         { en:'Clove',          hi:'लौंग' },
  fenugreek:     { en:'Fenugreek',      hi:'मेथी' },
  methi:         { en:'Methi',          hi:'मेथी' },
  'mustard seeds':{ en:'Mustard Seeds', hi:'सरसों' },
  mustard:       { en:'Mustard',        hi:'सरसों' },
  fennel:        { en:'Fennel',         hi:'सौंफ' },
  saunf:         { en:'Saunf',          hi:'सौंफ' },
  sesame:        { en:'Sesame',         hi:'तिल' },
  til:           { en:'Til',            hi:'तिल' },

  // Oilseeds / तिलहन
  groundnut:     { en:'Groundnut',      hi:'मूंगफली' },
  peanut:        { en:'Peanut',         hi:'मूंगफली' },
  soybean:       { en:'Soybean',        hi:'सोयाबीन' },
  sunflower:     { en:'Sunflower',      hi:'सूरजमुखी' },

  // Cash crops / नकदी फसलें
  sugarcane:     { en:'Sugarcane',      hi:'गन्ना' },
  cotton:        { en:'Cotton',         hi:'कपास' },
  jute:          { en:'Jute',           hi:'जूट' },
  tea:           { en:'Tea',            hi:'चाय' },
  coffee:        { en:'Coffee',         hi:'कॉफी' },
};

// ── Category labels ─────────────────────────────────────────────
export const CATEGORY_DICT = {
  fruit:      { en:'Fruits',            hi:'फल' },
  fruits:     { en:'Fruits',            hi:'फल' },
  vegetable:  { en:'Vegetables',        hi:'सब्जियाँ' },
  vegetables: { en:'Vegetables',        hi:'सब्जियाँ' },
  grain:      { en:'Grains & Cereals',  hi:'अनाज' },
  grains:     { en:'Grains & Cereals',  hi:'अनाज' },
  pulse:      { en:'Pulses & Lentils',  hi:'दालें' },
  pulses:     { en:'Pulses & Lentils',  hi:'दालें' },
  spice:      { en:'Spices & Herbs',    hi:'मसाले और जड़ी-बूटियाँ' },
  spices:     { en:'Spices & Herbs',    hi:'मसाले और जड़ी-बूटियाँ' },
  oilseed:    { en:'Oilseeds',          hi:'तिलहन' },
  oilseeds:   { en:'Oilseeds',          hi:'तिलहन' },
  'cash crop':{ en:'Cash Crops',        hi:'नकदी फसलें' },
};

// ── Units ────────────────────────────────────────────────────────
export const UNIT_DICT = {
  kg:       { en:'kg',      hi:'किग्रा' },
  '/kg':    { en:'/kg',     hi:'/किग्रा' },
  'per_kg': { en:'/kg',     hi:'/किग्रा' },
  quintal:  { en:'Quintal', hi:'क्विंटल' },
  ton:      { en:'Ton',     hi:'टन' },
  dozen:    { en:'dozen',   hi:'दर्जन' },
};

// ── Status badges ─────────────────────────────────────────────────
export const STATUS_DICT = {
  'in stock':   { en:'In Stock',    hi:'उपलब्ध' },
  active:       { en:'Active',      hi:'सक्रिय' },
  pending:      { en:'Pending',     hi:'लंबित' },
  confirmed:    { en:'Confirmed',   hi:'पुष्टि' },
  shipped:      { en:'Shipped',     hi:'भेजा गया' },
  'in transit': { en:'In Transit',  hi:'पारगमन में' },
  delivered:    { en:'Delivered',   hi:'वितरित' },
  cancelled:    { en:'Cancelled',   hi:'रद्द' },
  inactive:     { en:'Inactive',    hi:'निष्क्रिय' },
};

// ── Ripeness stages ───────────────────────────────────────────────
export const RIPENESS_DICT = {
  raw:       { en:'Raw',       hi:'कच्चा' },
  unripe:    { en:'Unripe',    hi:'कच्चा' },
  ripe:      { en:'Ripe',      hi:'पका हुआ' },
  overripe:  { en:'Overripe',  hi:'अधिक पका हुआ' },
  'near-ripe':{ en:'Near-Ripe',hi:'लगभग पका हुआ' },
};

// ── Grade labels ──────────────────────────────────────────────────
export const GRADE_DICT = {
  'grade a': { en:'Grade A', hi:'ग्रेड A' },
  'grade b': { en:'Grade B', hi:'ग्रेड B' },
  'grade c': { en:'Grade C', hi:'ग्रेड C' },
  'grade d': { en:'Grade D', hi:'ग्रेड D' },
  a:         { en:'A',       hi:'A' },
  b:         { en:'B',       hi:'B' },
  c:         { en:'C',       hi:'C' },
};

// ── Helper functions ──────────────────────────────────────────────

/**
 * Translate a produce name. Falls back to original name if not found.
 * @param {string} name - English produce name
 * @param {string} lang - 'en' | 'hi'
 */
export function translateProduce(name, lang) {
  if (!name || lang === 'en') return name;
  const key = name.toLowerCase().trim();
  const entry = PRODUCE_DICT[key];
  return entry ? entry.hi : name;
}

/**
 * Translate a category label.
 */
export function translateCategory(cat, lang) {
  if (!cat || lang === 'en') return cat;
  const entry = CATEGORY_DICT[cat.toLowerCase().trim()];
  return entry ? entry[lang] || cat : cat;
}

/**
 * Translate a unit string.
 */
export function translateUnit(unit, lang) {
  if (!unit || lang === 'en') return unit;
  const entry = UNIT_DICT[unit.toLowerCase().trim()];
  return entry ? entry[lang] || unit : unit;
}

/**
 * Translate a status badge.
 */
export function translateStatus(status, lang) {
  if (!status || lang === 'en') return status;
  const entry = STATUS_DICT[status.toLowerCase().trim()];
  return entry ? entry[lang] || status : status;
}

/**
 * Translate a ripeness stage.
 */
export function translateRipeness(stage, lang) {
  if (!stage || lang === 'en') return stage;
  const entry = RIPENESS_DICT[stage.toLowerCase().trim()];
  return entry ? entry[lang] || stage : stage;
}

/**
 * Auto-translate any text that may contain a produce name.
 * Useful for activity strings like "Demand forecast updated for Rice"
 */
export function translateProduceInText(text, lang) {
  if (!text || lang === 'en') return text;
  let result = text;
  for (const [key, val] of Object.entries(PRODUCE_DICT)) {
    // Case-insensitive replace of the English word
    const regex = new RegExp(`\\b${val.en}\\b`, 'gi');
    result = result.replace(regex, val.hi);
  }
  return result;
}
