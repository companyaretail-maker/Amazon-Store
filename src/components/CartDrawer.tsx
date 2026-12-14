import React, { useEffect } from 'react';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    setActiveTab,
    user,
    signInWithGoogle,
  } = useStore();

  useEffect(() => {
    if (!cartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;

  const freeShippingRemaining = Math.max(0, 150 - cartSubtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-white dark:bg-[#131926] border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#FF9900]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Shopping Bag
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-[#0F1420] border-b border-slate-200 dark:border-slate-800 text-xs">
          {freeShippingRemaining > 0 ? (
            <p className="text-slate-700 dark:text-slate-300">
              Add{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                ${freeShippingRemaining.toFixed(2)}
              </span>{' '}
              more to unlock free UPS Ground shipping.
            </p>
          ) : (
            <p className="font-medium text-emerald-700 dark:text-emerald-400">
              Qualifies for free insured UPS Ground shipping.
            </p>
          )}
          <div className="mt-2 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FF9900] transition-transform duration-200 origin-left"
              style={{ width: `${Math.min(100, (cartSubtotal / 150) * 100)}%` }}
            />
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-slate-200 dark:divide-slate-800">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-3" />
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Your shopping bag is empty
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
                Browse MSRP Jordan & Nike sneakers, Tech Suits, North Face coats, or New Era 59FIFTY caps.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={`${item.productId}-${item.size}`} className="py-4 flex gap-4">
                <div className="w-20 h-20 rounded-lg bg-white p-1 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.brand} · {item.sku}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Size {item.size} · {item.colorway}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-md">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.size, -1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.size, 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        ${(item.msrp * item.quantity).toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label="Remove item"
                        className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals & Checkout CTA */}
        {cart.length > 0 && (
          <div className="px-6 py-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F1420] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal (Official MSRP)</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  ${cartSubtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Estimated UPS Ground</span>
                <span className="font-mono tabular-nums">
                  {cartSubtotal >= 150 ? 'FREE' : '$12.00'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                setActiveTab('checkout');
              }}
              className="w-full py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Proceed to Buyer Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {!user && (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full py-2 px-4 rounded-full bg-white dark:bg-[#191E26] hover:bg-[#F7F8F8] dark:hover:bg-slate-800 border border-[#D5D9D9] dark:border-slate-700 text-[#0F1111] dark:text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
              >
                Sign in with account (optional)
              </button>
            )}

            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Verified A1 Retail Store Purchase · Guest &amp; Account Checkout</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
