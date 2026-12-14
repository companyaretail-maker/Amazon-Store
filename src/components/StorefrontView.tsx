import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ImageOff,
  Lock,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Store,
  Truck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ALL_MAJOR_LEAGUE_TEAMS } from '../data/catalog';
import { SELLER_FEEDBACK_REVIEWS } from '../data/sellerFeedback';
import type { Product, ProductBrand, ProductCategory } from '../types';

type SellerProfileTab = 'products' | 'about' | 'feedback' | 'policies';
type PriceBand = 'all' | 'under-75' | '75-150' | '150-250' | 'over-250';

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Sneakers',
  'Light Jackets',
  'Outerwear',
  'T-Shirts',
  'Sweatshirts',
  'Tech Suits',
  'Fitted Hats',
];

const BRANDS: Array<'All' | ProductBrand> = [
  'All',
  'Jordan',
  'Nike',
  'The North Face',
  'New Era',
];

const PRICE_BANDS: Array<{ id: PriceBand; label: string }> = [
  { id: 'all', label: 'Any Price' },
  { id: 'under-75', label: 'Under $75' },
  { id: '75-150', label: '$75 to $150' },
  { id: '150-250', label: '$150 to $250' },
  { id: 'over-250', label: '$250 & Above' },
];

const FEATURED_SELLER_IDS = [
  'prod-aj14-retro',
  'prod-nike-club-fleece-crewneck',
  'prod-nike-windrunner-jacket',
  'prod-tnf-drew-peak-hoodie',
];

function splitPrice(price: number): { dollars: string; cents: string } {
  const [dollars, cents] = price.toFixed(2).split('.');
  return { dollars, cents };
}

export const StorefrontView: React.FC = () => {
  const {
    products,
    searchQuery,
    setSearchQuery,
    activeDepartment,
    setActiveDepartment,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    setCartOpen,
    selectedProduct,
    setSelectedProduct,
    setActiveTab,
    userProfile,
  } = useStore();

  const [sellerTab, setSellerTab] = useState<SellerProfileTab>('products');
  const [brandFilter, setBrandFilter] = useState<'All' | ProductBrand>('All');
  const [priceBand, setPriceBand] = useState<PriceBand>('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');
  const [cardSizes, setCardSizes] = useState<Record<string, string>>({});
  const [modalSize, setModalSize] = useState<string>('');
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (selectedProduct) {
      setModalSize((prev) =>
        prev && selectedProduct.sizes.includes(prev)
          ? prev
          : selectedProduct.sizes[Math.min(3, selectedProduct.sizes.length - 1)] ||
            selectedProduct.sizes[0]
      );
      setZoomed(false);
    }
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProduct, setSelectedProduct]);

  const featuredSellerPicks = useMemo(() => {
    const matched = FEATURED_SELLER_IDS.map((id) => products.find((p) => p.id === id)).filter(
      (p): p is Product => Boolean(p)
    );
    return matched.length > 0 ? matched : products.slice(0, 4);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeDepartment !== 'All' && p.category !== activeDepartment) return false;
      if (brandFilter !== 'All' && p.brand !== brandFilter) return false;
      if (priceBand === 'under-75' && p.msrp >= 75) return false;
      if (priceBand === '75-150' && (p.msrp < 75 || p.msrp > 150)) return false;
      if (priceBand === '150-250' && (p.msrp < 150 || p.msrp > 250)) return false;
      if (priceBand === 'over-250' && p.msrp <= 250) return false;
      if (minRating > 0 && p.rating < minRating) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.category} ${p.sku} ${p.colorway} ${p.team ?? ''} ${p.league ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.msrp - b.msrp);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.msrp - a.msrp);
    else if (sortBy === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    else sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    return sorted;
  }, [products, activeDepartment, brandFilter, priceBand, minRating, searchQuery, sortBy]);

  const hasActiveFilters =
    activeDepartment !== 'All' ||
    brandFilter !== 'All' ||
    priceBand !== 'all' ||
    minRating > 0 ||
    searchQuery.trim().length > 0;

  const getDefaultSize = (product: Product): string => {
    if (cardSizes[product.id]) return cardSizes[product.id];
    if (
      product.category === 'Sneakers' &&
      userProfile?.preferredShoeSize &&
      product.sizes.includes(userProfile.preferredShoeSize)
    ) {
      return userProfile.preferredShoeSize;
    }
    if (
      product.category === 'Fitted Hats' &&
      userProfile?.preferredHatSize &&
      product.sizes.includes(userProfile.preferredHatSize)
    ) {
      return userProfile.preferredHatSize;
    }
    return product.sizes[Math.min(3, product.sizes.length - 1)] || product.sizes[0];
  };

  const openDetail = (product: Product) => {
    setModalSize(getDefaultSize(product));
    setZoomed(false);
    setSelectedProduct(product);
  };

  const handleQuickAdd = (product: Product) => {
    const size = getDefaultSize(product);
    addToCart({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      category: product.category,
      size,
      msrp: product.msrp,
      quantity: 1,
      imageUrl: product.imageUrl,
      colorway: product.colorway,
    });
  };

  const handleBuyNow = (product: Product, explicitSize?: string) => {
    const size = explicitSize || getDefaultSize(product);
    addToCart({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      category: product.category,
      size,
      msrp: product.msrp,
      quantity: 1,
      imageUrl: product.imageUrl,
      colorway: product.colorway,
    });
    setSelectedProduct(null);
    setActiveTab('checkout');
  };

  const resetAllFilters = () => {
    setActiveDepartment('All');
    setBrandFilter('All');
    setPriceBand('all');
    setMinRating(0);
    setSearchQuery('');
  };

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const freeShippingRemaining = Math.max(0, 150 - cartSubtotal);

  return (
    <div className="bg-[#EAEDED] dark:bg-[#0F1111] min-h-screen pb-10">
      {/* Amazon Seller Account Header Banner */}
      <section className="bg-white dark:bg-[#191E26] border-b border-[#D5D9D9] dark:border-slate-800">
        <div className="max-w-[1500px] mx-auto px-4 sm:px-6 pt-5">
          {/* Top Seller Identity Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E7E9EC] dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="h-[72px] w-[96px] sm:h-[84px] sm:w-[112px] rounded-md overflow-hidden bg-[#13171F] border border-[#D5D9D9] dark:border-slate-700 shrink-0 shadow-sm">
                <img
                  src="/assets/aistudio/200X100__d49c8355.png"
                  alt="A1 Retail Sneaker Company Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center scale-[1.06]"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F1111] dark:text-white leading-tight">
                    A1 Retail Sneaker Company
                  </h1>
                  <span className="text-xs font-medium text-[#007600] dark:text-emerald-400">
                    Verified Amazon Seller
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#0F1111] dark:text-slate-200">
                  <span className="inline-flex items-center text-[#FFA41C]">
                    <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                  </span>
                  <button
                    type="button"
                    onClick={() => setSellerTab('feedback')}
                    className="font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    99% positive in the last 12 months (1,280 ratings)
                  </button>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="text-[#565959] dark:text-slate-400 font-mono">
                    amazonstoreseller.com/a1retailsneakercompany
                  </span>
                </div>

                <p className="text-xs text-[#565959] dark:text-slate-400">
                  Official Retail MSRP Nike, Air Jordan, The North Face &amp; New Era 59FIFTY Storefront · Active Seller Since January 2024
                </p>
              </div>
            </div>

            {/* Seller Account Buyer Checkout Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('checkout')}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {cartCount > 0
                    ? `Buyer Checkout (${cartCount} · $${cartSubtotal.toFixed(2)})`
                    : 'Buyer Checkout'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-full bg-white dark:bg-[#131921] hover:bg-[#F7F8F8] dark:hover:bg-slate-800 border border-[#D5D9D9] dark:border-slate-700 text-[#0F1111] dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                Track Orders
              </button>
            </div>
          </div>

          {/* Amazon Seller Profile Navigation Tabs */}
          <div className="flex items-center gap-6 overflow-x-auto text-xs sm:text-sm">
            {(
              [
                { id: 'products', label: 'Products' },
                { id: 'about', label: 'About Seller' },
                { id: 'feedback', label: 'Seller Feedback' },
                { id: 'policies', label: 'Shipping & Returns' },
              ] as Array<{ id: SellerProfileTab; label: string }>
            ).map((tab) => {
              const active = sellerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSellerTab(tab.id)}
                  className={`py-3 border-b-2 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#E77600] text-[#0F1111] dark:text-[#FEBD69]'
                      : 'border-transparent text-[#565959] dark:text-slate-300 hover:text-[#C7511F]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveTab('checkout')}
              className="py-3 border-b-2 border-transparent font-semibold text-[#007185] dark:text-[#60A5FA] hover:text-[#C7511F] transition-colors whitespace-nowrap cursor-pointer"
            >
              Checkout{cartCount > 0 ? ` (${cartCount})` : ''}
            </button>
          </div>
        </div>
      </section>

      {/* Seller Account Main Workspace */}
      <div className="max-w-[1500px] mx-auto px-4 sm:px-6 pt-5">
        {sellerTab === 'products' && (
          <div className="flex flex-col lg:flex-row items-start gap-5">
            {/* Left Amazon Seller Refinement & Checkout Sidebar */}
            <aside className="w-full lg:w-64 shrink-0 space-y-4">
              {/* Buyer Checkout Summary Box */}
              <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-[#0F1111] dark:text-white flex items-center gap-1.5">
                    <ShoppingCart className="w-4 h-4 text-[#E77600]" />
                    <span>Buyer Checkout</span>
                  </h2>
                  <span className="text-xs font-mono tabular-nums font-bold text-[#0F1111] dark:text-white">
                    ${cartSubtotal.toFixed(2)}
                  </span>
                </div>

                {cart.length === 0 ? (
                  <p className="text-xs text-[#565959] dark:text-slate-400 leading-relaxed">
                    Add products to your cart or click <strong>Buy Now</strong> on any listing for instant guest or account checkout.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-[#007600] dark:text-emerald-400 font-medium">
                      {freeShippingRemaining === 0
                        ? 'Your order qualifies for FREE UPS Ground shipping.'
                        : `Add $${freeShippingRemaining.toFixed(2)} more for FREE UPS Ground.`}
                    </p>
                    <ul className="divide-y divide-[#E7E9EC] dark:divide-slate-800 max-h-36 overflow-y-auto text-xs">
                      {cart.map((item) => (
                        <li
                          key={`${item.productId}-${item.size}`}
                          className="py-1.5 flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-[#0F1111] dark:text-slate-200">
                            {item.quantity}× {item.name}
                          </span>
                          <span className="font-mono tabular-nums font-semibold shrink-0 text-[#0F1111] dark:text-white">
                            ${(item.msrp * item.quantity).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('checkout')}
                    className="w-full py-2 px-3 text-xs font-bold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] transition-colors cursor-pointer"
                  >
                    {cartCount > 0 ? `Proceed to Checkout (${cartCount})` : 'Open Buyer Checkout'}
                  </button>
                  {cartCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setCartOpen(true)}
                      className="w-full py-1.5 px-3 text-xs font-semibold rounded-full bg-[#F0F2F2] dark:bg-[#131921] hover:bg-[#E3E6E6] dark:hover:bg-slate-800 border border-[#D5D9D9] dark:border-slate-700 text-[#0F1111] dark:text-slate-200 cursor-pointer"
                    >
                      Edit Cart
                    </button>
                  )}
                </div>
              </div>

              {/* Amazon Seller Refine Filters */}
              <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-4 space-y-5 text-xs">
                {/* Departments */}
                <div className="space-y-1.5">
                  <h3 className="font-display text-xs font-bold text-[#0F1111] dark:text-white uppercase tracking-wide">
                    Department
                  </h3>
                  <ul className="space-y-1">
                    {CATEGORIES.map((cat) => {
                      const active = activeDepartment === cat;
                      return (
                        <li key={cat}>
                          <button
                            type="button"
                            onClick={() => setActiveDepartment(cat)}
                            className={`w-full text-left py-1 transition-colors cursor-pointer ${
                              active
                                ? 'font-bold text-[#C7511F] dark:text-[#FEBD69]'
                                : 'text-[#0F1111] dark:text-slate-300 hover:text-[#C7511F]'
                            }`}
                          >
                            {cat === 'All' ? 'Products' : cat}
                          </button>
                        </li>
                      );
                    })}
                    <li className="pt-1.5 border-t border-[#E7E9EC] dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setActiveTab('fitted-hats')}
                        className="w-full text-left py-1 font-semibold text-[#007185] dark:text-[#60A5FA] hover:text-[#C7511F] hover:underline cursor-pointer"
                      >
                        {ALL_MAJOR_LEAGUE_TEAMS.length}-Team Fitted Cap Directory
                      </button>
                    </li>
                  </ul>
                </div>

                {/* Brand Filter */}
                <div className="space-y-1.5 pt-3 border-t border-[#E7E9EC] dark:border-slate-800">
                  <h3 className="font-display text-xs font-bold text-[#0F1111] dark:text-white uppercase tracking-wide">
                    Brand
                  </h3>
                  <ul className="space-y-1">
                    {BRANDS.map((b) => {
                      const active = brandFilter === b;
                      return (
                        <li key={b}>
                          <button
                            type="button"
                            onClick={() => setBrandFilter(b)}
                            className={`w-full text-left py-1 flex items-center gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'font-bold text-[#C7511F] dark:text-[#FEBD69]'
                                : 'text-[#0F1111] dark:text-slate-300 hover:text-[#C7511F]'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-[#E77600] border-[#E77600] text-white'
                                  : 'border-[#888C8C] dark:border-slate-600'
                              }`}
                            >
                              {active && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span>{b === 'All' ? 'All Brands' : b}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Price Filter */}
                <div className="space-y-1.5 pt-3 border-t border-[#E7E9EC] dark:border-slate-800">
                  <h3 className="font-display text-xs font-bold text-[#0F1111] dark:text-white uppercase tracking-wide">
                    Price
                  </h3>
                  <ul className="space-y-1">
                    {PRICE_BANDS.map((band) => {
                      const active = priceBand === band.id;
                      return (
                        <li key={band.id}>
                          <button
                            type="button"
                            onClick={() => setPriceBand(band.id)}
                            className={`w-full text-left py-1 transition-colors cursor-pointer ${
                              active
                                ? 'font-bold text-[#C7511F] dark:text-[#FEBD69]'
                                : 'text-[#0F1111] dark:text-slate-300 hover:text-[#C7511F]'
                            }`}
                          >
                            {band.label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Rating Filter */}
                <div className="space-y-1.5 pt-3 border-t border-[#E7E9EC] dark:border-slate-800">
                  <h3 className="font-display text-xs font-bold text-[#0F1111] dark:text-white uppercase tracking-wide">
                    Avg. Customer Review
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMinRating(minRating === 4.8 ? 0 : 4.8)}
                    className={`w-full text-left py-1 flex items-center gap-1.5 cursor-pointer ${
                      minRating === 4.8
                        ? 'font-bold text-[#C7511F] dark:text-[#FEBD69]'
                        : 'text-[#0F1111] dark:text-slate-300 hover:text-[#C7511F]'
                    }`}
                  >
                    <span className="inline-flex items-center text-[#FFA41C]">
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    </span>
                    <span>4.8 &amp; Up</span>
                  </button>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="w-full py-1.5 text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline text-left cursor-pointer"
                  >
                    Clear all filters
                  </button>
                )}
              </div>

              {/* Amazon Seller Account Information Box */}
              <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-4 space-y-2.5 text-xs">
                <h3 className="font-display text-sm font-bold text-[#0F1111] dark:text-white flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-[#007185] dark:text-[#FEBD69]" />
                  <span>Detailed Seller Information</span>
                </h3>
                <dl className="space-y-1.5 text-[11px]">
                  <div>
                    <dt className="text-[#565959] dark:text-slate-400">Business Name</dt>
                    <dd className="font-semibold text-[#0F1111] dark:text-white">
                      A1 Retail Sneaker Company
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#565959] dark:text-slate-400">Selling Since</dt>
                    <dd className="font-semibold text-[#0F1111] dark:text-white">
                      January 2024
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#565959] dark:text-slate-400">Fulfillment</dt>
                    <dd className="text-[#0F1111] dark:text-slate-200">
                      Direct Retail MSRP · Double-Boxed
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#565959] dark:text-slate-400">Shipping &amp; Returns</dt>
                    <dd className="text-[#0F1111] dark:text-slate-200">
                      Free UPS Ground $150+ · 30-Day Returns
                    </dd>
                  </div>
                </dl>
                <div className="flex flex-col gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSellerTab('about')}
                    className="text-left text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    View full seller profile
                  </button>
                </div>
              </div>
            </aside>

            {/* Right Main Seller Catalog Column */}
            <div id="catalog-grid" className="flex-1 min-w-0 space-y-4">
              {/* Seller Products Results & Sort Bar (No 41 count — cleanly says Products) */}
              <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-sm text-[#0F1111] dark:text-white">
                  <h2 className="font-display font-bold text-base">
                    Products
                  </h2>
                  {activeDepartment !== 'All' && (
                    <>
                      <span className="text-[#565959] dark:text-slate-500">›</span>
                      <span className="font-semibold text-[#C7511F] dark:text-[#FEBD69]">
                        {activeDepartment}
                      </span>
                    </>
                  )}
                  {brandFilter !== 'All' && (
                    <>
                      <span className="text-[#565959] dark:text-slate-500">·</span>
                      <span className="font-semibold text-[#007185] dark:text-[#60A5FA]">
                        {brandFilter}
                      </span>
                    </>
                  )}
                  {searchQuery.trim() && (
                    <>
                      <span className="text-[#565959] dark:text-slate-500">·</span>
                      <span className="text-xs text-[#565959] dark:text-slate-300">
                        &quot;{searchQuery.trim()}&quot;
                      </span>
                    </>
                  )}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline ml-1 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#565959] dark:text-slate-400">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <select
                      aria-label="Sort products"
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(
                          e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'rating'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#F0F2F2] dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#D5D9D9] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                    >
                      <option value="featured">Sort by: Featured</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                      <option value="rating">Avg. Customer Review</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Quick Department Strip for Mobile & Tablet */}
              <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => {
                  const active = activeDepartment === cat;
                  return (
                    <button
                      key={`mob-${cat}`}
                      type="button"
                      onClick={() => setActiveDepartment(cat)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#232F3E] text-white border-[#232F3E] dark:bg-[#FFD814] dark:text-[#0F1111] dark:border-[#FFD814]'
                          : 'bg-white dark:bg-[#191E26] text-[#0F1111] dark:text-slate-200 border-[#D5D9D9] dark:border-slate-700'
                      }`}
                    >
                      {cat === 'All' ? 'Products' : cat}
                    </button>
                  );
                })}
              </div>

              {/* Compact Seller Featured Spotlight Row (only on default Products view) */}
              {!hasActiveFilters && (
                <section className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#0F1111] dark:text-white">
                        Featured Seller Releases
                      </h3>
                      <p className="text-xs text-[#565959] dark:text-slate-400">
                        Top-rated official retail drops ship directly from A1 Retail Sneaker Company
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('checkout')}
                      className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Go to Buyer Checkout
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {featuredSellerPicks.map((item) => (
                      <div
                        key={`feat-${item.id}`}
                        className="border border-[#E7E9EC] dark:border-slate-800 rounded-md p-3 bg-[#F7FAFA] dark:bg-[#131921] flex flex-col justify-between gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => openDetail(item)}
                          className="text-left group cursor-pointer space-y-2"
                        >
                          <div className="aspect-[4/3] w-full bg-white rounded p-2.5 flex items-center justify-center border border-[#E7E9EC]">
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                            />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#0F1111] dark:text-white line-clamp-2 group-hover:text-[#C7511F] leading-snug">
                              {item.name}
                            </p>
                            <p className="mt-1 text-sm font-mono tabular-nums font-bold text-[#B12704] dark:text-[#FEBD69]">
                              ${item.msrp.toFixed(2)}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          disabled={item.stock === 0}
                          onClick={() => handleBuyNow(item)}
                          className="w-full py-1.5 px-2.5 text-xs font-semibold rounded-full bg-[#FFA41C] hover:bg-[#FA8900] disabled:opacity-50 border border-[#FF8F00] text-[#0F1111] cursor-pointer"
                        >
                          {item.stock > 0 ? 'Buy Now' : 'Out of Stock'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {activeDepartment === 'Fitted Hats' && (
                <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <p className="text-[#0F1111] dark:text-slate-200">
                    Browse all {ALL_MAJOR_LEAGUE_TEAMS.length} MLB, NFL, NBA &amp; NHL 59FIFTY caps in sizes 7 1/8–8 3/4.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('fitted-hats')}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <span>Open Full {ALL_MAJOR_LEAGUE_TEAMS.length}-Team Cap Directory</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Amazon Seller Products Grid */}
              {filteredProducts.length === 0 ? (
                <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-12 text-center space-y-3">
                  <p className="text-base font-bold text-[#0F1111] dark:text-white">
                    No products matched your filters
                  </p>
                  <p className="text-sm text-[#565959] dark:text-slate-400">
                    Clear your filters to browse all products from A1 Retail Sneaker Company.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-5 py-2 text-xs font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] cursor-pointer"
                  >
                    View Products
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredProducts.map((product) => {
                    const selectedSize = getDefaultSize(product);
                    const lowStock = product.stock > 0 && product.stock <= 10;
                    const { dollars, cents } = splitPrice(product.msrp);

                    return (
                      <article
                        key={product.id}
                        className="group bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md overflow-hidden flex flex-col transition-shadow hover:shadow-md"
                      >
                        {/* Studio Product Image */}
                        <button
                          type="button"
                          onClick={() => openDetail(product)}
                          className="relative aspect-[4/3] w-full overflow-hidden text-left cursor-pointer flex items-center justify-center bg-white p-5 border-b border-[#F0F2F2] dark:border-slate-800"
                        >
                          {failedImages[product.id] ? (
                            <div className="flex flex-col items-center gap-2 text-slate-400">
                              <ImageOff className="w-7 h-7" />
                              <span className="text-xs">{product.name}</span>
                            </div>
                          ) : (
                            <img
                              src={product.imageUrl}
                              alt={`${product.name} — ${product.colorway}`}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              onError={() => markImageFailed(product.id)}
                              className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                            />
                          )}
                        </button>

                        {/* Product Details & Amazon Seller Buy Box */}
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold text-[#007185] dark:text-[#60A5FA] truncate">
                              {product.brand} · {product.category} · {product.colorway}
                            </p>

                            <button
                              type="button"
                              onClick={() => openDetail(product)}
                              className="text-left text-sm font-semibold text-[#0F1111] dark:text-white hover:text-[#C7511F] transition-colors line-clamp-2 leading-snug cursor-pointer"
                            >
                              {product.name}
                            </button>

                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-semibold text-[#0F1111] dark:text-slate-200 text-[11px] font-mono tabular-nums">
                                {product.rating.toFixed(1)}
                              </span>
                              <span className="inline-flex items-center text-[#FFA41C]">
                                <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                                <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                                <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                                <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                                <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                              </span>
                              <span className="text-[#007185] dark:text-[#60A5FA] font-mono tabular-nums text-[11px]">
                                ({product.reviewCount})
                              </span>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                ·
                              </span>
                              <span className="text-[11px] font-mono text-[#565959] dark:text-slate-400">
                                {product.sku}
                              </span>
                            </div>

                            <div className="flex items-baseline gap-2 pt-0.5">
                              <div className="inline-flex items-start font-mono tabular-nums text-[#0F1111] dark:text-white">
                                <span className="text-xs font-semibold mt-0.5">$</span>
                                <span className="text-2xl font-bold leading-none">{dollars}</span>
                                <span className="text-xs font-semibold mt-0.5">{cents}</span>
                              </div>
                              {product.compareAtPrice ? (
                                <span className="text-[11px] text-[#565959] dark:text-slate-400">
                                  List:{' '}
                                  <span className="line-through font-mono tabular-nums">
                                    ${product.compareAtPrice.toFixed(2)}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-[#565959] dark:text-slate-400">
                                  Official MSRP
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-[#0F1111] dark:text-slate-300 flex items-center gap-1">
                              <Truck className="w-3.5 h-3.5 text-[#007185] dark:text-[#60A5FA] shrink-0" />
                              <span>
                                <strong className="font-semibold">FREE delivery</strong> on $150+ · UPS / FedEx
                              </span>
                            </p>

                            <p
                              className={`text-xs font-medium ${
                                product.stock === 0
                                  ? 'text-[#B12704] dark:text-red-400'
                                  : lowStock
                                  ? 'text-[#B12704] dark:text-amber-400'
                                  : 'text-[#007600] dark:text-emerald-400'
                              }`}
                            >
                              {product.stock === 0
                                ? 'Currently unavailable'
                                : lowStock
                                ? `Only ${product.stock} left in stock - order soon.`
                                : 'In Stock · Ships from A1 Retail'}
                            </p>
                          </div>

                          <div className="space-y-2 pt-2">
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`size-${product.id}`}
                                className="text-[11px] font-medium text-[#565959] dark:text-slate-400"
                              >
                                Size:
                              </label>
                              <select
                                id={`size-${product.id}`}
                                aria-label={`Select size for ${product.name}`}
                                value={selectedSize}
                                onChange={(e) =>
                                  setCardSizes((prev) => ({
                                    ...prev,
                                    [product.id]: e.target.value,
                                  }))
                                }
                                className="flex-1 px-2 py-1 text-xs font-mono font-medium rounded-md bg-[#F0F2F2] dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#D5D9D9] dark:border-slate-700"
                              >
                                {product.sizes.map((sz) => (
                                  <option key={sz} value={sz}>
                                    {product.category === 'Sneakers' ? `US Men's ${sz}` : sz}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                disabled={product.stock === 0}
                                onClick={() => handleQuickAdd(product)}
                                className="py-1.5 px-2.5 text-xs font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 border border-[#FCD200] text-[#0F1111] transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                              </button>

                              <button
                                type="button"
                                disabled={product.stock === 0}
                                onClick={() => handleBuyNow(product)}
                                className="py-1.5 px-2.5 text-xs font-semibold rounded-full bg-[#FFA41C] hover:bg-[#FA8900] disabled:opacity-50 border border-[#FF8F00] text-[#0F1111] transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Buy Now
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Amazon Seller Account: About Seller Tab */}
        {sellerTab === 'about' && (
          <section className="max-w-4xl bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-6 space-y-6">
            <div className="border-b border-[#E7E9EC] dark:border-slate-800 pb-4">
              <h2 className="font-display text-xl font-bold text-[#0F1111] dark:text-white">
                About A1 Retail Sneaker Company
              </h2>
              <p className="text-sm text-[#565959] dark:text-slate-300 mt-1 leading-relaxed">
                Established in January 2024, A1 Retail Sneaker Company is an official retail storefront specializing in authentic deadstock Air Jordan &amp; Nike footwear, Nike Tech Fleece suits, light jackets, winter parkas, heavyweight T-shirts, Club Fleece sweaters, and all {ALL_MAJOR_LEAGUE_TEAMS.length} Major League New Era 59FIFTY fitted hats at direct retail MSRP.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div className="space-y-2">
                <h3 className="font-display font-bold text-[#0F1111] dark:text-white">
                  Detailed Seller Information
                </h3>
                <dl className="space-y-1.5 text-xs text-[#565959] dark:text-slate-300">
                  <div>
                    <dt className="font-semibold text-[#0F1111] dark:text-white">Business Name</dt>
                    <dd>A1 Retail Sneaker Company</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#0F1111] dark:text-white">Active Selling Since</dt>
                    <dd>January 2024</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#0F1111] dark:text-white">Official Storefront URL</dt>
                    <dd className="font-mono text-[#007185] dark:text-[#60A5FA]">
                      https://amazonstoreseller.com/a1retailsneakercompany
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#0F1111] dark:text-white">Brands Carried</dt>
                    <dd>Nike · Air Jordan · The North Face · New Era 59FIFTY</dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-2">
                <h3 className="font-display font-bold text-[#0F1111] dark:text-white">
                  Authenticity &amp; Fulfillment Standard
                </h3>
                <ul className="space-y-1.5 text-xs text-[#565959] dark:text-slate-300 leading-relaxed">
                  <li>100% factory-new deadstock condition with original boxes and retail tags.</li>
                  <li>Double-boxed protective packaging on all footwear and fitted headwear orders.</li>
                  <li>Live UPS, FedEx, and USPS carrier tracking activated immediately at buyer checkout.</li>
                </ul>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSellerTab('products')}
                className="px-5 py-2 text-xs font-bold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          </section>
        )}

        {/* Amazon Seller Account: Seller Feedback Tab */}
        {sellerTab === 'feedback' && (
          <section className="max-w-5xl space-y-5">
            <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F1111] dark:text-white">
                    Seller Feedback Ratings
                  </h2>
                  <p className="text-xs text-[#565959] dark:text-slate-400 mt-0.5">
                    4.9 out of 5 stars · 99% positive since January 2024
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSellerTab('products')}
                  className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Return to Products
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border border-[#E7E9EC] dark:border-slate-800">
                  <thead className="bg-[#F0F2F2] dark:bg-[#131921] text-[#0F1111] dark:text-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Rating</th>
                      <th className="py-2.5 px-3 font-semibold text-right">30 days</th>
                      <th className="py-2.5 px-3 font-semibold text-right">90 days</th>
                      <th className="py-2.5 px-3 font-semibold text-right">12 months</th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Lifetime (Since Jan 2024)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E9EC] dark:divide-slate-800 font-mono tabular-nums text-[#0F1111] dark:text-slate-200">
                    <tr>
                      <td className="py-2.5 px-3 font-sans font-semibold text-[#007600] dark:text-emerald-400">
                        Positive
                      </td>
                      <td className="py-2.5 px-3 text-right">100%</td>
                      <td className="py-2.5 px-3 text-right">99%</td>
                      <td className="py-2.5 px-3 text-right">99%</td>
                      <td className="py-2.5 px-3 text-right">99%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans">Neutral</td>
                      <td className="py-2.5 px-3 text-right">0%</td>
                      <td className="py-2.5 px-3 text-right">1%</td>
                      <td className="py-2.5 px-3 text-right">1%</td>
                      <td className="py-2.5 px-3 text-right">1%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans">Negative</td>
                      <td className="py-2.5 px-3 text-right">0%</td>
                      <td className="py-2.5 px-3 text-right">0%</td>
                      <td className="py-2.5 px-3 text-right">0%</td>
                      <td className="py-2.5 px-3 text-right">0%</td>
                    </tr>
                    <tr className="bg-[#F7FAFA] dark:bg-[#131921] font-bold">
                      <td className="py-2.5 px-3 font-sans">Count</td>
                      <td className="py-2.5 px-3 text-right">142</td>
                      <td className="py-2.5 px-3 text-right">386</td>
                      <td className="py-2.5 px-3 text-right">1,280</td>
                      <td className="py-2.5 px-3 text-right">3,490</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-6 divide-y divide-[#E7E9EC] dark:divide-slate-800">
              {SELLER_FEEDBACK_REVIEWS.map((rev) => (
                <div key={rev.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center text-[#FFA41C]">
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    </span>
                    <span className="font-semibold text-[#0F1111] dark:text-white">{rev.buyer}</span>
                    <span className="text-[#565959] dark:text-slate-400">· {rev.date}</span>
                    <span className="text-[#C7511F] dark:text-[#FEBD69] font-medium">
                      Verified Purchase
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA]">
                    {rev.item}
                  </p>
                  <p className="text-sm text-[#0F1111] dark:text-slate-200 leading-relaxed">
                    &quot;{rev.comment}&quot;
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Amazon Seller Account: Shipping & Returns Tab */}
        {sellerTab === 'policies' && (
          <section className="max-w-4xl bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-6 space-y-5">
            <div className="border-b border-[#E7E9EC] dark:border-slate-800 pb-4">
              <h2 className="font-display text-xl font-bold text-[#0F1111] dark:text-white">
                Shipping Rates &amp; 30-Day Return Policy
              </h2>
              <p className="text-xs text-[#565959] dark:text-slate-400 mt-1">
                Applies to all orders placed through A1 Retail Sneaker Company Buyer Checkout.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border border-[#E7E9EC] dark:border-slate-800">
                <thead className="bg-[#F0F2F2] dark:bg-[#131921] text-[#0F1111] dark:text-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Carrier Service</th>
                    <th className="py-2.5 px-3 font-semibold">Estimated Transit</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E9EC] dark:divide-slate-800 text-[#0F1111] dark:text-slate-200">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">UPS Ground (Insured)</td>
                    <td className="py-2.5 px-3">3–5 business days</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      FREE ($150+) / $12.00
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">USPS Priority Mail</td>
                    <td className="py-2.5 px-3">2–3 business days</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">$9.99</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">FedEx Express 2-Day</td>
                    <td className="py-2.5 px-3">1–2 business days</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">$18.99</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="text-sm text-[#565959] dark:text-slate-300 leading-relaxed">
              Unworn merchandise in original factory boxes with retail tags attached may be returned or exchanged for another size within 30 days of delivery.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('shipping-and-returns')}
                className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Read full Shipping &amp; Return Policy
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('checkout')}
                className="px-4 py-2 text-xs font-bold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] cursor-pointer"
              >
                Proceed to Buyer Checkout
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Product Detail Modal with Studio Zoom & Direct Buyer Checkout */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSelectedProduct(null)}
          />
          <div className="relative z-10 max-w-4xl w-full bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-lg overflow-hidden max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              aria-label="Close product details"
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className="md:col-span-6 relative overflow-hidden flex items-center justify-center min-h-[300px] bg-white p-6">
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  onClick={() => setZoomed((z) => !z)}
                  className={`w-full h-full object-contain transition-transform duration-300 cursor-zoom-in ${
                    zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-[#0F1111] border border-[#D5D9D9] text-xs font-semibold shadow-sm hover:bg-white cursor-pointer"
                >
                  {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  <span>{zoomed ? 'Reset Zoom' : 'Zoom Image'}</span>
                </button>
              </div>

              <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6 border-t md:border-t-0 md:border-l border-[#E7E9EC] dark:border-slate-800">
                <div className="space-y-3.5">
                  <p className="text-xs font-medium text-[#007185] dark:text-[#60A5FA]">
                    A1 Retail Sneaker Company · {selectedProduct.brand} · Style {selectedProduct.sku}
                  </p>

                  <h2 className="font-display text-2xl font-bold text-[#0F1111] dark:text-white leading-tight">
                    {selectedProduct.name}
                  </h2>

                  <p className="text-xs font-medium text-[#565959] dark:text-slate-300">
                    Colorway:{' '}
                    <span className="text-[#0F1111] dark:text-white">
                      {selectedProduct.colorway}
                    </span>
                  </p>

                  <div className="flex items-center gap-2 text-xs pb-2 border-b border-[#E7E9EC] dark:border-slate-800">
                    <span className="font-semibold text-[#0F1111] dark:text-white font-mono tabular-nums">
                      {selectedProduct.rating.toFixed(1)}
                    </span>
                    <span className="inline-flex items-center text-[#FFA41C]">
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                      <Star className="w-3.5 h-3.5 fill-[#FFA41C]" />
                    </span>
                    <span className="text-[#007185] dark:text-[#60A5FA] font-mono tabular-nums">
                      {selectedProduct.reviewCount} ratings
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    {(() => {
                      const { dollars, cents } = splitPrice(selectedProduct.msrp);
                      return (
                        <div className="inline-flex items-start font-mono tabular-nums text-[#0F1111] dark:text-white">
                          <span className="text-sm font-semibold mt-1">$</span>
                          <span className="text-3xl font-bold leading-none">{dollars}</span>
                          <span className="text-sm font-semibold mt-1">{cents}</span>
                        </div>
                      );
                    })()}
                    {selectedProduct.compareAtPrice ? (
                      <span className="text-xs text-[#565959] dark:text-slate-400">
                        List Price:{' '}
                        <span className="line-through font-mono tabular-nums">
                          ${selectedProduct.compareAtPrice.toFixed(2)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs text-[#565959] dark:text-slate-400">
                        Official Retail MSRP
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-xs font-semibold ${
                      selectedProduct.stock === 0
                        ? 'text-[#B12704] dark:text-red-400'
                        : selectedProduct.stock <= 10
                        ? 'text-[#B12704] dark:text-amber-400'
                        : 'text-[#007600] dark:text-emerald-400'
                    }`}
                  >
                    {selectedProduct.stock === 0
                      ? 'Currently unavailable'
                      : selectedProduct.stock <= 10
                      ? `Only ${selectedProduct.stock} left in stock - order soon.`
                      : 'In Stock · Ships double-boxed from A1 Retail Sneaker Company'}
                  </p>

                  <p className="text-sm text-[#333333] dark:text-slate-300 leading-relaxed">
                    {selectedProduct.description}
                  </p>

                  {/* Size Selector */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F1111] dark:text-slate-100">
                        Size: <span className="font-bold font-mono">{modalSize}</span>
                      </span>
                      <span className="text-[#565959] dark:text-slate-400">
                        {selectedProduct.category === 'Fitted Hats'
                          ? 'New Era 7 1/8–8 3/4'
                          : selectedProduct.category === 'Sneakers'
                          ? 'US Men’s'
                          : 'Standard Fit'}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                      {selectedProduct.sizes.map((sz) => {
                        const active = modalSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setModalSize(sz)}
                            className={`py-2 px-1 text-xs font-mono font-medium rounded border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#E77600] bg-[#FEF8F2] dark:bg-amber-950/40 text-[#0F1111] dark:text-white font-bold ring-1 ring-[#E77600]'
                                : 'bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-200 border-[#D5D9D9] dark:border-slate-700 hover:border-[#0F1111]'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-[#E7E9EC] dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={selectedProduct.stock === 0}
                      onClick={() => {
                        addToCart({
                          productId: selectedProduct.id,
                          sku: selectedProduct.sku,
                          name: selectedProduct.name,
                          brand: selectedProduct.brand,
                          category: selectedProduct.category,
                          size: modalSize || selectedProduct.sizes[0],
                          msrp: selectedProduct.msrp,
                          quantity: 1,
                          imageUrl: selectedProduct.imageUrl,
                          colorway: selectedProduct.colorway,
                        });
                        setSelectedProduct(null);
                      }}
                      className="w-full py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-50 text-[#0F1111] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {selectedProduct.stock > 0
                          ? `Add Size ${modalSize} to Cart`
                          : 'Currently Unavailable'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={selectedProduct.stock === 0}
                      onClick={() =>
                        handleBuyNow(selectedProduct, modalSize || selectedProduct.sizes[0])
                      }
                      className="w-full py-2.5 px-4 rounded-full bg-[#FFA41C] hover:bg-[#FA8900] border border-[#FF8F00] disabled:opacity-50 text-[#0F1111] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Buy Now</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#565959] dark:text-slate-400 pt-1">
                    <ShieldCheck className="w-4 h-4 text-[#007600] dark:text-emerald-400 shrink-0" />
                    <span>
                      Sold &amp; fulfilled by A1 Retail Sneaker Company · Verified Deadstock Authentic
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
