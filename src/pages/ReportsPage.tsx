import { useState } from 'react';
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { formatDateTime } from '../utils/imageUtils';
import {
  downloadBatchSummaryPdf,
  downloadCsvRecords,
  downloadSingleInspectionPdf,
} from '../utils/pdfReport';
import type { InspectionRecord, PageId } from '../types/inspection';

interface ReportsPageProps {
  records: InspectionRecord[];
  onNavigate: (page: PageId) => void;
  onSelectRecord: (record: InspectionRecord) => void;
}

export function ReportsPage({ records, onNavigate, onSelectRecord }: ReportsPageProps) {
  const [csvFilter, setCsvFilter] = useState<'all' | 'fresh' | 'rotten'>('all');

  const filteredForExport = records.filter((r) => {
    if (csvFilter === 'fresh') return r.status === 'Fresh';
    if (csvFilter === 'rotten') return r.status === 'Rotten';
    return true;
  });

  return (
    <div className="space-y-8 pb-10 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
          Inspection Reports &amp; Exports
        </h1>
        <p className="mt-1 text-sm text-[#64796E]">
          Download formatted PDF quality inspection reports and spreadsheet-ready CSV logs containing freshness verdicts, expiry rates, and nutritional data.
        </p>
      </div>

      {/* Batch Export Options */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#15803D]">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-[#10231A]">
              Summary PDF Inspection Report
            </h2>
            <p className="mt-1.5 text-sm text-[#41564B] leading-relaxed">
              Landscape executive PDF table listing every inspection image name, produce type, Fresh/Rotten verdict, confidence percentage, expiry rate, risk level, calories per 100g, and timestamp.
            </p>
          </div>
          <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#EBF0EC]">
            <span className="text-xs text-[#64796E] tabular-nums">
              {records.length} record{records.length === 1 ? '' : 's'} ready
            </span>
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => downloadBatchSummaryPdf(records)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" />
              Export Summary PDF
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF5F1] text-[#10231A]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-[#10231A]">
              CSV Inspection Dataset Export
            </h2>
            <p className="mt-1.5 text-sm text-[#41564B] leading-relaxed">
              Clean RFC 4180 CSV file suitable for Excel, Google Sheets, pandas, or B.Tech presentation slides. Includes shelf-life estimates and per-100g nutrition metrics.
            </p>

            <div className="mt-4 flex items-center gap-1 rounded-xl bg-[#EFF5F1] p-1 w-fit">
              {(['all', 'fresh', 'rotten'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCsvFilter(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    csvFilter === f
                      ? 'bg-white text-[#10231A] shadow-sm'
                      : 'text-[#41564B] hover:text-[#10231A]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#EBF0EC]">
            <span className="text-xs text-[#64796E] tabular-nums">
              {filteredForExport.length} matching row{filteredForExport.length === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredForExport.length === 0}
                onClick={() =>
                  downloadCsvRecords(filteredForExport, `freshvision_${csvFilter}_records`)
                }
                className="inline-flex items-center gap-2 rounded-xl border border-[#C8D6CC] bg-white px-4 py-2.5 text-sm font-semibold text-[#10231A] hover:bg-[#EFF5F1] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="h-4 w-4" />
                Download CSV
              </button>
              <a
                href={`/api/reports/csv?status=${csvFilter}`}
                download
                className={`text-xs font-medium text-[#15803D] hover:underline px-2 ${
                  filteredForExport.length === 0 ? 'pointer-events-none opacity-40' : ''
                }`}
              >
                Server CSV
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Individual Reports List */}
      <section className="rounded-2xl border border-[#E2E9E4] bg-white overflow-hidden">
        <div className="px-5 py-4 sm:px-6 border-b border-[#EBF0EC]">
          <h2 className="font-display text-base font-semibold text-[#10231A]">
            Individual Produce PDF Certificates
          </h2>
          <p className="text-xs text-[#64796E]">
            Includes embedded produce photo, classification verdict, expiry rate table, vitamins &amp; minerals, and health benefits.
          </p>
        </div>

        {records.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#64796E]">
              Run an inspection first to unlock downloadable PDF certificates and CSV logs.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('inspect')}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
            >
              Start Inspection
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#EBF0EC]">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 hover:bg-[#F7FAF8] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectRecord(r)}
                  className="flex items-center gap-3.5 text-left min-w-0"
                >
                  <img
                    src={r.imageDataUrl}
                    alt={r.produceName}
                    className="h-12 w-16 shrink-0 rounded-xl object-cover bg-[#EFF5F1]"
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-semibold text-[#10231A] truncate">
                      {r.produceName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64796E]">
                      <span
                        className={`font-semibold ${
                          r.status === 'Fresh' ? 'text-[#15803D]' : 'text-[#DC2626]'
                        }`}
                      >
                        {r.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{r.confidence.toFixed(1)}% conf</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{r.expiry.expiryRatePercent}% expiry</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTime(r.inspectedAt)}</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadSingleInspectionPdf(r)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8D6CC] bg-white px-3.5 py-2 text-xs font-semibold text-[#10231A] hover:bg-[#EFF5F1] transition-colors whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[#15803D]" />
                    PDF Report
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
