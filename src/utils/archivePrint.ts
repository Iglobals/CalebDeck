import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../services/firebase';
import { BRAND_CONFIG } from '../config/brand';

export type ArchiveVaultKey =
  | 'orders'
  | 'calebnet'
  | 'riders'
  | 'mart_inventory'
  | 'mart_orders'
  | 'menu'
  | 'food_orders'
  | 'reviews'
  | 'batches'
  | 'all_summary';

export interface ArchivePrintContext {
  preparedBy?: string;
  counts?: Partial<Record<string, number>>;
}

interface ReportKpi {
  label: string;
  value: string;
  sublabel?: string;
}

interface ReportSection {
  title: string;
  columns: string[];
  rows: string[][];
  emptyMessage?: string;
}

interface BrandedArchiveReport {
  documentCode: string;
  title: string;
  subtitle: string;
  badge: string;
  preparedBy: string;
  kpis: ReportKpi[];
  sections: ReportSection[];
  footnote?: string;
}

export const PATH_TO_ARCHIVE_VAULT: Record<string, ArchiveVaultKey> = {
  '/admin/history': 'orders',
  '/admin/calebnet': 'calebnet',
  '/admin/riders': 'riders',
  '/admin/mart/inventory': 'mart_inventory',
  '/admin/mart/orders': 'mart_orders',
  '/admin/menu': 'menu',
  '/admin/orders': 'food_orders',
  '/admin/reviews': 'reviews',
  '/admin/batches': 'batches',
  '/admin/archive': 'all_summary',
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseTimestamp(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value?.seconds === 'number') {
    return new Date(value.seconds * 1000);
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDate(value: any): string {
  const d = parseTimestamp(value);
  if (!d) return '—';
  return d.toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatNaira(value: any): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '₦0';
  return `₦${Math.round(n).toLocaleString('en-NG')}`;
}

function resolveVertical(order: any): 'FASHION' | 'MART' | 'FOOD' {
  const raw = String(
    order?.orderType || order?.vertical || order?.type || order?.category || ''
  ).toUpperCase();
  if (raw.includes('FASHION') || order?.isFashion || order?.fashionItems) return 'FASHION';
  if (raw.includes('MART') || order?.isMart) return 'MART';
  return 'FOOD';
}

async function safeFetchCollection(
  collectionName: string,
  orderField?: string,
  maxDocs = 500
): Promise<any[]> {
  try {
    const ref = collection(db, collectionName);
    const q = orderField
      ? query(ref, orderBy(orderField, 'desc'), limit(maxDocs))
      : query(ref, limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    // Fallback without orderBy in case an index or field is absent
    try {
      const snap = await getDocs(query(collection(db, collectionName), limit(maxDocs)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }
}

let archivePrintLock = false;

function waitNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

export function buildBrandedArchiveFragment(report: BrandedArchiveReport): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://calebdeck.com';
  const logoUrl = `${origin}/calebdeck-logo.jpeg`;
  const generatedAt = new Date().toLocaleString('en-NG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const kpiCards = report.kpis
    .map(
      (k) => `
        <div class="cd-kpi-card">
          <div class="cd-kpi-label">${escapeHtml(k.label)}</div>
          <div class="cd-kpi-value">${escapeHtml(k.value)}</div>
          ${k.sublabel ? `<div class="cd-kpi-sub">${escapeHtml(k.sublabel)}</div>` : ''}
        </div>
      `
    )
    .join('');

  const sectionsHtml = report.sections
    .map((sec) => {
      const headers = sec.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
      const bodyRows =
        sec.rows.length > 0
          ? sec.rows
              .map(
                (row) =>
                  `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
              )
              .join('')
          : `<tr><td colspan="${sec.columns.length}" class="cd-empty-cell">${escapeHtml(
              sec.emptyMessage || 'No historical records found in this vault.'
            )}</td></tr>`;

      return `
        <section class="cd-report-section">
          <div class="cd-section-head">
            <h2>${escapeHtml(sec.title)}</h2>
            <span class="cd-row-count">${sec.rows.length.toLocaleString()} record${
              sec.rows.length === 1 ? '' : 's'
            }</span>
          </div>
          <table>
            <thead><tr>${headers}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </section>
      `;
    })
    .join('');

  return `
    <style>
      .archive-print-root * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .archive-print-page {
        font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
        color: #110C1D;
        background: #FFFFFF;
        line-height: 1.45;
        max-width: 1020px;
        margin: 0 auto;
        padding: 0;
      }
      .archive-print-page .cd-brand-ribbon {
        height: 6px;
        border-radius: 999px;
        background: linear-gradient(90deg, #7C3AED 0%, #5B21B6 65%, #FCD34D 100%);
        margin-bottom: 16px;
      }
      .archive-print-page .cd-letterhead {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        padding-bottom: 16px;
        border-bottom: 2px solid #EDE9FE;
      }
      .archive-print-page .cd-brand-block {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .archive-print-page .cd-brand-logo {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        object-fit: cover;
        border: 2px solid #7C3AED;
        flex-shrink: 0;
      }
      .archive-print-page .cd-brand-wordmark {
        font-size: 22px;
        font-weight: 900;
        letter-spacing: -0.03em;
        color: #110C1D;
        line-height: 1;
      }
      .archive-print-page .cd-brand-wordmark span {
        color: #7C3AED;
      }
      .archive-print-page .cd-brand-attribution {
        font-size: 10.5px;
        font-weight: 700;
        color: #5B21B6;
        margin-top: 4px;
      }
      .archive-print-page .cd-brand-domain {
        font-size: 9.5px;
        color: #6B7280;
        margin-top: 2px;
      }
      .archive-print-page .cd-doc-meta {
        text-align: right;
        font-size: 10.5px;
        color: #4B5563;
        line-height: 1.55;
      }
      .archive-print-page .cd-archive-badge {
        display: inline-block;
        background: #FEF3C7;
        color: #92400E;
        border: 1px solid #F59E0B;
        font-size: 8.5px;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.14em;
        padding: 3px 9px;
        border-radius: 999px;
        margin-bottom: 5px;
      }
      .archive-print-page .cd-doc-code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-weight: 700;
        color: #110C1D;
      }
      .archive-print-page .cd-title-bar {
        margin-top: 16px;
        margin-bottom: 16px;
      }
      .archive-print-page .cd-title-bar h1 {
        margin: 0;
        font-size: 21px;
        font-weight: 900;
        letter-spacing: -0.02em;
        color: #110C1D;
      }
      .archive-print-page .cd-title-bar p {
        margin: 4px 0 0;
        font-size: 11.5px;
        color: #6B7280;
      }
      .archive-print-page .cd-kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
        margin-bottom: 18px;
      }
      .archive-print-page .cd-kpi-card {
        border: 1px solid #E9E3FA;
        background: #FAF8FF;
        border-radius: 10px;
        padding: 10px 12px;
        break-inside: avoid;
      }
      .archive-print-page .cd-kpi-label {
        font-size: 8.5px;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.11em;
        color: #6D28D9;
      }
      .archive-print-page .cd-kpi-value {
        font-size: 18px;
        font-weight: 900;
        color: #110C1D;
        margin-top: 4px;
        letter-spacing: -0.02em;
      }
      .archive-print-page .cd-kpi-sub {
        font-size: 9.5px;
        color: #6B7280;
        margin-top: 2px;
      }
      .archive-print-page .cd-report-section {
        margin-top: 18px;
      }
      .archive-print-page .cd-section-head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 7px;
        break-after: avoid;
      }
      .archive-print-page .cd-section-head h2 {
        margin: 0;
        font-size: 13px;
        font-weight: 900;
        color: #110C1D;
      }
      .archive-print-page .cd-row-count {
        font-size: 9.5px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #7C3AED;
      }
      .archive-print-page table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10px;
        border: 1px solid #E5E7EB;
      }
      .archive-print-page thead {
        display: table-header-group;
      }
      .archive-print-page tr {
        break-inside: avoid;
      }
      .archive-print-page th {
        background: #141020;
        color: #FFFFFF;
        text-align: left;
        padding: 7px 8px;
        font-size: 8.5px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .archive-print-page td {
        padding: 6px 8px;
        border-bottom: 1px solid #F1F1F5;
        vertical-align: top;
        color: #1F2937;
        word-break: break-word;
      }
      .archive-print-page tbody tr:nth-child(even) td {
        background: #FAFAFD;
      }
      .archive-print-page .cd-empty-cell {
        text-align: center;
        color: #6B7280;
        padding: 18px;
        font-style: italic;
      }
      .archive-print-page .cd-doc-footer {
        margin-top: 24px;
        padding-top: 12px;
        border-top: 2px solid #EDE9FE;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        font-size: 9.5px;
        color: #6B7280;
        break-inside: avoid;
      }
      .archive-print-page .cd-doc-footer strong {
        color: #110C1D;
      }
      @media screen {
        .archive-print-root {
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: #F6F5F2;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          padding: 0 12px calc(env(safe-area-inset-bottom, 0px) + 32px) 12px;
        }
        .archive-print-toolbar {
          position: sticky;
          top: 0;
          z-index: 10;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          background: rgba(20, 16, 32, 0.96);
          backdrop-filter: blur(12px);
          color: #FFFFFF;
          margin: 0 -12px 16px -12px;
          padding: calc(env(safe-area-inset-top, 0px) + 12px) 16px 12px 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        }
        .archive-print-toolbar-title {
          font-family: Inter, system-ui, -apple-system, sans-serif;
          font-size: 13px;
          font-weight: 800;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .archive-print-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .archive-print-btn {
          border: 0;
          border-radius: 10px;
          padding: 9px 14px;
          font-family: Inter, system-ui, -apple-system, sans-serif;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }
        .archive-print-btn-primary {
          background: #7C3AED;
          color: #FFFFFF;
        }
        .archive-print-btn-close {
          background: rgba(255, 255, 255, 0.14);
          color: #FFFFFF;
        }
        .archive-print-page {
          background: #FFFFFF;
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 12px 32px rgba(17, 12, 29, 0.08);
        }
      }
      @media (max-width: 640px) {
        .archive-print-page .cd-letterhead,
        .archive-print-page .cd-doc-footer {
          flex-direction: column;
          align-items: flex-start;
        }
        .archive-print-page .cd-doc-meta {
          text-align: left;
        }
        .archive-print-page .cd-kpi-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media print {
        @page { size: auto; margin: 12mm 10mm; }
        html, body {
          height: auto !important;
          max-width: none !important;
          overflow: visible !important;
          background: #FFFFFF !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        body > *:not(.archive-print-root) { display: none !important; }
        .archive-print-root {
          position: static !important;
          display: block !important;
          background: #FFFFFF !important;
          padding: 0 !important;
          overflow: visible !important;
        }
        .archive-print-toolbar { display: none !important; }
        .archive-print-page {
          max-width: none !important;
          padding: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
      }
    </style>
    <div class="archive-print-toolbar">
      <div class="archive-print-toolbar-title">CalebDeck Branded Report Preview</div>
      <div class="archive-print-toolbar-actions">
        <button type="button" class="archive-print-btn archive-print-btn-primary" data-archive-print-now>Print / Save PDF</button>
        <button type="button" class="archive-print-btn archive-print-btn-close" data-archive-print-close>Close</button>
      </div>
    </div>
    <main class="archive-print-page" aria-label="${escapeHtml(report.title)}">
      <div class="cd-brand-ribbon"></div>
      <header class="cd-letterhead">
        <div class="cd-brand-block">
          <img src="${escapeHtml(logoUrl)}" alt="CalebDeck" class="cd-brand-logo" onerror="this.style.display='none'" />
          <div>
            <div class="cd-brand-wordmark">Caleb<span>Deck</span></div>
            <div class="cd-brand-attribution">${escapeHtml(BRAND_CONFIG.attribution)}</div>
            <div class="cd-brand-domain">calebdeck.com · Official Legacy Archive Export</div>
          </div>
        </div>
        <div class="cd-doc-meta">
          <div class="cd-archive-badge">${escapeHtml(report.badge)}</div>
          <div>Doc Ref: <span class="cd-doc-code">${escapeHtml(report.documentCode)}</span></div>
          <div>Generated: ${escapeHtml(generatedAt)}</div>
          <div>Prepared by: ${escapeHtml(report.preparedBy)}</div>
        </div>
      </header>

      <div class="cd-title-bar">
        <h1>${escapeHtml(report.title)}</h1>
        <p>${escapeHtml(report.subtitle)}</p>
      </div>

      ${report.kpis.length > 0 ? `<div class="cd-kpi-grid">${kpiCards}</div>` : ''}

      ${sectionsHtml}

      <footer class="cd-doc-footer">
        <div>
          <strong>CalebDeck</strong> · ${escapeHtml(BRAND_CONFIG.attribution)}
          ${report.footnote ? `<br />${escapeHtml(report.footnote)}` : ''}
        </div>
        <div>Read-Only Historical Archive Record · Do Not Alter</div>
      </footer>
    </main>
  `;
}

/**
 * Renders the CalebDeck-branded report in a full-screen top-level preview overlay
 * and triggers native window.print() directly on the main window (matching
 * src/services/statements.ts). Because the preview includes a synchronous
 * "Print / Save PDF" button, even if iOS Safari / PWA suppresses auto-print
 * after an async Firestore read, one tap opens the native iOS Print sheet 100%
 * reliably.
 */
async function triggerNativePrint(title: string, fragmentHtml: string): Promise<void> {
  if (archivePrintLock) return;
  archivePrintLock = true;

  document.querySelectorAll('.archive-print-root').forEach((node) => node.remove());

  const previousTitle = document.title;
  const printRoot = document.createElement('div');
  printRoot.className = 'archive-print-root';
  printRoot.innerHTML = fragmentHtml;

  document.title = `${title} — CalebDeck Archive`;
  document.body.appendChild(printRoot);

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    printRoot.remove();
    document.title = previousTitle;
    archivePrintLock = false;
    window.removeEventListener('keydown', onKeyDown);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') cleanup();
  };

  const printBtn = printRoot.querySelector('[data-archive-print-now]');
  const closeBtn = printRoot.querySelector('[data-archive-print-close]');

  printBtn?.addEventListener('click', () => {
    // Synchronous call inside user tap gesture — always honored by iOS Safari & PWA
    window.print();
  });
  closeBtn?.addEventListener('click', cleanup);
  window.addEventListener('keydown', onKeyDown);

  await waitNextPaint();
  try {
    window.print();
  } catch {
    // User can still tap "Print / Save PDF" directly in the visible preview bar
  }
}

export async function printLegacyArchiveReport(
  vault: ArchiveVaultKey,
  context: ArchivePrintContext = {}
): Promise<{ recordCount: number }> {
  const preparedBy = context.preparedBy || 'CalebDeck Administrator';
  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  let report: BrandedArchiveReport;
  let recordCount = 0;

  if (vault === 'orders' || vault === 'mart_orders' || vault === 'food_orders') {
    const allOrders = await safeFetchCollection('orders', 'createdAt', 500);
    const filtered =
      vault === 'mart_orders'
        ? allOrders.filter((o) => resolveVertical(o) === 'MART')
        : vault === 'food_orders'
          ? allOrders.filter((o) => resolveVertical(o) === 'FOOD')
          : allOrders;

    recordCount = filtered.length;
    const grossVolume = filtered.reduce(
      (sum, o) => sum + (Number(o.totalAmount ?? o.total ?? o.amount ?? 0) || 0),
      0
    );
    const delivered = filtered.filter((o) =>
      ['DELIVERED', 'COMPLETED'].includes(String(o.status || '').toUpperCase())
    ).length;
    const uniqueCustomers = new Set(
      filtered.map((o) => o.studentPhone || o.phone || o.studentEmail || o.userId || o.id)
    ).size;

    const titleMap = {
      orders: 'Order History & Receipts Ledger',
      mart_orders: 'Legacy CalebDeck Mart Orders',
      food_orders: 'Legacy Campus Food Delivery Orders',
    };
    const codeMap = {
      orders: `CD-ARC-ORD-${dateStamp}`,
      mart_orders: `CD-ARC-MRT-${dateStamp}`,
      food_orders: `CD-ARC-FOD-${dateStamp}`,
    };

    report = {
      documentCode: codeMap[vault],
      title: titleMap[vault],
      subtitle:
        'Preserved historical customer orders, delivery destinations, fulfillment statuses, and transaction amounts.',
      badge: vault === 'orders' ? 'Accounting & Audit Archive' : 'Discontinued · Chapter I',
      preparedBy,
      kpis: [
        { label: 'Records Exported', value: filtered.length.toLocaleString() },
        { label: 'Facilitated Volume', value: formatNaira(grossVolume) },
        { label: 'Delivered / Completed', value: delivered.toLocaleString() },
        { label: 'Unique Customers', value: uniqueCustomers.toLocaleString() },
      ],
      sections: [
        {
          title: 'Detailed Order Ledger',
          columns: ['Date', 'Order ID', 'Customer', 'Phone', 'Hostel', 'Type', 'Status', 'Total'],
          rows: filtered.map((o) => [
            formatDate(o.createdAt),
            o.orderNumber || o.shortId || String(o.id).slice(0, 10).toUpperCase(),
            o.studentName || o.customerName || 'Student',
            o.studentPhone || o.phone || '—',
            o.hostel || o.deliveryAddress || '—',
            resolveVertical(o),
            String(o.status || 'UNKNOWN').toUpperCase(),
            formatNaira(o.totalAmount ?? o.total ?? o.amount ?? 0),
          ]),
          emptyMessage: 'No order records found for this archive scope.',
        },
      ],
      footnote:
        'Historical transaction totals represent gross orders facilitated across the archived period (capped at 500 most recent records per print sheet).',
    };
  } else if (vault === 'calebnet') {
    const txns = await safeFetchCollection('calebnet_orders', 'createdAt', 500);
    recordCount = txns.length;
    const totalVol = txns.reduce(
      (sum, t) => sum + (Number(t.sellingPrice ?? t.amount ?? 0) || 0),
      0
    );
    const successful = txns.filter((t) =>
      ['SUCCESSFUL', 'DELIVERED', 'COMPLETED'].includes(String(t.status || '').toUpperCase())
    ).length;
    const uniquePhones = new Set(txns.map((t) => t.phoneNumber || t.phone || t.userId)).size;

    report = {
      documentCode: `CD-ARC-NET-${dateStamp}`,
      title: 'Legacy CalebNet Transactions Ledger',
      subtitle:
        'Historical data & airtime purchase logs, network plans, recipient numbers, and Clubkonnect reconciliation statuses.',
      badge: 'Discontinued · Chapter I',
      preparedBy,
      kpis: [
        { label: 'Transactions', value: txns.length.toLocaleString() },
        { label: 'Total Volume', value: formatNaira(totalVol) },
        { label: 'Successful', value: successful.toLocaleString() },
        { label: 'Unique Numbers', value: uniquePhones.toLocaleString() },
      ],
      sections: [
        {
          title: 'CalebNet Purchase Records',
          columns: ['Date', 'Reference', 'Recipient', 'Network', 'Type', 'Plan', 'Status', 'Amount'],
          rows: txns.map((t) => [
            formatDate(t.createdAt),
            t.reference || t.providerReference || String(t.id).slice(0, 10).toUpperCase(),
            t.phoneNumber || t.phone || t.studentName || '—',
            String(t.network || '—').toUpperCase(),
            String(t.type || 'DATA').toUpperCase(),
            t.planName || t.displayName || t.dataSize || '—',
            String(t.status || 'UNKNOWN').toUpperCase(),
            formatNaira(t.sellingPrice ?? t.amount ?? 0),
          ]),
          emptyMessage: 'No CalebNet transactions found in the archive.',
        },
      ],
      footnote: 'CalebNet is permanently discontinued (HTTP 410). Exported for accounting and audit reference.',
    };
  } else if (vault === 'riders') {
    const riders = await safeFetchCollection('riders', undefined, 500);
    recordCount = riders.length;
    const totalDeliveries = riders.reduce(
      (sum, r) => sum + (Number(r.totalDeliveries ?? r.deliveriesCount ?? 0) || 0),
      0
    );
    const activeCount = riders.filter((r) => r.isActive || r.status === 'active').length;

    report = {
      documentCode: `CD-ARC-RDR-${dateStamp}`,
      title: 'Legacy Campus Riders & Payouts Directory',
      subtitle:
        'Preserved Chapter I campus rider profiles, assigned hostel zones, completed delivery counts, and payout details.',
      badge: 'Historical Ops Archive',
      preparedBy,
      kpis: [
        { label: 'Rider Profiles', value: riders.length.toLocaleString() },
        { label: 'Logged Deliveries', value: totalDeliveries.toLocaleString() },
        { label: 'Previously Active', value: activeCount.toLocaleString() },
        { label: 'Archive Status', value: 'Read-Only' },
      ],
      sections: [
        {
          title: 'Campus Rider Records',
          columns: ['Name', 'Phone', 'Assigned Hostel / Zone', 'Deliveries', 'Rating', 'Bank / Account', 'Status'],
          rows: riders.map((r) => [
            r.name || r.fullName || 'Rider',
            r.phone || r.phoneNumber || '—',
            Array.isArray(r.assignedHostels)
              ? r.assignedHostels.join(', ')
              : r.hostel || r.zone || '—',
            String(r.totalDeliveries ?? r.deliveriesCount ?? 0),
            r.rating ? `${Number(r.rating).toFixed(1)} ★` : '—',
            [r.bankName, r.accountNumber].filter(Boolean).join(' · ') || '—',
            r.isActive ? 'Recorded Active' : 'Archived',
          ]),
          emptyMessage: 'No rider profiles found in the archive.',
        },
      ],
    };
  } else if (vault === 'mart_inventory') {
    const items = await safeFetchCollection('mart_items', undefined, 500);
    recordCount = items.length;
    const categories = new Set(items.map((i) => i.category || 'General')).size;
    const avgPrice =
      items.length > 0
        ? items.reduce((s, i) => s + (Number(i.price ?? 0) || 0), 0) / items.length
        : 0;

    report = {
      documentCode: `CD-ARC-CAT-${dateStamp}`,
      title: 'Legacy CalebDeck Mart Catalog',
      subtitle:
        'Retired campus grocery, snacks, and hostel-essentials SKU catalog preserved in read-only mode.',
      badge: 'Discontinued · Chapter I',
      preparedBy,
      kpis: [
        { label: 'Archived SKUs', value: items.length.toLocaleString() },
        { label: 'Categories', value: categories.toLocaleString() },
        { label: 'Average Price', value: formatNaira(avgPrice) },
        { label: 'Catalog State', value: 'Read-Only' },
      ],
      sections: [
        {
          title: 'Archived Mart Product SKUs',
          columns: ['Item Name', 'Category', 'Price', 'Stock Snapshot', 'Last Status'],
          rows: items.map((i) => [
            i.name || 'Unnamed Item',
            i.category || 'General',
            formatNaira(i.price ?? 0),
            String(i.stock ?? i.quantity ?? '—'),
            i.isAvailable === false ? 'Hidden' : 'Listed',
          ]),
          emptyMessage: 'No Mart inventory items found in the archive.',
        },
      ],
    };
  } else if (vault === 'menu') {
    const [items, combos] = await Promise.all([
      safeFetchCollection('menu_items', undefined, 500),
      safeFetchCollection('combo_packs', undefined, 200),
    ]);
    recordCount = items.length + combos.length;

    report = {
      documentCode: `CD-ARC-MNU-${dateStamp}`,
      title: 'Legacy Cafeteria Menu & Combo Packs',
      subtitle:
        'Preserved Chapter I cafeteria dishes, pricing, section mapping, and curated student combo packs.',
      badge: 'Discontinued · Chapter I',
      preparedBy,
      kpis: [
        { label: 'Menu Items', value: items.length.toLocaleString() },
        { label: 'Combo Packs', value: combos.length.toLocaleString() },
        {
          label: 'Cafeterias',
          value: String(new Set(items.map((i) => i.cafeteriaId || 'new')).size),
        },
        { label: 'Catalog State', value: 'Read-Only' },
      ],
      sections: [
        {
          title: 'Archived Cafeteria Menu Items',
          columns: ['Item Name', 'Cafeteria', 'Section', 'Category', 'Price', 'Last Status'],
          rows: items.map((i) => [
            i.name || 'Item',
            i.cafeteriaId === 'old' ? 'Old Cafeteria' : 'New Cafeteria',
            i.cafeteriaId === 'old' ? '—' : i.sectionId || 'front',
            i.category || '—',
            formatNaira(i.price ?? 0),
            i.isAvailable === false ? 'Hidden' : 'Available',
          ]),
          emptyMessage: 'No archived cafeteria menu items found.',
        },
        {
          title: 'Archived Combo Packs',
          columns: ['Combo Name', 'Cafeteria', 'Tagline', 'Included Items', 'Price'],
          rows: combos.map((c) => [
            c.name || 'Combo',
            c.cafeteria === 'old' ? 'Old Cafeteria' : 'New Cafeteria',
            c.tagline || '—',
            Array.isArray(c.items)
              ? c.items
                  .map((it: any) => `${it.name}${it.quantity > 1 ? ` (x${it.quantity})` : ''}`)
                  .join(', ')
              : '—',
            formatNaira(c.basePrice ?? c.price ?? 0),
          ]),
          emptyMessage: 'No archived combo packs found.',
        },
      ],
    };
  } else if (vault === 'reviews') {
    const reviews = await safeFetchCollection('reviews', 'createdAt', 500);
    recordCount = reviews.length;
    const avg =
      reviews.length > 0
        ? reviews.reduce((s, r) => s + (Number(r.rating ?? 0) || 0), 0) / reviews.length
        : 0;
    const fiveStar = reviews.filter((r) => Number(r.rating) === 5).length;

    report = {
      documentCode: `CD-ARC-REV-${dateStamp}`,
      title: 'Historical Campus Delivery Reviews',
      subtitle:
        'Authentic student ratings and delivery feedback collected during CalebDeck’s Chapter I campus operations.',
      badge: 'Verified Feedback Archive',
      preparedBy,
      kpis: [
        { label: 'Total Reviews', value: reviews.length.toLocaleString() },
        { label: 'Average Rating', value: `${avg.toFixed(1)} / 5.0` },
        { label: '5-Star Reviews', value: fiveStar.toLocaleString() },
        {
          label: '5-Star Share',
          value: reviews.length > 0 ? `${Math.round((fiveStar / reviews.length) * 100)}%` : '0%',
        },
      ],
      sections: [
        {
          title: 'Verified Student Reviews',
          columns: ['Date', 'Student', 'Rating', 'Feedback'],
          rows: reviews.map((r) => [
            formatDate(r.createdAt),
            r.studentName || 'Campus Student',
            `${Number(r.rating ?? 0)} / 5 ★`,
            r.comment || r.review || r.message || '—',
          ]),
          emptyMessage: 'No student reviews found in the archive.',
        },
      ],
    };
  } else if (vault === 'batches') {
    const batches = await safeFetchCollection('batches', undefined, 200);
    recordCount = batches.length;

    report = {
      documentCode: `CD-ARC-BCH-${dateStamp}`,
      title: 'Legacy Delivery Batch Windows',
      subtitle: 'Archived campus food delivery schedule windows from Chapter I operations.',
      badge: 'Discontinued · Chapter I',
      preparedBy,
      kpis: [
        { label: 'Batch Records', value: batches.length.toLocaleString() },
        { label: 'Service Status', value: 'Discontinued' },
        { label: 'Guard Mode', value: 'HTTP 410' },
        { label: 'Archive State', value: 'Read-Only' },
      ],
      sections: [
        {
          title: 'Archived Batch Definitions',
          columns: ['Batch ID', 'Name / Window', 'Cutoff / Time', 'Status'],
          rows: batches.map((b) => [
            String(b.id).slice(0, 12),
            b.name || b.label || 'Delivery Batch',
            b.cutoffTime || b.time || '—',
            b.status || (b.isActive ? 'Recorded Active' : 'Archived'),
          ]),
          emptyMessage: 'No legacy batch records found.',
        },
      ],
    };
  } else {
    // Master summary of all Legacy Archive Vaults
    const counts = context.counts || {};
    const rows = [
      ['Order History & Receipts', 'orders', String(counts.orders ?? 'Preserved'), 'Accounting & Support'],
      ['Legacy CalebNet Transactions', 'calebnet_orders', String(counts.calebnetOrders ?? 'Preserved'), 'Discontinued · HTTP 410'],
      ['Legacy Campus Riders & Payouts', 'riders', String(counts.riders ?? 'Preserved'), 'Historical Ops · Read-Only'],
      ['Legacy CalebDeck Mart Catalog', 'mart_items', String(counts.martItems ?? 'Preserved'), 'Discontinued · Read-Only'],
      ['Legacy Cafeteria Menu & Combos', 'menu_items', String(counts.menuItems ?? 'Preserved'), 'Discontinued · Read-Only'],
      ['Historical Campus Reviews', 'reviews', String(counts.reviews ?? 'Preserved'), 'Verified Feedback Archive'],
    ];
    recordCount = rows.length;
    const totalPreserved = Object.values(counts).reduce(
      (sum, v) => sum + (typeof v === 'number' ? v : 0),
      0
    );

    report = {
      documentCode: `CD-ARC-SUM-${dateStamp}`,
      title: 'Chapter I Legacy Archive Vault — Master Summary',
      subtitle:
        'Executive certification of all preserved historical collections from concluded CalebDeck campus operations.',
      badge: 'Official Archive Certification',
      preparedBy,
      kpis: [
        { label: 'Preserved Vaults', value: '6' },
        {
          label: 'Total Indexed Records',
          value: totalPreserved > 0 ? totalPreserved.toLocaleString() : 'Verified',
        },
        { label: 'Active Products', value: 'Fashion & Business' },
        { label: 'Legacy Endpoints', value: 'Closed (410)' },
      ],
      sections: [
        {
          title: 'Preserved Firestore Collections Inventory',
          columns: ['Archive Vault', 'Collection', 'Record Count', 'Governance Status'],
          rows,
        },
      ],
      footnote:
        'Use individual vault Print Report buttons inside the Legacy Archive Vault to export full line-item tables for accounting or audit.',
    };
  }

  const fragment = buildBrandedArchiveFragment(report);
  await triggerNativePrint(report.title, fragment);
  return { recordCount };
}
