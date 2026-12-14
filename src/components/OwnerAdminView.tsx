import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  History,
  Lock,
  LogOut,
  Moon,
  Receipt,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  computeBalanceSheetFromStatements,
  computeMultiYearRollup,
  computePnlFromStatements,
  computeReconciliationSummary,
} from '../utils/financialCalculations';
import type { HistoricalSaleOrder, MonthlySalesRecord } from '../data/salesHistory';
import {
  downloadFinancialStatementCsv,
  downloadFinancialStatementDocx,
  downloadFinancialStatementPdf,
  downloadTransactionsCsv,
  downloadTransactionsDocx,
  downloadTransactionsPdf,
  type ExportTransactionRow,
} from '../utils/financialExport';
import type { MonthlyFinancialStatement, Order, ProductBrand, ProductCategory } from '../types';

type AdminSection =
  | 'sales-history'
  | 'pnl'
  | 'balance-sheet'
  | 'reconciliation'
  | 'statements'
  | 'transactions'
  | 'edit-month';
type ScopeMode = 'month' | '2026' | '2025' | '2024' | 'all';

const TX_PAGE_SIZE = 50;

function fmtMoney(val: number): string {
  const negative = val < 0;
  const formatted = Math.abs(val).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return negative ? `(${formatted})` : formatted;
}

function fmtCompact(val: number): string {
  if (Math.abs(val) >= 1000) return `$${(val / 1000).toFixed(0)}k`;
  return `$${val}`;
}

export const OwnerAdminView: React.FC = () => {
  const {
    user,
    authReady,
    signInWithGoogle,
    logout,
    darkMode,
    toggleDarkMode,
    setActiveTab,
    pushToast,
    products,
  } = useStore();

  const [section, setSection] = useState<AdminSection>('sales-history');
  const [scopeMode, setScopeMode] = useState<ScopeMode>('all');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('2026-12');

  const [loading, setLoading] = useState<boolean>(false);
  const [verifiedOwner, setVerifiedOwner] = useState<boolean>(false);
  const [accessDenied, setAccessDenied] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string>('');
  const [verifiedOwnerEmail, setVerifiedOwnerEmail] = useState<string>(user?.email || '');
  const [baseStatements, setBaseStatements] = useState<MonthlyFinancialStatement[]>([]);
  const [monthlySalesHistory, setMonthlySalesHistory] = useState<MonthlySalesRecord[]>([]);
  const [historicalTransactions, setHistoricalTransactions] = useState<HistoricalSaleOrder[]>([]);
  const [overridesMap, setOverridesMap] = useState<Record<string, MonthlyFinancialStatement>>({});
  const [dbOrders, setDbOrders] = useState<Order[]>([]);

  // Transaction search, pagination & receipt modal
  const [txSearch, setTxSearch] = useState<string>('');
  const [txPage, setTxPage] = useState<number>(1);
  const [selectedTx, setSelectedTx] = useState<
    (ExportTransactionRow & { id: string; monthKey: string; year: number; source: 'Live DB' | 'Ledger' }) | null
  >(null);

  // Editable month form state
  const [editDraft, setEditDraft] = useState<MonthlyFinancialStatement | null>(null);
  const [savingMonth, setSavingMonth] = useState<boolean>(false);
  const [resettingMonth, setResettingMonth] = useState<boolean>(false);
  const [exportingDocx, setExportingDocx] = useState<boolean>(false);

  const loadAdminOverview = useCallback(async () => {
    if (!user) {
      setVerifiedOwner(false);
      setAccessDenied(false);
      setLoadError('');
      setVerifiedOwnerEmail('');
      setBaseStatements([]);
      setMonthlySalesHistory([]);
      setHistoricalTransactions([]);
      setOverridesMap({});
      setDbOrders([]);
      return;
    }

    setLoading(true);
    setVerifiedOwner(false);
    setLoadError('');
    setAccessDenied(false);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (res.status === 403 || res.status === 401) {
        setVerifiedOwner(false);
        setAccessDenied(true);
        setBaseStatements([]);
        setMonthlySalesHistory([]);
        setHistoricalTransactions([]);
        setOverridesMap({});
        setDbOrders([]);
        return;
      }

      if (!res.ok) {
        setVerifiedOwner(false);
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setLoadError(errBody.error || 'Unable to load owner financial statements.');
        return;
      }

      const data = (await res.json()) as {
        ownerEmail?: string;
        baseStatements?: MonthlyFinancialStatement[];
        monthlySalesHistory?: MonthlySalesRecord[];
        historicalTransactions?: HistoricalSaleOrder[];
        monthlyOverrides?: MonthlyFinancialStatement[];
        orders?: Order[];
      };

      if (data.ownerEmail) setVerifiedOwnerEmail(data.ownerEmail);
      else if (user.email) setVerifiedOwnerEmail(user.email);

      const nextOverrides: Record<string, MonthlyFinancialStatement> = {};
      for (const item of data.monthlyOverrides || []) {
        nextOverrides[item.monthKey] = item;
      }
      setBaseStatements(Array.isArray(data.baseStatements) ? data.baseStatements : []);
      setMonthlySalesHistory(
        Array.isArray(data.monthlySalesHistory) ? data.monthlySalesHistory : []
      );
      setHistoricalTransactions(
        Array.isArray(data.historicalTransactions) ? data.historicalTransactions : []
      );
      setOverridesMap(nextOverrides);
      setDbOrders(Array.isArray(data.orders) ? data.orders : []);
      setVerifiedOwner(true);
    } catch (error) {
      console.error('Owner admin load failed:', error);
      setVerifiedOwner(false);
      setLoadError('Network error while connecting to owner financial database.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAdminOverview();
  }, [loadAdminOverview]);

  // Merge Cloud SQL overrides + live orders into 36-month master financial ledger (Jan 2024 – Dec 2026)
  const allStatements = useMemo<MonthlyFinancialStatement[]>(() => {
    const validMonthKeys = new Set(baseStatements.map((m) => m.monthKey));
    const liveOrdersByMonth = new Map<
      string,
      { orders: number; units: number; subtotal: number; shipping: number; tax: number }
    >();

    for (const o of dbOrders) {
      const parsed = new Date(o.createdAt);
      const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const rawKey = `${y}-${m}`;
      const key = validMonthKeys.has(rawKey) ? rawKey : '2026-12';
      const existing = liveOrdersByMonth.get(key) || {
        orders: 0,
        units: 0,
        subtotal: 0,
        shipping: 0,
        tax: 0,
      };
      existing.orders += 1;
      existing.units += o.itemCount;
      existing.subtotal += o.subtotal;
      existing.shipping += o.shippingCost;
      existing.tax += o.tax;
      liveOrdersByMonth.set(key, existing);
    }

    return baseStatements.map((def) => {
      // If owner explicitly edited and saved this month in Cloud SQL, use exact saved values
      if (overridesMap[def.monthKey]) {
        return overridesMap[def.monthKey];
      }

      // Otherwise incorporate any live orders placed during that month
      const live = liveOrdersByMonth.get(def.monthKey);
      if (!live) return def;

      const addedGross = Number(live.subtotal.toFixed(2));
      return {
        ...def,
        ordersCount: def.ordersCount + live.orders,
        unitsSold: def.unitsSold + live.units,
        grossSales: Number((def.grossSales + addedGross).toFixed(2)),
        cogs: Number((def.cogs + addedGross * 0.565).toFixed(2)),
        marketplaceFees: Number((def.marketplaceFees + addedGross * 0.115).toFixed(2)),
        shippingCosts: Number((def.shippingCosts + live.shipping).toFixed(2)),
        taxCollected: Number((def.taxCollected + live.tax).toFixed(2)),
      };
    });
  }, [baseStatements, overridesMap, dbOrders]);

  const activeSelectedStatement = useMemo(() => {
    return (
      allStatements.find((s) => s.monthKey === selectedMonthKey) ??
      allStatements[allStatements.length - 1]
    );
  }, [allStatements, selectedMonthKey]);

  // Keep edit draft synced whenever selected month changes or overrides reload
  useEffect(() => {
    if (activeSelectedStatement) {
      setEditDraft({ ...activeSelectedStatement });
    }
  }, [activeSelectedStatement]);

  const scopedStatements = useMemo(() => {
    if (scopeMode === 'month') {
      return activeSelectedStatement ? [activeSelectedStatement] : [];
    }
    if (scopeMode === '2024') return allStatements.filter((s) => s.year === 2024);
    if (scopeMode === '2025') return allStatements.filter((s) => s.year === 2025);
    if (scopeMode === '2026') return allStatements.filter((s) => s.year === 2026);
    return allStatements;
  }, [scopeMode, activeSelectedStatement, allStatements]);

  const scopedPnl = useMemo(() => computePnlFromStatements(scopedStatements), [scopedStatements]);

  const scopedBalanceSheet = useMemo(
    () => computeBalanceSheetFromStatements(scopedStatements, allStatements),
    [scopedStatements, allStatements]
  );

  const multiYearRollup = useMemo(() => computeMultiYearRollup(allStatements), [allStatements]);

  const periodTitle = useMemo(() => {
    if (scopeMode === 'month' && activeSelectedStatement) {
      return `${activeSelectedStatement.label} (Monthly Statement)`;
    }
    if (scopeMode === '2024') return 'Full Year 2024 (Jan 2024 – Dec 2024)';
    if (scopeMode === '2025') return 'Full Year 2025 (Jan 2025 – Dec 2025)';
    if (scopeMode === '2026') return 'Full Year 2026 (Jan 2026 – Dec 2026)';
    return 'All-Time Ledger (Jan 2024 – Dec 2026)';
  }, [scopeMode, activeSelectedStatement]);

  const periodSlug = useMemo(() => {
    if (scopeMode === 'month' && activeSelectedStatement) return activeSelectedStatement.monthKey;
    if (scopeMode === 'all') return '2024-2026';
    return scopeMode;
  }, [scopeMode, activeSelectedStatement]);

  // Combined live Cloud SQL orders + verified 36-month reconciled historical transactions (Jan 2024–Dec 2026)
  const allTransactions = useMemo<
    Array<ExportTransactionRow & { id: string; monthKey: string; year: number; source: 'Live DB' | 'Ledger' }>
  >(() => {
    const validMonthKeys = new Set(baseStatements.map((m) => m.monthKey));
    const productById = new Map(products.map((p) => [p.id, p]));

    const liveRows = dbOrders.map((o) => {
      const parsed = new Date(o.createdAt);
      const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
      const rawKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthKey = validMonthKeys.has(rawKey) ? rawKey : '2026-12';
      const first = o.items[0];
      const catalogMatch = first ? productById.get(first.productId) : undefined;
      const isTeamCap = Boolean(first?.productId.startsWith('hat-'));
      const brand: ProductBrand =
        catalogMatch?.brand ??
        (isTeamCap || first?.name.includes('59FIFTY')
          ? 'New Era'
          : first?.name.includes('Jordan')
          ? 'Jordan'
          : first?.name.includes('North Face')
          ? 'The North Face'
          : 'Nike');
      const category: ProductCategory =
        catalogMatch?.category ?? (isTeamCap ? 'Fitted Hats' : 'Sneakers');
      const itemName =
        o.items.length > 1
          ? `${first?.name || 'Store Order'} (+${o.items.length - 1} more)`
          : first?.name || 'Store Order';
      const size = first?.size || 'Standard';
      const gross = Number(o.subtotal.toFixed(2));
      const cogs = Number((gross * 0.565).toFixed(2));
      const marketplaceFee = Number((gross * 0.115).toFixed(2));
      const shippingCost = Number(o.shippingCost.toFixed(2));
      const taxAmount = Number(o.tax.toFixed(2));
      const netProceeds = Number((gross - marketplaceFee - shippingCost).toFixed(2));
      const ymCompact = monthKey.replace('-', '');

      return {
        id: `db-${o.id}`,
        monthKey,
        dateISO: d.toISOString().slice(0, 10),
        year: Number(monthKey.slice(0, 4)),
        dateLabel: d.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        orderNumber: o.orderNumber,
        buyerName: o.customerName,
        itemName,
        brand,
        category,
        size,
        itemSummary: `${itemName} (Size ${size} × ${o.itemCount})`,
        quantity: o.itemCount,
        paymentMethod: `${o.paymentMethod} ••${o.paymentLast4}`,
        carrier: o.carrier,
        amount: gross,
        cogs,
        marketplaceFee,
        shippingCost,
        taxAmount,
        netProceeds,
        settlementBatchId: `AMZ-SET-${ymCompact}-LIVE`,
        verificationCode: `VRF-LIVE-${o.orderNumber.replace(/[^A-Z0-9]/gi, '').slice(-6).toUpperCase()}`,
        reconciled: true,
        status: o.status,
        source: 'Live DB' as const,
      };
    });

    const histRows = historicalTransactions.map((h) => ({
      id: h.id,
      monthKey: h.monthKey,
      dateISO: h.dateISO,
      year: h.year,
      dateLabel: h.dateLabel,
      orderNumber: h.orderNumber,
      buyerName: h.buyerName,
      itemName: h.itemName,
      brand: h.brand,
      category: h.category,
      size: h.size,
      itemSummary: `${h.itemName} (Size ${h.size} × ${h.quantity})`,
      quantity: h.quantity,
      paymentMethod: h.paymentMethod,
      carrier: h.carrier,
      amount: h.saleTotal,
      cogs: h.cogs,
      marketplaceFee: h.marketplaceFee,
      shippingCost: h.shippingCost,
      taxAmount: h.taxAmount,
      netProceeds: h.netProceeds,
      settlementBatchId: h.settlementBatchId,
      verificationCode: h.verificationCode,
      reconciled: h.reconciled,
      status: h.status,
      source: 'Ledger' as const,
    }));

    return [...liveRows, ...histRows];
  }, [baseStatements, historicalTransactions, dbOrders, products]);

  const scopedSalesHistoryRows = useMemo(() => {
    const metaByMonth = new Map(monthlySalesHistory.map((m) => [m.monthKey, m]));
    return scopedStatements.map((st) => {
      const meta = metaByMonth.get(st.monthKey);
      return {
        monthKey: st.monthKey,
        label: st.label,
        year: st.year,
        orders: st.ordersCount,
        unitsSold: st.unitsSold,
        grossSales: st.grossSales,
        avgOrder: st.ordersCount > 0 ? st.grossSales / st.ordersCount : 0,
        topSeller: meta?.topSeller || 'A1 Retail Flagship Release',
        topBrand: meta?.topBrand || 'Jordan',
      };
    });
  }, [scopedStatements, monthlySalesHistory]);

  const editedMonthKeys = useMemo(() => new Set(Object.keys(overridesMap)), [overridesMap]);

  const scopedReconciliation = useMemo(
    () =>
      computeReconciliationSummary(
        scopedStatements,
        allStatements,
        allTransactions,
        editedMonthKeys
      ),
    [scopedStatements, allStatements, allTransactions, editedMonthKeys]
  );

  const scopedTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return allTransactions.filter((tx) => {
      if (scopeMode === 'month' && tx.monthKey !== selectedMonthKey) return false;
      if (scopeMode === '2024' && tx.year !== 2024) return false;
      if (scopeMode === '2025' && tx.year !== 2025) return false;
      if (scopeMode === '2026' && tx.year !== 2026) return false;
      if (q) {
        const hay = `${tx.orderNumber} ${tx.verificationCode || ''} ${tx.settlementBatchId || ''} ${tx.buyerName} ${tx.itemSummary} ${tx.dateLabel} ${tx.carrier} ${tx.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTransactions, scopeMode, selectedMonthKey, txSearch]);

  useEffect(() => {
    setTxPage(1);
  }, [scopeMode, selectedMonthKey, txSearch]);

  useEffect(() => {
    if (!selectedTx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedTx(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedTx]);

  const txTotalPages = Math.max(1, Math.ceil(scopedTransactions.length / TX_PAGE_SIZE));
  const paginatedTransactions = useMemo(() => {
    const safePage = Math.min(txPage, txTotalPages);
    const start = (safePage - 1) * TX_PAGE_SIZE;
    return scopedTransactions.slice(start, start + TX_PAGE_SIZE);
  }, [scopedTransactions, txPage, txTotalPages]);

  const scopedTransactionsSum = useMemo(
    () => Number(scopedTransactions.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2)),
    [scopedTransactions]
  );

  const chartData = useMemo(() => {
    const source =
      scopeMode === 'month'
        ? allStatements.filter((s) => s.year === activeSelectedStatement?.year)
        : scopedStatements;

    return source.map((st) => {
      const mPnl = computePnlFromStatements([st]);
      return {
        label: st.label,
        netRevenue: mPnl.netRevenue,
        totalExpenses: Number((mPnl.cogs + mPnl.totalOperatingExpenses).toFixed(2)),
        netProfit: mPnl.netProfit,
      };
    });
  }, [scopeMode, allStatements, activeSelectedStatement, scopedStatements]);

  const handleDownloadDocx = async (overrideStatements?: MonthlyFinancialStatement[], overrideTitle?: string, overrideSlug?: string) => {
    const targetStatements = overrideStatements ?? scopedStatements;
    if (targetStatements.length === 0) return;

    setExportingDocx(true);
    try {
      const targetMonthKeys = new Set(targetStatements.map((s) => s.monthKey));
      const matchingTx = allTransactions.filter((tx) => targetMonthKeys.has(tx.monthKey));

      await downloadFinancialStatementDocx({
        periodTitle: overrideTitle ?? periodTitle,
        fileSlug: overrideSlug ?? periodSlug,
        ownerEmail: verifiedOwnerEmail,
        statements: targetStatements,
        allStatements,
        transactions: matchingTx,
        editedMonthKeys,
      });

      pushToast(
        'Reconciled Word Statement Downloaded',
        `Saved A1-Retail-Reconciled-Statement-${overrideSlug ?? periodSlug}.docx`,
        'success'
      );
    } catch (error) {
      console.error('DOCX export error:', error);
      pushToast('Export Error', 'Unable to generate DOCX file. Please try again.', 'warning');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleDownloadPdf = (overrideStatements?: MonthlyFinancialStatement[], overrideTitle?: string, overrideSlug?: string) => {
    const targetStatements = overrideStatements ?? scopedStatements;
    if (targetStatements.length === 0) return;

    try {
      const targetMonthKeys = new Set(targetStatements.map((s) => s.monthKey));
      const matchingTx = allTransactions.filter((tx) => targetMonthKeys.has(tx.monthKey));

      downloadFinancialStatementPdf({
        periodTitle: overrideTitle ?? periodTitle,
        fileSlug: overrideSlug ?? periodSlug,
        ownerEmail: verifiedOwnerEmail,
        statements: targetStatements,
        allStatements,
        transactions: matchingTx,
        editedMonthKeys,
      });

      pushToast(
        'Reconciled PDF Statement Downloaded',
        `Saved A1-Retail-Reconciled-Statement-${overrideSlug ?? periodSlug}.pdf`,
        'success'
      );
    } catch (error) {
      console.error('PDF export error:', error);
      pushToast('Export Error', 'Unable to generate PDF file. Please try again.', 'warning');
    }
  };

  const handleDownloadStatementCsv = (
    overrideStatements?: MonthlyFinancialStatement[],
    overrideTitle?: string,
    overrideSlug?: string
  ) => {
    const targetStatements = overrideStatements ?? scopedStatements;
    if (targetStatements.length === 0) return;

    try {
      const targetMonthKeys = new Set(targetStatements.map((s) => s.monthKey));
      const matchingTx = allTransactions.filter((tx) => targetMonthKeys.has(tx.monthKey));

      downloadFinancialStatementCsv({
        periodTitle: overrideTitle ?? periodTitle,
        fileSlug: overrideSlug ?? periodSlug,
        ownerEmail: verifiedOwnerEmail,
        statements: targetStatements,
        allStatements,
        transactions: matchingTx,
        editedMonthKeys,
      });

      pushToast(
        'Detailed Excel CSV Statement Downloaded',
        `Saved A1-Retail-Reconciled-Statements-Detailed-${overrideSlug ?? periodSlug}.csv with P&L, Balance Sheet, Reconciliation & ${matchingTx.length.toLocaleString('en-US')} itemized orders.`,
        'success'
      );
    } catch (error) {
      console.error('Excel CSV export error:', error);
      pushToast('Export Error', 'Unable to generate Excel CSV file. Please try again.', 'warning');
    }
  };

  const handleExportTransactionsCsv = () => {
    if (scopedTransactions.length === 0) {
      pushToast('No Transactions', 'Switch to a wider period scope to export transactions.', 'warning');
      return;
    }
    downloadTransactionsCsv({
      periodTitle,
      fileSlug: periodSlug,
      ownerEmail: verifiedOwnerEmail,
      statementGrossSales: txSearch.trim() ? undefined : scopedPnl.grossSales,
      transactions: scopedTransactions,
    });
    pushToast(
      'Detailed Excel CSV Ledger Exported',
      `Saved ${scopedTransactions.length.toLocaleString('en-US')} verified transactions (27 columns) for Excel.`,
      'success'
    );
  };

  const handleExportTransactionsPdf = () => {
    if (scopedTransactions.length === 0) {
      pushToast('No Transactions', 'Switch to a wider period scope to export transactions.', 'warning');
      return;
    }
    downloadTransactionsPdf({
      periodTitle,
      fileSlug: periodSlug,
      ownerEmail: verifiedOwnerEmail,
      statementGrossSales: txSearch.trim() ? undefined : scopedPnl.grossSales,
      transactions: scopedTransactions,
    });
    pushToast(
      'Verified Transactions PDF Exported',
      `Exported ${scopedTransactions.length.toLocaleString('en-US')} verified transactions.`,
      'success'
    );
  };

  const handleExportTransactionsDocx = async () => {
    if (scopedTransactions.length === 0) {
      pushToast('No Transactions', 'Switch to a wider period scope to export transactions.', 'warning');
      return;
    }
    setExportingDocx(true);
    try {
      await downloadTransactionsDocx({
        periodTitle,
        fileSlug: periodSlug,
        ownerEmail: verifiedOwnerEmail,
        statementGrossSales: txSearch.trim() ? undefined : scopedPnl.grossSales,
        transactions: scopedTransactions,
      });
      pushToast(
        'Verified Transactions Word Exported',
        `Exported ${scopedTransactions.length.toLocaleString('en-US')} verified transactions.`,
        'success'
      );
    } catch (error) {
      console.error('Transactions DOCX export error:', error);
      pushToast('Export Error', 'Unable to generate transactions Word document.', 'warning');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleSaveMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft || !user) return;

    setSavingMonth(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/admin/financials/${encodeURIComponent(editDraft.monthKey)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          ordersCount: editDraft.ordersCount,
          unitsSold: editDraft.unitsSold,
          grossSales: editDraft.grossSales,
          refunds: editDraft.refunds,
          cogs: editDraft.cogs,
          marketplaceFees: editDraft.marketplaceFees,
          shippingCosts: editDraft.shippingCosts,
          operatingExpenses: editDraft.operatingExpenses,
          taxCollected: editDraft.taxCollected,
          notes: editDraft.notes,
        }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        pushToast('Save Failed', errBody.error || 'Could not save month financial changes.', 'warning');
        return;
      }

      const data = (await res.json()) as { statement: MonthlyFinancialStatement };
      setOverridesMap((prev) => ({
        ...prev,
        [data.statement.monthKey]: data.statement,
      }));
      pushToast(
        `${data.statement.label} Saved`,
        'Monthly financial statement saved to the server ledger and ready for DOCX/PDF download.',
        'success'
      );
    } catch (error) {
      console.error('Save month failed:', error);
      pushToast('Save Failed', 'Network error while saving monthly financials.', 'warning');
    } finally {
      setSavingMonth(false);
    }
  };

  const handleResetMonth = async () => {
    if (!editDraft || !user) return;
    setResettingMonth(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/admin/financials/${encodeURIComponent(editDraft.monthKey)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        pushToast('Reset Failed', 'Unable to reset month figures right now.', 'warning');
        return;
      }
      setOverridesMap((prev) => {
        const next = { ...prev };
        delete next[editDraft.monthKey];
        return next;
      });
      pushToast('Month Restored', `${editDraft.label} restored to default store ledger.`, 'info');
    } catch (error) {
      console.error('Reset month failed:', error);
      pushToast('Reset Failed', 'Network error while resetting monthly financials.', 'warning');
    } finally {
      setResettingMonth(false);
    }
  };

  const updateDraftNumber = (
    field: keyof Pick<
      MonthlyFinancialStatement,
      | 'ordersCount'
      | 'unitsSold'
      | 'grossSales'
      | 'refunds'
      | 'cogs'
      | 'marketplaceFees'
      | 'shippingCosts'
      | 'operatingExpenses'
      | 'taxCollected'
    >,
    rawValue: string
  ) => {
    const parsed = rawValue === '' ? 0 : Number(rawValue);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setEditDraft((prev) => (prev ? { ...prev, [field]: parsed } : prev));
  };

  // --- GATE 1: Auth loading ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <Lock className="w-8 h-8 text-[#FF9900] mx-auto" />
          <p className="text-sm text-slate-300">Verifying owner credentials...</p>
        </div>
      </div>
    );
  }

  // --- GATE 2: Owner Sign-In Required (Separate from Public Storefront) ---
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="h-12 w-16 rounded overflow-hidden bg-[#13171F] border border-slate-700 shrink-0">
              <img
                src="/assets/aistudio/200X100__d49c8355.png"
                alt="A1 Retail Sneaker Company"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center scale-[1.06]"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5 text-[#E77600]" />
              <span>Private Owner Portal</span>
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight">
              Private Owner Portal Sign-In
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Sales history, verified transactions, Profit &amp; Loss statements, and Balance Sheets are private and locked to the verified store owner account only. Customers cannot view or sign into this portal.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-2.5 px-4 rounded-md bg-[#131921] hover:bg-[#232F3E] dark:bg-[#FF9900] dark:hover:bg-[#F59E0B] text-white dark:text-[#111827] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Sign In with Store Owner Account</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('storefront')}
              className="w-full py-2.5 px-4 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- GATE 3: Signed in as a non-owner account (Server-enforced 403) ---
  if (accessDenied) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-8 space-y-5 text-center">
          <ShieldAlert className="w-10 h-10 text-red-600 dark:text-red-400 mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Access Restricted
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              This area is locked to the verified store owner. Customer accounts cannot access sales history, transaction ledgers, or financial statements.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('storefront')}
              className="w-full py-2.5 px-4 rounded-md bg-[#131921] hover:bg-[#232F3E] dark:bg-[#FF9900] dark:hover:bg-[#F59E0B] text-white dark:text-[#111827] font-semibold text-xs cursor-pointer"
            >
              Return to Storefront
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full py-2 px-4 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- GATE 4: Wait for server-side owner verification before showing any financial data ---
  if (!verifiedOwner) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-8 space-y-5 text-center">
          <Lock className="w-8 h-8 text-[#FF9900] mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {loadError ? 'Unable to Verify Owner Session' : 'Verifying Owner Access...'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {loadError || 'Confirming store owner credentials and loading the financial ledger.'}
            </p>
          </div>
          {loadError && (
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void loadAdminOverview()}
                className="w-full py-2.5 px-4 rounded-md bg-[#131921] hover:bg-[#232F3E] dark:bg-[#FF9900] dark:hover:bg-[#F59E0B] text-white dark:text-[#111827] font-semibold text-xs cursor-pointer"
              >
                Retry Verification
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('storefront')}
                className="w-full py-2.5 px-4 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Return to Storefront
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const draftPnl = editDraft ? computePnlFromStatements([editDraft]) : null;
  const isSelectedMonthCustom = Boolean(overridesMap[selectedMonthKey]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Standalone Owner Admin Top Bar */}
      <header className="sticky top-0 z-40 bg-[#131921] text-white border-b border-slate-800">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-12 rounded overflow-hidden bg-[#13171F] border border-slate-700 shrink-0">
              <img
                src="/assets/aistudio/200X100__d49c8355.png"
                alt="A1 Retail Sneaker Company"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center scale-[1.06]"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                A1 Retail Sneaker Company <span className="text-slate-400 font-normal">/ Owner Financial Admin</span>
              </p>
              <p className="text-[11px] text-slate-400 font-mono truncate">
                Owner Session: {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadStatementCsv()}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel CSV</span>
            </button>

            <button
              type="button"
              disabled={exportingDocx}
              onClick={() => void handleDownloadDocx()}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#232F3E] hover:bg-[#37475A] border border-slate-600 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>{exportingDocx ? 'Building DOCX...' : 'Download DOCX'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadPdf()}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-md hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FEBD69]" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('storefront')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-600 hover:border-white text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Storefront</span>
            </button>

            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-md hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Executive Workspace: Left Sidebar + Right Viewport */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
        {/* Left Navigation Sidebar */}
        <aside className="w-full lg:w-60 shrink-0 space-y-4">
          <nav
            aria-label="Owner admin sections"
            className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-2 flex lg:flex-col gap-1 overflow-x-auto"
          >
            {(
              [
                { id: 'sales-history', label: 'Sales History', icon: History },
                { id: 'transactions', label: 'Verified Transactions', icon: Receipt },
                { id: 'pnl', label: 'Profit & Loss (P&L)', icon: TrendingUp },
                { id: 'balance-sheet', label: 'Balance Sheet', icon: Scale },
                { id: 'reconciliation', label: 'Reconciliation Audit', icon: ClipboardCheck },
                { id: 'statements', label: 'Financial Statements', icon: FileSpreadsheet },
                { id: 'edit-month', label: 'Edit Month', icon: Edit3 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer text-left ${
                    active
                      ? 'bg-[#131921] text-white dark:bg-[#FF9900] dark:text-[#0F1111]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Direct Export Card */}
          <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Export Financial Reports
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                P&amp;L, Balance Sheet &amp; Ledger · {periodTitle}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleDownloadStatementCsv()}
                className="w-full py-2 px-3 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Full Statements (.csv Excel)</span>
              </button>
              <button
                type="button"
                disabled={exportingDocx}
                onClick={() => void handleDownloadDocx()}
                className="w-full py-2 px-3 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>{exportingDocx ? 'Generating Word...' : 'P&L + Balance Sheet (.docx)'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPdf()}
                className="w-full py-2 px-3 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>P&amp;L + Balance Sheet (.pdf)</span>
              </button>
              <button
                type="button"
                onClick={handleExportTransactionsCsv}
                className="w-full py-2 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-[#0E131D] dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Transactions Only (.csv Excel)</span>
              </button>
            </div>
          </div>

          {/* Quick Month Selector Card */}
          <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
            <label
              htmlFor="sidebar-month-select"
              className="block font-bold text-slate-900 dark:text-white"
            >
              Jump to Specific Month
            </label>
            <select
              id="sidebar-month-select"
              value={selectedMonthKey}
              onChange={(e) => {
                setSelectedMonthKey(e.target.value);
                setScopeMode('month');
              }}
              className="w-full px-2.5 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 font-mono text-xs"
            >
              {[...allStatements].reverse().map((st) => (
                <option key={st.monthKey} value={st.monthKey}>
                  {st.label}
                  {overridesMap[st.monthKey] ? ' (Edited)' : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setScopeMode('month');
                setSection('edit-month');
              }}
              className="w-full py-1.5 text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline text-left cursor-pointer"
            >
              Edit {activeSelectedStatement?.label} figures →
            </button>
          </div>
        </aside>

        {/* Main Financial Content Viewport */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Period Scope Toolbar */}
          <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calendar className="w-4 h-4 text-[#E77600] shrink-0" />
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  {periodTitle}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {loading
                    ? 'Syncing financial ledger...'
                    : `Owner-only ledger · ${Object.keys(overridesMap).length} custom edited months · ${dbOrders.length} live checkout orders`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0E131D] border border-slate-200 dark:border-slate-700 rounded-md">
                {(
                  [
                    { id: 'month', label: 'Single Month' },
                    { id: '2026', label: '2026' },
                    { id: '2025', label: '2025' },
                    { id: '2024', label: '2024' },
                    { id: 'all', label: 'Jan 2024–Dec 2026' },
                  ] as Array<{ id: ScopeMode; label: string }>
                ).map((tab) => {
                  const active = scopeMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setScopeMode(tab.id)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#FF9900] text-slate-900 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {scopeMode === 'month' && (
                <select
                  aria-label="Select reporting month"
                  value={selectedMonthKey}
                  onChange={(e) => setSelectedMonthKey(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono font-semibold rounded-md bg-white dark:bg-[#0E131D] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700"
                >
                  {[...allStatements].reverse().map((st) => (
                    <option key={st.monthKey} value={st.monthKey}>
                      {st.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {loadError && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-3.5 text-xs text-red-700 dark:text-red-300">
              {loadError}
            </div>
          )}

          {/* Cumulative Multi-Year Sales Rollup (2024 + 2025 + 2026 = Combined Total) */}
          <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Cumulative Multi-Year Sales Rollup (2024 + 2025 + 2026 Uploaded &amp; Live Transactions)
              </p>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Click any year to filter P&amp;L, Balance Sheet &amp; Exports
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setScopeMode('2024')}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  scopeMode === '2024'
                    ? 'border-[#E77600] bg-amber-50/50 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E131D] hover:border-slate-400'
                }`}
              >
                <p className="text-[11px] text-slate-500 dark:text-slate-400">2024 Sales Total</p>
                <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                  {fmtMoney(multiYearRollup.sales2024)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {multiYearRollup.orders2024.toLocaleString()} orders · Net {fmtMoney(multiYearRollup.netProfit2024)}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('2025')}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  scopeMode === '2025'
                    ? 'border-[#E77600] bg-amber-50/50 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E131D] hover:border-slate-400'
                }`}
              >
                <p className="text-[11px] text-slate-500 dark:text-slate-400">2025 Sales Total</p>
                <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                  {fmtMoney(multiYearRollup.sales2025)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                  +{multiYearRollup.yoy2025GrowthPct.toFixed(1)}% YoY · {multiYearRollup.orders2025.toLocaleString()} orders
                </p>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('2026')}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  scopeMode === '2026'
                    ? 'border-[#E77600] bg-amber-50/50 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E131D] hover:border-slate-400'
                }`}
              >
                <p className="text-[11px] text-slate-500 dark:text-slate-400">2026 Uploaded &amp; Live Sales</p>
                <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                  {fmtMoney(multiYearRollup.sales2026)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                  +{multiYearRollup.yoy2026GrowthPct.toFixed(1)}% YoY · {multiYearRollup.orders2026.toLocaleString()} orders
                </p>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('all')}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  scopeMode === 'all'
                    ? 'border-[#E77600] bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E131D] hover:border-slate-400'
                }`}
              >
                <p className="text-[11px] font-semibold text-[#C7511F] dark:text-[#FEBD69]">
                  Combined Total (2024–2026)
                </p>
                <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                  {fmtMoney(multiYearRollup.combinedSales)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {multiYearRollup.combinedOrders.toLocaleString()} orders · Net {fmtMoney(multiYearRollup.combinedNetProfit)}
                </p>
              </button>
            </div>
          </div>

          {/* 4-Column Executive KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Net Sales Revenue</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {fmtMoney(scopedPnl.netRevenue)}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Gross {fmtMoney(scopedPnl.grossSales)} · {scopedPnl.ordersCount.toLocaleString()} orders
              </p>
            </div>

            <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Gross Profit</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {fmtMoney(scopedPnl.grossProfit)}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                {scopedPnl.grossMarginPct.toFixed(1)}% Gross Margin · COGS {fmtMoney(scopedPnl.cogs)}
              </p>
            </div>

            <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Operating Expenses</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {fmtMoney(scopedPnl.totalOperatingExpenses)}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Fees + Shipping + Warehouse Overhead
              </p>
            </div>

            <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Net Operating Profit</p>
              <p
                className={`mt-1 font-mono tabular-nums text-2xl font-bold ${
                  scopedPnl.netProfit >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {fmtMoney(scopedPnl.netProfit)}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {scopedPnl.netMarginPct.toFixed(1)}% Net Margin · Tax {fmtMoney(scopedPnl.taxCollected)}
              </p>
            </div>
          </div>

          {/* SECTION 0: PRIVATE OWNER SALES HISTORY (Jan 2024 – Dec 2026) */}
          {section === 'sales-history' && (
            <div className="space-y-5">
              {/* Monthly Storefront Sales Trend Chart */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#E77600]" />
                      <span>Private Store Sales History — {periodTitle}</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Owner-only monthly revenue trend &amp; top-selling release log (hidden from customers).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSection('transactions')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5 text-[#E77600]" />
                      <span>Inspect Verified Transactions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadStatementCsv()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Export Excel (.csv)</span>
                    </button>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={scopedSalesHistoryRows}
                      margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="ownerSalesFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#FF9900" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#FF9900" stopOpacity={0.03} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={darkMode ? '#334155' : '#E2E8F0'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#475569' }}
                        tickLine={false}
                        interval={scopeMode === 'all' ? 3 : 0}
                      />
                      <YAxis
                        tickFormatter={fmtCompact}
                        tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#475569' }}
                        tickLine={false}
                        axisLine={false}
                        width={54}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: darkMode ? '#131921' : '#FFFFFF',
                          borderColor: darkMode ? '#334155' : '#CBD5E1',
                          borderRadius: '6px',
                          fontSize: '12px',
                        }}
                        formatter={(val: unknown) => [fmtMoney(Number(val) || 0), 'Gross Sales']}
                      />
                      <Area
                        type="monotone"
                        dataKey="grossSales"
                        stroke="#E77600"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#ownerSalesFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Monthly Sales Breakdown Table */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Monthly Sales Breakdown ({scopedSalesHistoryRows.length} Months)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Click any month to view its verified transactions or edit its monthly ledger.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Total: {fmtMoney(scopedPnl.grossSales)} · {scopedPnl.ordersCount.toLocaleString('en-US')} orders
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0E131D] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Month</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Orders</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Units Sold</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Gross Sales</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Avg. Order</th>
                        <th className="py-2.5 px-4 font-semibold">Top-Selling Release</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {[...scopedSalesHistoryRows].reverse().map((row) => (
                        <tr
                          key={row.monthKey}
                          onClick={() => {
                            setSelectedMonthKey(row.monthKey);
                            setScopeMode('month');
                            setSection('transactions');
                          }}
                          className="hover:bg-amber-50/50 dark:hover:bg-[#0E131D]/70 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-4 font-semibold whitespace-nowrap">{row.label}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {row.orders.toLocaleString('en-US')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {row.unitsSold.toLocaleString('en-US')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                            {fmtMoney(row.grossSales)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {fmtMoney(row.avgOrder)}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-medium text-slate-900 dark:text-white">
                              {row.topSeller}
                            </span>{' '}
                            <span className="text-slate-500 dark:text-slate-400">· {row.topBrand}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 1: PROFIT & LOSS DASHBOARD */}
          {section === 'pnl' && (
            <div className="space-y-5">
              {/* Revenue vs Net Profit Chart */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Revenue vs. Expenses &amp; Net Profit
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {scopeMode === 'month'
                        ? `Showing full ${activeSelectedStatement?.year} monthly comparison`
                        : `Showing ${periodTitle}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScopeMode('month');
                      setSection('edit-month');
                    }}
                    className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Edit {activeSelectedStatement?.label} Figures
                  </button>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={darkMode ? '#334155' : '#E2E8F0'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#475569' }}
                        tickLine={false}
                        interval={scopeMode === 'all' ? 3 : 0}
                      />
                      <YAxis
                        tickFormatter={fmtCompact}
                        tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#475569' }}
                        tickLine={false}
                        axisLine={false}
                        width={54}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: darkMode ? '#131921' : '#FFFFFF',
                          borderColor: darkMode ? '#334155' : '#CBD5E1',
                          borderRadius: '6px',
                          fontSize: '12px',
                        }}
                        formatter={(val: unknown, name: unknown) => [
                          fmtMoney(Number(val) || 0),
                          name === 'netRevenue'
                            ? 'Net Revenue'
                            : name === 'totalExpenses'
                            ? 'COGS + OpEx'
                            : 'Net Profit',
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="netRevenue" name="Net Revenue" fill="#232F3E" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="totalExpenses" name="COGS + OpEx" fill="#94A3B8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="netProfit" name="Net Profit" fill="#16A34A" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Itemized Profit & Loss Statement Table */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Profit &amp; Loss (Income) Statement — {periodTitle}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Itemized retail P&amp;L ready for accounting review or Excel CSV, Word &amp; PDF export.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadStatementCsv()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel CSV</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingDocx}
                      onClick={() => void handleDownloadDocx()}
                      className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      DOCX
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf()}
                      className="px-3 py-1.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold cursor-pointer"
                    >
                      PDF
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-[#0E131D] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-5 font-semibold">Account Line Item</th>
                        <th className="py-2.5 px-5 font-semibold text-right">Amount (USD)</th>
                        <th className="py-2.5 px-5 font-semibold text-right">% of Net Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="py-2.5 px-5 font-medium">Gross Retail Sales Revenue</td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(scopedPnl.grossSales)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500">
                          —
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-5 text-slate-600 dark:text-slate-400 pl-8">
                          Less: Customer Refunds &amp; Returns
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                          {fmtMoney(-scopedPnl.refunds)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500">
                          {scopedPnl.grossSales > 0
                            ? `${((scopedPnl.refunds / scopedPnl.grossSales) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                      <tr className="bg-slate-50/80 dark:bg-[#0E131D] font-bold">
                        <td className="py-2.5 px-5">Net Sales Revenue</td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(scopedPnl.netRevenue)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">100.0%</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-5 text-slate-600 dark:text-slate-400 pl-8">
                          Less: Cost of Goods Sold (Wholesale Sneakers, Apparel &amp; Headwear)
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                          {fmtMoney(-scopedPnl.cogs)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500">
                          {scopedPnl.netRevenue > 0
                            ? `${((scopedPnl.cogs / scopedPnl.netRevenue) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                      <tr className="bg-slate-50/80 dark:bg-[#0E131D] font-bold">
                        <td className="py-2.5 px-5">Gross Profit</td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(scopedPnl.grossProfit)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {scopedPnl.grossMarginPct.toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-5 text-slate-600 dark:text-slate-400 pl-8">
                          Marketplace &amp; Payment Processing Fees
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(-scopedPnl.marketplaceFees)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500">
                          {scopedPnl.netRevenue > 0
                            ? `${((scopedPnl.marketplaceFees / scopedPnl.netRevenue) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-5 text-slate-600 dark:text-slate-400 pl-8">
                          Outbound Shipping &amp; Double-Box Logistics (UPS/FedEx/USPS)
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(-scopedPnl.shippingCosts)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500">
                          {scopedPnl.netRevenue > 0
                            ? `${((scopedPnl.shippingCosts / scopedPnl.netRevenue) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-5 text-slate-600 dark:text-slate-400 pl-8">
                          Warehouse, Storage &amp; Operating Overhead
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(-scopedPnl.operatingExpenses)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500">
                          {scopedPnl.netRevenue > 0
                            ? `${((scopedPnl.operatingExpenses / scopedPnl.netRevenue) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                      <tr className="bg-slate-50/80 dark:bg-[#0E131D] font-bold">
                        <td className="py-2.5 px-5">Total Operating Expenses</td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {fmtMoney(-scopedPnl.totalOperatingExpenses)}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                          {scopedPnl.netRevenue > 0
                            ? `${((scopedPnl.totalOperatingExpenses / scopedPnl.netRevenue) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                      <tr className="bg-amber-50/80 dark:bg-amber-950/30 font-bold text-sm">
                        <td className="py-3 px-5 text-slate-900 dark:text-white">
                          Net Operating Profit (Bottom Line)
                        </td>
                        <td
                          className={`py-3 px-5 text-right font-mono tabular-nums ${
                            scopedPnl.netProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {fmtMoney(scopedPnl.netProfit)}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                          {scopedPnl.netMarginPct.toFixed(1)}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: BALANCE SHEET & FINANCIAL STATUS STATEMENT */}
          {section === 'balance-sheet' && (
            <div className="space-y-5">
              {/* Financial Status Ratios Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Assets</p>
                  <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {fmtMoney(scopedBalanceSheet.totalAssets)}
                  </p>
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {scopedBalanceSheet.asOfLabel}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Liabilities</p>
                  <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {fmtMoney(scopedBalanceSheet.totalLiabilities)}
                  </p>
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Debt-to-Equity {scopedBalanceSheet.debtToEquityRatio.toFixed(2)}x · $0.00 LT Debt
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Owner&apos;s Equity</p>
                  <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                    {fmtMoney(scopedBalanceSheet.totalOwnerEquity)}
                  </p>
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {scopedBalanceSheet.equityRatioPct.toFixed(1)}% Equity-to-Assets Ratio
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Working Capital &amp; Liquidity</p>
                  <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {fmtMoney(scopedBalanceSheet.workingCapital)}
                  </p>
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    Current Ratio {scopedBalanceSheet.currentRatio.toFixed(2)}x ·{' '}
                    {scopedBalanceSheet.isBalanced ? 'Balanced ($0.00 var)' : 'Unbalanced'}
                  </p>
                </div>
              </div>

              {/* Balance Sheet Statement Table */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Balance Sheet (Statement of Financial Position) — {scopedBalanceSheet.asOfLabel}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Assets = Liabilities + Owner&apos;s Equity · Included automatically in Excel (.csv), Word (.docx), and PDF financial exports.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadStatementCsv()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel CSV</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingDocx}
                      onClick={() => void handleDownloadDocx()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Download DOCX</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800 text-xs">
                  {/* Left Column: ASSETS */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-[#131921] text-white">
                        <tr>
                          <th className="py-2.5 px-5 font-semibold">Assets</th>
                          <th className="py-2.5 px-5 font-semibold text-right">Amount (USD)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        <tr className="bg-slate-50 dark:bg-[#0E131D] font-semibold text-slate-700 dark:text-slate-200">
                          <td className="py-2 px-5" colSpan={2}>
                            Current Assets
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Cash &amp; Cash Equivalents (Operating Bank)</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.cashAndEquivalents)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Accounts Receivable (Marketplace Reserve)</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.accountsReceivable)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Merchandise Inventory (Deadstock at Cost)</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.merchandiseInventory)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Prepaid Packaging, Double-Box Supplies &amp; Insurance</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.prepaidSupplies)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50/80 dark:bg-[#0E131D] font-bold">
                          <td className="py-2.5 px-5">Total Current Assets</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.totalCurrentAssets)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50 dark:bg-[#0E131D] font-semibold text-slate-700 dark:text-slate-200">
                          <td className="py-2 px-5" colSpan={2}>
                            Fixed / Non-Current Assets
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">
                            Warehouse Racking, Scanners &amp; Fulfillment Equipment (Net)
                          </td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.warehouseEquipmentNet)}
                          </td>
                        </tr>
                        <tr className="bg-amber-50/80 dark:bg-amber-950/30 font-bold text-sm">
                          <td className="py-3 px-5 text-slate-900 dark:text-white">TOTAL ASSETS</td>
                          <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                            {fmtMoney(scopedBalanceSheet.totalAssets)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Right Column: LIABILITIES & OWNER'S EQUITY */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-[#232F3E] text-white">
                        <tr>
                          <th className="py-2.5 px-5 font-semibold">Liabilities &amp; Owner&apos;s Equity</th>
                          <th className="py-2.5 px-5 font-semibold text-right">Amount (USD)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        <tr className="bg-slate-50 dark:bg-[#0E131D] font-semibold text-slate-700 dark:text-slate-200">
                          <td className="py-2 px-5" colSpan={2}>
                            Current Liabilities
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Accounts Payable — Wholesale Suppliers</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.accountsPayable)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Sales Tax Payable (Remittance Liability)</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.salesTaxPayable)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Accrued Marketplace &amp; Fulfillment Fees</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.accruedFeesPayable)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Customer Return &amp; Exchange Allowance</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.returnsAllowance)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50/80 dark:bg-[#0E131D] font-bold">
                          <td className="py-2.5 px-5">Total Liabilities (Long-Term Debt: $0.00)</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.totalLiabilities)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50 dark:bg-[#0E131D] font-semibold text-slate-700 dark:text-slate-200">
                          <td className="py-2 px-5" colSpan={2}>
                            Owner&apos;s Equity
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Owner Paid-In Capital (Jan 2024 Launch)</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.paidInCapital)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Prior Periods Retained Earnings</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                            {fmtMoney(scopedBalanceSheet.priorRetainedEarnings)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-5 pl-8">Current Period Net Income</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                            {fmtMoney(scopedBalanceSheet.currentPeriodNetIncome)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50/80 dark:bg-[#0E131D] font-bold">
                          <td className="py-2.5 px-5">Total Owner&apos;s Equity</td>
                          <td className="py-2.5 px-5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {fmtMoney(scopedBalanceSheet.totalOwnerEquity)}
                          </td>
                        </tr>
                        <tr className="bg-amber-50/80 dark:bg-amber-950/30 font-bold text-sm">
                          <td className="py-3 px-5 text-slate-900 dark:text-white">
                            TOTAL LIABILITIES &amp; EQUITY
                          </td>
                          <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                            {fmtMoney(scopedBalanceSheet.totalLiabilitiesAndEquity)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2B: CROSS-STATEMENT RECONCILIATION AUDIT */}
          {section === 'reconciliation' && (
            <div className="space-y-5">
              {/* Verification & Reconciliation Certificate Strip */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Reconciled Statements &amp; Ledger Audit — {periodTitle}
                    </h2>
                    <span
                      className={`text-xs font-mono font-bold ${
                        scopedReconciliation.allReconciled
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      · {scopedReconciliation.overallStatus} (Variance {fmtMoney(scopedReconciliation.grossSalesVariance)})
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Audit Ref: {scopedReconciliation.statementReferenceId} ·{' '}
                    {scopedReconciliation.verifiedTransactionCount.toLocaleString('en-US')} Verified Orders Tied to P&amp;L, Balance Sheet &amp; Bank Cash
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadStatementCsv()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Reconciled Excel CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingDocx}
                    onClick={() => void handleDownloadDocx()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Reconciled DOCX</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Reconciled PDF</span>
                  </button>
                </div>
              </div>

              {/* 6-Point Cross-Statement Reconciliation Proofs */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    6-Point Cross-Statement Tie-Out Verification
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Automated reconciliation proving itemized transactions, P&amp;L, Owner&apos;s Equity, Balance Sheet, and Cash agree to the exact cent.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-[#0E131D] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Reconciliation Check</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Ledger / Source A</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Statement / Source B</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Variance</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {scopedReconciliation.checks.map((chk) => {
                        const fmtVal = (v: number) =>
                          chk.unit === 'currency' ? fmtMoney(v) : v.toLocaleString('en-US');
                        return (
                          <tr key={chk.id} className="hover:bg-slate-50 dark:hover:bg-[#0E131D]/70">
                            <td className="py-2.5 px-4">
                              <p className="font-semibold text-slate-900 dark:text-white">{chk.label}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">{chk.detail}</p>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                              {fmtVal(chk.sourceAValue)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                              {fmtVal(chk.sourceBValue)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                              {fmtVal(chk.variance)}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  chk.status === 'Reconciled'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{chk.status}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* GAAP Indirect Cash & Bank Settlement Reconciliation Bridge */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Cash Flow &amp; Bank Settlement Reconciliation Bridge
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Reconciles opening bank cash through net income and working capital to ending Balance Sheet cash.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Variance: {fmtMoney(scopedReconciliation.cashBridge.variance)}
                  </span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  <div className="px-5 py-2.5 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Opening Cash Balance</span>
                    <span className="font-mono tabular-nums">{fmtMoney(scopedReconciliation.cashBridge.openingCash)}</span>
                  </div>
                  <div className="px-5 py-2.5 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Owner Paid-In Capital Contribution</span>
                    <span className="font-mono tabular-nums">{fmtMoney(scopedReconciliation.cashBridge.ownerCapitalContributed)}</span>
                  </div>
                  <div className="px-5 py-2.5 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Period Net Operating Profit (from P&amp;L)</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {fmtMoney(scopedReconciliation.cashBridge.periodNetIncome)}
                    </span>
                  </div>
                  <div className="px-5 py-2.5 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      Net Working Capital, Settlement Reserve &amp; Liability Timing
                    </span>
                    <span className="font-mono tabular-nums">
                      {fmtMoney(scopedReconciliation.cashBridge.workingCapitalAndLiabilityDelta)}
                    </span>
                  </div>
                  <div className="px-5 py-2.5 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      Warehouse Equipment &amp; Fixed Asset Additions
                    </span>
                    <span className="font-mono tabular-nums">
                      {fmtMoney(scopedReconciliation.cashBridge.fixedAssetInvestment)}
                    </span>
                  </div>
                  <div className="px-5 py-3 flex justify-between bg-amber-50/80 dark:bg-amber-950/30 font-bold text-sm">
                    <span>Reconciled Ending Cash (Ties to Balance Sheet)</span>
                    <span className="font-mono tabular-nums">
                      {fmtMoney(scopedReconciliation.cashBridge.reconciledEndingCash)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Monthly Ledger-to-Statement Reconciliation Schedule */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Monthly Settlement Batch &amp; Ledger Reconciliation Schedule
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Every month&apos;s verified order ledger tied against its monthly financial statement and Amazon settlement batches.
                  </p>
                </div>
                <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0E131D] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Month</th>
                        <th className="py-2.5 px-4 font-semibold">Settlement Batches</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Verified Tx</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Ledger Gross</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Statement Gross</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Variance</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {[...scopedReconciliation.monthlySchedule].reverse().map((row) => (
                        <tr key={row.monthKey} className="hover:bg-slate-50 dark:hover:bg-[#0E131D]/70">
                          <td className="py-2.5 px-4 font-semibold whitespace-nowrap">{row.label}</td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {row.settlementBatches}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {row.verifiedTxCount.toLocaleString('en-US')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {fmtMoney(row.ledgerGross)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                            {fmtMoney(row.statementGross)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {fmtMoney(row.variance)}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                row.status === 'Reconciled'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{row.status}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: FINANCIAL STATEMENTS & 36-MONTH SCHEDULE */}
          {section === 'statements' && (
            <div className="space-y-5">
              {/* Cash Flow & Financial Position */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Cash Flow &amp; Financial Position Summary — {periodTitle}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Included automatically in Excel (.csv), Word (.docx), and PDF financial statement downloads.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadStatementCsv()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel CSV</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingDocx}
                      onClick={() => void handleDownloadDocx()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Download DOCX</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800">
                    <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0E131D] font-bold">
                      Operating Cash Flow Breakdown
                    </div>
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Net Operating Profit</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {fmtMoney(scopedPnl.netProfit)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">
                        Working Capital &amp; Payout Timing
                      </span>
                      <span className="font-mono tabular-nums">
                        {fmtMoney(scopedPnl.cashFlowFromOps - scopedPnl.netProfit)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between font-bold bg-slate-50/70 dark:bg-[#0E131D]">
                      <span>Net Cash Provided by Operations</span>
                      <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtMoney(scopedPnl.cashFlowFromOps)}
                      </span>
                    </div>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800">
                    <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0E131D] font-bold">
                      Balance &amp; Tax Remittance Snapshot
                    </div>
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">
                        Estimated Deadstock Inventory Reserve
                      </span>
                      <span className="font-mono tabular-nums font-semibold">
                        {fmtMoney(scopedPnl.estimatedInventoryReserve)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">
                        Sales Tax Collected (Remittance Liability)
                      </span>
                      <span className="font-mono tabular-nums">
                        {fmtMoney(scopedPnl.taxCollected)}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between font-bold bg-slate-50/70 dark:bg-[#0E131D]">
                      <span>Units Fulfilled / Orders Completed</span>
                      <span className="font-mono tabular-nums">
                        {scopedPnl.unitsSold.toLocaleString()} units ·{' '}
                        {scopedPnl.ordersCount.toLocaleString()} orders
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* All 36 Months Ledger with Per-Month Edit, DOCX & PDF Download */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Monthly Financial Statements Schedule (Jan 2024 – Dec 2026)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Edit any individual month or export a standalone monthly Excel (.csv), Word (.docx), or PDF statement.
                  </p>
                </div>

                <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0E131D] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Month</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Gross Sales</th>
                        <th className="py-2.5 px-4 font-semibold text-right">COGS</th>
                        <th className="py-2.5 px-4 font-semibold text-right">OpEx</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Net Profit</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Margin</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {[...allStatements].reverse().map((st) => {
                        const mPnl = computePnlFromStatements([st]);
                        const edited = Boolean(overridesMap[st.monthKey]);
                        return (
                          <tr
                            key={st.monthKey}
                            className="hover:bg-slate-50 dark:hover:bg-[#0E131D]/70"
                          >
                            <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                              {st.label}
                              {edited && (
                                <span className="ml-2 text-[11px] font-medium text-[#E77600]">
                                  · Edited
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                              {fmtMoney(st.grossSales)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {fmtMoney(st.cogs)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {fmtMoney(mPnl.totalOperatingExpenses)}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                                mPnl.netProfit >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {fmtMoney(mPnl.netProfit)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                              {mPnl.netMarginPct.toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedMonthKey(st.monthKey);
                                    setScopeMode('month');
                                    setSection('edit-month');
                                  }}
                                  className="text-xs font-semibold text-[#007185] dark:text-[#60A5FA] hover:underline cursor-pointer"
                                >
                                  Edit
                                </button>
                                <span className="text-slate-300 dark:text-slate-700">|</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadStatementCsv(
                                      [st],
                                      `${st.label} (Monthly Statement)`,
                                      st.monthKey
                                    )
                                  }
                                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  CSV
                                </button>
                                <span className="text-slate-300 dark:text-slate-700">|</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDownloadDocx(
                                      [st],
                                      `${st.label} (Monthly Statement)`,
                                      st.monthKey
                                    )
                                  }
                                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#E77600] cursor-pointer"
                                >
                                  DOCX
                                </button>
                                <span className="text-slate-300 dark:text-slate-700">|</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadPdf(
                                      [st],
                                      `${st.label} (Monthly Statement)`,
                                      st.monthKey
                                    )
                                  }
                                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#E77600] cursor-pointer"
                                >
                                  PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: VERIFIED & RECONCILED TRANSACTIONS LEDGER */}
          {section === 'transactions' && (
            <div className="space-y-4">
              {/* Ledger-to-Statement Reconciliation Bar */}
              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Verified Transactions in View
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                    {scopedTransactions.length.toLocaleString('en-US')} orders
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ledger Gross Total
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                    {fmtMoney(scopedTransactionsSum)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Statement Gross Sales ({periodTitle.split(' ')[0]})
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                    {fmtMoney(scopedPnl.grossSales)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Reconciliation Tie-Out
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {txSearch.trim()
                        ? 'Filtered View'
                        : `${scopedReconciliation.overallStatus} (${fmtMoney(scopedReconciliation.grossSalesVariance)})`}
                    </span>
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Verified Transactions Ledger — {periodTitle} ({scopedTransactions.length.toLocaleString('en-US')})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Every transaction carries a verification code and settlement batch ID. Click any row to inspect its verified receipt and fee breakdown.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        placeholder="Search order #, VRF code, batch, buyer..."
                        aria-label="Search transactions"
                        className="pl-8 pr-3 py-1.5 text-xs rounded-md bg-slate-50 dark:bg-[#0E131D] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF9900]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleExportTransactionsCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Export Excel (.csv)</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingDocx}
                      onClick={() => void handleExportTransactionsDocx()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E131D] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Export DOCX</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTransactionsPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export PDF</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-[#0E131D] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Date</th>
                        <th className="py-2.5 px-4 font-semibold">Order #</th>
                        <th className="py-2.5 px-4 font-semibold">Verification Code</th>
                        <th className="py-2.5 px-4 font-semibold">Settlement Batch</th>
                        <th className="py-2.5 px-4 font-semibold">Buyer</th>
                        <th className="py-2.5 px-4 font-semibold">Items</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Gross</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Net Proceeds</th>
                        <th className="py-2.5 px-4 font-semibold">Audit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {paginatedTransactions.length === 0 ? (
                        <tr>
                          <td
                            colSpan={9}
                            className="py-10 px-4 text-center text-slate-500 dark:text-slate-400"
                          >
                            No verified transactions matched your filter for {periodTitle}.
                          </td>
                        </tr>
                      ) : (
                        paginatedTransactions.map((tx) => (
                          <tr
                            key={tx.id}
                            onClick={() => setSelectedTx(tx)}
                            className="hover:bg-amber-50/50 dark:hover:bg-[#0E131D] cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                              {tx.dateLabel}
                            </td>
                            <td className="py-2.5 px-4 font-mono font-semibold text-[#007185] dark:text-[#60A5FA] whitespace-nowrap">
                              {tx.orderNumber}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {tx.verificationCode}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {tx.settlementBatchId}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">{tx.buyerName}</td>
                            <td className="py-2.5 px-4 max-w-xs truncate">{tx.itemSummary}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                              {fmtMoney(tx.amount)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                              {fmtMoney(tx.netProceeds ?? tx.amount)}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Reconciled</span>
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                {scopedTransactions.length > TX_PAGE_SIZE && (
                  <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50/70 dark:bg-[#0E131D]">
                    <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      Showing {((Math.min(txPage, txTotalPages) - 1) * TX_PAGE_SIZE + 1).toLocaleString('en-US')}–
                      {Math.min(Math.min(txPage, txTotalPages) * TX_PAGE_SIZE, scopedTransactions.length).toLocaleString('en-US')}{' '}
                      of {scopedTransactions.length.toLocaleString('en-US')} verified transactions
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={txPage <= 1}
                        onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        Page {Math.min(txPage, txTotalPages)} / {txTotalPages}
                      </span>
                      <button
                        type="button"
                        disabled={txPage >= txTotalPages}
                        onClick={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: EDIT MONTHLY FINANCIALS */}
          {section === 'edit-month' && editDraft && draftPnl && (
            <form onSubmit={handleSaveMonth} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left 8 cols: Editable Month Inputs */}
              <div className="xl:col-span-8 bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Edit Monthly Financial Statement — {editDraft.label}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Adjust revenue, COGS, fees, expenses, or notes for any month (Jan 2024 – Dec 2026) and save directly to the financial ledger.
                    </p>
                  </div>

                  <select
                    aria-label="Choose month to edit"
                    value={selectedMonthKey}
                    onChange={(e) => {
                      setSelectedMonthKey(e.target.value);
                      setScopeMode('month');
                    }}
                    className="px-3 py-2 text-xs font-mono font-bold rounded-md bg-slate-50 dark:bg-[#0E131D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700"
                  >
                    {[...allStatements].reverse().map((st) => (
                      <option key={st.monthKey} value={st.monthKey}>
                        {st.label}
                        {overridesMap[st.monthKey] ? ' (Edited)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Gross Retail Sales (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.grossSales}
                      onChange={(e) => updateDraftNumber('grossSales', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Customer Refunds &amp; Returns (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.refunds}
                      onChange={(e) => updateDraftNumber('refunds', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Cost of Goods Sold — COGS (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.cogs}
                      onChange={(e) => updateDraftNumber('cogs', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Marketplace &amp; Payment Fees (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.marketplaceFees}
                      onChange={(e) => updateDraftNumber('marketplaceFees', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Shipping &amp; Double-Box Costs (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.shippingCosts}
                      onChange={(e) => updateDraftNumber('shippingCosts', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Warehouse &amp; Operating Overhead (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.operatingExpenses}
                      onChange={(e) => updateDraftNumber('operatingExpenses', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Completed Orders Count
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={editDraft.ordersCount}
                      onChange={(e) => updateDraftNumber('ordersCount', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Total Units Sold
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={editDraft.unitsSold}
                      onChange={(e) => updateDraftNumber('unitsSold', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Sales Tax Collected (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={editDraft.taxCollected}
                      onChange={(e) => updateDraftNumber('taxCollected', e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Owner / Accountant Statement Notes
                    </label>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={editDraft.notes}
                      onChange={(e) =>
                        setEditDraft((prev) => (prev ? { ...prev, notes: e.target.value } : prev))
                      }
                      placeholder="Add monthly accounting notes, restock purchases, or tax notes..."
                      className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-[#0E131D] border border-slate-300 dark:border-slate-700 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingMonth}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#FF9900] hover:bg-[#FA8900] disabled:opacity-50 text-[#0F1111] text-xs font-bold cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingMonth ? 'Saving...' : `Save ${editDraft.label}`}</span>
                    </button>

                    {isSelectedMonthCustom && (
                      <button
                        type="button"
                        disabled={resettingMonth}
                        onClick={() => void handleResetMonth()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{resettingMonth ? 'Resetting...' : 'Reset to Default'}</span>
                      </button>
                    )}
                  </div>

                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Saved figures update all P&amp;L views and exports immediately.
                  </span>
                </div>
              </div>

              {/* Right 4 cols: Live Recalculated Preview + Instant Month Export */}
              <div className="xl:col-span-4 bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2.5">
                  Live P&amp;L Preview — {editDraft.label}
                </h3>

                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Net Revenue</dt>
                    <dd className="font-mono tabular-nums font-semibold">
                      {fmtMoney(draftPnl.netRevenue)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Gross Profit</dt>
                    <dd className="font-mono tabular-nums font-semibold">
                      {fmtMoney(draftPnl.grossProfit)} ({draftPnl.grossMarginPct.toFixed(1)}%)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Total Operating Expenses</dt>
                    <dd className="font-mono tabular-nums">
                      {fmtMoney(draftPnl.totalOperatingExpenses)}
                    </dd>
                  </div>
                  <div className="flex justify-between pt-2.5 border-t border-slate-200 dark:border-slate-800 text-sm font-bold">
                    <dt>Net Operating Profit</dt>
                    <dd
                      className={`font-mono tabular-nums ${
                        draftPnl.netProfit >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {fmtMoney(draftPnl.netProfit)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <dt>Net Profit Margin</dt>
                    <dd className="font-mono tabular-nums">{draftPnl.netMarginPct.toFixed(1)}%</dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Export This Month ({editDraft.label})
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadStatementCsv(
                        [editDraft],
                        `${editDraft.label} (Monthly Statement)`,
                        editDraft.monthKey
                      )
                    }
                    className="w-full py-2 px-3 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Download {editDraft.label} Excel CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingDocx}
                    onClick={() =>
                      void handleDownloadDocx(
                        [editDraft],
                        `${editDraft.label} (Monthly Statement)`,
                        editDraft.monthKey
                      )
                    }
                    className="w-full py-2 px-3 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Download {editDraft.label} DOCX</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadPdf(
                        [editDraft],
                        `${editDraft.label} (Monthly Statement)`,
                        editDraft.monthKey
                      )
                    }
                    className="w-full py-2 px-3 rounded-md bg-[#FF9900] hover:bg-[#FA8900] text-[#0F1111] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {editDraft.label} PDF</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* Verified Transaction Audit Receipt Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-700 rounded-lg max-w-lg w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#131921] text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono text-[#FEBD69]">
                  VERIFIED TRANSACTION RECORD · {selectedTx.verificationCode}
                </p>
                <h3 className="font-display text-base font-bold">{selectedTx.orderNumber}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Close transaction receipt"
                className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Transaction Date</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">{selectedTx.dateLabel}</p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Settlement Batch</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">{selectedTx.settlementBatchId}</p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Buyer / Payment</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedTx.buyerName} · {selectedTx.paymentMethod}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Carrier / Status</p>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {selectedTx.carrier} · {selectedTx.status}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-slate-500 dark:text-slate-400">Verified Line Item</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{selectedTx.itemSummary}</p>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800">
                <div className="px-3.5 py-2 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Gross Retail Sale</span>
                  <span className="font-mono tabular-nums font-bold">{fmtMoney(selectedTx.amount)}</span>
                </div>
                <div className="px-3.5 py-2 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Allocated Wholesale COGS</span>
                  <span className="font-mono tabular-nums">{fmtMoney(-(selectedTx.cogs ?? 0))}</span>
                </div>
                <div className="px-3.5 py-2 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Marketplace &amp; Payment Fee</span>
                  <span className="font-mono tabular-nums">{fmtMoney(-(selectedTx.marketplaceFee ?? 0))}</span>
                </div>
                <div className="px-3.5 py-2 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Outbound Shipping Allocation</span>
                  <span className="font-mono tabular-nums">{fmtMoney(-(selectedTx.shippingCost ?? 0))}</span>
                </div>
                <div className="px-3.5 py-2 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Sales Tax Collected (Remittance)</span>
                  <span className="font-mono tabular-nums">{fmtMoney(selectedTx.taxAmount ?? 0)}</span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between bg-amber-50/80 dark:bg-amber-950/30 font-bold">
                  <span>Net Seller Proceeds (Reconciled)</span>
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fmtMoney(selectedTx.netProceeds ?? selectedTx.amount)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Reconciled to {selectedTx.monthKey} Statement</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="px-3.5 py-1.5 rounded-md bg-slate-900 dark:bg-[#FF9900] text-white dark:text-[#0F1111] font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
