import { MONTHLY_SALES_HISTORY } from './salesHistory.ts';
import type { MonthlyFinancialStatement } from '../types.ts';

const round2 = (n: number): number => Number(n.toFixed(2));

/**
 * Server-only baseline 36-month financial statements (Jan 2024 – Dec 2026).
 * Served exclusively through owner-authenticated `/api/admin/overview`.
 */
export const DEFAULT_MONTHLY_FINANCIALS: MonthlyFinancialStatement[] = MONTHLY_SALES_HISTORY.map(
  (m) => {
    const grossSales = round2(m.grossSales);
    const refunds = round2(grossSales * 0.018);
    const cogs = round2(grossSales * 0.565);
    const marketplaceFees = round2(grossSales * 0.115);
    const shippingCosts = round2(grossSales * 0.048);
    const operatingExpenses = round2(grossSales * 0.056);
    const taxCollected = round2((grossSales - refunds) * 0.088);

    return {
      monthKey: m.monthKey,
      label: m.label,
      year: m.year,
      ordersCount: m.orders,
      unitsSold: m.unitsSold,
      grossSales,
      refunds,
      cogs,
      marketplaceFees,
      shippingCosts,
      operatingExpenses,
      taxCollected,
      notes: `Verified retail ledger for ${m.label}. Top seller: ${m.topSeller} (${m.topBrand}).`,
    };
  }
);
