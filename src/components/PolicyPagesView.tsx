import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Printer,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { STORE_MAIN_URL, useStore } from '../context/StoreContext';
import type { PolicyTab } from '../types';

interface PolicySection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  showShippingTable?: boolean;
}

interface PolicyDocument {
  id: PolicyTab;
  path: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  effectiveDate: string;
  sections: PolicySection[];
}

export const POLICY_DOCUMENTS: Record<PolicyTab, PolicyDocument> = {
  'privacy-policy': {
    id: 'privacy-policy',
    path: '/privacy-policy',
    title: 'Privacy Policy',
    subtitle:
      'How A1 Retail Sneaker Company collects, uses, protects, and manages your personal information when shopping our storefront.',
    lastUpdated: 'December 6, 2026',
    effectiveDate: 'November 28, 2026',
    sections: [
      {
        id: 'pp-overview',
        number: '01',
        title: 'Information We Collect',
        paragraphs: [
          'When you browse, create an account, or place an order with A1 Retail Sneaker Company (amazonstoreseller.com/a1retailsneakercompany), we collect only the information necessary to authenticate your session, fulfill your order, and provide live carrier tracking.',
        ],
        bullets: [
          'Account details provided through Google Sign-In: your display name, verified email address, and unique user identifier.',
          'Order & fulfillment details: recipient name, shipping street address, city/state/ZIP, selected carrier, ordered SKUs, sizes, and totals.',
          'Tokenized payment metadata: payment network (Visa, Mastercard, American Express, Apple Pay, Google Pay, or Amazon Pay) and the last 4 digits for your receipt. Full card numbers and CVC codes are never stored in our database.',
          'Shopping cart & theme preference stored locally in your browser (localStorage) for convenience between visits.',
        ],
      },
      {
        id: 'pp-usage',
        number: '02',
        title: 'How We Use Your Information',
        paragraphs: [
          'We use your information strictly to process retail MSRP orders, deliver double-boxed shipments, provide customer service, and prevent fraudulent transactions.',
        ],
        bullets: [
          'Verify account identity and display your private order history and live UPS, USPS, or FedEx tracking milestones.',
          'Generate shipping labels, calculate accurate shipping rates and applicable sales tax, and process 30-day returns or size exchanges.',
          'Comply with applicable federal, state, and tax record-keeping obligations.',
        ],
      },
      {
        id: 'pp-sharing',
        number: '03',
        title: 'Data Sharing & Third-Party Services',
        paragraphs: [
          'We never sell, rent, or trade customer personal information to third-party data brokers or advertisers. We share limited order data only with essential infrastructure partners required to complete your purchase:',
        ],
        bullets: [
          'Shipping carriers (UPS, USPS, and FedEx) strictly for package delivery and tracking scans.',
          'Google Firebase Authentication and our authenticated server-side database for secure, encrypted account sign-in and isolated per-user order storage.',
          'Payment processing networks for tokenized transaction authorization.',
        ],
      },
      {
        id: 'pp-security',
        number: '04',
        title: 'Security & Data Retention',
        paragraphs: [
          'Customer profiles and orders are protected by server-side authentication and per-user access controls so only the signed-in account owner can access their own order history. We retain verified transaction records as required for warranty, return processing (30-day window), and legal accounting compliance.',
        ],
      },
      {
        id: 'pp-rights',
        number: '05',
        title: 'Your Privacy Rights & Contact',
        paragraphs: [
          'You may request access to, correction of, or deletion of your customer account data at any time. You can also clear locally stored cart data directly through your browser settings or by signing out of your account.',
          'For privacy inquiries, data access requests, or policy questions, contact A1 Retail Sneaker Company customer support through our official storefront at amazonstoreseller.com/a1retailsneakercompany.',
        ],
      },
    ],
  },

  'terms-of-service': {
    id: 'terms-of-service',
    path: '/terms-of-service',
    title: 'Terms of Service',
    subtitle:
      'Governing terms for purchasing authentic retail MSRP sneakers, Nike Tech Fleece apparel, outerwear, and New Era 59FIFTY caps from A1 Retail Sneaker Company.',
    lastUpdated: 'December 6, 2026',
    effectiveDate: 'November 28, 2026',
    sections: [
      {
        id: 'tos-acceptance',
        number: '01',
        title: 'Acceptance of Terms',
        paragraphs: [
          'By accessing or placing an order through the A1 Retail Sneaker Company online storefront, you agree to be bound by these Terms of Service, our Privacy Policy, and our Shipping & Return Policy. You must be at least 18 years old or have the consent of a parent or legal guardian to place an order.',
        ],
      },
      {
        id: 'tos-authenticity',
        number: '02',
        title: 'Product Authenticity & Official MSRP Pricing',
        paragraphs: [
          'Every sneaker, apparel set, outerwear garment, and New Era 59FIFTY fitted cap sold by A1 Retail Sneaker Company is 100% authentic, brand-new deadstock condition, sourced through verified retail channels and offered at official manufacturer suggested retail price (MSRP) with zero aftermarket resale markup.',
        ],
        bullets: [
          'Footwear is inspected prior to shipment and shipped double-boxed in its original manufacturer box.',
          'All prices are listed in US Dollars (USD). Applicable sales tax (8.8% estimated at checkout) and selected shipping fees are itemized transparently before order confirmation.',
          'Inventory quantities are updated in real time; in the rare event an item sells out simultaneously, we will notify you promptly and issue a full refund.',
        ],
      },
      {
        id: 'tos-orders',
        number: '03',
        title: 'Orders, Payment & Shipping Rates',
        paragraphs: [
          'We accept Visa, Mastercard, American Express, Apple Pay, Google Pay, and Amazon Pay. Full payment authorization is required before fulfillment begins. Shipping options and rates match our checkout portal exactly:',
        ],
        showShippingTable: true,
      },
      {
        id: 'tos-returns',
        number: '04',
        title: '30-Day Returns & Exchanges Summary',
        paragraphs: [
          'Eligible items may be returned for a full refund or exchanged for another size within 30 calendar days of carrier delivery, provided the item remains unworn, in original deadstock condition with original packaging, shoebox, hang tags, and New Era visor hologram stickers intact. See our Shipping & Return Policy for full eligibility and refund timelines.',
        ],
      },
      {
        id: 'tos-liability',
        number: '05',
        title: 'Intellectual Property & Limitation of Liability',
        paragraphs: [
          'All brand names, trademarks, logos, and product designs (including Nike, Air Jordan, The North Face, New Era, MLB, NFL, NBA, and NHL) are the property of their respective owners and are used solely to accurately describe genuine retail merchandise offered for sale.',
          'To the fullest extent permitted by law, A1 Retail Sneaker Company shall not be liable for indirect, incidental, or consequential damages arising from carrier delays beyond our control or misuse of products after delivery. Our maximum liability for any order shall not exceed the total amount paid for that order.',
        ],
      },
    ],
  },

  'shipping-and-returns': {
    id: 'shipping-and-returns',
    path: '/shipping-and-returns',
    title: 'Shipping & Return Policy',
    subtitle:
      'Exact checkout shipping rates, double-boxed fulfillment standards, live carrier tracking, and our 30-day return and size-exchange guarantee.',
    lastUpdated: 'December 6, 2026',
    effectiveDate: 'November 28, 2026',
    sections: [
      {
        id: 'sr-rates',
        number: '01',
        title: 'Checkout Shipping Rates & Delivery Speeds',
        paragraphs: [
          'Orders placed before 2:00 PM PT Monday–Friday typically process and ship within 1 business day. Every order ships double-boxed for box protection with live carrier tracking automatically posted to your Returns & Orders page.',
        ],
        showShippingTable: true,
      },
      {
        id: 'sr-packaging',
        number: '02',
        title: 'Double-Boxed Fulfillment & Order Tracking',
        paragraphs: [
          'All Air Jordan and Nike sneakers ship double-boxed with protective void fill to preserve original retail shoeboxes. New Era 59FIFTY fitted caps (sizes 7 1/8 through 8 3/4) ship in crush-resistant corrugated hat boxes to preserve crown structure and flat brims.',
        ],
        bullets: [
          'Real-time tracking milestones (Confirmed → Authenticating → Packed → In Transit → Out for Delivery → Delivered) are visible in your Returns & Orders dashboard.',
          'Free UPS Ground shipping automatically unlocks at checkout whenever your cart subtotal reaches $150.00 or more.',
          'We currently ship to all 50 US states and Washington, D.C.',
        ],
      },
      {
        id: 'sr-returns',
        number: '03',
        title: '30-Day Return Policy',
        paragraphs: [
          'We stand behind every release with a straightforward 30-day return window starting on the verified carrier delivery date. If your pair, tracksuit, jacket, or fitted cap is not the right fit, you may return it within 30 days for a full refund to your original payment method.',
        ],
        bullets: [
          'Condition requirements: Items must be unworn (try sneakers indoors on clean carpet only), unwashed, and in original deadstock condition.',
          'Original packaging: Include the undamaged manufacturer shoebox, tissue paper, extra laces, hang tags, and intact New Era 59FIFTY visor hologram stickers.',
          'Zero restocking fee on defective, damaged-in-transit, or mis-shipped items.',
          'Please place the retail shoebox inside a protective outer shipping carton—never tape shipping labels directly onto the manufacturer shoebox.',
        ],
      },
      {
        id: 'sr-exchanges',
        number: '04',
        title: 'Free 30-Day Size Exchanges',
        paragraphs: [
          'Need a different sneaker size (US 7–14), apparel size (S–2XL), or fitted hat size (7 1/8–8 3/4)? We offer free size exchanges within 30 days of delivery on all in-stock sizes.',
        ],
        bullets: [
          'Replacement size ships out within 1 business day once your return package is scanned in by the carrier.',
          'If your requested exchange size is out of stock, we will automatically issue a full refund of your item purchase price plus tax.',
        ],
      },
      {
        id: 'sr-refunds',
        number: '05',
        title: 'Refund Timeline & Damaged Package Claims',
        paragraphs: [
          'Once your return arrives at our fulfillment center, inspection is completed within 1–2 business days. Approved refunds are issued immediately back to your original Visa, Mastercard, American Express, Apple Pay, Google Pay, or Amazon Pay account and typically post within 3–5 business days depending on your bank.',
          'If your package arrives damaged or missing items, report the issue within 72 hours of delivery with your order number from Returns & Orders so we can file a carrier claim and arrange an immediate replacement or refund.',
        ],
      },
    ],
  },
};

const POLICY_TABS: PolicyTab[] = [
  'privacy-policy',
  'terms-of-service',
  'shipping-and-returns',
];

const CHECKOUT_SHIPPING_RATES = [
  {
    carrier: 'UPS Ground',
    rate: 'FREE on orders $150.00+ ($12.00 under $150)',
    transit: '3–5 Business Days',
    details: 'Double-boxed, insured, full tracking included',
  },
  {
    carrier: 'USPS Priority',
    rate: '$9.99 Flat Rate',
    transit: '2–3 Business Days',
    details: 'Insured Priority Mail with PO Box & residential delivery',
  },
  {
    carrier: 'FedEx Express',
    rate: '$18.99 Flat Rate',
    transit: '1–2 Business Days',
    details: 'Expedited air transit, signature confirmation eligible',
  },
];

function getDirectPolicyUrl(path: string): string {
  return `${STORE_MAIN_URL}${path}`;
}

export const PolicyPagesView: React.FC<{ activePolicy: PolicyTab }> = ({ activePolicy }) => {
  const { setActiveTab, pushToast } = useStore();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const doc = POLICY_DOCUMENTS[activePolicy];
  const currentUrl = getDirectPolicyUrl(doc.path);

  const copyUrl = async (id: string, label: string, path: string) => {
    const fullUrl = getDirectPolicyUrl(path);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(fullUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = fullUrl;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.focus();
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedId(id);
      pushToast('URL Copied', `${label} direct link copied to clipboard.`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      pushToast('Copy Link', fullUrl, 'info');
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar (Hidden in Print/PDF) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('storefront')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Storefront</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {POLICY_TABS.map((tabId) => {
            const item = POLICY_DOCUMENTS[tabId];
            const isActive = tabId === activePolicy;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#232F3E] text-white border-[#232F3E] dark:bg-[#FFD814] dark:text-[#0F1111] dark:border-[#FFD814]'
                    : 'bg-white dark:bg-[#191E26] text-[#0F1111] dark:text-slate-200 border-[#D5D9D9] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Policy Header Card */}
      <section className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-lg p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-[#565959] dark:text-slate-400">
              A1 Retail Sneaker Company · Effective {doc.effectiveDate} · Last updated {doc.lastUpdated}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F1111] dark:text-white tracking-tight [text-wrap:balance]">
              {doc.title}
            </h1>
            <p className="text-sm sm:text-base text-[#565959] dark:text-slate-300 leading-relaxed">
              {doc.subtitle}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void copyUrl(`hero-${doc.id}`, doc.title, doc.path)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#F0F2F2] hover:bg-[#E3E6E6] dark:bg-[#131921] dark:hover:bg-slate-800 text-[#0F1111] dark:text-white border border-[#D5D9D9] dark:border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedId === `hero-${doc.id}` ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>URL Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Policy URL</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] text-[#0F1111] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Direct URL Display Bar */}
        <div className="pt-4 border-t border-[#E7E9EC] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-[#565959] dark:text-slate-400 font-medium shrink-0">
            Direct Policy URL:
          </span>
          <code className="font-mono text-[#007185] dark:text-[#60A5FA] break-all sm:text-right">
            {currentUrl}
          </code>
        </div>
      </section>

      {/* Two-Column Editorial Layout: Sticky Jump Nav + Policy Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Section Jump Navigation + Quick Copy All Policy URLs */}
        <aside className="no-print lg:col-span-4 xl:col-span-3 lg:sticky lg:top-28 space-y-5">
          <nav
            aria-label="Policy section navigation"
            className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-lg p-5 space-y-3"
          >
            <h2 className="font-display text-sm font-bold text-[#0F1111] dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#FF9900]" />
              <span>Jump to Section</span>
            </h2>
            <ul className="space-y-1">
              {doc.sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(section.id)}
                    className="w-full text-left px-2.5 py-2 rounded text-xs text-[#333333] dark:text-slate-300 hover:bg-[#F0F2F2] dark:hover:bg-slate-800 hover:text-[#0F1111] dark:hover:text-white transition-colors flex items-baseline gap-2 cursor-pointer"
                  >
                    <span className="font-mono text-[11px] text-[#565959] dark:text-slate-400 shrink-0">
                      {section.number}.
                    </span>
                    <span className="leading-snug font-medium">{section.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Direct Policy URLs One-Click Copy Directory */}
          <div className="bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#0F1111] dark:text-white">
              Direct Policy URLs
            </h2>
            <div className="divide-y divide-[#E7E9EC] dark:divide-slate-800">
              {POLICY_TABS.map((tabId) => {
                const item = POLICY_DOCUMENTS[tabId];
                const url = getDirectPolicyUrl(item.path);
                const isCopied = copiedId === `dir-${tabId}`;
                return (
                  <div key={tabId} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab(tabId)}
                        className={`text-xs font-semibold text-left hover:underline cursor-pointer ${
                          tabId === activePolicy
                            ? 'text-[#007185] dark:text-[#FF9900]'
                            : 'text-[#0F1111] dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyUrl(`dir-${tabId}`, item.title, item.path)}
                        aria-label={`Copy ${item.title} URL`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-[#D5D9D9] dark:border-slate-700 bg-[#F7F8F8] dark:bg-[#131921] hover:bg-[#E3E6E6] dark:hover:bg-slate-800 text-[#0F1111] dark:text-slate-200 cursor-pointer shrink-0"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="font-mono text-[11px] text-[#565959] dark:text-slate-400 truncate">
                      {url}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Policy Document Body */}
        <article className="lg:col-span-8 xl:col-span-9 bg-white dark:bg-[#191E26] border border-[#D5D9D9] dark:border-slate-800 rounded-lg divide-y divide-[#E7E9EC] dark:divide-slate-800">
          {/* Quick Guarantees Strip */}
          <div className="p-6 sm:px-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-[#F7F8F8] dark:bg-[#131921] rounded-t-lg">
            <div className="flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#007185] dark:text-[#FF9900] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#0F1111] dark:text-white">Free UPS Ground $150+</p>
                <p className="text-[#565959] dark:text-slate-400">
                  $12.00 under $150 · USPS $9.99 · FedEx $18.99
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <RotateCcw className="w-4 h-4 text-[#007185] dark:text-[#FF9900] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#0F1111] dark:text-white">30-Day Returns &amp; Exchanges</p>
                <p className="text-[#565959] dark:text-slate-400">
                  Unworn deadstock items · Free size exchanges
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#007600] dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#0F1111] dark:text-white">100% Authentic Retail MSRP</p>
                <p className="text-[#565959] dark:text-slate-400">
                  Double-boxed shipping &amp; live carrier tracking
                </p>
              </div>
            </div>
          </div>

          {/* Numbered Policy Sections */}
          {doc.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="p-6 sm:p-8 space-y-4 scroll-mt-32"
            >
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F1111] dark:text-white">
                {section.number}. {section.title}
              </h2>

              {section.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className="text-sm sm:text-[15px] text-[#333333] dark:text-slate-300 leading-relaxed max-w-[72ch]"
                >
                  {para}
                </p>
              ))}

              {section.bullets && (
                <ul className="space-y-2 pl-5 list-disc text-sm text-[#333333] dark:text-slate-300 leading-relaxed max-w-[72ch]">
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}

              {section.showShippingTable && (
                <div className="overflow-x-auto pt-2">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#D5D9D9] dark:border-slate-700 text-[#565959] dark:text-slate-400">
                        <th className="py-2.5 pr-4 font-semibold">Carrier Method</th>
                        <th className="py-2.5 px-4 font-semibold">Checkout Rate</th>
                        <th className="py-2.5 px-4 font-semibold">Estimated Transit</th>
                        <th className="py-2.5 pl-4 font-semibold">Fulfillment Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E9EC] dark:divide-slate-800">
                      {CHECKOUT_SHIPPING_RATES.map((row) => (
                        <tr key={row.carrier}>
                          <td className="py-3 pr-4 font-semibold text-[#0F1111] dark:text-white whitespace-nowrap">
                            {row.carrier}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#0F1111] dark:text-slate-100">
                            {row.rate}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[#333333] dark:text-slate-300 whitespace-nowrap">
                            {row.transit}
                          </td>
                          <td className="py-3 pl-4 text-[#565959] dark:text-slate-400">
                            {row.details}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
};
