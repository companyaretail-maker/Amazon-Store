import React from 'react';
import { X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { AmazonLogo, Header } from './components/Header';
import { StorefrontView } from './components/StorefrontView';
import { FittedHatsView } from './components/FittedHatsView';
import { OrdersTrackingView } from './components/OrdersTrackingView';
import { CartDrawer } from './components/CartDrawer';
import { BuyerCheckoutView } from './components/BuyerCheckoutView';
import { OwnerAdminView } from './components/OwnerAdminView';
import { PolicyPagesView } from './components/PolicyPagesView';
import { ALL_MAJOR_LEAGUE_TEAMS } from './data/catalog';
import type { PolicyTab } from './types';

const POLICY_TABS: PolicyTab[] = [
  'privacy-policy',
  'terms-of-service',
  'shipping-and-returns',
];

const isPolicyTab = (tab: string): tab is PolicyTab =>
  POLICY_TABS.includes(tab as PolicyTab);

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto bg-[#131921] text-white border border-slate-700 rounded-lg p-3.5 shadow-lg flex items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#FF9900]">{toast.title}</p>
            <p className="text-xs text-slate-200 mt-0.5 leading-snug">{toast.description}</p>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const StorefrontShell: React.FC = () => {
  const { activeTab, setActiveTab, setActiveDepartment, isOwner } = useStore();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePolicyLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, tab: PolicyTab) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setActiveTab(tab);
  };

  // Standalone Owner Financial Admin Portal (separate from the public customer store)
  if (activeTab === 'admin') {
    return (
      <>
        <OwnerAdminView />
        <ToastStack />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#EAEDED] text-[#0F1111] dark:bg-[#0F1111] dark:text-[#F3F4F6] transition-colors">
      <Header />

      <main className="flex-1 w-full">
        {activeTab === 'storefront' ? (
          <StorefrontView />
        ) : (
          <div className="max-w-[1500px] w-full mx-auto px-4 sm:px-6 py-8">
            {activeTab === 'checkout' && <BuyerCheckoutView />}
            {activeTab === 'fitted-hats' && <FittedHatsView />}
            {activeTab === 'orders' && <OrdersTrackingView />}
            {isPolicyTab(activeTab) && <PolicyPagesView activePolicy={activeTab} />}
          </div>
        )}
      </main>

      <footer className="no-print mt-12">
        <button
          type="button"
          onClick={scrollToTop}
          className="w-full py-3.5 bg-[#37475A] hover:bg-[#485769] text-white text-xs font-medium transition-colors cursor-pointer"
        >
          Back to top
        </button>

        <div className="bg-[#232F3E] text-slate-200 border-b border-slate-700">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-white text-sm">Shop A1 Retail Store</h3>
              <ul className="space-y-2 text-slate-300">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDepartment('Sneakers');
                      setActiveTab('storefront');
                    }}
                    className="hover:underline hover:text-white cursor-pointer"
                  >
                    Air Jordan &amp; Nike Sneakers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDepartment('Tech Suits');
                      setActiveTab('storefront');
                    }}
                    className="hover:underline hover:text-white cursor-pointer"
                  >
                    Nike Tech Fleece Outfits
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDepartment('Outerwear');
                      setActiveTab('storefront');
                    }}
                    className="hover:underline hover:text-white cursor-pointer"
                  >
                    The North Face Outerwear
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTab('fitted-hats')}
                    className="hover:underline hover:text-white cursor-pointer"
                  >
                    New Era 59FIFTY Fitted Caps (7 1/8–8 3/4)
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-white text-sm">Customer Service</h3>
              <ul className="space-y-2 text-slate-300">
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="hover:underline hover:text-white cursor-pointer"
                  >
                    Returns &amp; Order Tracking
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveTab('fitted-hats')}
                    className="hover:underline hover:text-white cursor-pointer"
                  >
                    All {ALL_MAJOR_LEAGUE_TEAMS.length} Major League Team Headwear
                  </button>
                </li>
                <li>
                  <a
                    href="/a1retailsneakercompany/shipping-and-returns"
                    onClick={(e) => handlePolicyLinkClick(e, 'shipping-and-returns')}
                    className="hover:underline hover:text-white"
                  >
                    30-Day Returns &amp; Free Size Exchanges
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-white text-sm">Policies &amp; Legal</h3>
              <ul className="space-y-2 text-slate-300">
                <li>
                  <a
                    href="/a1retailsneakercompany/privacy-policy"
                    onClick={(e) => handlePolicyLinkClick(e, 'privacy-policy')}
                    className="hover:underline hover:text-white"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/a1retailsneakercompany/terms-of-service"
                    onClick={(e) => handlePolicyLinkClick(e, 'terms-of-service')}
                    className="hover:underline hover:text-white"
                  >
                    Terms of Service
                  </a>
                </li>
                <li>
                  <a
                    href="/a1retailsneakercompany/shipping-and-returns"
                    onClick={(e) => handlePolicyLinkClick(e, 'shipping-and-returns')}
                    className="hover:underline hover:text-white"
                  >
                    Shipping &amp; Return Policy
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-white text-sm">
                Payment &amp; Shipping Guarantee
              </h3>
              <p className="text-slate-300 leading-relaxed">
                Visa, Mastercard, American Express, Apple Pay, Google Pay, and Amazon Pay accepted. Free UPS Ground on orders $150+, double-boxed delivery, and 30-day returns &amp; exchanges.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#131A22] text-slate-300 py-6">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              <AmazonLogo className="h-7 w-auto shrink-0" />
              <a
                href="/a1retailsneakercompany"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  setActiveDepartment('All');
                  setActiveTab('storefront');
                }}
                className="font-mono text-[#FEBD69] hover:text-white hover:underline transition-colors"
              >
                https://amazonstoreseller.com/a1retailsneakercompany
              </a>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-slate-400">
              <a
                href="/a1retailsneakercompany/privacy-policy"
                onClick={(e) => handlePolicyLinkClick(e, 'privacy-policy')}
                className="hover:underline hover:text-white"
              >
                Privacy Policy
              </a>
              <a
                href="/a1retailsneakercompany/terms-of-service"
                onClick={(e) => handlePolicyLinkClick(e, 'terms-of-service')}
                className="hover:underline hover:text-white"
              >
                Terms of Service
              </a>
              <a
                href="/a1retailsneakercompany/shipping-and-returns"
                onClick={(e) => handlePolicyLinkClick(e, 'shipping-and-returns')}
                className="hover:underline hover:text-white"
              >
                Shipping &amp; Returns
              </a>
              {isOwner && (
                <a
                  href="/a1retailsneakercompany/admin"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    setActiveTab('admin');
                  }}
                  className="hover:underline hover:text-[#FEBD69]"
                >
                  Owner Portal
                </a>
              )}
              <span>© 2024–2026 A1 Retail Sneaker Company</span>
            </div>
          </div>
        </div>
      </footer>

      <CartDrawer />
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StorefrontShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
