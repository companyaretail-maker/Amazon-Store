import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order, PaymentMethod, PolicyTab, ShippingCarrier } from '../types';

const DIGITAL_WALLETS: PaymentMethod[] = ['Amazon Pay', 'Apple Pay', 'Google Pay'];
const CARD_NETWORKS: PaymentMethod[] = ['Visa', 'Mastercard', 'American Express'];

export const BuyerCheckoutView: React.FC = () => {
  const {
    products,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQty,
    removeFromCart,
    user,
    signInWithGoogle,
    placeOrder,
    setActiveTab,
  } = useStore();

  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [street, setStreet] = useState('');
  const [cityStateZip, setCityStateZip] = useState('');
  const [carrier, setCarrier] = useState<ShippingCarrier>('UPS Ground');
  const [paymentMode, setPaymentMode] = useState<'card' | 'wallet'>('card');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Visa');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    if (user.email) {
      setCustomerEmail((prev) => prev || user.email || '');
    }
    if (user.displayName) {
      setCustomerName((prev) => prev || user.displayName || '');
    }
  }, [user]);

  const quickPickProducts = useMemo(() => {
    const preferredIds = [
      'prod-aj14-retro',
      'prod-nike-club-fleece-crewneck',
      'prod-nike-windrunner-jacket',
      'prod-tnf-drew-peak-hoodie',
    ];
    const matched = preferredIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is (typeof products)[number] => Boolean(p));
    return matched.length > 0 ? matched : products.slice(0, 4);
  }, [products]);

  const shippingCost =
    cart.length === 0
      ? 0
      : carrier === 'UPS Ground'
      ? cartSubtotal >= 150
        ? 0
        : 12.0
      : carrier === 'USPS Priority'
      ? 9.99
      : 18.99;
  const tax = Number((cartSubtotal * 0.088).toFixed(2));
  const total = Number((cartSubtotal + shippingCost + tax).toFixed(2));
  const freeShippingRemaining = Math.max(0, 150 - cartSubtotal);

  const formatCardInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
    setCardNumber(formatted);
    if (digits.startsWith('5')) setPaymentMethod('Mastercard');
    else if (digits.startsWith('3')) setPaymentMethod('American Express');
    else setPaymentMethod('Visa');
  };

  const formatExpiryInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) {
      setExpiry(digits);
    } else {
      setExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (cart.length === 0) {
      setErrorMsg('Add at least one product to your cart before placing an order.');
      return;
    }

    const emailToUse = (customerEmail.trim() || user?.email || '').trim();
    if (!emailToUse || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailToUse)) {
      setErrorMsg('Please enter a valid email address for your order confirmation and tracking.');
      return;
    }

    if (!customerName.trim()) {
      setErrorMsg('Please enter the recipient full name.');
      return;
    }

    const fullAddress = `${street.trim()}, ${cityStateZip.trim()}`;
    if (street.trim().length < 4 || cityStateZip.trim().length < 4) {
      setErrorMsg('Please enter a complete street address, city, state, and ZIP code.');
      return;
    }

    let last4 = '4242';
    if (paymentMode === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 15) {
        setErrorMsg('Please enter a valid 15 or 16 digit card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(expiry)) {
        setErrorMsg('Use MM/YY format for card expiration.');
        return;
      }
      const [expMonthStr, expYearStr] = expiry.split('/');
      const expMonth = Number(expMonthStr);
      const expYear = 2000 + Number(expYearStr);
      const now = new Date();
      if (
        expMonth < 1 ||
        expMonth > 12 ||
        expYear < now.getFullYear() ||
        (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)
      ) {
        setErrorMsg('Please enter a valid, unexpired card expiration date (MM/YY).');
        return;
      }
      if (!/^\d{3,4}$/.test(cvc)) {
        setErrorMsg('Enter a 3 or 4 digit security code.');
        return;
      }
      last4 = digits.slice(-4);
    } else {
      last4 =
        paymentMethod === 'Apple Pay'
          ? '8812'
          : paymentMethod === 'Google Pay'
          ? '6409'
          : '4620';
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        customerName: customerName.trim(),
        customerEmail: emailToUse,
        shippingAddress: fullAddress,
        paymentMethod,
        paymentLast4: last4,
        carrier,
      });
      if (order) {
        setConfirmedOrder(order);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  const openPolicy = (tab: PolicyTab) => {
    setActiveTab(tab);
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-8 space-y-6">
        <div className="flex items-start gap-4 pb-5 border-b border-[#E7E9EC] dark:border-slate-800">
          <CheckCircle2 className="w-10 h-10 text-[#007600] dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#0F1111] dark:text-white">
              Order placed, thank you!
            </h1>
            <p className="text-sm text-[#565959] dark:text-slate-300">
              Confirmation sent to <span className="font-medium text-[#0F1111] dark:text-white">{confirmedOrder.customerEmail}</span>. Sold &amp; shipped by A1 Retail Sneaker Company.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#F7F8F8] dark:bg-[#131921] border border-[#E7E9EC] dark:border-slate-800 rounded-md p-4">
          <div>
            <p className="text-[#565959] dark:text-slate-400">Order Number</p>
            <p className="font-mono font-bold text-[#0F1111] dark:text-white mt-0.5">
              {confirmedOrder.orderNumber}
            </p>
          </div>
          <div>
            <p className="text-[#565959] dark:text-slate-400">Carrier Tracking</p>
            <p className="font-mono font-bold text-[#007185] dark:text-[#FEBD69] mt-0.5">
              {confirmedOrder.carrier} · {confirmedOrder.trackingNumber}
            </p>
          </div>
          <div>
            <p className="text-[#565959] dark:text-slate-400">Shipping Address</p>
            <p className="font-medium text-[#0F1111] dark:text-white mt-0.5">
              {confirmedOrder.customerName} — {confirmedOrder.shippingAddress}
            </p>
          </div>
          <div>
            <p className="text-[#565959] dark:text-slate-400">Payment &amp; Total Charged</p>
            <p className="font-mono tabular-nums font-bold text-[#0F1111] dark:text-white mt-0.5">
              {confirmedOrder.paymentMethod} ••{confirmedOrder.paymentLast4} · ${confirmedOrder.total.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className="px-5 py-2.5 text-sm font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] cursor-pointer"
          >
            Track Shipment Live
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setActiveTab('storefront');
            }}
            className="px-5 py-2.5 text-sm font-semibold rounded-full bg-white dark:bg-[#131921] hover:bg-[#F7F8F8] dark:hover:bg-slate-800 border border-[#D5D9D9] dark:border-slate-700 text-[#0F1111] dark:text-white cursor-pointer"
          >
            Back to Products
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Amazon Checkout Header Bar */}
      <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Lock className="w-5 h-5 text-[#565959] dark:text-[#FEBD69] shrink-0" />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F1111] dark:text-white leading-tight">
              Buyer Checkout{' '}
              {cartCount > 0 && (
                <span className="text-base font-normal text-[#007185] dark:text-[#60A5FA] font-mono tabular-nums">
                  ({cartCount} {cartCount === 1 ? 'item' : 'items'})
                </span>
              )}
            </h1>
            <p className="text-xs text-[#565959] dark:text-slate-400">
              A1 Retail Sneaker Company · Guest &amp; Account Checkout · Direct Retail MSRP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!user && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer whitespace-nowrap"
            >
              Sign in for saved details
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#F0F2F2] dark:bg-[#131921] hover:bg-[#E3E6E6] dark:hover:bg-slate-800 border border-[#D5D9D9] dark:border-slate-700 text-[#0F1111] dark:text-white cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Products</span>
          </button>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-8 text-center space-y-3">
            <ShoppingBag className="w-10 h-10 text-[#565959] dark:text-slate-400 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#0F1111] dark:text-white">
              Your checkout cart is empty
            </h2>
            <p className="text-sm text-[#565959] dark:text-slate-400 max-w-md mx-auto">
              Select any product below or return to our Seller Storefront to add sneakers, jackets, coats, T-shirts, sweatshirts, or fitted hats to checkout.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('storefront')}
              className="px-5 py-2 text-xs font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] cursor-pointer"
            >
              Browse Products
            </button>
          </div>

          {/* Quick-Add Popular Seller Items */}
          <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0F1111] dark:text-white">
              Quick-Add Popular Products to Checkout
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {quickPickProducts.map((product) => (
                <div
                  key={product.id}
                  className="border border-[#E7E9EC] dark:border-slate-800 rounded-md p-3.5 flex flex-col justify-between gap-3 bg-white dark:bg-[#131921]"
                >
                  <div>
                    <div className="aspect-[4/3] bg-white rounded p-3 flex items-center justify-center mb-2.5">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-xs font-semibold text-[#0F1111] dark:text-white line-clamp-2 leading-snug">
                      {product.name}
                    </p>
                    <p className="mt-1 text-sm font-mono tabular-nums font-bold text-[#B12704] dark:text-[#FEBD69]">
                      ${product.msrp.toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={product.stock === 0}
                    onClick={() =>
                      addToCart({
                        productId: product.id,
                        sku: product.sku,
                        name: product.name,
                        brand: product.brand,
                        category: product.category,
                        size: product.sizes[Math.min(2, product.sizes.length - 1)] || product.sizes[0],
                        msrp: product.msrp,
                        quantity: 1,
                        imageUrl: product.imageUrl,
                        colorway: product.colorway,
                      })
                    }
                    className="w-full py-1.5 px-3 text-xs font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 border border-[#FCD200] text-[#0F1111] cursor-pointer"
                  >
                    {product.stock > 0 ? 'Add to Checkout' : 'Out of Stock'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 Columns: Shipping, Payment, Item Review */}
          <div className="lg:col-span-8 space-y-4">
            {/* Step 1: Shipping Address */}
            <section className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E7E9EC] dark:border-slate-800 pb-3">
                <h2 className="font-display text-base font-bold text-[#0F1111] dark:text-white">
                  1. Contact &amp; Shipping Address
                </h2>
                <span className="text-xs text-[#565959] dark:text-slate-400">
                  Double-boxed insured delivery
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-[#0F1111] dark:text-slate-200">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#0F1111] dark:text-slate-200">
                    Email for Receipt &amp; Tracking
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="buyer@example.com"
                    className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-[#0F1111] dark:text-slate-200">
                    Street Address &amp; Apt/Suite
                  </label>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="742 Evergreen Terrace, Apt 4B"
                    className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-[#0F1111] dark:text-slate-200">
                    City, State, ZIP Code
                  </label>
                  <input
                    type="text"
                    required
                    value={cityStateZip}
                    onChange={(e) => setCityStateZip(e.target.value)}
                    placeholder="Atlanta, GA 30303"
                    className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                  />
                </div>
              </div>

              {/* Delivery Carrier Selection */}
              <div className="pt-1 space-y-2">
                <p className="text-xs font-semibold text-[#0F1111] dark:text-slate-200">
                  Choose delivery speed
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['UPS Ground', 'USPS Priority', 'FedEx Express'] as ShippingCarrier[]).map(
                    (c) => {
                      const costLabel =
                        c === 'UPS Ground'
                          ? cartSubtotal >= 150
                            ? 'FREE'
                            : '$12.00'
                          : c === 'USPS Priority'
                          ? '$9.99'
                          : '$18.99';
                      const eta =
                        c === 'UPS Ground'
                          ? '3–5 business days'
                          : c === 'USPS Priority'
                          ? '2–3 business days'
                          : '1–2 business days';
                      const active = carrier === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCarrier(c)}
                          className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#E77600] bg-[#FEF8F2] dark:bg-amber-950/30 ring-1 ring-[#E77600]'
                              : 'border-[#D5D9D9] dark:border-slate-700 bg-white dark:bg-[#131921]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F1111] dark:text-white">
                              {c}
                            </span>
                            <span className="text-xs font-mono font-bold text-[#007600] dark:text-emerald-400">
                              {costLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#565959] dark:text-slate-400 mt-0.5">
                            {eta}
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </section>

            {/* Step 2: Payment Method */}
            <section className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E7E9EC] dark:border-slate-800 pb-3">
                <h2 className="font-display text-base font-bold text-[#0F1111] dark:text-white">
                  2. Payment Method
                </h2>
                <span className="text-xs text-[#565959] dark:text-slate-400">
                  Encrypted tokenized checkout
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMode('card');
                    setPaymentMethod('Visa');
                  }}
                  className={`py-2.5 px-3 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
                    paymentMode === 'card'
                      ? 'border-[#E77600] bg-[#FEF8F2] dark:bg-amber-950/30 text-[#0F1111] dark:text-white ring-1 ring-[#E77600]'
                      : 'border-[#D5D9D9] dark:border-slate-700 bg-[#F7F8F8] dark:bg-[#131921] text-[#565959] dark:text-slate-300'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Credit or Debit Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMode('wallet');
                    setPaymentMethod('Amazon Pay');
                  }}
                  className={`py-2.5 px-3 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
                    paymentMode === 'wallet'
                      ? 'border-[#E77600] bg-[#FEF8F2] dark:bg-amber-950/30 text-[#0F1111] dark:text-white ring-1 ring-[#E77600]'
                      : 'border-[#D5D9D9] dark:border-slate-700 bg-[#F7F8F8] dark:bg-[#131921] text-[#565959] dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Amazon Pay / Wallets</span>
                </button>
              </div>

              {paymentMode === 'card' ? (
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {CARD_NETWORKS.map((net) => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setPaymentMethod(net)}
                        className={`px-3 py-1.5 rounded-md border font-semibold cursor-pointer ${
                          paymentMethod === net
                            ? 'border-[#E77600] bg-[#FEF8F2] dark:bg-amber-950/30 text-[#0F1111] dark:text-white'
                            : 'border-[#D5D9D9] dark:border-slate-700 text-[#565959] dark:text-slate-400'
                        }`}
                      >
                        {net}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={(e) => formatCardInput(e.target.value)}
                    placeholder="Card number"
                    className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={expiry}
                      onChange={(e) => formatExpiryInput(e.target.value)}
                      placeholder="MM/YY"
                      maxLength={5}
                      className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                    />
                    <input
                      type="password"
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Security code (CVC)"
                      maxLength={4}
                      className="w-full px-3 py-2.5 rounded-md bg-white dark:bg-[#131921] text-[#0F1111] dark:text-slate-100 border border-[#888C8C] dark:border-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-[#E77600]"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {DIGITAL_WALLETS.map((wallet) => (
                    <button
                      key={wallet}
                      type="button"
                      onClick={() => setPaymentMethod(wallet)}
                      className={`py-3 px-2 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                        paymentMethod === wallet
                          ? 'border-[#E77600] bg-[#FEF8F2] dark:bg-amber-950/30 text-[#0F1111] dark:text-white ring-1 ring-[#E77600]'
                          : 'border-[#D5D9D9] dark:border-slate-700 bg-[#F7F8F8] dark:bg-[#131921] text-[#565959] dark:text-slate-300'
                      }`}
                    >
                      {wallet}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Step 3: Review Items */}
            <section className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E7E9EC] dark:border-slate-800 pb-3">
                <h2 className="font-display text-base font-bold text-[#0F1111] dark:text-white">
                  3. Review Items &amp; Shipping
                </h2>
                <span className="text-xs text-[#007600] dark:text-emerald-400 font-semibold">
                  {freeShippingRemaining === 0
                    ? 'Qualifies for FREE UPS Ground'
                    : `Add $${freeShippingRemaining.toFixed(2)} for FREE UPS Ground`}
                </span>
              </div>

              <div className="divide-y divide-[#E7E9EC] dark:divide-slate-800">
                {cart.map((item) => (
                  <div key={`${item.productId}-${item.size}`} className="py-3.5 first:pt-0 last:pb-0 flex gap-4">
                    <div className="w-20 h-20 rounded bg-white p-1.5 border border-[#E7E9EC] shrink-0 flex items-center justify-center">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#0F1111] dark:text-white leading-snug">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#565959] dark:text-slate-400 mt-0.5">
                        {item.brand} · Size {item.size} · {item.colorway} · SKU {item.sku}
                      </p>
                      <p className="text-xs text-[#007600] dark:text-emerald-400 font-medium mt-0.5">
                        In Stock · Sold by A1 Retail Sneaker Company
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center border border-[#D5D9D9] dark:border-slate-700 rounded-md bg-[#F0F2F2] dark:bg-[#131921]">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.size, -1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#0F1111] dark:text-slate-200 hover:bg-[#E3E6E6] dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-mono tabular-nums font-bold text-[#0F1111] dark:text-white">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.size, 1)}
                            aria-label="Increase quantity"
                            className="p-1.5 text-[#0F1111] dark:text-slate-200 hover:bg-[#E3E6E6] dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-sm font-mono tabular-nums font-bold text-[#B12704] dark:text-[#FEBD69]">
                            ${(item.msrp * item.quantity).toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.size)}
                            className="inline-flex items-center gap-1 text-xs text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right 4 Columns: Amazon Sticky Order Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-md p-5 space-y-4">
            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 border border-[#FCD200] text-[#0F1111] font-bold text-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Placing your order...' : `Place your order ($${total.toFixed(2)})`}
            </button>

            {errorMsg && (
              <p className="text-xs font-semibold text-[#B12704] dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-md p-2.5">
                {errorMsg}
              </p>
            )}

            <p className="text-[11px] text-[#565959] dark:text-slate-400 text-center leading-relaxed">
              By placing your order, you agree to A1 Retail Sneaker Company&apos;s{' '}
              <button
                type="button"
                onClick={() => openPolicy('terms-of-service')}
                className="text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => openPolicy('privacy-policy')}
                className="text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Privacy Policy
              </button>
              .
            </p>

            <div className="pt-3 border-t border-[#E7E9EC] dark:border-slate-800 space-y-2 text-xs">
              <h3 className="font-display text-sm font-bold text-[#0F1111] dark:text-white">
                Order Summary
              </h3>
              <div className="flex justify-between text-[#565959] dark:text-slate-300">
                <span>Items ({cartCount}):</span>
                <span className="font-mono tabular-nums">${cartSubtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[#565959] dark:text-slate-300">
                <span>Shipping ({carrier}):</span>
                <span className="font-mono tabular-nums">
                  {shippingCost === 0 ? 'FREE' : `$${shippingCost.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-[#565959] dark:text-slate-300">
                <span>Estimated tax (8.8%):</span>
                <span className="font-mono tabular-nums">${tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-[#E7E9EC] dark:border-slate-800 text-base font-bold text-[#B12704] dark:text-[#FEBD69]">
                <span>Order total:</span>
                <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E7E9EC] dark:border-slate-800 space-y-2 text-[11px] text-[#565959] dark:text-slate-400">
              <p className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#007600] dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Verified Deadstock Authenticity Guarantee · 30-day returns &amp; free size exchanges.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-[#007185] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <span>
                  Live UPS / FedEx / USPS tracking activates immediately upon order confirmation.
                </span>
              </p>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
};
