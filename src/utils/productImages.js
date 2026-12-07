/**
 * Cartoon-style vector food illustrations for NexPOS catalog and cart thumbnails.
 * Uses cached inline SVG data URIs so every menu item renders crisp, colorful cartoon
 * artwork instantly even in offline counter environments.
 */

const svgToDataUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

const CARTOON_TEMPLATES = {
  burger: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FFF7ED"/>
      <circle cx="120" cy="84" r="64" fill="#FFEDD5"/>
      <ellipse cx="120" cy="128" rx="54" ry="8" fill="#FDBA74" opacity="0.45"/>
      <!-- Bottom bun -->
      <path d="M70 106 h100 a10 14 0 0 1 -10 16 h-80 a10 14 0 0 1 -10 -16 z" fill="#F59E0B" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Patty -->
      <rect x="65" y="90" width="110" height="17" rx="8.5" fill="#78350F" stroke="#292524" stroke-width="3.5"/>
      <!-- Melted cheese -->
      <path d="M68 89 h104 l-8 14 l-14 -7 l-16 11 l-16 -10 l-18 9 l-14 -9 z" fill="#FACC15" stroke="#292524" stroke-width="3" stroke-linejoin="round"/>
      <!-- Lettuce -->
      <path d="M64 84 q10 -9 20 0 t20 0 t20 0 t20 0 t20 0 t12 0 q0 9 -10 9 h-92 q-10 0 -10 -9 z" fill="#22C55E" stroke="#292524" stroke-width="3" stroke-linejoin="round"/>
      <!-- Tomato slice -->
      <rect x="74" y="72" width="92" height="9" rx="4.5" fill="#EF4444" stroke="#292524" stroke-width="3"/>
      <!-- Top bun -->
      <path d="M68 72 c0 -30 22 -44 52 -44 s52 14 52 44 z" fill="#F59E0B" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Bun shine & sesame seeds -->
      <path d="M84 48 c8 -9 20 -12 34 -12" fill="none" stroke="#FDE68A" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="98" cy="48" rx="3.5" ry="2" transform="rotate(-18 98 48)" fill="#FEF3C7"/>
      <ellipse cx="122" cy="42" rx="3.5" ry="2" transform="rotate(10 122 42)" fill="#FEF3C7"/>
      <ellipse cx="142" cy="50" rx="3.5" ry="2" transform="rotate(22 142 50)" fill="#FEF3C7"/>
      <ellipse cx="110" cy="57" rx="3.5" ry="2" transform="rotate(-8 110 57)" fill="#FEF3C7"/>
      <ellipse cx="132" cy="58" rx="3.5" ry="2" transform="rotate(14 132 58)" fill="#FEF3C7"/>
    </svg>
  `),

  biryani: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FEF3C7"/>
      <circle cx="120" cy="84" r="64" fill="#FDE68A" opacity="0.7"/>
      <ellipse cx="120" cy="130" rx="54" ry="8" fill="#F59E0B" opacity="0.35"/>
      <!-- Steam swirls -->
      <path d="M92 42 q-6 -9 0 -18 q6 -8 0 -15" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
      <path d="M120 36 q-6 -9 0 -18 q6 -8 0 -15" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
      <path d="M148 42 q-6 -9 0 -18 q6 -8 0 -15" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
      <!-- Saffron rice mound -->
      <path d="M70 76 c8 -26 28 -34 50 -34 s42 8 50 34 z" fill="#FBBF24" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Rice texture & spices -->
      <ellipse cx="95" cy="64" rx="5" ry="2.2" transform="rotate(-20 95 64)" fill="#FEF9C3"/>
      <ellipse cx="118" cy="55" rx="5" ry="2.2" transform="rotate(15 118 55)" fill="#FEF9C3"/>
      <ellipse cx="142" cy="63" rx="5" ry="2.2" transform="rotate(24 142 63)" fill="#FEF9C3"/>
      <circle cx="108" cy="67" r="4.5" fill="#16A34A" stroke="#292524" stroke-width="2"/>
      <circle cx="133" cy="58" r="5" fill="#DC2626" stroke="#292524" stroke-width="2"/>
      <!-- Egg garnish -->
      <ellipse cx="122" cy="68" rx="9" ry="6" fill="#FFFFFF" stroke="#292524" stroke-width="2.5"/>
      <circle cx="122" cy="68" r="3.5" fill="#F97316"/>
      <!-- Handi / Clay bowl -->
      <path d="M64 76 h112 c0 30 -18 50 -56 50 s-56 -20 -56 -50 z" fill="#C2410C" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="60" y="72" width="120" height="11" rx="5.5" fill="#EA580C" stroke="#292524" stroke-width="3.5"/>
      <path d="M84 98 q36 10 72 0" fill="none" stroke="#FDBA74" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),

  grill: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FFF1F2"/>
      <circle cx="120" cy="82" r="64" fill="#FFE4E6"/>
      <!-- Plate -->
      <ellipse cx="120" cy="96" rx="68" ry="34" fill="#FFFFFF" stroke="#292524" stroke-width="3.5"/>
      <ellipse cx="120" cy="96" rx="54" ry="24" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
      <!-- Lettuce leaf -->
      <circle cx="88" cy="94" r="14" fill="#4ADE80" stroke="#292524" stroke-width="2.5"/>
      <!-- Drumstick bone -->
      <path d="M142 78 l22 -12 a6 6 0 1 1 6 8 l-6 4 a6 6 0 1 1 -5 8 l-20 -10 z" fill="#FEF3C7" stroke="#292524" stroke-width="3" stroke-linejoin="round"/>
      <!-- Roast drumstick meat -->
      <path d="M78 96 c0 -18 22 -30 46 -26 c14 2 22 9 24 18 c-2 10 -12 18 -28 21 c-24 4 -42 -2 -42 -13 z" fill="#EA580C" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M92 84 c10 -6 22 -7 32 -4" fill="none" stroke="#FDBA74" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Lemon slice -->
      <circle cx="145" cy="105" r="10" fill="#FACC15" stroke="#292524" stroke-width="2.5"/>
      <circle cx="145" cy="105" r="5" fill="#FEF08A"/>
    </svg>
  `),

  pizza: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FEF2F2"/>
      <circle cx="120" cy="82" r="64" fill="#FEE2E2"/>
      <ellipse cx="120" cy="132" rx="46" ry="7" fill="#FCA5A5" opacity="0.4"/>
      <!-- Pizza cheese slice -->
      <path d="M120 128 L66 44 Q120 26 174 44 Z" fill="#FACC15" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Crust -->
      <path d="M62 44 Q120 22 178 44 Q176 56 168 55 Q120 38 72 55 Q64 56 62 44 Z" fill="#D97706" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Pepperoni & basil -->
      <circle cx="105" cy="68" r="9" fill="#DC2626" stroke="#292524" stroke-width="2.5"/>
      <circle cx="136" cy="66" r="8" fill="#DC2626" stroke="#292524" stroke-width="2.5"/>
      <circle cx="120" cy="95" r="9" fill="#DC2626" stroke="#292524" stroke-width="2.5"/>
      <ellipse cx="118" cy="76" rx="5" ry="3" fill="#22C55E" stroke="#292524" stroke-width="2"/>
      <circle cx="132" cy="86" r="2.5" fill="#FEF08A"/>
    </svg>
  `),

  noodles: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#EFF6FF"/>
      <circle cx="120" cy="84" r="64" fill="#DBEAFE"/>
      <!-- Chopsticks -->
      <line x1="138" y1="22" x2="176" y2="60" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="126" y1="26" x2="174" y2="52" stroke="#92400E" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Noodles mound -->
      <path d="M72 78 c8 -24 24 -30 48 -30 s40 6 48 30 z" fill="#FDE047" stroke="#292524" stroke-width="3.5"/>
      <path d="M84 68 q12 -8 24 0 t24 0 t24 0" fill="none" stroke="#CA8A04" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M92 58 q14 -7 28 0 t24 0" fill="none" stroke="#CA8A04" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Garnish -->
      <circle cx="102" cy="64" r="5" fill="#22C55E" stroke="#292524" stroke-width="2"/>
      <circle cx="136" cy="65" r="5" fill="#EF4444" stroke="#292524" stroke-width="2"/>
      <!-- Bowl -->
      <path d="M64 78 h112 c0 30 -20 50 -56 50 s-56 -20 -56 -50 z" fill="#EF4444" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M88 128 h64 v7 h-64 z" fill="#B91C1C" stroke="#292524" stroke-width="3" stroke-linejoin="round"/>
      <path d="M80 94 h80" stroke="#FCA5A5" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),

  sandwich: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FEFCE8"/>
      <circle cx="120" cy="82" r="64" fill="#FEF08A" opacity="0.65"/>
      <!-- Croissant / Sandwich vector -->
      <path d="M64 98 c4 -34 26 -54 56 -54 s52 20 56 54 c-16 14 -96 14 -112 0 z" fill="#F59E0B" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M84 52 c6 16 6 34 2 48" fill="none" stroke="#292524" stroke-width="3" stroke-linecap="round"/>
      <path d="M120 44 c0 18 0 38 0 56" fill="none" stroke="#292524" stroke-width="3" stroke-linecap="round"/>
      <path d="M156 52 c-6 16 -6 34 -2 48" fill="none" stroke="#292524" stroke-width="3" stroke-linecap="round"/>
      <path d="M96 58 q10 -6 20 0" fill="none" stroke="#FEF3C7" stroke-width="3.5" stroke-linecap="round"/>
    </svg>
  `),

  fries: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FFFBEB"/>
      <circle cx="120" cy="82" r="64" fill="#FEF3C7"/>
      <!-- Fries sticks -->
      <rect x="82" y="34" width="12" height="48" rx="3" transform="rotate(-10 88 58)" fill="#FACC15" stroke="#292524" stroke-width="3"/>
      <rect x="98" y="26" width="12" height="54" rx="3" transform="rotate(-4 104 53)" fill="#FDE047" stroke="#292524" stroke-width="3"/>
      <rect x="114" y="24" width="12" height="56" rx="3" fill="#FACC15" stroke="#292524" stroke-width="3"/>
      <rect x="130" y="28" width="12" height="52" rx="3" transform="rotate(5 136 54)" fill="#FDE047" stroke="#292524" stroke-width="3"/>
      <rect x="145" y="36" width="12" height="46" rx="3" transform="rotate(11 151 59)" fill="#FACC15" stroke="#292524" stroke-width="3"/>
      <!-- Red Carton -->
      <path d="M76 66 q44 16 88 0 l-10 62 h-68 z" fill="#EF4444" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="120" cy="100" r="11" fill="#FACC15" stroke="#292524" stroke-width="2.5"/>
    </svg>
  `),

  coffee: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FDF8F6"/>
      <circle cx="120" cy="84" r="64" fill="#F5EBE0"/>
      <!-- Steam -->
      <path d="M100 44 q-6 -10 0 -18 q6 -7 0 -13" fill="none" stroke="#9A3412" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
      <path d="M124 40 q-6 -10 0 -18 q6 -7 0 -13" fill="none" stroke="#9A3412" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
      <!-- Saucer -->
      <ellipse cx="118" cy="126" rx="52" ry="10" fill="#E2E8F0" stroke="#292524" stroke-width="3"/>
      <!-- Cup handle -->
      <path d="M156 68 h12 a14 14 0 0 1 0 28 h-12" fill="none" stroke="#292524" stroke-width="4"/>
      <path d="M156 71 h10 a11 11 0 0 1 0 22 h-10" fill="none" stroke="#FFFFFF" stroke-width="2"/>
      <!-- Cup body -->
      <path d="M76 58 h84 v34 c0 22 -16 34 -42 34 s-42 -12 -42 -34 z" fill="#FFFFFF" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Coffee surface -->
      <ellipse cx="118" cy="58" rx="42" ry="10" fill="#78350F" stroke="#292524" stroke-width="3"/>
      <!-- Cute face on cup -->
      <circle cx="105" cy="88" r="3" fill="#292524"/>
      <circle cx="131" cy="88" r="3" fill="#292524"/>
      <path d="M113 94 q5 5 10 0" fill="none" stroke="#292524" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="98" cy="94" r="4" fill="#FDA4AF" opacity="0.7"/>
      <circle cx="138" cy="94" r="4" fill="#FDA4AF" opacity="0.7"/>
    </svg>
  `),

  drink: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#ECFEFF"/>
      <circle cx="120" cy="84" r="64" fill="#CFFAFE"/>
      <!-- Striped Straw -->
      <path d="M126 52 l14 -32 h18" fill="none" stroke="#EF4444" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M126 52 l14 -32 h18" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="5 5" stroke-linecap="round"/>
      <!-- Citrus wheel -->
      <circle cx="150" cy="54" r="14" fill="#F97316" stroke="#292524" stroke-width="3"/>
      <circle cx="150" cy="54" r="9" fill="#FFEDD5"/>
      <!-- Glass body -->
      <path d="M84 48 h72 l-10 82 h-52 z" fill="#38BDF8" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Ice cubes & foam -->
      <ellipse cx="120" cy="48" rx="36" ry="7" fill="#E0F2FE" stroke="#292524" stroke-width="3"/>
      <rect x="98" y="62" width="16" height="16" rx="3" transform="rotate(-12 106 70)" fill="#FFFFFF" opacity="0.75" stroke="#292524" stroke-width="2"/>
      <rect x="122" y="72" width="15" height="15" rx="3" transform="rotate(14 129 79)" fill="#FFFFFF" opacity="0.75" stroke="#292524" stroke-width="2"/>
      <circle cx="110" cy="104" r="3.5" fill="#FFFFFF" opacity="0.8"/>
      <circle cx="128" cy="112" r="2.5" fill="#FFFFFF" opacity="0.8"/>
    </svg>
  `),

  dessert: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FDF2F8"/>
      <circle cx="120" cy="84" r="64" fill="#FCE7F3"/>
      <!-- Cupcake wrapper -->
      <path d="M82 86 h76 l-10 44 h-56 z" fill="#F472B6" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <line x1="100" y1="88" x2="104" y2="128" stroke="#292524" stroke-width="2.5"/>
      <line x1="120" y1="88" x2="120" y2="128" stroke="#292524" stroke-width="2.5"/>
      <line x1="140" y1="88" x2="136" y2="128" stroke="#292524" stroke-width="2.5"/>
      <!-- Frosting swirl -->
      <path d="M74 86 c0 -16 14 -24 24 -24 c4 -14 14 -22 22 -22 s18 8 22 22 c10 0 24 8 24 24 z" fill="#FEF3C7" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Cherry on top -->
      <path d="M120 34 q6 -14 16 -14" fill="none" stroke="#16A34A" stroke-width="3" stroke-linecap="round"/>
      <circle cx="120" cy="40" r="10" fill="#EF4444" stroke="#292524" stroke-width="3"/>
      <circle cx="117" cy="37" r="2.5" fill="#FFFFFF"/>
      <!-- Sprinkles -->
      <line x1="96" y1="74" x2="102" y2="70" stroke="#EC4899" stroke-width="3" stroke-linecap="round"/>
      <line x1="138" y1="72" x2="144" y2="76" stroke="#3B82F6" stroke-width="3" stroke-linecap="round"/>
      <line x1="118" y1="64" x2="125" y2="64" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),

  dish: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#FFF7ED"/>
      <circle cx="120" cy="84" r="64" fill="#FFEDD5"/>
      <!-- Serving Cloche -->
      <path d="M68 106 c0 -32 22 -52 52 -52 s52 20 52 52 z" fill="#FB923C" stroke="#292524" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="120" cy="47" r="7" fill="#FACC15" stroke="#292524" stroke-width="3"/>
      <path d="M84 88 c4 -16 14 -24 28 -26" fill="none" stroke="#FED7AA" stroke-width="4" stroke-linecap="round"/>
      <!-- Plate base -->
      <rect x="58" y="106" width="124" height="12" rx="6" fill="#FFFFFF" stroke="#292524" stroke-width="3.5"/>
      <!-- Cute steam -->
      <path d="M98 34 q-4 -8 2 -14" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
      <path d="M142 34 q4 -8 -2 -14" fill="none" stroke="#EA580C" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
    </svg>
  `),
};

const KEYWORD_TO_TEMPLATE = [
  ['burger', 'burger'],
  ['buger', 'burger'],
  ['slider', 'burger'],
  ['patty', 'burger'],
  ['biryani', 'biryani'],
  ['biriyani', 'biryani'],
  ['manthi', 'biryani'],
  ['mandi', 'biryani'],
  ['kabsa', 'biryani'],
  ['pulao', 'biryani'],
  ['rice', 'biryani'],
  ['meals', 'biryani'],
  ['thali', 'biryani'],
  ['pizza', 'pizza'],
  ['margherita', 'pizza'],
  ['pepperoni', 'pizza'],
  ['chicken', 'grill'],
  ['alfaham', 'grill'],
  ['al faham', 'grill'],
  ['shawarma', 'grill'],
  ['tikka', 'grill'],
  ['kebab', 'grill'],
  ['tandoori', 'grill'],
  ['grill', 'grill'],
  ['broast', 'grill'],
  ['wings', 'grill'],
  ['fish', 'grill'],
  ['steak', 'grill'],
  ['mutton', 'grill'],
  ['beef', 'grill'],
  ['noodles', 'noodles'],
  ['pasta', 'noodles'],
  ['ramen', 'noodles'],
  ['maggi', 'noodles'],
  ['chowmein', 'noodles'],
  ['spaghetti', 'noodles'],
  ['croissant', 'sandwich'],
  ['sandwich', 'sandwich'],
  ['wrap', 'sandwich'],
  ['roll', 'sandwich'],
  ['toast', 'sandwich'],
  ['panini', 'sandwich'],
  ['fries', 'fries'],
  ['samosa', 'fries'],
  ['nuggets', 'fries'],
  ['cutlet', 'fries'],
  ['snack', 'fries'],
  ['coffee', 'coffee'],
  ['tea', 'coffee'],
  ['chai', 'coffee'],
  ['latte', 'coffee'],
  ['macchiato', 'coffee'],
  ['cappuccino', 'coffee'],
  ['espresso', 'coffee'],
  ['hot chocolate', 'coffee'],
  ['cold brew', 'coffee'],
  ['mocha', 'coffee'],
  ['juice', 'drink'],
  ['shake', 'drink'],
  ['thickshake', 'drink'],
  ['frappe', 'drink'],
  ['mojito', 'drink'],
  ['soda', 'drink'],
  ['smoothie', 'drink'],
  ['lassi', 'drink'],
  ['cola', 'drink'],
  ['drink', 'drink'],
  ['water', 'drink'],
  ['cake', 'dessert'],
  ['cheesecake', 'dessert'],
  ['pastry', 'dessert'],
  ['waffle', 'dessert'],
  ['brownie', 'dessert'],
  ['mousse', 'dessert'],
  ['baklava', 'dessert'],
  ['kunafa', 'dessert'],
  ['tiramisu', 'dessert'],
  ['churros', 'dessert'],
  ['donut', 'dessert'],
  ['ice cream', 'dessert'],
  ['dessert', 'dessert'],
];

/**
 * Returns a cartoon-style illustrated food image URL (or non-stock custom imageUrl)
 * matched to the product's name or category.
 */
export function getProductImageUrl(product) {
  if (!product) return CARTOON_TEMPLATES.dish;

  if (
    product.imageUrl &&
    typeof product.imageUrl === 'string' &&
    (product.imageUrl.startsWith('data:') ||
      (product.imageUrl.startsWith('http') && !product.imageUrl.includes('images.unsplash.com')))
  ) {
    return product.imageUrl;
  }

  const nameKey = String(product.name || '').toLowerCase().trim();
  const categoryKey = String(product.category || '').toLowerCase().trim();

  for (const [keyword, templateKey] of KEYWORD_TO_TEMPLATE) {
    if (nameKey.includes(keyword)) {
      return CARTOON_TEMPLATES[templateKey];
    }
  }

  if (categoryKey.includes('drink') || categoryKey.includes('beverage') || categoryKey.includes('juice')) {
    return CARTOON_TEMPLATES.drink;
  }
  if (categoryKey.includes('dessert') || categoryKey.includes('sweet') || categoryKey.includes('bakery') || categoryKey.includes('cake')) {
    return CARTOON_TEMPLATES.dessert;
  }
  if (categoryKey.includes('snack') || categoryKey.includes('starter')) {
    return CARTOON_TEMPLATES.fries;
  }

  return CARTOON_TEMPLATES.dish;
}
