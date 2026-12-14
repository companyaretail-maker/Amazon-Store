import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { OrderLineItem } from '../types.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  displayName: text('display_name').notNull(),
  email: text('email').notNull(),
  role: text('role').notNull().default('customer'),
  preferredShoeSize: text('preferred_shoe_size').notNull().default('10.5'),
  preferredHatSize: text('preferred_hat_size').notNull().default('7 1/2'),
  favoriteBrand: text('favorite_brand').notNull().default('Jordan'),
  favoriteLeague: text('favorite_league').notNull().default('NFL'),
  pushRestockAlerts: boolean('push_restock_alerts').notNull().default(false),
  pushShippingAlerts: boolean('push_shipping_alerts').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  name: text('name').notNull(),
  brand: text('brand').notNull(),
  category: text('category').notNull(),
  league: text('league'),
  team: text('team'),
  colorway: text('colorway').notNull(),
  msrp: numeric('msrp', { precision: 10, scale: 2 }).notNull(),
  compareAtPrice: numeric('compare_at_price', { precision: 10, scale: 2 }),
  stock: integer('stock').notNull().default(0),
  sizes: jsonb('sizes').$type<string[]>().notNull(),
  imageUrl: text('image_url').notNull(),
  description: text('description').notNull(),
  featured: boolean('featured').notNull().default(false),
  restockAlert: boolean('restock_alert').notNull().default(false),
  rating: numeric('rating', { precision: 3, scale: 2 }).notNull().default('4.90'),
  reviewCount: integer('review_count').notNull().default(100),
  accentColors: jsonb('accent_colors').$type<[string, string]>(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  customerUid: text('customer_uid').notNull(),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  items: jsonb('items').$type<OrderLineItem[]>().notNull(),
  itemCount: integer('item_count').notNull(),
  subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull(),
  shippingCost: numeric('shipping_cost', { precision: 10, scale: 2 }).notNull(),
  tax: numeric('tax', { precision: 10, scale: 2 }).notNull(),
  total: numeric('total', { precision: 10, scale: 2 }).notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentLast4: text('payment_last4').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  carrier: text('carrier').notNull(),
  trackingNumber: text('tracking_number').notNull(),
  status: text('status').notNull().default('Confirmed'),
  verifiedStorePurchase: boolean('verified_store_purchase').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const monthlyFinancials = pgTable('monthly_financials', {
  monthKey: text('month_key').primaryKey(),
  label: text('label').notNull(),
  year: integer('year').notNull(),
  ordersCount: integer('orders_count').notNull().default(0),
  unitsSold: integer('units_sold').notNull().default(0),
  grossSales: numeric('gross_sales', { precision: 12, scale: 2 }).notNull().default('0.00'),
  refunds: numeric('refunds', { precision: 12, scale: 2 }).notNull().default('0.00'),
  cogs: numeric('cogs', { precision: 12, scale: 2 }).notNull().default('0.00'),
  marketplaceFees: numeric('marketplace_fees', { precision: 12, scale: 2 }).notNull().default('0.00'),
  shippingCosts: numeric('shipping_costs', { precision: 12, scale: 2 }).notNull().default('0.00'),
  operatingExpenses: numeric('operating_expenses', { precision: 12, scale: 2 }).notNull().default('0.00'),
  taxCollected: numeric('tax_collected', { precision: 12, scale: 2 }).notNull().default('0.00'),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  customer: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
}));
