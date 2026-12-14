import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
} from '../firebase';
import { INITIAL_PRODUCTS } from '../data/catalog';
import type {
  ActiveTab,
  CartItem,
  Order,
  PaymentMethod,
  Product,
  ProductCategory,
  ShippingCarrier,
  UserProfile,
} from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  tone: 'info' | 'success' | 'warning';
}

interface PlaceOrderInput {
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  paymentLast4: string;
  carrier: ShippingCarrier;
  customerName: string;
  customerEmail?: string;
}

interface StoreContextValue {
  // Navigation & UI
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  activeDepartment: 'All' | ProductCategory;
  setActiveDepartment: (dept: 'All' | ProductCategory) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;

  // Customer Auth & Server-Verified Owner Status
  user: User | null;
  authReady: boolean;
  isOwner: boolean;
  userProfile: UserProfile | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  // Catalog
  products: Product[];

  // Cart & Customer Orders
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (item: CartItem) => void;
  updateCartQty: (productId: string, size: string, delta: number) => void;
  removeFromCart: (productId: string, size: string) => void;
  clearCart: () => void;
  orders: Order[];
  placeOrder: (input: PlaceOrderInput) => Promise<Order | null>;

  // Toasts
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, description: string, tone?: ToastMessage['tone']) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function normalizeDate(val: unknown): Date {
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  if (typeof val === 'string') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.size === 'string' &&
        typeof item.msrp === 'number' &&
        Number.isFinite(item.msrp) &&
        item.msrp > 0 &&
        typeof item.quantity === 'number' &&
        Number.isFinite(item.quantity) &&
        item.quantity >= 1
    );
  } catch {
    return [];
  }
}

function parseStoredOrders(raw: string | null): Order[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (o): o is Order =>
          Boolean(o) &&
          typeof o === 'object' &&
          typeof o.id === 'string' &&
          typeof o.orderNumber === 'string' &&
          typeof o.total === 'number' &&
          Array.isArray(o.items)
      )
      .map((o) => ({
        ...o,
        createdAt: normalizeDate(o.createdAt),
        updatedAt: normalizeDate(o.updatedAt),
      }));
  } catch {
    return [];
  }
}

export const STORE_BASE_PATH = '/a1retailsneakercompany';
export const STORE_DISPLAY_URL = 'amazonstoreseller.com/a1retailsneakercompany';
export const STORE_MAIN_URL = 'https://amazonstoreseller.com/a1retailsneakercompany';

const TAB_TO_PATH: Record<ActiveTab, string> = {
  storefront: STORE_BASE_PATH,
  checkout: `${STORE_BASE_PATH}/checkout`,
  'fitted-hats': `${STORE_BASE_PATH}/fitted-hats`,
  orders: `${STORE_BASE_PATH}/orders`,
  admin: `${STORE_BASE_PATH}/admin`,
  'privacy-policy': `${STORE_BASE_PATH}/privacy-policy`,
  'terms-of-service': `${STORE_BASE_PATH}/terms-of-service`,
  'shipping-and-returns': `${STORE_BASE_PATH}/shipping-and-returns`,
};

function getTabFromPathname(pathname: string): ActiveTab {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const stripped = normalized.startsWith(STORE_BASE_PATH)
    ? normalized.slice(STORE_BASE_PATH.length) || '/'
    : normalized;
  if (stripped === '/admin') return 'admin';
  if (stripped === '/checkout') return 'checkout';
  if (stripped === '/privacy-policy') return 'privacy-policy';
  if (stripped === '/terms-of-service') return 'terms-of-service';
  if (stripped === '/shipping-and-returns') return 'shipping-and-returns';
  if (stripped === '/fitted-hats') return 'fitted-hats';
  if (stripped === '/orders') return 'orders';
  return 'storefront';
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTabState, setActiveTabState] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      return getTabFromPathname(window.location.pathname);
    }
    return 'storefront';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const normalized = window.location.pathname.replace(/\/+$/, '') || '/';
      if (normalized === '/') {
        window.history.replaceState({ tab: 'storefront' }, '', STORE_BASE_PATH);
      }
    }
  }, []);

  const setActiveTab = useCallback((tab: ActiveTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const targetPath = TAB_TO_PATH[tab] || STORE_BASE_PATH;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveTabState(getTabFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activeTab = activeTabState;
  const [activeDepartment, setActiveDepartment] = useState<'All' | ProductCategory>('All');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('a1_theme_mode') === 'dark';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return parseStoredCart(localStorage.getItem('a1_retail_cart'));
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sync Tailwind v4 dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('a1_theme_mode', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Persist cart locally
  useEffect(() => {
    try {
      localStorage.setItem('a1_retail_cart', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const pushToast = useCallback(
    (title: string, description: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, title, description, tone }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  // Customer Auth Listener, Profile Bootstrap & Orders Sync
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (cancelled) return;
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setIsOwner(false);
        setUserProfile(null);
        try {
          setOrders(parseStoredOrders(localStorage.getItem('a1_guest_orders')));
        } catch {
          setOrders([]);
        }
        return;
      }

      try {
        const idToken = await firebaseUser.getIdToken();
        const headers = { Authorization: `Bearer ${idToken}` };

        const [profileRes, ordersRes, ownerRes] = await Promise.all([
          fetch('/api/profile', { headers }),
          fetch('/api/orders', { headers }),
          fetch('/api/auth/owner-status', { headers }),
        ]);

        if (cancelled) return;

        if (ownerRes.ok) {
          const ownerData = (await ownerRes.json()) as { isOwner?: boolean };
          setIsOwner(Boolean(ownerData.isOwner));
        } else {
          setIsOwner(false);
        }

        if (profileRes.ok) {
          const data = (await profileRes.json()) as { profile?: UserProfile };
          if (data.profile) {
            setUserProfile(data.profile);
          }
        } else {
          setUserProfile({
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || 'Shopper',
            email: firebaseUser.email || '',
            role: 'customer',
            preferredShoeSize: '10.5',
            preferredHatSize: '7 1/2',
            favoriteBrand: 'Jordan',
            favoriteLeague: 'NFL',
            pushRestockAlerts: false,
            pushShippingAlerts: true,
          });
        }

        if (ordersRes.ok) {
          const data = (await ordersRes.json()) as { orders?: Order[] };
          const list = Array.isArray(data.orders)
            ? data.orders.map((o) => ({
                ...o,
                createdAt: normalizeDate(o.createdAt),
                updatedAt: normalizeDate(o.updatedAt),
              }))
            : [];
          setOrders(list);
        }
      } catch (error) {
        console.error('Failed to sync account data:', error);
        if (!cancelled) {
          setIsOwner(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Public Storefront Products Load from API (with seeded catalog merge)
  useEffect(() => {
    let cancelled = false;

    const loadCatalog = async () => {
      try {
        const res = await fetch('/api/products');
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { products?: Product[] };
        if (!Array.isArray(data.products) || data.products.length === 0 || cancelled) return;

        const byId = new Map<string, Product>();
        for (const seedProd of INITIAL_PRODUCTS) {
          byId.set(seedProd.id, seedProd);
        }
        for (const dbProd of data.products) {
          const fallback = INITIAL_PRODUCTS.find((p) => p.id === dbProd.id);
          byId.set(dbProd.id, {
            ...dbProd,
            name: fallback?.name || dbProd.name,
            colorway: fallback?.colorway || dbProd.colorway,
            description: fallback?.description || dbProd.description,
            imageUrl: fallback?.imageUrl || dbProd.imageUrl,
            accentColors: fallback?.accentColors ?? dbProd.accentColors,
            compareAtPrice: fallback?.compareAtPrice ?? dbProd.compareAtPrice,
          });
        }
        setProducts(Array.from(byId.values()));
      } catch (error) {
        console.error('Catalog load fallback:', error);
      }
    };

    void loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  // Customer Sign-In / Account Creation
  const signInWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      pushToast(
        'Signed In',
        `Welcome, ${result.user.displayName || result.user.email}.`,
        'success'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in cancelled.';
      if (!message.includes('popup-closed-by-user')) {
        pushToast('Sign-In Notice', message, 'warning');
      }
    }
  }, [pushToast]);

  const logout = useCallback(async () => {
    setIsOwner(false);
    await signOut(auth);
    if (activeTab === 'admin') {
      setActiveTab('storefront');
    }
    pushToast('Signed Out', 'You have signed out of your account.', 'info');
  }, [activeTab, setActiveTab, pushToast]);

  // Stock-aware Cart Actions
  const addToCart = useCallback(
    (item: CartItem) => {
      const catalogMatch = products.find((p) => p.id === item.productId);
      const maxPerLine = catalogMatch ? Math.min(10, catalogMatch.stock) : 10;

      if (catalogMatch && catalogMatch.stock <= 0) {
        pushToast('Out of Stock', `${item.name} is currently unavailable.`, 'warning');
        return;
      }

      const existingTotalForProduct = cart
        .filter((i) => i.productId === item.productId)
        .reduce((sum, i) => sum + i.quantity, 0);
      const existingLine = cart.find(
        (i) => i.productId === item.productId && i.size === item.size
      );

      if (catalogMatch && existingTotalForProduct >= catalogMatch.stock) {
        pushToast(
          'Stock Limit Reached',
          `Only ${catalogMatch.stock} unit(s) of ${item.name} are currently available.`,
          'warning'
        );
        return;
      }

      if (existingLine && existingLine.quantity >= maxPerLine) {
        pushToast(
          'Quantity Limit Reached',
          `Maximum of ${maxPerLine} unit(s) allowed per size for ${item.name}.`,
          'warning'
        );
        return;
      }

      const remainingProductStock = catalogMatch
        ? Math.max(0, catalogMatch.stock - existingTotalForProduct)
        : 10;
      const addableQty = Math.min(
        Math.max(1, item.quantity),
        remainingProductStock,
        existingLine ? maxPerLine - existingLine.quantity : maxPerLine
      );

      if (addableQty <= 0) return;

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === item.productId && i.size === item.size
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(maxPerLine, updated[idx].quantity + addableQty),
          };
          return updated;
        }
        return [...prev, { ...item, quantity: addableQty }];
      });
      pushToast('Added to Cart', `${item.name} (Size ${item.size}) — $${item.msrp.toFixed(2)}`, 'success');
    },
    [products, cart, pushToast]
  );

  const updateCartQty = useCallback(
    (productId: string, size: string, delta: number) => {
      const catalogMatch = products.find((p) => p.id === productId);

      setCart((prev) => {
        const otherSizesQty = prev
          .filter((i) => i.productId === productId && i.size !== size)
          .reduce((sum, i) => sum + i.quantity, 0);
        const remainingForLine = catalogMatch
          ? Math.max(0, catalogMatch.stock - otherSizesQty)
          : 10;
        const maxAllowed = Math.min(10, remainingForLine);

        return prev
          .map((item) =>
            item.productId === productId && item.size === size
              ? {
                  ...item,
                  quantity:
                    delta > 0
                      ? Math.min(maxAllowed, item.quantity + delta)
                      : item.quantity + delta,
                }
              : item
          )
          .filter((item) => item.quantity > 0);
      });
    },
    [products]
  );

  const removeFromCart = useCallback((productId: string, size: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.size === size)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.msrp * item.quantity, 0),
    [cart]
  );

  // Place Verified Buyer Order (server computes authoritative pricing, IDs, and stock)
  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<Order | null> => {
      if (cart.length === 0) return null;

      const safeLast4 = /^\d{4}$/.test(input.paymentLast4) ? input.paymentLast4 : '4242';
      const itemsPayload = cart.slice(0, 20).map((item) => ({
        productId: item.productId,
        size: item.size,
        quantity: item.quantity,
      }));

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (user) {
          const idToken = await user.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        }

        const res = await fetch('/api/orders', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            customerName: input.customerName.trim().slice(0, 100) || user?.displayName || 'Customer',
            customerEmail:
              input.customerEmail?.trim().slice(0, 160) ||
              user?.email ||
              '',
            shippingAddress: input.shippingAddress.trim().slice(0, 240),
            paymentMethod: input.paymentMethod,
            paymentLast4: safeLast4,
            carrier: input.carrier,
            items: itemsPayload,
          }),
        });

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          pushToast(
            'Checkout Notice',
            errBody.error || 'Unable to place your order right now. Please try again.',
            'warning'
          );
          return null;
        }

        const data = (await res.json()) as { order: Order };
        const savedOrder: Order = {
          ...data.order,
          createdAt: normalizeDate(data.order.createdAt),
          updatedAt: normalizeDate(data.order.updatedAt),
        };

        setOrders((prev) => {
          const next = [savedOrder, ...prev];
          if (!user) {
            try {
              localStorage.setItem('a1_guest_orders', JSON.stringify(next.slice(0, 20)));
            } catch {
              // ignore storage errors
            }
          }
          return next;
        });

        setProducts((prev) =>
          prev.map((prod) => {
            const orderedQty = itemsPayload
              .filter((it) => it.productId === prod.id)
              .reduce((sum, it) => sum + it.quantity, 0);
            if (orderedQty === 0) return prod;
            return { ...prod, stock: Math.max(0, prod.stock - orderedQty) };
          })
        );

        setCart([]);
        pushToast(
          `Order ${savedOrder.orderNumber} Placed`,
          `Carrier tracking ${savedOrder.trackingNumber} is live in Returns & Orders.`,
          'success'
        );

        return savedOrder;
      } catch (error) {
        console.error('Failed to place order:', error);
        pushToast(
          'Checkout Notice',
          'Unable to complete your order right now. Please try again.',
          'warning'
        );
        return null;
      }
    },
    [user, cart, pushToast]
  );

  const value: StoreContextValue = {
    activeTab,
    setActiveTab,
    activeDepartment,
    setActiveDepartment,
    darkMode,
    toggleDarkMode,
    searchQuery,
    setSearchQuery,
    cartOpen,
    setCartOpen,
    selectedProduct,
    setSelectedProduct,
    user,
    authReady,
    isOwner,
    userProfile,
    signInWithGoogle,
    logout,
    products,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    orders,
    placeOrder,
    toasts,
    dismissToast,
    pushToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
