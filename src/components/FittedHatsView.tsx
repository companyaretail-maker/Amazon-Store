import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ALL_MAJOR_LEAGUE_TEAMS,
  FITTED_HAT_SIZES,
  getHatStudioImage,
} from '../data/catalog';
import type { MajorLeague, MajorLeagueTeam, Product } from '../types';

const LEAGUES: Array<'ALL' | MajorLeague> = ['ALL', 'MLB', 'NFL', 'NBA', 'NHL'];

const LEAGUE_PRICING_LABEL: Record<MajorLeague, string> = {
  MLB: '$49.99',
  NFL: '$49.99',
  NBA: '$47.99',
  NHL: '$47.99',
};

export const FittedHatsView: React.FC = () => {
  const {
    products,
    addToCart,
    userProfile,
    searchQuery,
    setSelectedProduct,
    setActiveTab,
  } = useStore();

  const [leagueFilter, setLeagueFilter] = useState<'ALL' | MajorLeague>('ALL');
  const [globalSize, setGlobalSize] = useState<string>(userProfile?.preferredHatSize || '7 1/2');
  const userSelectedSizeRef = useRef(false);

  useEffect(() => {
    if (
      !userSelectedSizeRef.current &&
      userProfile?.preferredHatSize &&
      FITTED_HAT_SIZES.includes(userProfile.preferredHatSize)
    ) {
      setGlobalSize(userProfile.preferredHatSize);
    }
  }, [userProfile?.preferredHatSize]);

  const queryText = searchQuery.trim().toLowerCase();

  const signatureHats = useMemo(() => {
    const hats = products.filter((p) => p.category === 'Fitted Hats');
    if (!queryText) return hats;
    return hats.filter((h) => {
      const hay = `${h.name} ${h.team ?? ''} ${h.league ?? ''} ${h.colorway} ${h.sku}`.toLowerCase();
      return hay.includes(queryText);
    });
  }, [products, queryText]);

  const filteredTeams = useMemo(() => {
    return ALL_MAJOR_LEAGUE_TEAMS.filter((team) => {
      if (leagueFilter !== 'ALL' && team.league !== leagueFilter) return false;
      if (queryText) {
        const hay = `${team.fullName} ${team.city} ${team.name} ${team.abbr} ${team.league}`.toLowerCase();
        if (!hay.includes(queryText)) return false;
      }
      return true;
    });
  }, [leagueFilter, queryText]);

  const handleAddSignatureHat = (hat: Product) => {
    addToCart({
      productId: hat.id,
      sku: hat.sku,
      name: hat.name,
      brand: hat.brand,
      category: 'Fitted Hats',
      size: globalSize,
      msrp: hat.msrp,
      quantity: 1,
      imageUrl: hat.imageUrl,
      colorway: hat.colorway,
    });
  };

  const handleAddDirectoryTeam = (team: MajorLeagueTeam) => {
    addToCart({
      productId: team.id,
      sku: `NE5950-${team.league}-${team.abbr}`,
      name: `New Era 59FIFTY ${team.fullName} Cap`,
      brand: 'New Era',
      category: 'Fitted Hats',
      size: globalSize,
      msrp: team.msrp,
      quantity: 1,
      imageUrl: team.imageUrl || getHatStudioImage(team),
      colorway: `${team.league} Official On-Field`,
    });
  };

  return (
    <div className="space-y-8">
      {/* Header & Single Unified Extended Size Selector (7 1/8 – 8 3/4) */}
      <section className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              New Era 59FIFTY Official Retail Headwear · Authentic On-Field &amp; Sideline Collection
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight [text-wrap:balance]">
              Official 59FIFTY Fitted Caps · Sizes 7 1/8 Through 8 3/4
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Select your fitted size below to order any featured cap or franchise across MLB ($49.99), NFL ($49.99), NBA ($47.99), and NHL ($47.99) at official retail MSRP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-slate-400 block text-[11px] font-sans">MLB / NFL MSRP</span>
              <span className="text-base font-bold text-slate-900 dark:text-white">$49.99</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
            <div>
              <span className="text-slate-400 block text-[11px] font-sans">NBA / NHL MSRP</span>
              <span className="text-base font-bold text-slate-900 dark:text-white">$47.99</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
            <div>
              <span className="text-slate-400 block text-[11px] font-sans">Active Size</span>
              <span className="text-base font-bold text-[#007185] dark:text-[#FF9900]">{globalSize}</span>
            </div>
          </div>
        </div>

        {/* Single 14-Size Matrix */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Select Fitted Size (Applies to All Caps Below)
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              14 official structured fitted sizes in stock
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-14 gap-1.5">
            {FITTED_HAT_SIZES.map((sz) => {
              const active = globalSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    userSelectedSizeRef.current = true;
                    setGlobalSize(sz);
                  }}
                  className={`py-2 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#232F3E] text-white border-[#232F3E] dark:bg-[#FF9900] dark:text-[#111827] dark:border-[#FF9900] font-bold'
                      : 'bg-slate-50 dark:bg-[#0E131D] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Signature Caps Grid */}
      {signatureHats.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Featured Authentic 59FIFTY Releases
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {signatureHats.map((hat) => (
              <article
                key={hat.id}
                className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProduct(hat);
                    setActiveTab('storefront');
                  }}
                  className="aspect-square bg-white p-6 flex items-center justify-center border-b border-slate-100 dark:border-slate-800 cursor-pointer group"
                >
                  <img
                    src={hat.imageUrl}
                    alt={hat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {hat.league ?? 'PRO'} · {hat.colorway}
                    </p>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {hat.name}
                    </h3>
                    <div className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 font-mono">
                      <Star className="w-3.5 h-3.5 fill-[#FF9900] text-[#FF9900]" />
                      <span>{hat.rating.toFixed(1)}</span>
                      <span className="text-slate-400">({hat.reviewCount})</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                        ${hat.msrp.toFixed(2)}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                        Size {globalSize}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={hat.stock === 0}
                      onClick={() => handleAddSignatureHat(hat)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 border border-[#FCD200] text-[#0F1111] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      <span>{hat.stock > 0 ? `Add Size ${globalSize}` : 'Out of Stock'}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Complete All Major Leagues Directory */}
      <section className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              All 4 Major Leagues Franchise Directory ({filteredTeams.length} Teams)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adding in active fitted size <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{globalSize}</span> · Use the top search bar to filter any city or team
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Authentic Hologram Verified</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-200 dark:border-slate-800">
          {LEAGUES.map((lg) => {
            const active = leagueFilter === lg;
            const count =
              lg === 'ALL'
                ? ALL_MAJOR_LEAGUE_TEAMS.length
                : ALL_MAJOR_LEAGUE_TEAMS.filter((t) => t.league === lg).length;
            return (
              <button
                key={lg}
                type="button"
                onClick={() => setLeagueFilter(lg)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#232F3E] text-white dark:bg-[#FF9900] dark:text-[#111827]'
                    : 'bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                {lg === 'ALL'
                  ? `All Leagues (${count})`
                  : `${lg} (${count}) · ${LEAGUE_PRICING_LABEL[lg]}`}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredTeams.map((team) => (
            <div
              key={team.id}
              className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between gap-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-md flex items-center justify-center font-display text-[11px] font-bold text-white shrink-0 border border-black/15"
                  style={{
                    background: `linear-gradient(135deg, ${team.primaryColor} 65%, ${team.secondaryColor} 65%)`,
                  }}
                >
                  {team.abbr}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {team.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {team.league} · Size {globalSize} · ${team.msrp.toFixed(2)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleAddDirectoryTeam(team)}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#232F3E] text-white hover:bg-[#131921] dark:bg-[#FF9900] dark:text-[#111827] dark:hover:bg-[#F59E0B] cursor-pointer shrink-0"
              >
                Add
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
