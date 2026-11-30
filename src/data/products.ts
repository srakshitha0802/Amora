import type { PrintingFinish, Product, ProductCategory } from '../types';
import rawProducts from '../../content/products.json';

export const BRAND_LOGO_URL = '/assets/amora-emblem-clean.png';
export const INSTAGRAM_URL = 'https://www.instagram.com/amora.co._?dmpr=eDcycW4yZm1qNzM%3D';
export const INSTAGRAM_HANDLE = '@amora.co._';
export const STUDIO_EMAIL = 'amora.copap@gmail.com';
export const WHATSAPP_NUMBER = '919819442335';
export const WHATSAPP_CATALOG_URL = 'https://wa.me/c/919819442335';

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildProductEnquiryWhatsAppUrl(productName: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hello Amora.co, I would like to enquire about ${productName}.`
  )}`;
}

export const CATEGORY_TABS: ProductCategory[] = [
  'All',
  'Corporate Merchandise',
  'Polaroids & Photo Products',
  'Personalised Gifts',
  'Stickers',
  'Bookmarks & Stationery',
  'Posters & Prints',
];

export const ACCENT_SWATCHES = [
  { name: 'Amora Plum', hex: '#6D2E58' },
  { name: 'Dusty Rose', hex: '#C88DA0' },
  { name: 'Blush', hex: '#EBC6CF' },
  { name: 'Ivory', hex: '#F8F4EA' },
  { name: 'Lilac', hex: '#D8C6E6' },
  { name: 'Charcoal', hex: '#2E2A32' },
];

// Dedicated High-Resolution Genuine Product Images
// Primarily client given images, followed by confirmed studio catalog photos
export const PRODUCT_IMAGES: Record<string, string> = {
  // Client Given Images (Main Priority)
  'corporate-backpack': '/assets/catalog/client given images/belvo-backpack.png',
  'premium-laptop-sleeve': '/assets/catalog/client given images/belvo-laptop-bag.png',
  'notebook-pen-gift-set': '/assets/catalog/client given images/Dairy Set.png',
  'premium-lock-diary': '/assets/catalog/client given images/dairy set brown.png',
  'custom-printed-coffee-mug': '/assets/catalog/client given images/cup .png',
  'basic-white-mug': '/assets/catalog/client given images/cups customised.png',
  'hook-leather-keychain': '/assets/catalog/client given images/belvo-keychains.png',
  'acrylic-keychain': '/assets/catalog/client given images/Uv clear acrylic keychains.jpeg',
  'belvo-black-folio': '/assets/catalog/client given images/belvo-black.png',
  'belvo-brown-bag': '/assets/catalog/client given images/belvo-brown.png',
  'belvo-tote-black': '/assets/catalog/client given images/belvo-tote-black.png',
  'belvo-tote-cream': '/assets/catalog/client given images/belvo-tote-cream.png',
  'dairy-set-grey': '/assets/catalog/client given images/dairy set grey .png',
  'dairy-set-another': '/assets/catalog/client given images/dairy set another.png',
  'steel-cup-tumbler': '/assets/catalog/client given images/steel cup.png',
  'cups-customised-set': '/assets/catalog/client given images/cups customised.png',

  // Corporate Confirmed Products (WhatsApp & Catalog Studio Photos)
  'executive-onboarding-kit': '/assets/catalog/corporate-merchandise/executive-onboarding-kit.jpg',
  'black-patch-mug': '/assets/catalog/corporate-merchandise/black-patch-mug.jpg',
  'fridge-magnets': '/assets/catalog/corporate-merchandise/fridge-magnets.jpg',
  'steel-shape-keychain': '/assets/catalog/corporate-merchandise/steel-shape-keychain.jpg',
  'mobile-touch-pen': '/assets/catalog/corporate-merchandise/mobile-touch-pen.jpg',
  'executive-metal-pen': '/assets/catalog/corporate-merchandise/executive-metal-pen.jpg',
  'custom-printed-mousepad': '/assets/catalog/corporate-merchandise/standard-mousepad.jpg',
  'custom-printed-round-mousepad': '/assets/catalog/corporate-merchandise/round-mousepad.jpg',
  'custom-printed-keyboard-mat': '/assets/catalog/corporate-merchandise/keyboard-mat.jpg',
  'custom-printed-sipper-bottle': '/assets/catalog/corporate-merchandise/sipper-bottle-600ml.jpg',
  'custom-printed-sports-bottle': '/assets/catalog/corporate-merchandise/sports-bottle-750ml.jpg',

  // Genuine B2C Product Photos from Catalog
  'aesthetic-stickers-transparent': '/assets/catalog/Aesthetic stickers transparent .jpeg',
  'bts-stickers': '/assets/catalog/BTS stickers.jpeg',
  'demon-slayer-stickers': '/assets/catalog/Demon slayer stickers.jpeg',
  'cool-laptop-stickers': '/assets/catalog/Cool laptop stickers.jpeg',
  'goofy-cat-stickers': '/assets/catalog/Goofy cat stickers.jpeg',
  'one-piece-stickers-transparent': '/assets/catalog/one piece sticker anime .jpeg',
  'custom-stickers-transparent': '/assets/catalog/custom stickers transparent.jpeg',
  'custom-stickers-paper': '/assets/catalog/b2c/stickers.jpg',

  // Genuine Bookmarks Photos
  'classic-matte-duo': '/assets/catalog/Classic Matte Duo Bookmarks.jpeg',
  'page-whisper': '/assets/catalog/Page whisper bookmark .jpeg',
  'whispered-duo': '/assets/catalog/Whispered duo bookmarks .jpeg',
  'velour-mark': '/assets/catalog/b2c/bookmarks.jpg',

  // Genuine Polaroids & Photo Products Photos
  'film-strips-3': '/assets/catalog/Flim Strips (Set of 3).jpeg',
  'kpop-group-pack': '/assets/catalog/K-Pop Group Pack.jpeg',
  'spotify-polaroids-3': '/assets/catalog/Spotify polaroids set of 3.jpeg',
  'spotify-polaroids-5': '/assets/catalog/Spotify polaroids set of 5.jpeg',
  'matte-polaroids-5': '/assets/catalog/Pack of 5 polaroids .jpeg',
  'glossy-polaroids-5': '/assets/catalog/Pack of 5 polaroids .jpeg',
  'matte-polaroids-8': '/assets/catalog/pack of 8 Matte Polaroids .jpeg',
  'glossy-polaroids-8': '/assets/catalog/pack of 8 Matte Polaroids .jpeg',
  'glossy-polaroids-11': '/assets/catalog/pack of 11 glossy polaroids.jpeg',
  'matte-polaroids-16': '/assets/catalog/Pack of 16 Glossy Polaroids.jpeg',
  'glossy-polaroids-16': '/assets/catalog/Pack of 16 Glossy Polaroids.jpeg',
  'photobooth-strips-3': '/assets/catalog/Flim Strips (Set of 3).jpeg',

  // Personalised Gifts & Posters
  'spotify-couple-photo-frame': '/assets/catalog/b2c/spotify-frame.jpg',
  'personalised-photo-cushion': '/assets/catalog/b2c/personalised-gifts.jpg',
  'a3-matte-grande': '/assets/catalog/b2c/posters.jpg',
  'a4-glossy-vivid': '/assets/catalog/b2c/posters.jpg',
  'a3-glossy-grande': '/assets/catalog/b2c/posters.jpg',
};

export function getProductImage(productId: string): string {
  return PRODUCT_IMAGES[productId] || '/assets/aistudio/PHOTO-2026-11-21-11-46-55_ece32d0a.jpg';
}

export const PRODUCTS: Product[] = (rawProducts as Product[]).map((p) => ({
  ...p,
  imageUrl: PRODUCT_IMAGES[p.id] || (p as unknown as { image?: string }).image || p.imageUrl,
}));

export const BULK_PRODUCTS = PRODUCTS.filter((p) => p.isBulkOnly);

export const PRINTING_FINISHES: PrintingFinish[] = [
  {
    id: 'uv',
    name: 'UV Print',
    bestFor: 'Full-colour logos & tactile pop on bottles and mugs',
    note: 'Crisp multi-colour reproduction with raised tactile ink feel.',
    perUnitAdder: 25,
  },
  {
    id: 'screen',
    name: 'Screen Print',
    bestFor: 'Crisp 1–2 colour bold corporate logos at scale',
    note: 'Cost-efficient solid Pantone-matched ink coverage.',
    perUnitAdder: 0,
  },
  {
    id: 'sublimation',
    name: 'Sublimation',
    bestFor: 'Edge-to-edge full artwork on mugs, mousepads & mats',
    note: 'Permanent heat-infused colour that never peels or cracks.',
    perUnitAdder: 15,
  },
  {
    id: 'laser',
    name: 'Laser Engraving',
    bestFor: 'Understated executive finish on metal drinkware',
    note: 'Permanent metallic mark ideal for leadership & client gifting.',
    perUnitAdder: 35,
  },
];

export const CORPORATE_PILLARS = [
  {
    number: '01',
    title: 'Customised Employee Welcome Kits',
    description:
      'Cohesive Day-1 onboarding boxes pairing sipper bottles, ceramic mugs, desk mats, and a personalised welcome note card.',
  },
  {
    number: '02',
    title: 'Company-Branded Merchandise',
    description:
      'Colour-accurate utility essentials built for tech teams, agencies, conferences, and studio offsites — strictly from 36+ pieces.',
  },
  {
    number: '03',
    title: 'Employee Appreciation Gifts',
    description:
      'Work anniversaries, milestone recognitions, and festive hampers finished with thoughtful editorial packaging.',
  },
  {
    number: '04',
    title: 'Custom Printing Solutions',
    description:
      'In-house proofing across UV, screen, sublimation, and laser engraving so every shade matches your brand identity.',
  },
];

export const INSTAGRAM_LOOKBOOK = [
  {
    id: 'ig-1',
    title: 'Monsoon Polaroid Keepsake Set',
    caption: 'Warm matte borders & custom date notes — ordered as a single gift.',
    category: 'BTC · No MOQ',
    visualType: 'polaroids' as const,
    accent: '#6D2E58',
    sampleText: 'Rainy evenings · Kalyan',
    imageUrl: '/assets/catalog/pack of 8 Matte Polaroids .jpeg',
  },
  {
    id: 'ig-2',
    title: 'Executive Belvo Hamper Box',
    caption: 'Luxury diary, signature stylus pen & insulated sippers dispatched to Mumbai.',
    category: 'BTB · Corporate 75 pcs',
    visualType: 'gift-kit' as const,
    accent: '#2E2A32',
    sampleText: 'NORTHSTAR LABS',
    imageUrl: '/assets/catalog/client given images/Dairy Set.png',
  },
  {
    id: 'ig-3',
    title: 'Pressed Petal Silk Bookmarks',
    caption: 'Resin floral & 300 GSM cotton stock with hand-knotted plum satin tassels.',
    category: 'BTC · Personal Gift',
    visualType: 'bookmark' as const,
    accent: '#6D2E58',
    sampleText: 'Read slowly, keep well',
    imageUrl: '/assets/catalog/Classic Matte Duo Bookmarks.jpeg',
  },
  {
    id: 'ig-4',
    title: 'Personalized Spotify Photo Frame',
    caption: 'Golden-standing couple memory display with scannable Spotify audio waveform.',
    category: 'BTC · Keepsake Suite',
    visualType: 'photostrips-letters' as const,
    accent: '#6D2E58',
    sampleText: 'Soch Na Sake · Airlift',
    imageUrl: '/assets/catalog/b2c/spotify-frame.jpg',
  },
  {
    id: 'ig-5',
    title: 'Studio Ceramic Mug Run',
    caption: '120 minimalist cream & plum desk mugs for an architecture firm.',
    category: 'BTB · Corporate 120 pcs',
    visualType: 'mug' as const,
    accent: '#2E2A32',
    sampleText: 'ATELIER K',
    imageUrl: '/assets/catalog/client given images/cup .png',
  },
  {
    id: 'ig-6',
    title: 'Botanical Vinyl Sticker Sheets',
    caption: 'Kiss-cut waterproof laptop & journal stickers from our Kalyan desk.',
    category: 'BTC · Stickers',
    visualType: 'sticker-sheet' as const,
    accent: '#C88DA0',
    sampleText: 'pretty things',
    imageUrl: '/assets/catalog/Aesthetic stickers transparent .jpeg',
  },
];
