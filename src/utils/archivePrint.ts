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

function pdfSafeText(value: unknown): string {
  return String(value ?? '')
    .replace(/₦/g, 'NGN ')
    .replace(/★/g, '*')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/·/g, '|')
    .replace(/’/g, "'")
    .replace(/“|”/g, '"')
    .replace(/[^\x20-\x7E\n]/g, '');
}

let cachedLogoDataUrl: string | null | undefined;

async function loadLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  try {
    const res = await fetch('/calebdeck-logo.jpeg');
    if (!res.ok) {
      cachedLogoDataUrl = null;
      return null;
    }
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedLogoDataUrl = null;
    return null;
  }
}

async function generateBrandedPdfFile(report: BrandedArchiveReport): Promise<File> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const maxCols = report.sections.reduce((m, s) => Math.max(m, s.columns.length), 0);
  const orientation: 'landscape' | 'portrait' = maxCols >= 6 ? 'landscape' : 'portrait';

  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2;

  // Brand ribbon (Purple + Gold)
  doc.setFillColor(124, 58, 237);
  doc.rect(marginX, 10, contentWidth * 0.78, 2.2, 'F');
  doc.setFillColor(252, 211, 77);
  doc.rect(marginX + contentWidth * 0.78, 10, contentWidth * 0.22, 2.2, 'F');

  // Logo + Brand wordmark
  const logoDataUrl = await loadLogoDataUrl();
  let textStartX = marginX;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', marginX, 15.5, 13, 13);
      textStartX = marginX + 16;
    } catch {
      textStartX = marginX;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(17, 12, 29);
  doc.text('Caleb', textStartX, 21.5);
  const calebWidth = doc.getTextWidth('Caleb');
  doc.setTextColor(124, 58, 237);
  doc.text('Deck', textStartX + calebWidth, 21.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(91, 33, 182);
  doc.text(pdfSafeText(BRAND_CONFIG.attribution), textStartX, 25.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  doc.text('calebdeck.com | Official Legacy Archive Export', textStartX, 29.2);

  // Right-aligned document metadata
  const generatedAt = new Date().toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(146, 64, 14);
  doc.text(pdfSafeText(report.badge).toUpperCase(), pageWidth - marginX, 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(75, 85, 99);
  doc.text(`Doc Ref: ${pdfSafeText(report.documentCode)}`, pageWidth - marginX, 22.3, {
    align: 'right',
  });
  doc.text(`Generated: ${pdfSafeText(generatedAt)}`, pageWidth - marginX, 26.1, {
    align: 'right',
  });
  doc.text(`Prepared by: ${pdfSafeText(report.preparedBy)}`, pageWidth - marginX, 29.9, {
    align: 'right',
  });

  // Divider line
  doc.setDrawColor(237, 233, 254);
  doc.setLineWidth(0.5);
  doc.line(marginX, 33, pageWidth - marginX, 33);

  // Report Title & Subtitle
  let cursorY = 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(17, 12, 29);
  doc.text(pdfSafeText(report.title), marginX, cursorY);

  cursorY += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 114, 128);
  const subtitleLines = doc.splitTextToSize(pdfSafeText(report.subtitle), contentWidth);
  doc.text(subtitleLines, marginX, cursorY);
  cursorY += subtitleLines.length * 4 + 3;

  // KPI Summary Cards
  if (report.kpis.length > 0) {
    const cols = Math.min(4, report.kpis.length);
    const gap = 3.5;
    const cardW = (contentWidth - gap * (cols - 1)) / cols;
    const cardH = 16;

    report.kpis.slice(0, 4).forEach((kpi, idx) => {
      const x = marginX + idx * (cardW + gap);
      doc.setFillColor(250, 248, 255);
      doc.setDrawColor(233, 227, 250);
      doc.setLineWidth(0.35);
      doc.roundedRect(x, cursorY, cardW, cardH, 2.5, 2.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(109, 40, 217);
      doc.text(pdfSafeText(kpi.label).toUpperCase(), x + 3.5, cursorY + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(17, 12, 29);
      doc.text(pdfSafeText(kpi.value), x + 3.5, cursorY + 12.2);
    });
    cursorY += cardH + 7;
  }

  // Sections & AutoTables
  for (const sec of report.sections) {
    if (cursorY > pageHeight - 36) {
      doc.addPage();
      cursorY = 16;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(17, 12, 29);
    doc.text(pdfSafeText(sec.title), marginX, cursorY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(124, 58, 237);
    doc.text(
      `${sec.rows.length.toLocaleString()} RECORD${sec.rows.length === 1 ? '' : 'S'}`,
      pageWidth - marginX,
      cursorY,
      { align: 'right' }
    );
    cursorY += 3;

    const head = [sec.columns.map((c) => pdfSafeText(c).toUpperCase())];
    const body =
      sec.rows.length > 0
        ? sec.rows.map((r) => r.map((cell) => pdfSafeText(cell)))
        : [
            [
              {
                content: pdfSafeText(
                  sec.emptyMessage || 'No historical records found in this vault.'
                ),
                colSpan: sec.columns.length,
                styles: { halign: 'center', fontStyle: 'italic', textColor: [107, 114, 128] },
              },
            ],
          ];

    autoTable(doc, {
      startY: cursorY,
      head,
      body: body as any,
      margin: { left: marginX, right: marginX, top: 14, bottom: 16 },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: maxCols >= 7 ? 7.5 : 8.5,
        cellPadding: { top: 2.4, right: 2.5, bottom: 2.4, left: 2.5 },
        textColor: [31, 41, 55],
        lineColor: [236, 236, 242],
        lineWidth: 0.2,
        overflow: 'linebreak',
        valign: 'middle',
      },
      headStyles: {
        fillColor: [20, 16, 32],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: maxCols >= 7 ? 7 : 7.8,
        halign: 'left',
      },
      alternateRowStyles: {
        fillColor: [250, 250, 253],
      },
      showHead: 'everyPage',
    });

    cursorY = ((doc as any).lastAutoTable?.finalY || cursorY) + 8;
  }

  // Footnote & Page Numbers on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(237, 233, 254);
    doc.setLineWidth(0.4);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(107, 114, 128);
    doc.text(
      pdfSafeText(
        `CalebDeck | ${BRAND_CONFIG.attribution} | Read-Only Historical Archive Record`
      ),
      marginX,
      pageHeight - 7.5
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 7.5, {
      align: 'right',
    });
  }

  const blob = doc.output('blob');
  const fileName = `${report.documentCode}.pdf`;
  return new File([blob], fileName, { type: 'application/pdf' });
}

function isCompactColumn(header: string): boolean {
  const h = header.toLowerCase();
  return (
    h.includes('date') ||
    h.includes('order id') ||
    h.includes('phone') ||
    h.includes('type') ||
    h.includes('status') ||
    h.includes('total') ||
    h.includes('amount') ||
    h.includes('price') ||
    h.includes('rating') ||
    h.includes('network') ||
    h.includes('count') ||
    h.includes('deliveries')
  );
}

let archivePrintLock = false;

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
      const compactFlags = sec.columns.map(isCompactColumn);
      const headers = sec.columns
        .map((c, idx) => `<th class="${compactFlags[idx] ? 'cd-nowrap' : ''}">${escapeHtml(c)}</th>`)
        .join('');
      const bodyRows =
        sec.rows.length > 0
          ? sec.rows
              .map(
                (row) =>
                  `<tr>${row
                    .map(
                      (cell, idx) =>
                        `<td class="${compactFlags[idx] ? 'cd-nowrap' : 'cd-wrap'}">${escapeHtml(cell)}</td>`
                    )
                    .join('')}</tr>`
              )
              .join('')
          : `<tr><td colspan="${sec.columns.length}" class="cd-empty-cell">${escapeHtml(
              sec.emptyMessage || 'No historical records found in this vault.'
            )}</td></tr>`;

      return `
        <section class="cd-report-section">
          <div class="cd-section-head">
            <h2>${escapeHtml(sec.title)}</h2>
            <div class="cd-section-meta">
              <span class="cd-swipe-hint">Swipe table →</span>
              <span class="cd-row-count">${sec.rows.length.toLocaleString()} record${
                sec.rows.length === 1 ? '' : 's'
              }</span>
            </div>
          </div>
          <div class="cd-table-wrap">
            <table>
              <thead><tr>${headers}</tr></thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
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
        max-width: 1080px;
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
        gap: 8px;
        margin-bottom: 8px;
        break-after: avoid;
      }
      .archive-print-page .cd-section-head h2 {
        margin: 0;
        font-size: 13.5px;
        font-weight: 900;
        color: #110C1D;
      }
      .archive-print-page .cd-section-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .archive-print-page .cd-swipe-hint {
        display: none;
        font-size: 9.5px;
        font-weight: 700;
        color: #6B7280;
      }
      .archive-print-page .cd-row-count {
        font-size: 9.5px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #7C3AED;
      }
      .archive-print-page .cd-table-wrap {
        width: 100%;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        border: 1px solid #E5E7EB;
        border-radius: 10px;
      }
      .archive-print-page table {
        width: 100%;
        min-width: 720px;
        border-collapse: collapse;
        font-size: 11px;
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
        padding: 9px 10px;
        font-size: 9px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        white-space: nowrap;
      }
      .archive-print-page td {
        padding: 8px 10px;
        border-bottom: 1px solid #F1F1F5;
        vertical-align: top;
        color: #1F2937;
      }
      .archive-print-page .cd-nowrap {
        white-space: nowrap;
      }
      .archive-print-page .cd-wrap {
        word-break: normal;
        overflow-wrap: break-word;
        min-width: 110px;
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
          overflow-x: hidden;
          -webkit-overflow-scrolling: touch;
          padding: 0 10px calc(env(safe-area-inset-bottom, 0px) + 32px) 10px;
        }
        .archive-print-toolbar {
          position: sticky;
          top: 0;
          z-index: 10;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          background: rgba(20, 16, 32, 0.96);
          backdrop-filter: blur(12px);
          color: #FFFFFF;
          margin: 0 -10px 14px -10px;
          padding: calc(env(safe-area-inset-top, 0px) + 12px) 14px 12px 14px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        }
        .archive-print-toolbar-title {
          font-family: Inter, system-ui, -apple-system, sans-serif;
          font-size: 12.5px;
          font-weight: 800;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .archive-print-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .archive-print-btn {
          border: 0;
          border-radius: 10px;
          padding: 9px 13px;
          font-family: Inter, system-ui, -apple-system, sans-serif;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
        }
        .archive-print-btn:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        .archive-print-btn-primary {
          background: #7C3AED;
          color: #FFFFFF;
        }
        .archive-print-btn-secondary {
          background: rgba(252, 211, 77, 0.18);
          color: #FCD34D;
        }
        .archive-print-btn-close {
          background: rgba(255, 255, 255, 0.14);
          color: #FFFFFF;
        }
        .archive-print-page {
          background: #FFFFFF;
          border-radius: 16px;
          padding: 18px;
          box-shadow: 0 12px 32px rgba(17, 12, 29, 0.08);
        }
      }
      @media (max-width: 720px) {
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
        .archive-print-page .cd-swipe-hint {
          display: inline;
        }
        .archive-print-btn-desktop-print {
          display: none;
        }
      }
      @media print {
        @page { size: landscape; margin: 10mm; }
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
        .archive-print-page .cd-table-wrap {
          overflow: visible !important;
          border-radius: 0 !important;
        }
        .archive-print-page table {
          min-width: 0 !important;
          width: 100% !important;
          font-size: 9px !important;
        }
      }
    </style>
    <div class="archive-print-toolbar">
      <div class="archive-print-toolbar-title">Archive Report</div>
      <div class="archive-print-toolbar-actions">
        <button type="button" class="archive-print-btn archive-print-btn-primary" data-archive-save-pdf disabled>Building PDF...</button>
        <button type="button" class="archive-print-btn archive-print-btn-secondary archive-print-btn-desktop-print" data-archive-print-now>Print</button>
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

function downloadPdfBlob(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Renders the CalebDeck-branded preview overlay AND pre-builds a real vector
 * PDF (via jsPDF + jspdf-autotable).
 *
 * On iPhone Home Screen PWA (standalone mode), Apple disables window.print().
 * Because the PDF File is pre-built before the user taps "Save / Print PDF",
 * tapping the button calls navigator.share({ files: [pdfFile] }) synchronously
 * inside the user tap gesture — immediately opening the native iOS Share Sheet
 * with AirPrint, Save to Files, WhatsApp, Mail, etc.
 */
async function openBrandedArchivePreview(
  report: BrandedArchiveReport,
  fragmentHtml: string
): Promise<void> {
  if (archivePrintLock) return;
  archivePrintLock = true;

  document.querySelectorAll('.archive-print-root').forEach((node) => node.remove());

  const previousTitle = document.title;
  const printRoot = document.createElement('div');
  printRoot.className = 'archive-print-root';
  printRoot.innerHTML = fragmentHtml;

  document.title = `${report.title} — CalebDeck Archive`;
  document.body.appendChild(printRoot);

  let closed = false;
  let readyPdfFile: File | null = null;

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

  const savePdfBtn = printRoot.querySelector<HTMLButtonElement>('[data-archive-save-pdf]');
  const printBtn = printRoot.querySelector<HTMLButtonElement>('[data-archive-print-now]');
  const closeBtn = printRoot.querySelector<HTMLButtonElement>('[data-archive-print-close]');

  printBtn?.addEventListener('click', () => {
    window.print();
  });
  closeBtn?.addEventListener('click', cleanup);
  window.addEventListener('keydown', onKeyDown);

  savePdfBtn?.addEventListener('click', () => {
    if (!readyPdfFile) return;

    const canShareFiles =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [readyPdfFile] });

    if (canShareFiles) {
      // Called synchronously inside tap gesture — opens native iOS Share Sheet (Print + Save to Files)
      navigator
        .share({
          files: [readyPdfFile],
          title: `${report.title} — CalebDeck Archive`,
        })
        .catch((err: any) => {
          if (err?.name !== 'AbortError') {
            downloadPdfBlob(readyPdfFile!);
          }
        });
      return;
    }

    downloadPdfBlob(readyPdfFile);
  });

  // Pre-build the real PDF immediately while the user reviews the preview
  try {
    readyPdfFile = await generateBrandedPdfFile(report);
    if (!closed && savePdfBtn) {
      savePdfBtn.disabled = false;
      savePdfBtn.textContent = 'Save / Print PDF';
    }
  } catch (err) {
    console.error('[archivePrint] PDF generation failed:', err);
    if (!closed && savePdfBtn) {
      savePdfBtn.disabled = false;
      savePdfBtn.textContent = 'Print Report';
      savePdfBtn.onclick = () => window.print();
    }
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
  await openBrandedArchivePreview(report, fragment);
  return { recordCount };
}
