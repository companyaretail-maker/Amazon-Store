export type ProductBrand = 'Jordan' | 'Nike' | 'The North Face' | 'New Era';
export type ProductCategory =
  | 'Sneakers'
  | 'Light Jackets'
  | 'Outerwear'
  | 'T-Shirts'
  | 'Sweatshirts'
  | 'Tech Suits'
  | 'Fitted Hats';
export type MajorLeague = 'MLB' | 'NFL' | 'NBA' | 'NHL';

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: ProductBrand;
  category: ProductCategory;
  league?: MajorLeague;
  team?: string;
  colorway: string;
  msrp: number;
  stock: number;
  sizes: string[];
  imageUrl: string;
  description: string;
  featured: boolean;
  restockAlert: boolean;
  rating: number;
  reviewCount: number;
  accentColors?: [string, string];
  compareAtPrice?: number;
  updatedAt?: unknown;
}

export interface MajorLeagueTeam {
  id: string;
  league: MajorLeague;
  city: string;
  name: string;
  fullName: string;
  abbr: string;
  primaryColor: string;
  secondaryColor: string;
  featured?: boolean;
  msrp: number;
  imageUrl?: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  brand: ProductBrand;
  category: ProductCategory;
  size: string;
  msrp: number;
  quantity: number;
  imageUrl: string;
  colorway: string;
}

export type PaymentMethod =
  | 'Visa'
  | 'Mastercard'
  | 'American Express'
  | 'Apple Pay'
  | 'Google Pay'
  | 'Amazon Pay';

export type ShippingCarrier = 'UPS Ground' | 'FedEx Express' | 'USPS Priority';

export type OrderStatus =
  | 'Confirmed'
  | 'Authenticating'
  | 'Packed'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered';

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  msrp: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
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
  status: OrderStatus;
  verifiedStorePurchase: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'customer';
  preferredShoeSize: string;
  preferredHatSize: string;
  favoriteBrand: string;
  favoriteLeague: string;
  pushRestockAlerts: boolean;
  pushShippingAlerts: boolean;
}

export interface MonthlyFinancialStatement {
  monthKey: string;
  label: string;
  year: 2024 | 2025 | 2026;
  ordersCount: number;
  unitsSold: number;
  grossSales: number;
  refunds: number;
  cogs: number;
  marketplaceFees: number;
  shippingCosts: number;
  operatingExpenses: number;
  taxCollected: number;
  notes: string;
  updatedAt?: string;
}

export type PolicyTab = 'privacy-policy' | 'terms-of-service' | 'shipping-and-returns';
export type ActiveTab = 'storefront' | 'checkout' | 'fitted-hats' | 'orders' | 'admin' | PolicyTab;
