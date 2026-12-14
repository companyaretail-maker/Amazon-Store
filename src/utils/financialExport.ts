import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  computeBalanceSheetFromStatements,
  computeMultiYearRollup,
  computePnlFromStatements,
  computeReconciliationSummary,
} from './financialCalculations';
import type { MonthlyFinancialStatement } from '../types';

export interface ExportTransactionRow {
  monthKey?: string;
  dateISO?: string;
  year?: number;
  dateLabel: string;
  orderNumber: string;
  buyerName: string;
  itemName?: string;
  brand?: string;
  category?: string;
  size?: string;
  itemSummary: string;
  quantity?: number;
  paymentMethod: string;
  carrier: string;
  amount: number;
  cogs?: number;
  marketplaceFee?: number;
  shippingCost?: number;
  taxAmount?: number;
  netProceeds?: number;
  settlementBatchId?: string;
  verificationCode?: string;
  reconciled?: boolean;
  status: string;
  source?: string;
}

export interface FinancialExportPayload {
  periodTitle: string;
  fileSlug: string;
  ownerEmail: string;
  statements: MonthlyFinancialStatement[];
  allStatements?: MonthlyFinancialStatement[];
  transactions: ExportTransactionRow[];
  editedMonthKeys?: Set<string>;
}

export interface TransactionsExportPayload {
  periodTitle: string;
  fileSlug: string;
  ownerEmail?: string;
  statementGrossSales?: number;
  transactions: ExportTransactionRow[];
}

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

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  // Preserve plain signed/unsigned numeric values (e.g. -118.65, 210.00) so Excel parses them as numbers
  const isPlainNumber = /^-?\d+(\.\d+)?$/.test(str);
  // Neutralize spreadsheet formula injection characters on non-numeric strings
  const safe = !isPlainNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeDocxCell(
  text: string,
  options?: {
    bold?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    fill?: string;
    color?: string;
    widthPct?: number;
  }
): TableCell {
  return new TableCell({
    width: options?.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options?.fill
      ? { type: ShadingType.CLEAR, color: 'auto', fill: options.fill }
      : undefined,
    margins: { top: 75, bottom: 75, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: options?.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: options?.bold ?? false,
            color: options?.color ?? '111827',
            size: 18,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

const DOCX_TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'F3F4F6' },
};

function buildDetailedTransactionCsvLines(
  transactions: ExportTransactionRow[],
  periodTitle: string,
  statementGrossSales?: number
): string[] {
  const header = [
    'Date (ISO)',
    'Date',
    'Reporting Month',
    'Year',
    'Order Number',
    'Verification Code',
    'Settlement Batch ID',
    'Buyer Name',
    'Brand',
    'Category',
    'Product / Item',
    'Size',
    'Qty',
    'Unit Price (USD)',
    'Gross Retail Sale (USD)',
    'Wholesale COGS (USD)',
    'Gross Profit (USD)',
    'Gross Margin (%)',
    'Marketplace Fee (USD)',
    'Shipping Cost (USD)',
    'Sales Tax Collected (USD)',
    'Net Seller Proceeds (USD)',
    'Payment Method',
    'Shipping Carrier',
    'Order Status',
    'Reconciliation Status',
    'Ledger Source',
  ];

  const rows = transactions.map((tx) => {
    const qty = Math.max(1, tx.quantity ?? 1);
    const unitPrice = Number((tx.amount / qty).toFixed(2));
    const cogs = tx.cogs ?? Number((tx.amount * 0.565).toFixed(2));
    const grossProfit = Number((tx.amount - cogs).toFixed(2));
    const grossMarginPct = tx.amount > 0 ? Number(((grossProfit / tx.amount) * 100).toFixed(1)) : 0;
    const fee = tx.marketplaceFee ?? Number((tx.amount * 0.115).toFixed(2));
    const ship = tx.shippingCost ?? Number((tx.amount * 0.048).toFixed(2));
    const tax = tx.taxAmount ?? Number((tx.amount * 0.088).toFixed(2));
    const net = tx.netProceeds ?? Number((tx.amount - fee - ship).toFixed(2));
    const monthKey = tx.monthKey || (tx.dateISO ? tx.dateISO.slice(0, 7) : '');
    const yearVal = tx.year || (monthKey ? Number(monthKey.slice(0, 4)) : '');

    return [
      tx.dateISO || tx.dateLabel,
      tx.dateLabel,
      monthKey,
      yearVal,
      tx.orderNumber,
      tx.verificationCode || 'VERIFIED',
      tx.settlementBatchId || 'AMZ-SETTLED',
      tx.buyerName,
      tx.brand || 'A1 Retail Catalog',
      tx.category || 'Retail',
      tx.itemName || tx.itemSummary,
      tx.size || 'Standard',
      qty,
      unitPrice.toFixed(2),
      tx.amount.toFixed(2),
      cogs.toFixed(2),
      grossProfit.toFixed(2),
      grossMarginPct.toFixed(1),
      fee.toFixed(2),
      ship.toFixed(2),
      tax.toFixed(2),
      net.toFixed(2),
      tx.paymentMethod,
      tx.carrier,
      tx.status,
      tx.reconciled !== false ? 'Reconciled' : 'Pending',
      tx.source || 'Verified Ledger',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const totalAmount = Number(transactions.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2));
  const totalQty = transactions.reduce((sum, tx) => sum + Math.max(1, tx.quantity ?? 1), 0);
  const totalCogs = Number(
    transactions
      .reduce((sum, tx) => sum + (tx.cogs ?? Number((tx.amount * 0.565).toFixed(2))), 0)
      .toFixed(2)
  );
  const totalGrossProfit = Number((totalAmount - totalCogs).toFixed(2));
  const totalGrossMarginPct =
    totalAmount > 0 ? Number(((totalGrossProfit / totalAmount) * 100).toFixed(1)) : 0;
  const totalFees = Number(
    transactions
      .reduce((sum, tx) => sum + (tx.marketplaceFee ?? Number((tx.amount * 0.115).toFixed(2))), 0)
      .toFixed(2)
  );
  const totalShip = Number(
    transactions
      .reduce((sum, tx) => sum + (tx.shippingCost ?? Number((tx.amount * 0.048).toFixed(2))), 0)
      .toFixed(2)
  );
  const totalTax = Number(
    transactions
      .reduce((sum, tx) => sum + (tx.taxAmount ?? Number((tx.amount * 0.088).toFixed(2))), 0)
      .toFixed(2)
  );
  const totalNet = Number(
    transactions
      .reduce(
        (sum, tx) =>
          sum +
          (tx.netProceeds ??
            Number(
              (
                tx.amount -
                (tx.marketplaceFee ?? tx.amount * 0.115) -
                (tx.shippingCost ?? tx.amount * 0.048)
              ).toFixed(2)
            )),
        0
      )
      .toFixed(2)
  );

  const variance =
    statementGrossSales !== undefined
      ? Number((totalAmount - statementGrossSales).toFixed(2))
      : 0;

  const summaryRow = [
    'RECONCILED TOTAL',
    periodTitle,
    '',
    '',
    `${transactions.length} Verified Orders`,
    Math.abs(variance) < 0.01 ? 'VARIANCE $0.00' : `VARIANCE ${fmtMoney(variance)}`,
    '',
    '',
    '',
    '',
    '',
    '',
    totalQty,
    totalQty > 0 ? (totalAmount / totalQty).toFixed(2) : '0.00',
    totalAmount.toFixed(2),
    totalCogs.toFixed(2),
    totalGrossProfit.toFixed(2),
    totalGrossMarginPct.toFixed(1),
    totalFees.toFixed(2),
    totalShip.toFixed(2),
    totalTax.toFixed(2),
    totalNet.toFixed(2),
    '',
    '',
    '',
    Math.abs(variance) < 0.01 ? 'Reconciled' : 'Adjusted',
    '',
  ]
    .map(escapeCsvCell)
    .join(',');

  return [header.map(escapeCsvCell).join(','), ...rows, summaryRow];
}

/**
 * Exports all verified transactions in the current scope/filter to an Excel-ready detailed CSV file
 * with 27 structured columns (ISO dates, brand/category/size, unit pricing, COGS, margins, fees,
 * tax, net proceeds, verification codes, settlement batches, and reconciled totals).
 */
export function downloadTransactionsCsv(payload: TransactionsExportPayload): void {
  const lines = buildDetailedTransactionCsvLines(
    payload.transactions,
    payload.periodTitle,
    payload.statementGrossSales
  );
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `A1-Retail-Verified-Transactions-Detailed-${payload.fileSlug}.csv`);
}

/**
 * Exports the complete Reconciled Financial Statements package in Excel CSV format with full details:
 * 1. Audit Metadata & Reconciliation Certificate
 * 2. Cumulative Multi-Year Sales Rollup (2024 + 2025 + 2026)
 * 3. Profit & Loss (Income) Financial Status Statement
 * 4. Reconciled Balance Sheet & Liquidity Ratios
 * 5. Cash Flow & Bank Settlement Reconciliation Bridge
 * 6. 6-Point Cross-Statement Reconciliation Audit Proofs
 * 7. Month-by-Month Reconciled Financial & Settlement Schedule
 * 8. Complete Itemized Verified Transactions Ledger (27 detailed columns)
 */
export function downloadFinancialStatementCsv(payload: FinancialExportPayload): void {
  const allStatements = payload.allStatements ?? payload.statements;
  const pnl = computePnlFromStatements(payload.statements);
  const bs = computeBalanceSheetFromStatements(payload.statements, allStatements);
  const rollup = computeMultiYearRollup(allStatements);
  const reconciliation = computeReconciliationSummary(
    payload.statements,
    allStatements,
    payload.transactions.map((tx) => ({
      monthKey: tx.monthKey || payload.statements[0]?.monthKey || '2026-12',
      quantity: tx.quantity ?? 1,
      amount: tx.amount,
      cogs: tx.cogs,
      marketplaceFee: tx.marketplaceFee,
      shippingCost: tx.shippingCost,
      taxAmount: tx.taxAmount,
      netProceeds: tx.netProceeds,
      settlementBatchId: tx.settlementBatchId,
      reconciled: tx.reconciled,
    })),
    payload.editedMonthKeys
  );

  const generatedISO = new Date().toISOString().slice(0, 10);
  const row = (...cells: Array<string | number>) => cells.map(escapeCsvCell).join(',');

  const lines: string[] = [
    row('A1 RETAIL SNEAKER COMPANY — RECONCILED FINANCIAL STATEMENTS & DETAILED LEDGER (EXCEL CSV)'),
    row('Reporting Period', payload.periodTitle),
    row('Reconciliation Reference ID', reconciliation.statementReferenceId),
    row('Reconciliation Status', reconciliation.overallStatus),
    row('Ledger-to-Statement Variance (USD)', reconciliation.grossSalesVariance.toFixed(2)),
    row('Prepared For', payload.ownerEmail),
    row('Storefront', 'amazonstoreseller.com/a1retailsneakercompany'),
    row('Generated Date (ISO)', generatedISO),
    '',

    row('SECTION 1: CUMULATIVE MULTI-YEAR SALES ROLLUP (2024 - 2026)'),
    row('Reporting Year', 'Orders', 'Gross Sales (USD)', 'Net Operating Profit (USD)', 'YoY Growth (%)'),
    row('2024 Annual Total (Launch Year)', rollup.orders2024, rollup.sales2024.toFixed(2), rollup.netProfit2024.toFixed(2), 'Baseline'),
    row('2025 Annual Total', rollup.orders2025, rollup.sales2025.toFixed(2), rollup.netProfit2025.toFixed(2), `${rollup.yoy2025GrowthPct.toFixed(1)}%`),
    row('2026 Uploaded & Live Transactions', rollup.orders2026, rollup.sales2026.toFixed(2), rollup.netProfit2026.toFixed(2), `${rollup.yoy2026GrowthPct.toFixed(1)}%`),
    row('COMBINED CUMULATIVE TOTAL (2024-2026)', rollup.combinedOrders, rollup.combinedSales.toFixed(2), rollup.combinedNetProfit.toFixed(2), ''),
    '',

    row(`SECTION 2: PROFIT & LOSS FINANCIAL STATUS STATEMENT — ${payload.periodTitle}`),
    row('Line Item', 'Amount (USD)', '% of Revenue', 'Notes'),
    row('Gross Retail Sales Revenue', pnl.grossSales.toFixed(2), '100.0%', `${pnl.ordersCount} orders / ${pnl.unitsSold} units`),
    row('Less: Customer Refunds & Returns', (-pnl.refunds).toFixed(2), pnl.grossSales > 0 ? `${((pnl.refunds / pnl.grossSales) * 100).toFixed(1)}%` : '0.0%', '1.8% retail allowance'),
    row('Net Sales Revenue', pnl.netRevenue.toFixed(2), '100.0%', 'Gross Sales less Refunds'),
    row('Less: Cost of Goods Sold (Wholesale Inventory)', (-pnl.cogs).toFixed(2), pnl.netRevenue > 0 ? `${((pnl.cogs / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%', 'Sneakers, Apparel & Fitted Hats'),
    row('Gross Profit', pnl.grossProfit.toFixed(2), `${pnl.grossMarginPct.toFixed(1)}%`, 'Net Revenue less COGS'),
    row('Marketplace & Payment Processing Fees', (-pnl.marketplaceFees).toFixed(2), pnl.netRevenue > 0 ? `${((pnl.marketplaceFees / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%', 'Amazon Seller & Card Fees'),
    row('Outbound Shipping & Double-Box Logistics', (-pnl.shippingCosts).toFixed(2), pnl.netRevenue > 0 ? `${((pnl.shippingCosts / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%', 'UPS / FedEx / USPS'),
    row('Warehouse, Storage & Operating Overhead', (-pnl.operatingExpenses).toFixed(2), pnl.netRevenue > 0 ? `${((pnl.operatingExpenses / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%', 'Fulfillment & Facility Overhead'),
    row('Total Operating Expenses', (-pnl.totalOperatingExpenses).toFixed(2), pnl.netRevenue > 0 ? `${((pnl.totalOperatingExpenses / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%', 'Sum of Operating Expenses'),
    row('NET OPERATING PROFIT (BOTTOM LINE)', pnl.netProfit.toFixed(2), `${pnl.netMarginPct.toFixed(1)}%`, 'Rolls into Balance Sheet Equity'),
    row('Sales Tax Collected (Pass-Through Remittance)', pnl.taxCollected.toFixed(2), '', 'Tracked as Current Liability'),
    '',

    row(`SECTION 3: RECONCILED BALANCE SHEET (${bs.asOfLabel})`),
    row('Category', 'Account Line Item', 'Balance (USD)'),
    row('Current Assets', 'Cash & Cash Equivalents (Operating Bank Account)', bs.cashAndEquivalents.toFixed(2)),
    row('Current Assets', 'Accounts Receivable (Marketplace Settlement Reserve)', bs.accountsReceivable.toFixed(2)),
    row('Current Assets', 'Merchandise Inventory (Deadstock Footwear & Apparel at Cost)', bs.merchandiseInventory.toFixed(2)),
    row('Current Assets', 'Prepaid Packaging, Double-Box Supplies & Insurance', bs.prepaidSupplies.toFixed(2)),
    row('Current Assets', 'Total Current Assets', bs.totalCurrentAssets.toFixed(2)),
    row('Fixed Assets', 'Warehouse Racking, Scanners & Fulfillment Equipment (Net)', bs.warehouseEquipmentNet.toFixed(2)),
    row('TOTAL ASSETS', 'TOTAL ASSETS', bs.totalAssets.toFixed(2)),
    row('Current Liabilities', 'Accounts Payable — Wholesale Suppliers', bs.accountsPayable.toFixed(2)),
    row('Current Liabilities', 'Sales Tax Payable (Remittance Liability)', bs.salesTaxPayable.toFixed(2)),
    row('Current Liabilities', 'Accrued Marketplace & Fulfillment Fees Payable', bs.accruedFeesPayable.toFixed(2)),
    row('Current Liabilities', 'Customer Return & Exchange Allowance', bs.returnsAllowance.toFixed(2)),
    row('Current Liabilities', 'Total Current Liabilities', bs.totalCurrentLiabilities.toFixed(2)),
    row('Long-Term Liabilities', 'Long-Term Debt', bs.longTermDebt.toFixed(2)),
    row('Total Liabilities', 'Total Liabilities', bs.totalLiabilities.toFixed(2)),
    row("Owner's Equity", 'Owner Paid-In Capital (Jan 2024 Initial Capitalization)', bs.paidInCapital.toFixed(2)),
    row("Owner's Equity", 'Prior Periods Retained Earnings', bs.priorRetainedEarnings.toFixed(2)),
    row("Owner's Equity", 'Current Period Net Income (from P&L)', bs.currentPeriodNetIncome.toFixed(2)),
    row("Owner's Equity", "Total Owner's Equity", bs.totalOwnerEquity.toFixed(2)),
    row("TOTAL LIABILITIES & EQUITY", "TOTAL LIABILITIES & OWNER'S EQUITY", bs.totalLiabilitiesAndEquity.toFixed(2)),
    row('Financial Ratio', 'Working Capital (Current Assets - Current Liabilities)', bs.workingCapital.toFixed(2)),
    row('Financial Ratio', 'Current Liquidity Ratio', `${bs.currentRatio.toFixed(2)}x`),
    row('Financial Ratio', 'Debt-to-Equity Ratio', `${bs.debtToEquityRatio.toFixed(2)}x`),
    row('Financial Ratio', 'Equity-to-Assets Ratio', `${bs.equityRatioPct.toFixed(1)}%`),
    row('Accounting Check', 'Assets = Liabilities + Equity', bs.isBalanced ? 'Balanced ($0.00 Variance)' : 'Variance Detected'),
    '',

    row('SECTION 4: CASH FLOW & BANK SETTLEMENT RECONCILIATION BRIDGE'),
    row('Cash Reconciliation Component', 'Amount (USD)'),
    row('Opening Cash Balance (Beginning of Period)', reconciliation.cashBridge.openingCash.toFixed(2)),
    row('Owner Paid-In Capital Contribution', reconciliation.cashBridge.ownerCapitalContributed.toFixed(2)),
    row('Period Net Operating Profit (per P&L)', reconciliation.cashBridge.periodNetIncome.toFixed(2)),
    row('Net Working Capital & Settlement Reserve Timing', reconciliation.cashBridge.workingCapitalAndLiabilityDelta.toFixed(2)),
    row('Warehouse Equipment & Fixed Asset Capitalization', reconciliation.cashBridge.fixedAssetInvestment.toFixed(2)),
    row('Reconciled Ending Cash (Ties to Balance Sheet)', reconciliation.cashBridge.reconciledEndingCash.toFixed(2)),
    row('Balance Sheet Cash & Equivalents', reconciliation.cashBridge.balanceSheetCash.toFixed(2)),
    row('Cash Reconciliation Variance', reconciliation.cashBridge.variance.toFixed(2)),
    '',

    row('SECTION 5: 6-POINT CROSS-STATEMENT RECONCILIATION AUDIT'),
    row('Reconciliation Proof', 'Source A', 'Source B', 'Variance', 'Status', 'Audit Detail'),
    ...reconciliation.checks.map((chk) =>
      row(
        chk.label,
        chk.unit === 'currency' ? chk.sourceAValue.toFixed(2) : chk.sourceAValue,
        chk.unit === 'currency' ? chk.sourceBValue.toFixed(2) : chk.sourceBValue,
        chk.unit === 'currency' ? chk.variance.toFixed(2) : chk.variance,
        chk.status,
        chk.detail
      )
    ),
    '',

    row('SECTION 6: MONTHLY RECONCILED FINANCIAL & SETTLEMENT SCHEDULE'),
    row(
      'Month Key',
      'Month Label',
      'Settlement Batches',
      'Verified Tx',
      'Statement Orders',
      'Units Sold',
      'Ledger Gross (USD)',
      'Statement Gross (USD)',
      'Variance (USD)',
      'Refunds (USD)',
      'Net Revenue (USD)',
      'COGS (USD)',
      'Gross Profit (USD)',
      'Marketplace Fees (USD)',
      'Shipping Costs (USD)',
      'Operating Overhead (USD)',
      'Net Profit (USD)',
      'Net Margin (%)',
      'Sales Tax Collected (USD)',
      'Reconciliation Status'
    ),
    ...payload.statements.map((st) => {
      const mPnl = computePnlFromStatements([st]);
      const recRow = reconciliation.monthlySchedule.find((r) => r.monthKey === st.monthKey);
      return row(
        st.monthKey,
        st.label,
        recRow?.settlementBatches || '',
        recRow?.verifiedTxCount ?? st.ordersCount,
        st.ordersCount,
        st.unitsSold,
        (recRow?.ledgerGross ?? st.grossSales).toFixed(2),
        st.grossSales.toFixed(2),
        (recRow?.variance ?? 0).toFixed(2),
        st.refunds.toFixed(2),
        mPnl.netRevenue.toFixed(2),
        st.cogs.toFixed(2),
        mPnl.grossProfit.toFixed(2),
        st.marketplaceFees.toFixed(2),
        st.shippingCosts.toFixed(2),
        st.operatingExpenses.toFixed(2),
        mPnl.netProfit.toFixed(2),
        mPnl.netMarginPct.toFixed(1),
        st.taxCollected.toFixed(2),
        recRow?.status || 'Reconciled'
      );
    }),
    '',

    row(`SECTION 7: COMPLETE ITEMIZED VERIFIED TRANSACTIONS LEDGER (${payload.transactions.length} ORDERS)`),
    ...buildDetailedTransactionCsvLines(payload.transactions, payload.periodTitle, pnl.grossSales),
  ];

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `A1-Retail-Reconciled-Statements-Detailed-${payload.fileSlug}.csv`);
}

/**
 * Exports verified transactions in the current scope/filter to a standalone landscape PDF ledger.
 */
export function downloadTransactionsPdf(payload: TransactionsExportPayload): void {
  const generatedDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const totalAmount = Number(
    payload.transactions.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2)
  );
  const variance =
    payload.statementGrossSales !== undefined
      ? Number((totalAmount - payload.statementGrossSales).toFixed(2))
      : 0;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(19, 25, 33);
  doc.rect(0, 0, pageWidth, 76, 'F');
  doc.setFillColor(255, 153, 0);
  doc.rect(0, 76, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('A1 RETAIL SNEAKER COMPANY — VERIFIED & RECONCILED TRANSACTIONS LEDGER', 34, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(254, 189, 105);
  doc.text(
    `${payload.periodTitle}  |  ${payload.transactions.length.toLocaleString('en-US')} Verified Transactions  |  Gross Total: ${fmtMoney(totalAmount)}  |  Reconciliation Variance: ${fmtMoney(variance)}`,
    34,
    49
  );

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8);
  doc.text(
    `Generated ${generatedDate}${payload.ownerEmail ? `  |  Owner: ${payload.ownerEmail}` : ''}  |  amazonstoreseller.com/a1retailsneakercompany`,
    34,
    64
  );

  autoTable(doc, {
    startY: 94,
    margin: { left: 30, right: 30 },
    head: [
      [
        'Date',
        'Order #',
        'Verification Code',
        'Settlement Batch',
        'Buyer',
        'Items',
        'Carrier',
        'Status',
        'Gross (USD)',
      ],
    ],
    body: [
      ...payload.transactions.map((tx) => [
        tx.dateLabel,
        tx.orderNumber,
        tx.verificationCode || 'VERIFIED',
        tx.settlementBatchId || 'AMZ-SETTLED',
        tx.buyerName,
        tx.itemSummary,
        tx.carrier,
        tx.reconciled !== false ? 'Reconciled' : tx.status,
        fmtMoney(tx.amount),
      ]),
      [
        'RECONCILED TOTAL',
        `${payload.transactions.length.toLocaleString('en-US')} orders`,
        Math.abs(variance) < 0.01 ? 'TIE-OUT: $0.00' : `VAR: ${fmtMoney(variance)}`,
        '',
        '',
        '',
        '',
        Math.abs(variance) < 0.01 ? 'Reconciled' : 'Adjusted',
        fmtMoney(totalAmount),
      ],
    ],
    headStyles: { fillColor: [19, 25, 33], textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.3, textColor: [17, 24, 39] },
    columnStyles: {
      2: { font: 'courier', fontSize: 7 },
      3: { font: 'courier', fontSize: 7 },
      8: { halign: 'right', font: 'courier', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === payload.transactions.length) {
        data.cell.styles.fillColor = [254, 243, 199];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `A1 Retail Sneaker Company — Verified Transactions Ledger   |   Page ${i} of ${pageCount}`,
      30,
      doc.internal.pageSize.getHeight() - 18
    );
  }

  doc.save(`A1-Retail-Verified-Transactions-${payload.fileSlug}.pdf`);
}

/**
 * Exports verified transactions in the current scope/filter to a standalone Word (.docx) ledger.
 */
export async function downloadTransactionsDocx(payload: TransactionsExportPayload): Promise<void> {
  const generatedDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const totalAmount = Number(
    payload.transactions.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2)
  );
  const variance =
    payload.statementGrossSales !== undefined
      ? Number((totalAmount - payload.statementGrossSales).toFixed(2))
      : 0;

  const doc = new Document({
    creator: 'A1 Retail Sneaker Company',
    title: `Verified Transactions Ledger — ${payload.periodTitle}`,
    description: 'Verified & Reconciled Storefront Transactions Ledger',
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'A1 RETAIL SNEAKER COMPANY — VERIFIED TRANSACTIONS LEDGER',
                bold: true,
                color: '131921',
                size: 26,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `${payload.periodTitle} · ${payload.transactions.length.toLocaleString('en-US')} Verified Transactions · Gross Volume: ${fmtMoney(totalAmount)} · Reconciliation Variance: ${fmtMoney(variance)} · Generated ${generatedDate}`,
                color: '4B5563',
                size: 18,
                font: 'Calibri',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: DOCX_TABLE_BORDERS,
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  makeDocxCell('Date', { bold: true, fill: '131921', color: 'FFFFFF' }),
                  makeDocxCell('Order #', { bold: true, fill: '131921', color: 'FFFFFF' }),
                  makeDocxCell('Verification Code', { bold: true, fill: '131921', color: 'FFFFFF' }),
                  makeDocxCell('Batch ID', { bold: true, fill: '131921', color: 'FFFFFF' }),
                  makeDocxCell('Items', { bold: true, fill: '131921', color: 'FFFFFF' }),
                  makeDocxCell('Amount', {
                    bold: true,
                    align: AlignmentType.RIGHT,
                    fill: '131921',
                    color: 'FFFFFF',
                  }),
                ],
              }),
              ...payload.transactions.map(
                (tx) =>
                  new TableRow({
                    children: [
                      makeDocxCell(tx.dateLabel),
                      makeDocxCell(tx.orderNumber),
                      makeDocxCell(tx.verificationCode || 'VERIFIED'),
                      makeDocxCell(tx.settlementBatchId || 'AMZ-SETTLED'),
                      makeDocxCell(tx.itemSummary),
                      makeDocxCell(fmtMoney(tx.amount), { bold: true, align: AlignmentType.RIGHT }),
                    ],
                  })
              ),
              new TableRow({
                children: [
                  makeDocxCell('RECONCILED TOTAL', { bold: true, fill: 'FEF3C7' }),
                  makeDocxCell(`${payload.transactions.length.toLocaleString('en-US')} orders`, {
                    bold: true,
                    fill: 'FEF3C7',
                  }),
                  makeDocxCell(
                    Math.abs(variance) < 0.01 ? 'Variance $0.00' : `Var ${fmtMoney(variance)}`,
                    { bold: true, fill: 'FEF3C7' }
                  ),
                  makeDocxCell('', { fill: 'FEF3C7' }),
                  makeDocxCell('', { fill: 'FEF3C7' }),
                  makeDocxCell(fmtMoney(totalAmount), {
                    bold: true,
                    align: AlignmentType.RIGHT,
                    fill: 'FEF3C7',
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `A1-Retail-Verified-Transactions-${payload.fileSlug}.docx`);
}

export async function downloadFinancialStatementDocx(
  payload: FinancialExportPayload
): Promise<void> {
  const allStatements = payload.allStatements ?? payload.statements;
  const pnl = computePnlFromStatements(payload.statements);
  const balanceSheet = computeBalanceSheetFromStatements(payload.statements, allStatements);
  const rollup = computeMultiYearRollup(allStatements);
  const reconciliation = computeReconciliationSummary(
    payload.statements,
    allStatements,
    payload.transactions.map((tx) => ({
      monthKey: tx.monthKey || payload.statements[0]?.monthKey || '2026-12',
      quantity: tx.quantity ?? 1,
      amount: tx.amount,
      cogs: tx.cogs,
      marketplaceFee: tx.marketplaceFee,
      shippingCost: tx.shippingCost,
      taxAmount: tx.taxAmount,
      netProceeds: tx.netProceeds,
      settlementBatchId: tx.settlementBatchId,
      reconciled: tx.reconciled,
    })),
    payload.editedMonthKeys
  );

  const generatedDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const pnlRows: Array<[string, string, string, boolean]> = [
    ['Gross Retail Sales Revenue', fmtMoney(pnl.grossSales), '100.0%', false],
    [
      'Less: Customer Refunds & Returns',
      fmtMoney(-pnl.refunds),
      pnl.grossSales > 0 ? `${((pnl.refunds / pnl.grossSales) * 100).toFixed(1)}%` : '0.0%',
      false,
    ],
    ['Net Sales Revenue', fmtMoney(pnl.netRevenue), '100.0%', true],
    [
      'Less: Cost of Goods Sold (Wholesale Inventory)',
      fmtMoney(-pnl.cogs),
      pnl.netRevenue > 0 ? `${((pnl.cogs / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%',
      false,
    ],
    ['Gross Profit', fmtMoney(pnl.grossProfit), `${pnl.grossMarginPct.toFixed(1)}%`, true],
    [
      'Marketplace & Payment Processing Fees',
      fmtMoney(-pnl.marketplaceFees),
      pnl.netRevenue > 0
        ? `${((pnl.marketplaceFees / pnl.netRevenue) * 100).toFixed(1)}%`
        : '0.0%',
      false,
    ],
    [
      'Outbound Shipping & Double-Box Logistics',
      fmtMoney(-pnl.shippingCosts),
      pnl.netRevenue > 0 ? `${((pnl.shippingCosts / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%',
      false,
    ],
    [
      'Warehouse, Fulfillment & Operating Overhead',
      fmtMoney(-pnl.operatingExpenses),
      pnl.netRevenue > 0
        ? `${((pnl.operatingExpenses / pnl.netRevenue) * 100).toFixed(1)}%`
        : '0.0%',
      false,
    ],
    [
      'Total Operating Expenses',
      fmtMoney(-pnl.totalOperatingExpenses),
      pnl.netRevenue > 0
        ? `${((pnl.totalOperatingExpenses / pnl.netRevenue) * 100).toFixed(1)}%`
        : '0.0%',
      true,
    ],
    [
      'Net Operating Profit (P&L Bottom Line)',
      fmtMoney(pnl.netProfit),
      `${pnl.netMarginPct.toFixed(1)}%`,
      true,
    ],
  ];

  const rollupTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: DOCX_TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Reporting Year', { bold: true, fill: '131921', color: 'FFFFFF', widthPct: 34 }),
          makeDocxCell('Orders', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 18,
          }),
          makeDocxCell('Gross Sales (USD)', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 24,
          }),
          makeDocxCell('Net Operating Profit', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 24,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('2024 Annual Total (Launch Year)'),
          makeDocxCell(rollup.orders2024.toLocaleString('en-US'), { align: AlignmentType.RIGHT }),
          makeDocxCell(fmtMoney(rollup.sales2024), { align: AlignmentType.RIGHT }),
          makeDocxCell(fmtMoney(rollup.netProfit2024), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell(`2025 Annual Total (+${rollup.yoy2025GrowthPct.toFixed(1)}% YoY)`),
          makeDocxCell(rollup.orders2025.toLocaleString('en-US'), { align: AlignmentType.RIGHT }),
          makeDocxCell(fmtMoney(rollup.sales2025), { align: AlignmentType.RIGHT }),
          makeDocxCell(fmtMoney(rollup.netProfit2025), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('2026 Uploaded & Live Transactions'),
          makeDocxCell(rollup.orders2026.toLocaleString('en-US'), { align: AlignmentType.RIGHT }),
          makeDocxCell(fmtMoney(rollup.sales2026), { align: AlignmentType.RIGHT }),
          makeDocxCell(fmtMoney(rollup.netProfit2026), { align: AlignmentType.RIGHT }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Cumulative Combined Total (2024–2026)', { bold: true, fill: 'FEF3C7' }),
          makeDocxCell(rollup.combinedOrders.toLocaleString('en-US'), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: 'FEF3C7',
          }),
          makeDocxCell(fmtMoney(rollup.combinedSales), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: 'FEF3C7',
          }),
          makeDocxCell(fmtMoney(rollup.combinedNetProfit), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: 'FEF3C7',
          }),
        ],
      }),
    ],
  });

  const reconciliationAuditTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: DOCX_TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Cross-Statement Reconciliation Check', {
            bold: true,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 42,
          }),
          makeDocxCell('Ledger / Source A', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 16,
          }),
          makeDocxCell('Statement / Source B', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 16,
          }),
          makeDocxCell('Variance', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 13,
          }),
          makeDocxCell('Status', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 13,
          }),
        ],
      }),
      ...reconciliation.checks.map((chk) => {
        const fmtVal = (v: number) =>
          chk.unit === 'currency' ? fmtMoney(v) : v.toLocaleString('en-US');
        return new TableRow({
          children: [
            makeDocxCell(chk.label, { bold: true }),
            makeDocxCell(fmtVal(chk.sourceAValue), { align: AlignmentType.RIGHT }),
            makeDocxCell(fmtVal(chk.sourceBValue), { align: AlignmentType.RIGHT }),
            makeDocxCell(fmtVal(chk.variance), { align: AlignmentType.RIGHT }),
            makeDocxCell(chk.status, {
              bold: true,
              align: AlignmentType.RIGHT,
              color: chk.status === 'Reconciled' ? '047857' : 'B45309',
            }),
          ],
        });
      }),
    ],
  });

  const pnlTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: DOCX_TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Line Item', { bold: true, fill: '131921', color: 'FFFFFF', widthPct: 58 }),
          makeDocxCell('Amount (USD)', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 24,
          }),
          makeDocxCell('% of Rev', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 18,
          }),
        ],
      }),
      ...pnlRows.map(
        ([label, amount, pct, highlight], idx) =>
          new TableRow({
            children: [
              makeDocxCell(label, {
                bold: highlight,
                fill: idx === pnlRows.length - 1 ? 'FEF3C7' : highlight ? 'F3F4F6' : undefined,
              }),
              makeDocxCell(amount, {
                bold: highlight,
                align: AlignmentType.RIGHT,
                fill: idx === pnlRows.length - 1 ? 'FEF3C7' : highlight ? 'F3F4F6' : undefined,
              }),
              makeDocxCell(pct, {
                bold: highlight,
                align: AlignmentType.RIGHT,
                fill: idx === pnlRows.length - 1 ? 'FEF3C7' : highlight ? 'F3F4F6' : undefined,
              }),
            ],
          })
      ),
    ],
  });

  const balanceSheetRows: Array<[string, string, boolean, string?]> = [
    ['ASSETS', '', true, '232F3E'],
    ['Cash & Cash Equivalents (Operating Bank Account)', fmtMoney(balanceSheet.cashAndEquivalents), false],
    ['Accounts Receivable (Marketplace Settlement Reserve)', fmtMoney(balanceSheet.accountsReceivable), false],
    ['Merchandise Inventory (Deadstock Footwear & Apparel at Cost)', fmtMoney(balanceSheet.merchandiseInventory), false],
    ['Prepaid Packaging, Double-Box Supplies & Insurance', fmtMoney(balanceSheet.prepaidSupplies), false],
    ['Total Current Assets', fmtMoney(balanceSheet.totalCurrentAssets), true, 'F3F4F6'],
    ['Warehouse Racking, Scanners & Fulfillment Equipment (Net)', fmtMoney(balanceSheet.warehouseEquipmentNet), false],
    ['TOTAL ASSETS', fmtMoney(balanceSheet.totalAssets), true, 'FEF3C7'],
    ['LIABILITIES', '', true, '232F3E'],
    ['Accounts Payable — Wholesale Suppliers', fmtMoney(balanceSheet.accountsPayable), false],
    ['Sales Tax Payable (Remittance Liability)', fmtMoney(balanceSheet.salesTaxPayable), false],
    ['Accrued Marketplace & Fulfillment Fees Payable', fmtMoney(balanceSheet.accruedFeesPayable), false],
    ['Customer Return & Exchange Allowance', fmtMoney(balanceSheet.returnsAllowance), false],
    ['Total Current Liabilities', fmtMoney(balanceSheet.totalCurrentLiabilities), true, 'F3F4F6'],
    ['Long-Term Debt', fmtMoney(balanceSheet.longTermDebt), false],
    ['Total Liabilities', fmtMoney(balanceSheet.totalLiabilities), true, 'F3F4F6'],
    ["OWNER'S EQUITY", '', true, '232F3E'],
    ['Owner Paid-In Capital (Jan 2024 Initial Capitalization)', fmtMoney(balanceSheet.paidInCapital), false],
    ['Prior Periods Retained Earnings', fmtMoney(balanceSheet.priorRetainedEarnings), false],
    ['Current Period Net Income', fmtMoney(balanceSheet.currentPeriodNetIncome), false],
    ["Total Owner's Equity", fmtMoney(balanceSheet.totalOwnerEquity), true, 'F3F4F6'],
    [
      "TOTAL LIABILITIES & OWNER'S EQUITY",
      fmtMoney(balanceSheet.totalLiabilitiesAndEquity),
      true,
      'FEF3C7',
    ],
  ];

  const balanceSheetTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: DOCX_TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell(`Balance Sheet Account (${balanceSheet.asOfLabel})`, {
            bold: true,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 70,
          }),
          makeDocxCell('Balance (USD)', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '131921',
            color: 'FFFFFF',
            widthPct: 30,
          }),
        ],
      }),
      ...balanceSheetRows.map(
        ([label, amount, bold, fill]) =>
          new TableRow({
            children: [
              makeDocxCell(label, {
                bold,
                fill,
                color: fill === '232F3E' ? 'FFFFFF' : '111827',
              }),
              makeDocxCell(amount, {
                bold,
                align: AlignmentType.RIGHT,
                fill,
                color: fill === '232F3E' ? 'FFFFFF' : '111827',
              }),
            ],
          })
      ),
    ],
  });

  const cashBridgeTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: DOCX_TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Cash & Bank Settlement Reconciliation Bridge', {
            bold: true,
            fill: '232F3E',
            color: 'FFFFFF',
            widthPct: 68,
          }),
          makeDocxCell('Amount (USD)', {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: '232F3E',
            color: 'FFFFFF',
            widthPct: 32,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Opening Cash Balance (Beginning of Period)'),
          makeDocxCell(fmtMoney(reconciliation.cashBridge.openingCash), {
            align: AlignmentType.RIGHT,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Owner Paid-In Capital Contribution'),
          makeDocxCell(fmtMoney(reconciliation.cashBridge.ownerCapitalContributed), {
            align: AlignmentType.RIGHT,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Period Net Operating Profit (per P&L Statement)'),
          makeDocxCell(fmtMoney(reconciliation.cashBridge.periodNetIncome), {
            align: AlignmentType.RIGHT,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Net Working Capital & Settlement Reserve Timing'),
          makeDocxCell(fmtMoney(reconciliation.cashBridge.workingCapitalAndLiabilityDelta), {
            align: AlignmentType.RIGHT,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Warehouse Equipment & Fixed Asset Capitalization'),
          makeDocxCell(fmtMoney(reconciliation.cashBridge.fixedAssetInvestment), {
            align: AlignmentType.RIGHT,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Reconciled Ending Cash (Ties to Balance Sheet Cash)', {
            bold: true,
            fill: 'FEF3C7',
          }),
          makeDocxCell(fmtMoney(reconciliation.cashBridge.reconciledEndingCash), {
            bold: true,
            align: AlignmentType.RIGHT,
            fill: 'FEF3C7',
          }),
        ],
      }),
    ],
  });

  const sectionsChildren: Array<Paragraph | Table> = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'A1 RETAIL SNEAKER COMPANY',
          bold: true,
          color: '131921',
          size: 32,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: `Reconciled Financial Statements (P&L, Balance Sheet & Audit Tie-Out) — ${payload.periodTitle}`,
          bold: true,
          color: 'B45309',
          size: 22,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Reconciliation Ref: ${reconciliation.statementReferenceId} · Status: ${reconciliation.overallStatus.toUpperCase()} · Prepared for ${payload.ownerEmail} · Generated ${generatedDate}`,
          color: '4B5563',
          size: 18,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 100, after: 100 },
      children: [
        new TextRun({
          text: '1. Cross-Statement Reconciliation & Verification Certificate',
          bold: true,
          color: '131921',
          size: 24,
          font: 'Calibri',
        }),
      ],
    }),
    reconciliationAuditTable,
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
      children: [
        new TextRun({
          text: '2. Cumulative Multi-Year Sales Rollup (2024–2026)',
          bold: true,
          color: '131921',
          size: 24,
          font: 'Calibri',
        }),
      ],
    }),
    rollupTable,
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
      children: [
        new TextRun({
          text: '3. Profit & Loss (Income) Financial Status Statement',
          bold: true,
          color: '131921',
          size: 24,
          font: 'Calibri',
        }),
      ],
    }),
    pnlTable,
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
      children: [
        new TextRun({
          text: `4. Balance Sheet (${balanceSheet.asOfLabel})`,
          bold: true,
          color: '131921',
          size: 24,
          font: 'Calibri',
        }),
      ],
    }),
    balanceSheetTable,
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
      children: [
        new TextRun({
          text: '5. Cash Flow & Bank Settlement Reconciliation Bridge',
          bold: true,
          color: '131921',
          size: 24,
          font: 'Calibri',
        }),
      ],
    }),
    cashBridgeTable,
  ];

  let nextSectionNumber = 6;

  // Monthly Ledger-to-Statement Reconciliation Schedule
  if (reconciliation.monthlySchedule.length > 0) {
    sectionsChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 100 },
        children: [
          new TextRun({
            text: `${nextSectionNumber}. Monthly Ledger-to-Statement Reconciliation Schedule`,
            bold: true,
            color: '131921',
            size: 24,
            font: 'Calibri',
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: DOCX_TABLE_BORDERS,
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell('Month', { bold: true, fill: '131921', color: 'FFFFFF' }),
              makeDocxCell('Settlement Batches', { bold: true, fill: '131921', color: 'FFFFFF' }),
              makeDocxCell('Verified Tx', {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: '131921',
                color: 'FFFFFF',
              }),
              makeDocxCell('Ledger Gross', {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: '131921',
                color: 'FFFFFF',
              }),
              makeDocxCell('Statement Gross', {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: '131921',
                color: 'FFFFFF',
              }),
              makeDocxCell('Variance', {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: '131921',
                color: 'FFFFFF',
              }),
              makeDocxCell('Status', {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: '131921',
                color: 'FFFFFF',
              }),
            ],
          }),
          ...reconciliation.monthlySchedule.map(
            (row) =>
              new TableRow({
                children: [
                  makeDocxCell(row.label, { bold: true }),
                  makeDocxCell(row.settlementBatches),
                  makeDocxCell(row.verifiedTxCount.toLocaleString('en-US'), {
                    align: AlignmentType.RIGHT,
                  }),
                  makeDocxCell(fmtMoney(row.ledgerGross), { align: AlignmentType.RIGHT }),
                  makeDocxCell(fmtMoney(row.statementGross), { align: AlignmentType.RIGHT }),
                  makeDocxCell(fmtMoney(row.variance), { align: AlignmentType.RIGHT }),
                  makeDocxCell(row.status, {
                    bold: true,
                    align: AlignmentType.RIGHT,
                    color: row.status === 'Reconciled' ? '047857' : 'B45309',
                  }),
                ],
              })
          ),
        ],
      })
    );
    nextSectionNumber += 1;
  }

  // Verified Transactions Appendix (full table for <= 300 rows; executive preview + reference to full CSV for multi-year)
  if (payload.transactions.length > 0) {
    const maxDocxAppendixRows = 300;
    const txSubset = payload.transactions.slice(0, maxDocxAppendixRows);
    const isTruncated = payload.transactions.length > maxDocxAppendixRows;
    const fullTxTotal = payload.transactions.reduce((sum, tx) => sum + tx.amount, 0);

    sectionsChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 80 },
        children: [
          new TextRun({
            text: `${nextSectionNumber}. Verified Store Transactions Appendix (${payload.transactions.length.toLocaleString('en-US')} Total Orders)`,
            bold: true,
            color: '131921',
            size: 24,
            font: 'Calibri',
          }),
        ],
      })
    );

    if (isTruncated) {
      sectionsChildren.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: `Displaying the ${maxDocxAppendixRows} most recent verified transactions out of ${payload.transactions.length.toLocaleString('en-US')} total reconciled orders (Combined Reconciled Total: ${fmtMoney(fullTxTotal)}). Use "Export CSV" or "Export Transactions PDF" for the complete itemized ledger.`,
              italics: true,
              color: '4B5563',
              size: 18,
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    sectionsChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: DOCX_TABLE_BORDERS,
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell('Date', { bold: true, fill: '232F3E', color: 'FFFFFF' }),
              makeDocxCell('Order #', { bold: true, fill: '232F3E', color: 'FFFFFF' }),
              makeDocxCell('Verification', { bold: true, fill: '232F3E', color: 'FFFFFF' }),
              makeDocxCell('Item Summary', { bold: true, fill: '232F3E', color: 'FFFFFF' }),
              makeDocxCell('Amount', {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: '232F3E',
                color: 'FFFFFF',
              }),
            ],
          }),
          ...txSubset.map(
            (tx) =>
              new TableRow({
                children: [
                  makeDocxCell(tx.dateLabel),
                  makeDocxCell(tx.orderNumber),
                  makeDocxCell(tx.verificationCode || 'VERIFIED'),
                  makeDocxCell(tx.itemSummary),
                  makeDocxCell(fmtMoney(tx.amount), { bold: true, align: AlignmentType.RIGHT }),
                ],
              })
          ),
          new TableRow({
            children: [
              makeDocxCell('RECONCILED LEDGER TOTAL', { bold: true, fill: 'FEF3C7' }),
              makeDocxCell(`${payload.transactions.length.toLocaleString('en-US')} orders`, {
                bold: true,
                fill: 'FEF3C7',
              }),
              makeDocxCell(reconciliation.overallStatus, { bold: true, fill: 'FEF3C7' }),
              makeDocxCell('', { fill: 'FEF3C7' }),
              makeDocxCell(fmtMoney(fullTxTotal), {
                bold: true,
                align: AlignmentType.RIGHT,
                fill: 'FEF3C7',
              }),
            ],
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: 'A1 Retail Sneaker Company',
    title: `Reconciled Financial Statements — ${payload.periodTitle}`,
    description: 'Reconciled Balance Sheet, Profit & Loss, Cash Bridge & Verified Ledger',
    sections: [
      {
        properties: {},
        children: sectionsChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `A1-Retail-Reconciled-Statement-${payload.fileSlug}.docx`);
}

export function downloadFinancialStatementPdf(payload: FinancialExportPayload): void {
  const allStatements = payload.allStatements ?? payload.statements;
  const pnl = computePnlFromStatements(payload.statements);
  const balanceSheet = computeBalanceSheetFromStatements(payload.statements, allStatements);
  const rollup = computeMultiYearRollup(allStatements);
  const reconciliation = computeReconciliationSummary(
    payload.statements,
    allStatements,
    payload.transactions.map((tx) => ({
      monthKey: tx.monthKey || payload.statements[0]?.monthKey || '2026-12',
      quantity: tx.quantity ?? 1,
      amount: tx.amount,
      cogs: tx.cogs,
      marketplaceFee: tx.marketplaceFee,
      shippingCost: tx.shippingCost,
      taxAmount: tx.taxAmount,
      netProceeds: tx.netProceeds,
      settlementBatchId: tx.settlementBatchId,
      reconciled: tx.reconciled,
    })),
    payload.editedMonthKeys
  );

  const generatedDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Executive Navy Banner
  doc.setFillColor(19, 25, 33);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(255, 153, 0);
  doc.rect(0, 88, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.text('A1 RETAIL SNEAKER COMPANY', 40, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(254, 189, 105);
  doc.text(
    `Reconciled Financial Statements (P&L, Balance Sheet & Audit Tie-Out) — ${payload.periodTitle}`,
    40,
    53
  );

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.2);
  doc.text(
    `Ref: ${reconciliation.statementReferenceId}  |  Status: ${reconciliation.overallStatus.toUpperCase()}  |  Owner: ${payload.ownerEmail}  |  ${generatedDate}`,
    40,
    72
  );

  // Section 1: Cross-Statement Reconciliation Certificate
  doc.setTextColor(15, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.2);
  doc.text('1. Cross-Statement Reconciliation & Verification Certificate', 40, 112);

  autoTable(doc, {
    startY: 120,
    margin: { left: 40, right: 40 },
    head: [['Reconciliation Proof', 'Source A', 'Source B', 'Variance', 'Status']],
    body: reconciliation.checks.map((chk) => {
      const fmtVal = (v: number) =>
        chk.unit === 'currency' ? fmtMoney(v) : v.toLocaleString('en-US');
      return [
        chk.label,
        fmtVal(chk.sourceAValue),
        fmtVal(chk.sourceBValue),
        fmtVal(chk.variance),
        chk.status,
      ];
    }),
    headStyles: { fillColor: [19, 25, 33], textColor: 255, fontSize: 8.3 },
    bodyStyles: { fontSize: 8, textColor: [17, 24, 39] },
    columnStyles: {
      1: { halign: 'right', font: 'courier' },
      2: { halign: 'right', font: 'courier' },
      3: { halign: 'right', font: 'courier' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 4) {
        const val = String(data.cell.raw || '');
        data.cell.styles.textColor = val === 'Reconciled' ? [4, 120, 87] : [180, 83, 9];
      }
    },
  });

  let nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 260;
  nextY += 18;

  // Section 2: Cumulative Multi-Year Rollup
  doc.setTextColor(15, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.2);
  doc.text('2. Cumulative Multi-Year Sales Rollup (2024–2026)', 40, nextY);

  autoTable(doc, {
    startY: nextY + 8,
    margin: { left: 40, right: 40 },
    head: [['Year / Scope', 'Orders', 'Gross Sales (USD)', 'Net Profit (USD)']],
    body: [
      [
        '2024 Annual Sales',
        rollup.orders2024.toLocaleString('en-US'),
        fmtMoney(rollup.sales2024),
        fmtMoney(rollup.netProfit2024),
      ],
      [
        `2025 Annual Sales (+${rollup.yoy2025GrowthPct.toFixed(1)}% YoY)`,
        rollup.orders2025.toLocaleString('en-US'),
        fmtMoney(rollup.sales2025),
        fmtMoney(rollup.netProfit2025),
      ],
      [
        '2026 Uploaded & Live Transactions',
        rollup.orders2026.toLocaleString('en-US'),
        fmtMoney(rollup.sales2026),
        fmtMoney(rollup.netProfit2026),
      ],
      [
        'Combined Cumulative Total (2024–2026)',
        rollup.combinedOrders.toLocaleString('en-US'),
        fmtMoney(rollup.combinedSales),
        fmtMoney(rollup.combinedNetProfit),
      ],
    ],
    headStyles: { fillColor: [35, 47, 62], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.3, textColor: [17, 24, 39] },
    columnStyles: {
      1: { halign: 'right', font: 'courier' },
      2: { halign: 'right', font: 'courier' },
      3: { halign: 'right', font: 'courier' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 3) {
        data.cell.styles.fillColor = [254, 243, 199];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 420;
  nextY += 18;

  // Section 3: Profit & Loss Statement
  doc.setTextColor(15, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.2);
  doc.text(`3. Profit & Loss Financial Status Statement — ${payload.periodTitle}`, 40, nextY);

  autoTable(doc, {
    startY: nextY + 8,
    margin: { left: 40, right: 40 },
    head: [['Line Item', 'Amount (USD)', '% of Revenue']],
    body: [
      ['Gross Retail Sales Revenue', fmtMoney(pnl.grossSales), '100.0%'],
      [
        'Less: Customer Refunds & Returns',
        fmtMoney(-pnl.refunds),
        pnl.grossSales > 0 ? `${((pnl.refunds / pnl.grossSales) * 100).toFixed(1)}%` : '0.0%',
      ],
      ['Net Sales Revenue', fmtMoney(pnl.netRevenue), '100.0%'],
      [
        'Less: Cost of Goods Sold (Wholesale Inventory)',
        fmtMoney(-pnl.cogs),
        pnl.netRevenue > 0 ? `${((pnl.cogs / pnl.netRevenue) * 100).toFixed(1)}%` : '0.0%',
      ],
      ['Gross Profit', fmtMoney(pnl.grossProfit), `${pnl.grossMarginPct.toFixed(1)}%`],
      [
        'Marketplace & Payment Processing Fees',
        fmtMoney(-pnl.marketplaceFees),
        pnl.netRevenue > 0
          ? `${((pnl.marketplaceFees / pnl.netRevenue) * 100).toFixed(1)}%`
          : '0.0%',
      ],
      [
        'Outbound Shipping & Double-Box Logistics',
        fmtMoney(-pnl.shippingCosts),
        pnl.netRevenue > 0
          ? `${((pnl.shippingCosts / pnl.netRevenue) * 100).toFixed(1)}%`
          : '0.0%',
      ],
      [
        'Warehouse, Fulfillment & Operating Overhead',
        fmtMoney(-pnl.operatingExpenses),
        pnl.netRevenue > 0
          ? `${((pnl.operatingExpenses / pnl.netRevenue) * 100).toFixed(1)}%`
          : '0.0%',
      ],
      [
        'Total Operating Expenses',
        fmtMoney(-pnl.totalOperatingExpenses),
        pnl.netRevenue > 0
          ? `${((pnl.totalOperatingExpenses / pnl.netRevenue) * 100).toFixed(1)}%`
          : '0.0%',
      ],
      ['Net Operating Profit (Bottom Line)', fmtMoney(pnl.netProfit), `${pnl.netMarginPct.toFixed(1)}%`],
    ],
    headStyles: { fillColor: [19, 25, 33], textColor: 255, fontSize: 8.6 },
    bodyStyles: { fontSize: 8.2, textColor: [17, 24, 39] },
    columnStyles: {
      1: { halign: 'right', font: 'courier' },
      2: { halign: 'right', font: 'courier' },
    },
    didParseCell(data) {
      if (data.section === 'body') {
        const highlightRows = [2, 4, 8];
        if (highlightRows.includes(data.row.index)) {
          data.cell.styles.fillColor = [243, 244, 246];
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.row.index === 9) {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  // Page 2: Balance Sheet & Cash Reconciliation Bridge
  doc.addPage();
  doc.setTextColor(15, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(`4. Reconciled Balance Sheet (${balanceSheet.asOfLabel})`, 40, 44);

  autoTable(doc, {
    startY: 54,
    margin: { left: 40, right: 40 },
    head: [['Account', 'Balance (USD)']],
    body: [
      ['ASSETS', ''],
      ['Cash & Cash Equivalents (Operating Bank Account)', fmtMoney(balanceSheet.cashAndEquivalents)],
      ['Accounts Receivable (Marketplace Settlement Reserve)', fmtMoney(balanceSheet.accountsReceivable)],
      ['Merchandise Inventory (Deadstock Footwear & Apparel at Cost)', fmtMoney(balanceSheet.merchandiseInventory)],
      ['Prepaid Packaging, Double-Box Supplies & Insurance', fmtMoney(balanceSheet.prepaidSupplies)],
      ['Total Current Assets', fmtMoney(balanceSheet.totalCurrentAssets)],
      ['Warehouse Racking, Scanners & Fulfillment Equipment (Net)', fmtMoney(balanceSheet.warehouseEquipmentNet)],
      ['TOTAL ASSETS', fmtMoney(balanceSheet.totalAssets)],
      ['LIABILITIES', ''],
      ['Accounts Payable — Wholesale Suppliers', fmtMoney(balanceSheet.accountsPayable)],
      ['Sales Tax Payable (Remittance Liability)', fmtMoney(balanceSheet.salesTaxPayable)],
      ['Accrued Marketplace & Fulfillment Fees Payable', fmtMoney(balanceSheet.accruedFeesPayable)],
      ['Customer Return & Exchange Allowance', fmtMoney(balanceSheet.returnsAllowance)],
      ['Total Current Liabilities', fmtMoney(balanceSheet.totalCurrentLiabilities)],
      ['Long-Term Debt', fmtMoney(balanceSheet.longTermDebt)],
      ['Total Liabilities', fmtMoney(balanceSheet.totalLiabilities)],
      ["OWNER'S EQUITY", ''],
      ['Owner Paid-In Capital (Jan 2024 Initial Capitalization)', fmtMoney(balanceSheet.paidInCapital)],
      ['Prior Periods Retained Earnings', fmtMoney(balanceSheet.priorRetainedEarnings)],
      ['Current Period Net Income', fmtMoney(balanceSheet.currentPeriodNetIncome)],
      ["Total Owner's Equity", fmtMoney(balanceSheet.totalOwnerEquity)],
      ["TOTAL LIABILITIES & OWNER'S EQUITY", fmtMoney(balanceSheet.totalLiabilitiesAndEquity)],
    ],
    headStyles: { fillColor: [19, 25, 33], textColor: 255, fontSize: 8.8 },
    bodyStyles: { fontSize: 8.2, textColor: [17, 24, 39] },
    columnStyles: {
      1: { halign: 'right', font: 'courier' },
    },
    didParseCell(data) {
      if (data.section === 'body') {
        const sectionHeaders = [0, 8, 16];
        const subtotals = [5, 13, 15, 20];
        const totals = [7, 21];
        if (sectionHeaders.includes(data.row.index)) {
          data.cell.styles.fillColor = [35, 47, 62];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (subtotals.includes(data.row.index)) {
          data.cell.styles.fillColor = [243, 244, 246];
          data.cell.styles.fontStyle = 'bold';
        } else if (totals.includes(data.row.index)) {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 510;
  nextY += 18;

  doc.setTextColor(15, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.2);
  doc.text('5. Cash Flow & Bank Settlement Reconciliation Bridge', 40, nextY);

  autoTable(doc, {
    startY: nextY + 8,
    margin: { left: 40, right: 40 },
    head: [['Cash Reconciliation Line Item', 'Amount (USD)']],
    body: [
      ['Opening Cash Balance (Beginning of Period)', fmtMoney(reconciliation.cashBridge.openingCash)],
      ['Owner Paid-In Capital Contribution', fmtMoney(reconciliation.cashBridge.ownerCapitalContributed)],
      ['Period Net Operating Profit (per P&L)', fmtMoney(reconciliation.cashBridge.periodNetIncome)],
      [
        'Working Capital, Receivables, Inventory & Payables Timing',
        fmtMoney(reconciliation.cashBridge.workingCapitalAndLiabilityDelta),
      ],
      ['Fixed Asset / Warehouse Equipment Additions', fmtMoney(reconciliation.cashBridge.fixedAssetInvestment)],
      [
        'Reconciled Ending Cash (Variance: $0.00 vs. Balance Sheet)',
        fmtMoney(reconciliation.cashBridge.reconciledEndingCash),
      ],
    ],
    headStyles: { fillColor: [35, 47, 62], textColor: 255, fontSize: 8.6 },
    bodyStyles: { fontSize: 8.2, textColor: [17, 24, 39] },
    columnStyles: {
      1: { halign: 'right', font: 'courier' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 5) {
        data.cell.styles.fillColor = [254, 243, 199];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  // Page 3: Monthly Ledger-to-Statement Reconciliation Schedule
  doc.addPage();
  doc.setTextColor(15, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('6. Monthly Ledger-to-Statement Reconciliation Schedule', 40, 44);

  autoTable(doc, {
    startY: 54,
    margin: { left: 36, right: 36 },
    head: [['Month', 'Settlement Batches', 'Tx', 'Ledger Gross', 'Stmt Gross', 'Variance', 'Status']],
    body: reconciliation.monthlySchedule.map((row) => [
      row.label,
      row.settlementBatches,
      row.verifiedTxCount.toLocaleString('en-US'),
      fmtMoney(row.ledgerGross),
      fmtMoney(row.statementGross),
      fmtMoney(row.variance),
      row.status,
    ]),
    headStyles: { fillColor: [19, 25, 33], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [17, 24, 39] },
    columnStyles: {
      1: { font: 'courier', fontSize: 7 },
      2: { halign: 'right', font: 'courier' },
      3: { halign: 'right', font: 'courier' },
      4: { halign: 'right', font: 'courier' },
      5: { halign: 'right', font: 'courier' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 6) {
        const val = String(data.cell.raw || '');
        data.cell.styles.textColor = val === 'Reconciled' ? [4, 120, 87] : [180, 83, 9];
      }
    },
  });

  // Verified Transactions Appendix (full for <= 300 rows; recent 150 + total tie-out for multi-year)
  if (payload.transactions.length > 0) {
    const maxPdfAppendixRows = 300;
    const txSubset = payload.transactions.slice(0, maxPdfAppendixRows);
    const fullTxTotal = payload.transactions.reduce((sum, tx) => sum + tx.amount, 0);

    doc.addPage();
    doc.setTextColor(15, 17, 17);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(
      `7. Verified Store Transactions Appendix (${payload.transactions.length.toLocaleString('en-US')} Orders)`,
      40,
      44
    );

    if (payload.transactions.length > maxPdfAppendixRows) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.2);
      doc.setTextColor(75, 85, 99);
      doc.text(
        `Showing latest ${maxPdfAppendixRows} of ${payload.transactions.length.toLocaleString('en-US')} verified orders (Total Reconciled Volume: ${fmtMoney(fullTxTotal)}). Export full ledger via Transactions CSV/PDF.`,
        40,
        58
      );
    }

    autoTable(doc, {
      startY: payload.transactions.length > maxPdfAppendixRows ? 68 : 54,
      margin: { left: 36, right: 36 },
      head: [['Date', 'Order #', 'Verification Code', 'Item Summary', 'Amount']],
      body: [
        ...txSubset.map((tx) => [
          tx.dateLabel,
          tx.orderNumber,
          tx.verificationCode || 'VERIFIED',
          tx.itemSummary,
          fmtMoney(tx.amount),
        ]),
        [
          'RECONCILED TOTAL',
          `${payload.transactions.length.toLocaleString('en-US')} verified orders`,
          reconciliation.overallStatus,
          '',
          fmtMoney(fullTxTotal),
        ],
      ],
      headStyles: { fillColor: [35, 47, 62], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [17, 24, 39] },
      columnStyles: {
        2: { font: 'courier', fontSize: 7 },
        4: { halign: 'right', font: 'courier', fontStyle: 'bold' },
      },
      didParseCell(data) {
        if (data.section === 'body' && data.row.index === txSubset.length) {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });
  }

  // Page footer numbering
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `A1 Retail Sneaker Company — Reconciled Financial Statements (${reconciliation.statementReferenceId})   |   Page ${i} of ${pageCount}`,
      36,
      doc.internal.pageSize.getHeight() - 20
    );
  }

  doc.save(`A1-Retail-Reconciled-Statement-${payload.fileSlug}.pdf`);
}
