import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  OWNER_EMAIL,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
  requireOwner,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  createCustomerOrder,
  deleteMonthlyFinancialOverride,
  getOrCreateUser,
  listAllOrders,
  listMonthlyFinancialOverrides,
  listProducts,
  listUserOrders,
  upsertMonthlyFinancial,
} from './src/db/storeRepo.ts';
import {
  ALL_MAJOR_LEAGUE_TEAMS,
  FITTED_HAT_SIZES,
  INITIAL_PRODUCTS,
  getHatStudioImage,
} from './src/data/catalog.ts';
import { DEFAULT_MONTHLY_FINANCIALS } from './src/data/financialDefaults.ts';
import {
  HISTORICAL_SALES_RECORDS,
  MONTHLY_SALES_HISTORY,
} from './src/data/salesHistory.ts';
import type { OrderLineItem, PaymentMethod, Product, ShippingCarrier } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = [
  'Visa',
  'Mastercard',
  'American Express',
  'Apple Pay',
  'Google Pay',
  'Amazon Pay',
];

const ALLOWED_CARRIERS: ShippingCarrier[] = [
  'UPS Ground',
  'FedEx Express',
  'USPS Priority',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const TEAM_DIRECTORY_BY_ID = new Map(ALL_MAJOR_LEAGUE_TEAMS.map((t) => [t.id, t]));
const SEED_PRODUCTS_BY_ID = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Baseline security headers compatible with iframe hosting
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Public catalog read
  app.get('/api/products', async (_req, res) => {
    try {
      const items = await listProducts();
      res.json({ products: items });
    } catch (error: unknown) {
      console.error('Failed to fetch products:', error);
      res.status(500).json({ error: 'Unable to load catalog products.' });
    }
  });

  // Authenticated customer profile sync
  app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const displayName = req.user!.name || 'Customer';
      const { profile } = await getOrCreateUser(uid, email, displayName);
      res.json({ profile });
    } catch (error: unknown) {
      console.error('Failed to fetch customer profile:', error);
      res.status(500).json({ error: 'Unable to load customer profile.' });
    }
  });

  // Server-verified owner check (never exposes owner emails or financial data)
  app.get('/api/auth/owner-status', optionalAuth, (req: AuthRequest, res) => {
    const email = (req.user?.email || '').trim().toLowerCase();
    const isOwner = Boolean(
      email && req.user?.email_verified === true && OWNER_EMAILS.includes(email)
    );
    res.json({ isOwner });
  });

  // Authenticated customer orders list
  app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const displayName = req.user!.name || 'Customer';
      await getOrCreateUser(uid, email, displayName);
      const customerOrders = await listUserOrders(uid);
      res.json({ orders: customerOrders });
    } catch (error: unknown) {
      console.error('Failed to fetch customer orders:', error);
      res.status(500).json({ error: 'Unable to load order history.' });
    }
  });

  // Buyer order placement with server-authoritative pricing, stock checks, and generated IDs
  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      const submittedEmail = String(body.customerEmail || '')
        .trim()
        .toLowerCase()
        .slice(0, 160);
      const email = (req.user?.email || submittedEmail).trim().toLowerCase();

      if (!email || !EMAIL_PATTERN.test(email)) {
        res.status(400).json({ error: 'A valid email address is required for order confirmation.' });
        return;
      }

      const isAuthenticated = Boolean(req.user?.uid);
      const guestHash = crypto.createHash('sha256').update(email).digest('hex').slice(0, 24);
      const uid = req.user?.uid || `guest-${guestHash}`;

      const customerName = String(body.customerName || req.user?.name || '')
        .trim()
        .slice(0, 100);
      const shippingAddress = String(body.shippingAddress || '')
        .trim()
        .slice(0, 240);
      const paymentMethod = body.paymentMethod as PaymentMethod;
      const carrier = body.carrier as ShippingCarrier;
      const rawLast4 = String(body.paymentLast4 || '').trim();
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Recipient full name is required.' });
        return;
      }
      if (shippingAddress.length < 8) {
        res.status(400).json({ error: 'Complete shipping address is required.' });
        return;
      }
      if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
        res.status(400).json({ error: 'Invalid payment method.' });
        return;
      }
      if (!ALLOWED_CARRIERS.includes(carrier)) {
        res.status(400).json({ error: 'Invalid shipping carrier.' });
        return;
      }
      if (!/^\d{4}$/.test(rawLast4)) {
        res.status(400).json({ error: 'Invalid payment metadata.' });
        return;
      }
      if (rawItems.length === 0 || rawItems.length > 20) {
        res.status(400).json({ error: 'Order must include between 1 and 20 line items.' });
        return;
      }

      // Build authoritative product lookup from active catalog + seeded fallback
      const liveCatalog = await listProducts();
      const catalogById = new Map<string, Product>(SEED_PRODUCTS_BY_ID);
      for (const p of liveCatalog) {
        catalogById.set(p.id, p);
      }

      const requestedQtyByProduct = new Map<string, number>();
      const verifiedItems: OrderLineItem[] = [];

      for (const raw of rawItems) {
        if (!raw || typeof raw !== 'object') {
          res.status(400).json({ error: 'Malformed order line item.' });
          return;
        }
        const entry = raw as Record<string, unknown>;
        const productId = String(entry.productId || '').trim();
        const size = String(entry.size || '').trim();
        const quantity = Math.floor(Number(entry.quantity));

        if (!Number.isFinite(quantity) || quantity < 1 || quantity > 10) {
          res.status(400).json({ error: 'Each line item quantity must be between 1 and 10.' });
          return;
        }

        const catalogProduct = catalogById.get(productId);
        if (catalogProduct) {
          if (!catalogProduct.sizes.includes(size)) {
            res.status(400).json({
              error: `Invalid size "${size}" selected for ${catalogProduct.name}.`,
            });
            return;
          }
          const totalRequested = (requestedQtyByProduct.get(productId) || 0) + quantity;
          if (catalogProduct.stock < totalRequested) {
            res.status(409).json({
              error: `${catalogProduct.name} only has ${catalogProduct.stock} unit(s) remaining in stock.`,
            });
            return;
          }
          requestedQtyByProduct.set(productId, totalRequested);

          verifiedItems.push({
            productId: catalogProduct.id,
            sku: catalogProduct.sku,
            name: catalogProduct.name,
            size,
            msrp: Number(catalogProduct.msrp.toFixed(2)),
            quantity,
            imageUrl: catalogProduct.imageUrl,
          });
          continue;
        }

        const teamHat = TEAM_DIRECTORY_BY_ID.get(productId);
        if (teamHat) {
          if (!FITTED_HAT_SIZES.includes(size)) {
            res.status(400).json({
              error: `Invalid fitted cap size "${size}" selected for ${teamHat.fullName}.`,
            });
            return;
          }
          verifiedItems.push({
            productId: teamHat.id,
            sku: `NE5950-${teamHat.league}-${teamHat.abbr}`,
            name: `New Era 59FIFTY ${teamHat.fullName} Cap`,
            size,
            msrp: Number(teamHat.msrp.toFixed(2)),
            quantity,
            imageUrl: teamHat.imageUrl || getHatStudioImage(teamHat),
          });
          continue;
        }

        res.status(400).json({ error: 'Unknown product in cart.' });
        return;
      }

      const subtotal = Number(
        verifiedItems.reduce((sum, item) => sum + item.msrp * item.quantity, 0).toFixed(2)
      );
      if (subtotal <= 0) {
        res.status(400).json({ error: 'Order subtotal must be greater than $0.00.' });
        return;
      }

      const shippingCost =
        carrier === 'UPS Ground'
          ? subtotal >= 150
            ? 0
            : 12.0
          : carrier === 'USPS Priority'
          ? 9.99
          : 18.99;
      const tax = Number((subtotal * 0.088).toFixed(2));
      const total = Number((subtotal + shippingCost + tax).toFixed(2));
      const itemCount = verifiedItems.reduce((sum, item) => sum + item.quantity, 0);

      // Server-generated order identifiers and carrier tracking numbers
      const randomCode = crypto.randomInt(100000, 1000000);
      const id = `ord-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      const currentYear = new Date().getFullYear();
      const orderNumber = `A1-${currentYear}-${randomCode}`;
      const trackingPrefix =
        carrier === 'UPS Ground'
          ? '1Z999AA1'
          : carrier === 'FedEx Express'
          ? 'FX78420'
          : 'USPS9405';
      const trackingNumber = `${trackingPrefix}${randomCode}`;

      const savedOrder = await createCustomerOrder({
        id,
        orderNumber,
        customerUid: uid,
        customerName,
        customerEmail: email,
        isAuthenticated,
        items: verifiedItems,
        itemCount,
        subtotal,
        shippingCost,
        tax,
        total,
        paymentMethod,
        paymentLast4: rawLast4,
        shippingAddress,
        carrier,
        trackingNumber,
      });

      res.status(201).json({ order: savedOrder });
    } catch (error: unknown) {
      console.error('Failed to create order:', error);
      res.status(500).json({ error: 'Unable to place order right now. Please try again.' });
    }
  });

  // Owner-only Admin Financial Overview (strict Firebase Auth + verified owner email)
  // Private sales history, monthly financials, and 3,363+ verified transactions are served ONLY here.
  app.get('/api/admin/overview', requireOwner, async (req: AuthRequest, res) => {
    try {
      const [monthlyOverrides, allOrders] = await Promise.all([
        listMonthlyFinancialOverrides(),
        listAllOrders(),
      ]);
      res.json({
        ownerEmail: req.user?.email || OWNER_EMAIL,
        baseStatements: DEFAULT_MONTHLY_FINANCIALS,
        monthlySalesHistory: MONTHLY_SALES_HISTORY,
        historicalTransactions: HISTORICAL_SALES_RECORDS,
        monthlyOverrides,
        orders: allOrders,
      });
    } catch (error: unknown) {
      console.error('Failed to load owner admin overview:', error);
      res.status(500).json({ error: 'Unable to load owner financial statements.' });
    }
  });

  // Owner-only Monthly Financial Statement Update (Jan 2024 – Dec 2026)
  app.put('/api/admin/financials/:monthKey', requireOwner, async (req: AuthRequest, res) => {
    try {
      const monthKey = String(req.params.monthKey || '').trim();
      if (!/^(2024|2025|2026)-(0[1-9]|1[0-2])$/.test(monthKey)) {
        res.status(400).json({
          error: 'Invalid month key. Expected YYYY-MM between 2024-01 and 2026-12.',
        });
        return;
      }

      const body = req.body ?? {};
      const parseNonNegativeAmount = (val: unknown): number | null => {
        const num = Number(val);
        if (!Number.isFinite(num) || num < 0 || num > 100000000) return null;
        return Number(num.toFixed(2));
      };
      const parseNonNegativeInt = (val: unknown): number | null => {
        const num = Math.floor(Number(val));
        if (!Number.isFinite(num) || num < 0 || num > 10000000) return null;
        return num;
      };

      const ordersCount = parseNonNegativeInt(body.ordersCount);
      const unitsSold = parseNonNegativeInt(body.unitsSold);
      const grossSales = parseNonNegativeAmount(body.grossSales);
      const refunds = parseNonNegativeAmount(body.refunds);
      const cogs = parseNonNegativeAmount(body.cogs);
      const marketplaceFees = parseNonNegativeAmount(body.marketplaceFees);
      const shippingCosts = parseNonNegativeAmount(body.shippingCosts);
      const operatingExpenses = parseNonNegativeAmount(body.operatingExpenses);
      const taxCollected = parseNonNegativeAmount(body.taxCollected);

      if (
        ordersCount === null ||
        unitsSold === null ||
        grossSales === null ||
        refunds === null ||
        cogs === null ||
        marketplaceFees === null ||
        shippingCosts === null ||
        operatingExpenses === null ||
        taxCollected === null
      ) {
        res.status(400).json({ error: 'All financial figures must be valid non-negative numbers.' });
        return;
      }

      const [yearStr, monthStr] = monthKey.split('-');
      const year = Number(yearStr) as 2024 | 2025 | 2026;
      const monthNames = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      const label = `${monthNames[Number(monthStr) - 1]} ${year}`;
      const notes = String(body.notes || '')
        .trim()
        .slice(0, 500);

      const saved = await upsertMonthlyFinancial({
        monthKey,
        label,
        year,
        ordersCount,
        unitsSold,
        grossSales,
        refunds,
        cogs,
        marketplaceFees,
        shippingCosts,
        operatingExpenses,
        taxCollected,
        notes,
      });

      res.json({ statement: saved });
    } catch (error: unknown) {
      console.error('Failed to update monthly financial statement:', error);
      res.status(500).json({ error: 'Unable to save monthly financial changes.' });
    }
  });

  // Owner-only Reset Monthly Financial Statement to default ledger
  app.delete('/api/admin/financials/:monthKey', requireOwner, async (req: AuthRequest, res) => {
    try {
      const monthKey = String(req.params.monthKey || '').trim();
      if (!/^(2024|2025|2026)-(0[1-9]|1[0-2])$/.test(monthKey)) {
        res.status(400).json({ error: 'Invalid month key.' });
        return;
      }
      await deleteMonthlyFinancialOverride(monthKey);
      res.json({ reset: true, monthKey });
    } catch (error: unknown) {
      console.error('Failed to reset monthly financial statement:', error);
      res.status(500).json({ error: 'Unable to reset monthly financial statement.' });
    }
  });

  // Explicit JSON 404 for unknown API paths
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
