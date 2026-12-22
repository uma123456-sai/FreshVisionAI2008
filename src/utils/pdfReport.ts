import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { InspectionRecord } from '../types/inspection';
import { formatDateTime } from './imageUtils';

const BRAND_RGB: [number, number, number] = [21, 128, 61];
const DARK_INK: [number, number, number] = [16, 35, 26];
const MUTED_INK: [number, number, number] = [90, 112, 100];
const ROTTEN_RGB: [number, number, number] = [220, 38, 38];

export function downloadSingleInspectionPdf(record: InspectionRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 42;

  // Header bar
  doc.setFillColor(...BRAND_RGB);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...DARK_INK);
  doc.text('FreshVision AI — Inspection Report', margin, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED_INK);
  doc.text(
    `Generated: ${formatDateTime(new Date().toISOString())}  |  Record ID: ${record.id.slice(0, 8)}`,
    margin,
    y
  );

  y += 20;
  doc.setDrawColor(226, 233, 228);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // Image + verdict block
  const imgWidth = 175;
  const imgHeight = 132;
  try {
    doc.addImage(record.imageDataUrl, 'JPEG', margin, y, imgWidth, imgHeight);
  } catch {
    doc.setFillColor(239, 245, 241);
    doc.rect(margin, y, imgWidth, imgHeight, 'F');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED_INK);
    doc.text('Image Preview Unavailable', margin + 28, y + imgHeight / 2);
  }

  const infoX = margin + imgWidth + 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...DARK_INK);
  doc.text(record.produceName, infoX, y + 18);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED_INK);
  doc.text(`${record.category}${record.scientificName ? ` · ${record.scientificName}` : ''}`, infoX, y + 34);

  const statusColor = record.status === 'Fresh' ? BRAND_RGB : ROTTEN_RGB;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...statusColor);
  doc.text(`Result: ${record.status.toUpperCase()}  (${record.confidence.toFixed(1)}% confidence)`, infoX, y + 58);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK_INK);
  const summaryLines = doc.splitTextToSize(record.freshnessSummary, pageWidth - margin - infoX);
  doc.text(summaryLines, infoX, y + 78);

  doc.setFontSize(9);
  doc.setTextColor(...MUTED_INK);
  doc.text(`File: ${record.imageName}`, infoX, y + 122);
  doc.text(`Inspected: ${formatDateTime(record.inspectedAt)}`, infoX, y + 134);

  y += imgHeight + 28;

  // Expiry & Shelf Life table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...DARK_INK);
  doc.text('Expiry Rate & Shelf-Life Estimate', margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: BRAND_RGB, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: DARK_INK },
    head: [['Metric', 'Estimated Value', 'Notes']],
    body: [
      ['Expiry / Spoilage Rate', `${record.expiry.expiryRatePercent}%`, `Risk Level: ${record.expiry.riskLevel}`],
      ['Room Temperature Shelf Life', record.expiry.remainingDaysRoomTemp, `Velocity: ${record.expiry.spoilageVelocity}`],
      ['Refrigerated Shelf Life', record.expiry.remainingDaysRefrigerated, record.expiry.recommendedAction],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // Nutrition facts table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...DARK_INK);
  doc.text(`Nutritional Information (${record.nutrition.servingBasis})`, margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    headStyles: { fillColor: [30, 56, 43], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: DARK_INK },
    head: [['Macronutrient / Metric', 'Value', 'Key Micronutrient', 'Amount (% DV)']],
    body: [
      [
        'Energy (Calories)',
        `${record.nutrition.calories} kcal`,
        record.nutrition.vitaminsAndMinerals[0]?.name ?? '—',
        record.nutrition.vitaminsAndMinerals[0]
          ? `${record.nutrition.vitaminsAndMinerals[0].amount} (${record.nutrition.vitaminsAndMinerals[0].dailyValuePercent}%)`
          : '—',
      ],
      [
        'Water Content',
        `${record.nutrition.waterPercent}%`,
        record.nutrition.vitaminsAndMinerals[1]?.name ?? '—',
        record.nutrition.vitaminsAndMinerals[1]
          ? `${record.nutrition.vitaminsAndMinerals[1].amount} (${record.nutrition.vitaminsAndMinerals[1].dailyValuePercent}%)`
          : '—',
      ],
      [
        'Carbohydrates',
        `${record.nutrition.carbsG} g`,
        record.nutrition.vitaminsAndMinerals[2]?.name ?? '—',
        record.nutrition.vitaminsAndMinerals[2]
          ? `${record.nutrition.vitaminsAndMinerals[2].amount} (${record.nutrition.vitaminsAndMinerals[2].dailyValuePercent}%)`
          : '—',
      ],
      [
        'Dietary Fiber',
        `${record.nutrition.fiberG} g`,
        record.nutrition.vitaminsAndMinerals[3]?.name ?? '—',
        record.nutrition.vitaminsAndMinerals[3]
          ? `${record.nutrition.vitaminsAndMinerals[3].amount} (${record.nutrition.vitaminsAndMinerals[3].dailyValuePercent}%)`
          : '—',
      ],
      [
        'Natural Sugars',
        `${record.nutrition.sugarG} g`,
        record.nutrition.vitaminsAndMinerals[4]?.name ?? '—',
        record.nutrition.vitaminsAndMinerals[4]
          ? `${record.nutrition.vitaminsAndMinerals[4].amount} (${record.nutrition.vitaminsAndMinerals[4].dailyValuePercent}%)`
          : '—',
      ],
      [
        'Protein / Fat',
        `${record.nutrition.proteinG} g / ${record.nutrition.fatG} g`,
        'Glycemic Index',
        record.nutrition.glycemicIndex,
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // Health Benefits
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...DARK_INK);
  doc.text('Health Benefits', margin, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const benefit of record.nutrition.healthBenefits) {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BRAND_RGB);
    doc.text(`• ${benefit.title}: `, margin, y);
    const titleW = doc.getTextWidth(`• ${benefit.title}: `);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK_INK);
    const lines = doc.splitTextToSize(benefit.description, pageWidth - margin * 2 - titleW);
    doc.text(lines[0] || '', margin + titleW, y);
    if (lines.length > 1) {
      y += 12;
      doc.text(lines.slice(1), margin + 10, y);
      y += (lines.length - 1) * 12;
    } else {
      y += 14;
    }
  }

  if (record.nutrition.safetyNote) {
    y += 10;
    if (y > 750) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...(record.status === 'Rotten' ? ROTTEN_RGB : MUTED_INK));
    doc.text('Safety & Handling Note:', margin, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK_INK);
    const noteLines = doc.splitTextToSize(record.nutrition.safetyNote, pageWidth - margin * 2);
    doc.text(noteLines, margin, y);
  }

  const safeSlug = record.produceName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  doc.save(`freshvision_${safeSlug}_${record.id.slice(0, 6)}.pdf`);
}

export function downloadBatchSummaryPdf(records: InspectionRecord[]): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 36;

  doc.setFillColor(...BRAND_RGB);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...DARK_INK);
  doc.text('FreshVision AI — Inspection Summary Report', margin, 42);

  const freshCount = records.filter((r) => r.status === 'Fresh').length;
  const rottenCount = records.length - freshCount;
  const avgConfidence =
    records.length > 0
      ? (records.reduce((s, r) => s + r.confidence, 0) / records.length).toFixed(1)
      : '0.0';
  const avgExpiry =
    records.length > 0
      ? Math.round(records.reduce((s, r) => s + r.expiry.expiryRatePercent, 0) / records.length)
      : 0;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED_INK);
  doc.text(
    `Generated ${formatDateTime(new Date().toISOString())}  ·  Total: ${records.length}  ·  Fresh: ${freshCount}  ·  Rotten: ${rottenCount}  ·  Avg Confidence: ${avgConfidence}%  ·  Avg Expiry Rate: ${avgExpiry}%`,
    margin,
    60
  );

  autoTable(doc, {
    startY: 78,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: BRAND_RGB, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: DARK_INK },
    head: [
      [
        'Image Name',
        'Produce Type',
        'Category',
        'Status',
        'Confidence',
        'Expiry Rate',
        'Risk',
        'Calories/100g',
        'Inspection Date',
      ],
    ],
    body: records.map((r) => [
      r.imageName,
      r.produceName,
      r.category,
      r.status,
      `${r.confidence.toFixed(1)}%`,
      `${r.expiry.expiryRatePercent}%`,
      r.expiry.riskLevel,
      `${r.nutrition.calories} kcal`,
      formatDateTime(r.inspectedAt),
    ]),
  });

  doc.save(`freshvision_summary_report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function downloadCsvRecords(records: InspectionRecord[], filenamePrefix = 'freshvision_records'): void {
  const headers = [
    'Image Name',
    'Produce Type',
    'Category',
    'Freshness Result',
    'Confidence (%)',
    'Expiry Rate (%)',
    'Expiry Risk',
    'Room Temp Shelf Life',
    'Refrigerated Shelf Life',
    'Calories (kcal/100g)',
    'Water (%)',
    'Carbs (g)',
    'Fiber (g)',
    'Sugar (g)',
    'Protein (g)',
    'Fat (g)',
    'Health Benefits',
    'Inspection Date',
  ];

  const rows = records.map((r) =>
    [
      r.imageName,
      r.produceName,
      r.category,
      r.status,
      r.confidence.toFixed(1),
      r.expiry.expiryRatePercent,
      r.expiry.riskLevel,
      r.expiry.remainingDaysRoomTemp,
      r.expiry.remainingDaysRefrigerated,
      r.nutrition.calories,
      r.nutrition.waterPercent,
      r.nutrition.carbsG,
      r.nutrition.fiberG,
      r.nutrition.sugarG,
      r.nutrition.proteinG,
      r.nutrition.fatG,
      r.nutrition.healthBenefits.map((b) => b.title).join('; '),
      new Date(r.inspectedAt).toISOString(),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
