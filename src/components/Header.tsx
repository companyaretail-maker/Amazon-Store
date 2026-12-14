import React from 'react';
import {
  Lock,
  LogOut,
  Moon,
  Search,
  ShoppingCart,
  Sun,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ALL_MAJOR_LEAGUE_TEAMS } from '../data/catalog';
import type { ProductCategory } from '../types';

export const AmazonLogo: React.FC<{ className?: string }> = ({ className = 'h-8' }) => (
  <svg
    viewBox="0 0 252 76"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="amazon"
    className={className}
  >
    {/* Official lowercase amazon geometric wordmark */}
    <g fill="#FFFFFF" fillRule="evenodd" clipRule="evenodd">
      {/* a (first) */}
      <path
        transform="translate(8, 0)"
        d="M4.5 18.2C5.2 12.2 10.6 9.5 17.2 9.5C25.0 9.5 29.8 13.4 29.8 21.4V37.8C29.8 40.4 30.6 42.0 32.4 43.2L27.6 46.4C25.4 44.9 24.0 43.2 23.4 41.3C20.5 44.4 16.5 46.0 12.2 46.0C5.5 46.0 0.8 41.8 0.8 35.4C0.8 27.8 6.8 23.6 17.5 23.6H22.0V21.6C22.0 17.4 19.7 15.5 16.2 15.5C12.9 15.5 10.9 17.0 10.3 19.4L4.5 18.2ZM22.0 28.8H18.6C12.2 28.8 8.8 31.0 8.8 35.0C8.8 38.2 11.0 40.0 14.3 40.0C17.8 40.0 20.5 38.0 22.0 35.2V28.8Z"
      />
      {/* m */}
      <path d="M46.0 10.5H53.5V15.2C55.8 11.6 59.5 9.5 64.2 9.5C69.2 9.5 72.8 11.8 74.6 15.8C77.2 11.7 81.2 9.5 86.2 9.5C94.0 9.5 99.0 14.5 99.0 22.8V45.0H91.0V24.0C91.0 18.8 88.4 16.2 84.2 16.2C79.8 16.2 76.5 19.2 76.5 24.4V45.0H68.5V24.0C68.5 18.8 66.0 16.2 61.8 16.2C57.4 16.2 54.0 19.2 54.0 24.4V45.0H46.0V10.5Z" />
      {/* a (second) */}
      <path
        transform="translate(105, 0)"
        d="M4.5 18.2C5.2 12.2 10.6 9.5 17.2 9.5C25.0 9.5 29.8 13.4 29.8 21.4V37.8C29.8 40.4 30.6 42.0 32.4 43.2L27.6 46.4C25.4 44.9 24.0 43.2 23.4 41.3C20.5 44.4 16.5 46.0 12.2 46.0C5.5 46.0 0.8 41.8 0.8 35.4C0.8 27.8 6.8 23.6 17.5 23.6H22.0V21.6C22.0 17.4 19.7 15.5 16.2 15.5C12.9 15.5 10.9 17.0 10.3 19.4L4.5 18.2ZM22.0 28.8H18.6C12.2 28.8 8.8 31.0 8.8 35.0C8.8 38.2 11.0 40.0 14.3 40.0C17.8 40.0 20.5 38.0 22.0 35.2V28.8Z"
      />
      {/* z */}
      <path d="M143.0 10.5H167.8V16.8L152.2 38.4H168.4V45.0H142.0V38.8L157.8 17.1H143.0V10.5Z" />
      {/* o */}
      <path d="M189.0 9.5C198.4 9.5 205.2 16.8 205.2 27.8C205.2 38.8 198.4 46.0 189.0 46.0C179.6 46.0 172.8 38.8 172.8 27.8C172.8 16.8 179.6 9.5 189.0 9.5ZM189.0 16.3C184.2 16.3 181.0 20.8 181.0 27.8C181.0 34.8 184.2 39.2 189.0 39.2C193.8 39.2 197.0 34.8 197.0 27.8C197.0 20.8 193.8 16.3 189.0 16.3Z" />
      {/* n */}
      <path d="M211.0 10.5H218.5V15.4C221.0 11.6 225.0 9.5 230.0 9.5C237.6 9.5 242.5 14.5 242.5 22.8V45.0H234.5V24.0C234.5 18.8 231.9 16.2 227.6 16.2C222.8 16.2 219.0 19.4 219.0 24.8V45.0H211.0V10.5Z" />
    </g>

    {/* Iconic tapered #FF9900 A-to-Z smile curve */}
    <path
      d="M23.0 52.2C62.0 63.2 114.0 63.8 158.0 53.8C160.2 53.3 161.2 55.8 159.0 57.2C115.5 72.2 60.0 70.8 21.8 54.2C20.4 53.5 21.3 51.7 23.0 52.2Z"
      fill="#FF9900"
    />
    {/* Iconic dimpled arrowhead pointing into z */}
    <path
      d="M149.5 50.8C156.8 49.4 166.0 49.2 170.8 51.2C171.8 51.6 172.0 52.6 171.5 54.0C169.8 58.6 167.2 63.2 163.4 66.6C162.2 67.6 160.8 66.6 161.4 65.2C163.2 61.2 164.4 57.8 164.6 55.2C160.6 54.0 155.2 53.5 149.8 53.2C148.2 53.1 148.0 51.1 149.5 50.8Z"
      fill="#FF9900"
    />
  </svg>
);

export const Header: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    activeDepartment,
    setActiveDepartment,
    darkMode,
    toggleDarkMode,
    searchQuery,
    setSearchQuery,
    cartCount,
    setCartOpen,
    user,
    isOwner,
    signInWithGoogle,
    logout,
  } = useStore();

  const firstName = user?.displayName?.split(' ')[0] || 'Shopper';

  const selectDepartment = (dept: 'All' | ProductCategory) => {
    setActiveDepartment(dept);
    setActiveTab('storefront');
    window.setTimeout(() => {
      const el = document.getElementById('catalog-grid');
      if (el && dept !== 'All') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  return (
    <div className="no-print sticky top-0 z-40">
      <header className="bg-[#131921] text-white">
        <div className="max-w-[1500px] mx-auto px-3 sm:px-5 h-16 flex items-center gap-3 sm:gap-5">
          {/* Brand App Icon & Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveDepartment('All');
              setActiveTab('storefront');
            }}
            aria-label="Amazon Seller Central Home"
            className="flex items-center gap-2.5 px-2 py-1 rounded border border-transparent hover:border-white transition-colors shrink-0 cursor-pointer"
          >
            <div className="h-10 w-10 rounded-md bg-white p-0.5 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/OIP__3__67ed6f38.png"
                alt="Amazon Seller Central"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <AmazonLogo className="h-7 w-auto shrink-0" />
              <span className="h-5 w-px bg-white/25 shrink-0" aria-hidden="true" />
              <span className="font-display text-sm font-semibold tracking-tight text-[#FEBD69] whitespace-nowrap shrink-0">
                seller central
              </span>
            </div>
          </button>

          {/* Search Bar */}
          <div className="flex flex-1 min-w-0 h-10 rounded-md overflow-hidden bg-white focus-within:ring-[3px] focus-within:ring-[#FF9900]">
            <select
              aria-label="Search department"
              value={activeDepartment}
              onChange={(e) => {
                const val = e.target.value as 'All' | ProductCategory;
                setActiveDepartment(val);
                if (activeTab !== 'storefront') setActiveTab('storefront');
              }}
              className="hidden sm:block bg-[#E6E6E6] hover:bg-[#D4D4D4] text-[#0F1111] text-xs font-medium px-2.5 border-r border-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="All">All Departments</option>
              <option value="Sneakers">Sneakers &amp; Shoes</option>
              <option value="Light Jackets">Light Jackets</option>
              <option value="Outerwear">Winter Coats &amp; Parkas</option>
              <option value="T-Shirts">T-Shirts</option>
              <option value="Sweatshirts">Sweatshirts &amp; Hoodies</option>
              <option value="Tech Suits">Nike Tech Suits</option>
              <option value="Fitted Hats">Fitted Hats</option>
            </select>

            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'storefront' && activeTab !== 'fitted-hats') {
                    setActiveTab('storefront');
                  }
                }}
                placeholder="Search Nike, Jordan, North Face, light jackets, coats, T-shirts, sweatshirts, shoes, hats..."
                aria-label="Search storefront catalog"
                className="w-full h-full pl-3 pr-8 text-sm text-[#0F1111] bg-white placeholder:text-slate-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'storefront' && activeTab !== 'fitted-hats') {
                  setActiveTab('storefront');
                }
              }}
              aria-label="Search"
              className="w-11 bg-[#FEBD69] hover:bg-[#F3A847] text-[#131921] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>

          {/* Account, Orders, Theme & Cart */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Owner Portal</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="px-2 py-1 text-left rounded border border-transparent hover:border-white transition-colors cursor-pointer leading-tight"
                >
                  <span className="block text-[11px] text-slate-300 truncate max-w-[100px]">
                    Hello, {firstName}
                  </span>
                  <span className="block text-xs font-bold text-white whitespace-nowrap">
                    Orders
                  </span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="p-2 rounded border border-transparent hover:border-white text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-2 py-1 text-left rounded border border-transparent hover:border-white transition-colors cursor-pointer leading-tight shrink-0"
              >
                <span className="block text-[11px] text-slate-300 whitespace-nowrap">
                  Hello, sign in
                </span>
                <span className="block text-xs font-bold text-white whitespace-nowrap">
                  Account
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className="hidden md:block px-2 py-1 text-left rounded border border-transparent hover:border-white transition-colors cursor-pointer leading-tight shrink-0"
            >
              <span className="block text-[11px] text-slate-300 whitespace-nowrap">Returns</span>
              <span className="block text-xs font-bold text-white whitespace-nowrap">
                &amp; Orders
              </span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={darkMode ? 'Light Mode' : 'Dark Mode'}
              className="p-2 rounded border border-transparent hover:border-white text-white transition-colors cursor-pointer shrink-0"
            >
              {darkMode ? <Sun className="w-5 h-5 text-[#FEBD69]" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-transparent hover:border-white transition-colors cursor-pointer shrink-0"
            >
              <div className="relative">
                <ShoppingCart className="w-6 h-6 text-white" />
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 font-mono tabular-nums text-xs font-extrabold text-[#FF9900]">
                  {cartCount}
                </span>
              </div>
              <span className="hidden sm:inline text-xs font-bold text-white mt-2">Cart</span>
            </button>
          </div>
        </div>
      </header>

      {/* Department Navigation Bar */}
      <nav
        aria-label="Storefront departments"
        className="bg-[#232F3E] text-white text-xs sm:text-[13px] border-b border-[#131921]"
      >
        <div className="max-w-[1500px] mx-auto px-3 sm:px-5 h-10 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => selectDepartment('All')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'All'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Products
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('Sneakers')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'Sneakers'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Jordan &amp; Nike Shoes
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('Light Jackets')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'Light Jackets'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Light Jackets
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('Outerwear')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'Outerwear'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Coats &amp; Parkas
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('T-Shirts')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'T-Shirts'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              T-Shirts
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('Sweatshirts')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'Sweatshirts'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Sweatshirts &amp; Hoodies
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('Tech Suits')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'Tech Suits'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Nike Tech Suits
            </button>

            <button
              type="button"
              onClick={() => selectDepartment('Fitted Hats')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'storefront' && activeDepartment === 'Fitted Hats'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Hats
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('fitted-hats')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'fitted-hats'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-[#FEBD69] hover:border-white'
              }`}
            >
              {ALL_MAJOR_LEAGUE_TEAMS.length}-Team Cap Directory (7 1/8–8 3/4)
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('checkout')}
              className={`px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'checkout'
                  ? 'border-[#FFD814] font-bold text-[#FFD814]'
                  : 'border-transparent text-[#FFD814] hover:border-white font-semibold'
              }`}
            >
              Buyer Checkout{cartCount > 0 ? ` (${cartCount})` : ''}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`md:hidden px-2.5 py-1.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'orders'
                  ? 'border-white font-bold text-white'
                  : 'border-transparent text-slate-100 hover:border-white'
              }`}
            >
              Orders
            </button>
          </div>

          <a
            href="/a1retailsneakercompany"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              selectDepartment('All');
            }}
            className="hidden xl:inline text-xs font-mono text-[#FEBD69] hover:text-white hover:underline whitespace-nowrap shrink-0 transition-colors"
          >
            amazonstoreseller.com/a1retailsneakercompany
          </a>
        </div>
      </nav>
    </div>
  );
};
