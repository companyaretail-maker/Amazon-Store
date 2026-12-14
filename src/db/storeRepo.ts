import { desc, eq, sql } from 'drizzle-orm';
import { getDb, isSqlConfigured } from './index.ts';
import { monthlyFinancials, orders, products, users } from './schema.ts';
import { INITIAL_PRODUCTS } from '../data/catalog.ts';
import type {
  MonthlyFinancialStatement,
  Order,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ShippingCarrier,
  UserProfile,
} from '../types.ts';

// ---------------------------------------------------------------------------
// In-memory fallback store used automatically when Cloud SQL is not configured
// ---------------------------------------------------------------------------
const memoryUsers = new Map<string, UserProfile>();
const memoryProducts = new Map<string, Product>(
  INITIAL_PRODUCTS.map((p) => [p.id, { ...p }])
);
const memoryOrders: Order[] = [];
const memoryFinancialOverrides = new Map<string, MonthlyFinancialStatement>();

function mapUserRow(row: typeof users.$inferSelect): UserProfile {
  return {
    uid: row.uid,
    displayName: row.displayName,
    email: row.email,
    role: 'customer',
    preferredShoeSize: row.preferredShoeSize,
    preferredHatSize: row.preferredHatSize,
    favoriteBrand: row.favoriteBrand,
    favoriteLeague: row.favoriteLeague,
    pushRestockAlerts: row.pushRestockAlerts,
    pushShippingAlerts: row.pushShippingAlerts,
  };
}

function mapOrderRow(row: typeof orders.$inferSelect): Order {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    customerId: row.customerUid,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    items: Array.isArray(row.items) ? row.items : [],
    itemCount: row.itemCount,
    subtotal: Number(row.subtotal),
    shippingCost: Number(row.shippingCost),
    tax: Number(row.tax),
    total: Number(row.total),
    paymentMethod: row.paymentMethod as PaymentMethod,
    paymentLast4: row.paymentLast4,
    shippingAddress: row.shippingAddress,
    carrier: row.carrier as ShippingCarrier,
    trackingNumber: row.trackingNumber,
    status: row.status as OrderStatus,
    verifiedStorePurchase: row.verifiedStorePurchase,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapProductRow(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    brand: row.brand as Product['brand'],
    category: row.category as Product['category'],
    league: (row.league as Product['league']) ?? undefined,
    team: row.team ?? undefined,
    colorway: row.colorway,
    msrp: Number(row.msrp),
    compareAtPrice: row.compareAtPrice !== null ? Number(row.compareAtPrice) : undefined,
    stock: row.stock,
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    imageUrl: row.imageUrl,
    description: row.description,
    featured: row.featured,
    restockAlert: row.restockAlert,
    rating: Number(row.rating),
    reviewCount: row.reviewCount,
    accentColors: row.accentColors ?? undefined,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapMonthlyFinancialRow(
  row: typeof monthlyFinancials.$inferSelect
): MonthlyFinancialStatement {
  const yearVal = row.year === 2024 || row.year === 2025 ? row.year : 2026;
  return {
    monthKey: row.monthKey,
    label: row.label,
    year: yearVal,
    ordersCount: row.ordersCount,
    unitsSold: row.unitsSold,
    grossSales: Number(row.grossSales),
    refunds: Number(row.refunds),
    cogs: Number(row.cogs),
    marketplaceFees: Number(row.marketplaceFees),
    shippingCosts: Number(row.shippingCosts),
    operatingExpenses: Number(row.operatingExpenses),
    taxCollected: Number(row.taxCollected),
    notes: row.notes,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName: string,
  options?: { allowProfileUpdate?: boolean }
): Promise<{ row: { id: number }; profile: UserProfile }> {
  const safeName = (displayName || 'Customer').slice(0, 100);
  const safeEmail = (email || '').slice(0, 160);
  const allowUpdate = options?.allowProfileUpdate ?? true;

  if (!isSqlConfigured()) {
    const existing = memoryUsers.get(uid);
    if (existing) {
      if (allowUpdate) {
        const updated: UserProfile = {
          ...existing,
          email: safeEmail || existing.email,
          displayName: safeName || existing.displayName,
        };
        memoryUsers.set(uid, updated);
        return { row: { id: 1 }, profile: updated };
      }
      return { row: { id: 1 }, profile: existing };
    }
    const created: UserProfile = {
      uid,
      displayName: safeName,
      email: safeEmail,
      role: 'customer',
      preferredShoeSize: '10.5',
      preferredHatSize: '7 1/2',
      favoriteBrand: 'Jordan',
      favoriteLeague: 'NFL',
      pushRestockAlerts: false,
      pushShippingAlerts: true,
    };
    memoryUsers.set(uid, created);
    return { row: { id: 1 }, profile: created };
  }

  try {
    const db = getDb();
    if (allowUpdate) {
      const result = await db
        .insert(users)
        .values({
          uid,
          email: safeEmail,
          displayName: safeName,
          role: 'customer',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: safeEmail,
            displayName: safeName,
            updatedAt: new Date(),
          },
        })
        .returning();

      return {
        row: result[0],
        profile: mapUserRow(result[0]),
      };
    }

    await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        displayName: safeName,
        role: 'customer',
      })
      .onConflictDoNothing({ target: users.uid });

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return {
      row: existing[0],
      profile: mapUserRow(existing[0]),
    };
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Unable to load user profile. Please try again later.', { cause: error });
  }
}

export async function listProducts(): Promise<Product[]> {
  if (!isSqlConfigured()) {
    return Array.from(memoryProducts.values()).map((p) => ({ ...p }));
  }

  try {
    const db = getDb();
    const rows = await db.select().from(products);
    if (rows.length === 0) {
      return INITIAL_PRODUCTS.map((p) => ({ ...p }));
    }
    return rows.map(mapProductRow);
  } catch (error) {
    console.error('Database query failed in listProducts:', error);
    throw new Error('Unable to load catalog products. Please try again later.', { cause: error });
  }
}

export async function listUserOrders(uid: string): Promise<Order[]> {
  if (!isSqlConfigured()) {
    return memoryOrders
      .filter((o) => o.customerId === uid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.customerUid, uid))
      .orderBy(desc(orders.createdAt));
    return rows.map(mapOrderRow);
  } catch (error) {
    console.error('Database query failed in listUserOrders:', error);
    throw new Error('Unable to load order history. Please try again later.', { cause: error });
  }
}

export interface CreateOrderParams {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  isAuthenticated: boolean;
  items: OrderLineItem[];
  itemCount: number;
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentLast4: string;
  shippingAddress: string;
  carrier: ShippingCarrier;
  trackingNumber: string;
}

export async function createCustomerOrder(params: CreateOrderParams): Promise<Order> {
  if (!isSqlConfigured()) {
    await getOrCreateUser(params.customerUid, params.customerEmail, params.customerName, {
      allowProfileUpdate: params.isAuthenticated,
    });

    const nowIso = new Date().toISOString();
    const created: Order = {
      id: params.id,
      orderNumber: params.orderNumber,
      customerId: params.customerUid,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      items: params.items,
      itemCount: params.itemCount,
      subtotal: params.subtotal,
      shippingCost: params.shippingCost,
      tax: params.tax,
      total: params.total,
      paymentMethod: params.paymentMethod,
      paymentLast4: params.paymentLast4,
      shippingAddress: params.shippingAddress,
      carrier: params.carrier,
      trackingNumber: params.trackingNumber,
      status: 'Confirmed',
      verifiedStorePurchase: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    memoryOrders.unshift(created);
    for (const item of params.items) {
      const prod = memoryProducts.get(item.productId);
      if (prod) {
        prod.stock = Math.max(0, prod.stock - item.quantity);
      }
    }
    return created;
  }

  try {
    const db = getDb();
    const { row: userRow } = await getOrCreateUser(
      params.customerUid,
      params.customerEmail,
      params.customerName,
      { allowProfileUpdate: params.isAuthenticated }
    );

    const saved = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(orders)
        .values({
          id: params.id,
          orderNumber: params.orderNumber,
          userId: userRow.id,
          customerUid: params.customerUid,
          customerName: params.customerName,
          customerEmail: params.customerEmail,
          items: params.items,
          itemCount: params.itemCount,
          subtotal: params.subtotal.toFixed(2),
          shippingCost: params.shippingCost.toFixed(2),
          tax: params.tax.toFixed(2),
          total: params.total.toFixed(2),
          paymentMethod: params.paymentMethod,
          paymentLast4: params.paymentLast4,
          shippingAddress: params.shippingAddress,
          carrier: params.carrier,
          trackingNumber: params.trackingNumber,
          status: 'Confirmed',
          verifiedStorePurchase: true,
        })
        .returning();

      for (const item of params.items) {
        await tx
          .update(products)
          .set({
            stock: sql`GREATEST(0, ${products.stock} - ${item.quantity})`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, item.productId));
      }

      return inserted[0];
    });

    return mapOrderRow(saved);
  } catch (error) {
    console.error('Database query failed in createCustomerOrder:', error);
    throw new Error('Unable to save your order right now. Please try again later.', {
      cause: error,
    });
  }
}

export async function listAllOrders(): Promise<Order[]> {
  if (!isSqlConfigured()) {
    return [...memoryOrders].slice(0, 500);
  }

  try {
    const db = getDb();
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(500);
    return rows.map(mapOrderRow);
  } catch (error) {
    console.error('Database query failed in listAllOrders:', error);
    throw new Error('Unable to load store transactions.', { cause: error });
  }
}

export async function listMonthlyFinancialOverrides(): Promise<MonthlyFinancialStatement[]> {
  if (!isSqlConfigured()) {
    return Array.from(memoryFinancialOverrides.values());
  }

  try {
    const db = getDb();
    const rows = await db.select().from(monthlyFinancials);
    return rows.map(mapMonthlyFinancialRow);
  } catch (error) {
    console.error('Database query failed in listMonthlyFinancialOverrides:', error);
    throw new Error('Unable to load monthly financial statements.', { cause: error });
  }
}

export async function upsertMonthlyFinancial(
  input: MonthlyFinancialStatement
): Promise<MonthlyFinancialStatement> {
  if (!isSqlConfigured()) {
    const saved: MonthlyFinancialStatement = {
      ...input,
      updatedAt: new Date().toISOString(),
    };
    memoryFinancialOverrides.set(input.monthKey, saved);
    return saved;
  }

  try {
    const db = getDb();
    const saved = await db
      .insert(monthlyFinancials)
      .values({
        monthKey: input.monthKey,
        label: input.label,
        year: input.year,
        ordersCount: input.ordersCount,
        unitsSold: input.unitsSold,
        grossSales: input.grossSales.toFixed(2),
        refunds: input.refunds.toFixed(2),
        cogs: input.cogs.toFixed(2),
        marketplaceFees: input.marketplaceFees.toFixed(2),
        shippingCosts: input.shippingCosts.toFixed(2),
        operatingExpenses: input.operatingExpenses.toFixed(2),
        taxCollected: input.taxCollected.toFixed(2),
        notes: input.notes,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: monthlyFinancials.monthKey,
        set: {
          label: input.label,
          year: input.year,
          ordersCount: input.ordersCount,
          unitsSold: input.unitsSold,
          grossSales: input.grossSales.toFixed(2),
          refunds: input.refunds.toFixed(2),
          cogs: input.cogs.toFixed(2),
          marketplaceFees: input.marketplaceFees.toFixed(2),
          shippingCosts: input.shippingCosts.toFixed(2),
          operatingExpenses: input.operatingExpenses.toFixed(2),
          taxCollected: input.taxCollected.toFixed(2),
          notes: input.notes,
          updatedAt: new Date(),
        },
      })
      .returning();

    return mapMonthlyFinancialRow(saved[0]);
  } catch (error) {
    console.error('Database query failed in upsertMonthlyFinancial:', error);
    throw new Error('Unable to save monthly financial statement.', { cause: error });
  }
}

export async function deleteMonthlyFinancialOverride(monthKey: string): Promise<void> {
  if (!isSqlConfigured()) {
    memoryFinancialOverrides.delete(monthKey);
    return;
  }

  try {
    const db = getDb();
    await db.delete(monthlyFinancials).where(eq(monthlyFinancials.monthKey, monthKey));
  } catch (error) {
    console.error('Database query failed in deleteMonthlyFinancialOverride:', error);
    throw new Error('Unable to reset monthly financial statement.', { cause: error });
  }
}
