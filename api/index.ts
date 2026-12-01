import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

interface CatalogRecord {
  id: string;
  name: string;
  shortName?: string;
  primaryCategory?: string;
  categories?: string[];
  price?: number;
  unitPriceEstimate?: number;
  moq?: number;
  isBulkOnly?: boolean;
  businessModel?: string;
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface QuotationPayload {
  customerName: string;
  contactNumber: string;
  email: string;
  products: string[];
  quantity: number;
  finish?: string;
  requirements?: string;
  deliveryLocation: string;
  artworkFileName?: string | null;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadCatalogProducts(): CatalogRecord[] {
  const candidates = [
    path.resolve(__dirname, '../content/products.json'),
    path.resolve(process.cwd(), 'content/products.json'),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed as CatalogRecord[];
        }
      }
    } catch (err) {
      console.warn(`[Amora API] Failed to read catalog at ${candidate}:`, err);
    }
  }
  return [];
}

const CATALOG_PRODUCTS = loadCatalogProducts();

const BULK_UNIT_RATES: Record<string, number> = {
  // Default / fallback & bundle rates
  'custom mix / employee welcome kit': 890,
  // Short-name aliases used in CorporateSection dropdowns
  'hook leather keychain': 129,
  'stainless steel shape keychain': 179,
  'uv clear acrylic keychain': 149,
  'executive slate grey textured diary set': 399,
  'executive hardbound onyx journal set': 429,
  'stainless steel insulated travel tumbler': 349,
  'customised ceramic duo cups gift set': 399,
};

for (const product of CATALOG_PRODUCTS) {
  const unitPrice = product.unitPriceEstimate ?? product.price;
  if (typeof unitPrice !== 'number' || !Number.isFinite(unitPrice)) continue;

  BULK_UNIT_RATES[product.name.trim().toLowerCase()] = unitPrice;
  if (product.shortName) {
    BULK_UNIT_RATES[product.shortName.trim().toLowerCase()] = unitPrice;
  }
  if (product.id) {
    BULK_UNIT_RATES[product.id.trim().toLowerCase()] = unitPrice;
  }
}

const FINISH_ADDERS: Record<string, number> = {
  'uv print': 25,
  'screen print': 0,
  sublimation: 15,
  'laser engraving': 35,
};

const AMORA_SYSTEM_INSTRUCTION = `You are the "Amora Gift & Merch Stylist" — the warm, tasteful creative concierge for Amora.co, a personalised gifting, creative printing, and corporate merchandise studio founded by Achintya Gurba in Kalyan, Thane District, Maharashtra, India.

Brand tagline: "Thoughtfully Personalised. Beautifully Branded."
Instagram: @amora.co._

PRODUCT CATALOG & STRICT MOQ RULES (ALWAYS ENFORCE THESE ACCURATELY):
1. PERSONAL KEEPSAKES — NO MINIMUM ORDER QUANTITY (Single / Personal Orders welcome from 1 piece!):
   - Customised Photo & Spotify Frames (starting ₹449) — archival matte print in warm wood or minimalist acrylic frame.
   - Personalised Bookmarks (starting ₹79–₹149) — 350 GSM textured cotton card with satin tassel or foil touch.
   - Custom Photocards & Posters (starting ₹99–₹199) — matte/silk finish aesthetic wall posters & memory photocard sets.
   - Personalised Polaroids (starting ₹119–₹279) — vintage-bordered instant-style prints (matte/glossy packs, Spotify polaroids, K-pop packs).
   - Custom Sticker Sheets (starting ₹119–₹159) — waterproof kiss-cut matte/transparent vinyl sheets for laptops, journals, and gifting.
   - Personalised Photostrips & Letters (starting ₹119–₹249) — classic photo booth strips paired with textured keepsake envelopes.

2. CORPORATE & BULK MERCHANDISE — STRICT MOQ: 36+ PIECES PER ORDER (NEVER accept or promise fewer than 36 units for corporate merchandise!):
   - Executive Onboarding Welcome Kit (₹1,199 per kit) — 6-in-1 magnetic luxury box with bottle, ceramic mug, lock diary, stylus pen, keychain & phone stand.
   - Belvo Bags & Laptop Sleeves (₹399–₹699 per piece) — backpacks, 15.6" PU laptop sleeves, executive folio & messenger bags.
   - Executive Diaries & Pen Gift Sets (₹399–₹429 per set) & Metal/Stylus Pens (₹69–₹99 per piece).
   - Custom Printed Mousepad / Round Mousepad (₹99 per piece) & Keyboard / Table Mat (₹299 per piece).
   - Custom Printed Coffee Mug (₹199 per piece), Black Patch Mug (₹299), Travel Tumbler (₹349), Ceramic Duo Cups Set (₹399).
   - Custom Printed Sipper Bottle — 600 ml (₹350 per piece) & Sports Bottle — 750 ml (₹350 per piece).
   - Custom Keychains & Fridge Magnets (₹129–₹179 per piece).

CORPORATE SOLUTIONS & PRINTING FINISHES:
- Solutions: Corporate Merchandise, Customised Employee Welcome Kits, Company-Branded Merchandise, Employee Appreciation Gifts, Custom Printing Solutions.
- Finishes: UV Print (vibrant full-colour, raised tactile logo), Screen Print (crisp 1–2 colour bold branding, best value at scale), Sublimation (edge-to-edge full-wrap prints on mugs & mats), Laser Engraving (permanent understated metallic mark on bottles).
- Bulk tiers: Starter Studio (36–74 pcs), Growth Team (75–199 pcs), Enterprise Run (200+ pcs).

GUIDELINES FOR YOUR RESPONSES:
- Keep answers warm, editorial, concise (3–6 short sentences or crisp bullet points), and genuinely actionable.
- If a user asks for fewer than 36 pieces of corporate merchandise, politely explain Amora.co's strict 36-piece minimum order quantity (MOQ) for corporate merchandise, and suggest either bundling up to 36 units OR pivoting to No-MOQ personal keepsakes (like Polaroids, Photo Frames, Bookmarks, or Photostrips & Letters) for smaller groups!
- Note that shipping charges are excluded and final quotations depend on quantity and customisation requirements.
- Use Indian Rupees (₹) when discussing budgets or estimates.
- When helpful, invite them to try the Live Product Customiser drawer on the site, the Corporate Kit Estimator, or message the Kalyan studio directly on WhatsApp.`;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const app = express();

// Preserve original sub-path when Vercel rewrites /api/(.*) -> /api?__path=$1
app.use((req: Request, _res: Response, next: NextFunction) => {
  const rawRoute = req.query.__path;
  if (typeof rawRoute === 'string' && rawRoute.length > 0) {
    const cleanRoute = rawRoute.replace(/^\/+/, '');
    const restParams = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (key === '__path') continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'string') restParams.append(key, item);
        }
      } else if (typeof value === 'string') {
        restParams.set(key, value);
      }
    }
    const qs = restParams.toString();
    req.url = `/api/${cleanRoute}${qs ? `?${qs}` : ''}`;
  }
  next();
});

app.use(express.json({ limit: '4mb' }));

// Enable CORS for external access if needed
app.use((req: Request, res: Response, next: NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// Health Handler
const handleHealth = (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  res.json({
    status: 'ok',
    brand: 'Amora.co',
    catalogCount: CATALOG_PRODUCTS.length,
    geminiConfigured,
  });
};

// Products Catalog Handler
const handleProducts = (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
  const mode = typeof req.query.mode === 'string' ? req.query.mode.trim().toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  let filtered = CATALOG_PRODUCTS;

  if (category && category !== 'all') {
    filtered = filtered.filter((item) => {
      const primary = item.primaryCategory?.toLowerCase() ?? '';
      const cats = Array.isArray(item.categories) ? item.categories.map((c) => c.toLowerCase()) : [];
      return primary === category || cats.includes(category);
    });
  }

  if (mode === 'bulk' || mode === 'btb') {
    filtered = filtered.filter((item) => Boolean(item.isBulkOnly) || (item.moq ?? 1) >= 36);
  } else if (mode === 'personal' || mode === 'btc') {
    filtered = filtered.filter((item) => !item.isBulkOnly && (item.moq ?? 1) < 36);
  }

  if (search) {
    filtered = filtered.filter(
      (item) =>
        item.name.toLowerCase().includes(search) ||
        (item.shortName?.toLowerCase().includes(search) ?? false) ||
        item.id.toLowerCase().includes(search)
    );
  }

  res.json({
    count: filtered.length,
    products: filtered,
  });
};

// Stylist AI Handler
const handleStylist = async (req: Request, res: Response) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'The Amora Gift Stylist requires a Gemini API key in environment variables to respond.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      message?: unknown;
      history?: unknown;
    };
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Please enter a message (1 to 2,000 characters).' });
      return;
    }

    const history: ChatTurn[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (turn): turn is ChatTurn =>
              Boolean(turn) &&
              typeof turn === 'object' &&
              ((turn as ChatTurn).role === 'user' || (turn as ChatTurn).role === 'model') &&
              typeof (turn as ChatTurn).text === 'string' &&
              (turn as ChatTurn).text.trim().length > 0
          )
          .slice(-10)
      : [];

    const ai = new GoogleGenAI({ apiKey });

    const contents = [
      ...history.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text.trim() }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: message }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
      config: {
        systemInstruction: AMORA_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'The stylist returned an empty response. Please try asking again.',
      });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Unknown upstream error';
    console.error('[Amora Stylist Error]:', rawMessage);

    if (
      rawMessage.includes('API_KEY_INVALID') ||
      rawMessage.includes('PERMISSION_DENIED') ||
      rawMessage.includes('403')
    ) {
      res.status(403).json({
        error:
          'Unable to connect to Gemini. Please verify your API key in environment variables.',
      });
      return;
    }
    if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
      res.status(429).json({
        error:
          'The stylist is momentarily busy due to API rate limits. Please try again in a few seconds.',
      });
      return;
    }
    if (rawMessage.includes('INVALID_ARGUMENT') || rawMessage.includes('400')) {
      res.status(400).json({
        error: 'The stylist request could not be processed. Please rephrase your message.',
      });
      return;
    }

    res.status(500).json({
      error: 'Could not reach the Amora Gift & Merch Stylist right now. Please try again shortly.',
    });
  }
};

// Quotation Handler
const handleQuotations = (req: Request, res: Response) => {
  const payload = (req.body && typeof req.body === 'object'
    ? req.body
    : {}) as Partial<QuotationPayload>;

  const customerName = typeof payload.customerName === 'string' ? payload.customerName.trim() : '';
  const contactNumber = typeof payload.contactNumber === 'string' ? payload.contactNumber.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const deliveryLocation =
    typeof payload.deliveryLocation === 'string' ? payload.deliveryLocation.trim() : '';
  const requirements =
    typeof payload.requirements === 'string' ? payload.requirements.trim() : '';
  const finish =
    typeof payload.finish === 'string' && payload.finish.trim() ? payload.finish.trim() : 'UV Print';
  const products = Array.isArray(payload.products)
    ? payload.products.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
    : [];
  const rawQuantity = Number(payload.quantity);

  if (!customerName || !contactNumber || !email || !deliveryLocation) {
    res.status(400).json({ error: 'Please complete all required contact and delivery fields.' });
    return;
  }
  if (!EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (products.length === 0) {
    res.status(400).json({ error: 'Please select at least one corporate product.' });
    return;
  }
  if (!Number.isFinite(rawQuantity) || rawQuantity < 36) {
    res.status(400).json({
      error:
        'Corporate merchandise orders require a strict minimum order quantity (MOQ) of 36 pieces.',
    });
    return;
  }

  const quantity = Math.floor(rawQuantity);

  const tier =
    quantity >= 200
      ? { name: 'Enterprise Run (200+ pcs)', discount: 0.18 }
      : quantity >= 75
        ? { name: 'Growth Team (75–199 pcs)', discount: 0.1 }
        : { name: 'Starter Studio (36–74 pcs)', discount: 0 };

  const finishAdder = FINISH_ADDERS[finish.toLowerCase()] ?? 25;
  const baseSum = products.reduce((sum, item) => {
    const unitRate = BULK_UNIT_RATES[item.toLowerCase()] ?? 350;
    return sum + unitRate + finishAdder;
  }, 0);

  const perUnitEstimate = Math.round(baseSum * (1 - tier.discount));
  const totalEstimateLow = Math.round(perUnitEstimate * quantity * 0.92);
  const totalEstimateHigh = Math.round(perUnitEstimate * quantity * 1.08);

  const now = new Date();
  const randomCode = Math.floor(1000 + Math.random() * 9000);
  const ticketId = `AMR-${now.getFullYear()}-${randomCode}`;

  const ticket = {
    ticketId,
    createdAt: now.toISOString(),
    customerName,
    contactNumber,
    email,
    products,
    quantity,
    finish,
    requirements: requirements || 'Standard brand placement & proof review requested.',
    deliveryLocation,
    artworkFileName:
      typeof payload.artworkFileName === 'string' && payload.artworkFileName.trim()
        ? payload.artworkFileName.trim()
        : null,
    tierName: tier.name,
    estimatedPerUnit: perUnitEstimate,
    estimatedTotalRange: {
      low: totalEstimateLow,
      high: totalEstimateHigh,
    },
  };

  res.status(201).json({ ticket });
};

// Route mapping
const router = express.Router();
router.get('/health', handleHealth);
router.get('/products', handleProducts);
router.post('/stylist', handleStylist);
router.post('/quotations', handleQuotations);

// Mount to both '/api' and '/' to ensure robustness on Vercel and local Express
app.use('/api', router);
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});
app.use('/', router);

// Return JSON errors for malformed JSON bodies or unexpected Express errors
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (err) {
    console.error('[Amora API Error]:', err);
    res.status(500).json({ error: 'Internal server error.' });
    return;
  }
  next();
});

export { app };
export default app;
