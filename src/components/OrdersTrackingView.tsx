import React from 'react';
import { CheckCircle2, CreditCard, Package, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { OrderStatus } from '../types';

const TRACKING_STAGES: OrderStatus[] = [
  'Confirmed',
  'Authenticating',
  'Packed',
  'In Transit',
  'Out for Delivery',
  'Delivered',
];

export const OrdersTrackingView: React.FC = () => {
  const { user, orders, signInWithGoogle, setActiveTab } = useStore();

  const myOrders = orders;

  if (!user && myOrders.length === 0) {
    return (
      <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center max-w-2xl mx-auto space-y-4">
        <Truck className="w-10 h-10 text-[#FF9900] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Track Your Verified Store Purchases
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Sign in to sync your order history across devices, or place a guest order at Buyer Checkout to view live UPS, FedEx, and USPS carrier milestones right here.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-5 py-2.5 text-sm font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] cursor-pointer"
          >
            Sign In / Create Account
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className="px-5 py-2.5 text-sm font-semibold rounded-full border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Browse Products
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Verified Purchases &amp; Real-Time Order Tracking
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {user
              ? `Signed in as ${user.email} · Live carrier milestones`
              : 'Guest buyer session · Live carrier milestones'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('storefront')}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Continue Shopping
        </button>
      </div>

      {myOrders.length === 0 ? (
        <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No orders placed on this account yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Once you complete checkout, your verified A1 Retail Sneaker Company order and live carrier tracking timeline will appear here immediately.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF9900] text-[#111827] hover:bg-[#F59E0B] cursor-pointer"
          >
            Explore MSRP Catalog
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {myOrders.map((order) => {
            const activeStageIdx = TRACKING_STAGES.indexOf(order.status);

            return (
              <article
                key={order.id}
                className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                {/* Order Summary Bar */}
                <div className="px-6 py-4 bg-slate-50 dark:bg-[#0E131D] border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Order Number</p>
                    <p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {order.orderNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Placed</p>
                    <p className="font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Total Paid</p>
                    <p className="font-mono tabular-nums font-bold text-slate-900 dark:text-white mt-0.5">
                      ${order.total.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Payment</p>
                    <p className="text-slate-900 dark:text-white mt-0.5 inline-flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                      {order.paymentMethod} ••{order.paymentLast4}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Carrier Tracking</p>
                    <p className="font-mono text-[#007185] dark:text-[#FF9900] font-semibold mt-0.5">
                      {order.carrier} · {order.trackingNumber}
                    </p>
                  </div>
                </div>

                {/* Live 6-Stage Tracking Stepper */}
                <div className="px-6 py-6 border-b border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <Truck className="w-4 h-4 text-[#FF9900]" />
                      <span>Current Status: {order.status}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-4 h-4" />
                      Verified A1 Retail Store Purchase
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {TRACKING_STAGES.map((stage, idx) => {
                      const reached = idx <= activeStageIdx;
                      const current = idx === activeStageIdx;
                      return (
                        <div
                          key={stage}
                          className={`p-3 rounded-lg border text-xs transition-colors ${
                            current
                              ? 'border-[#FF9900] bg-amber-50/70 dark:bg-amber-950/30 text-slate-900 dark:text-white font-semibold'
                              : reached
                              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0E131D] text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-mono text-[10px]">0{idx + 1}</span>
                            {reached && <CheckCircle2 className="w-3.5 h-3.5" />}
                          </div>
                          <p className="truncate">{stage}</p>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Destination: {order.shippingAddress}
                  </p>
                </div>

                {/* Purchased Line Items */}
                <div className="px-6 py-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order.id}-${item.sku}-${idx}`}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            SKU {item.sku} · Size {item.size} · Qty {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white shrink-0">
                        ${(item.msrp * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
