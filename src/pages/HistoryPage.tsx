import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Search,
  Trash2,
} from 'lucide-react';
import { formatDateTime } from '../utils/imageUtils';
import { downloadSingleInspectionPdf } from '../utils/pdfReport';
import type { InspectionRecord, PageId } from '../types/inspection';

interface HistoryPageProps {
  records: InspectionRecord[];
  onSelectRecord: (record: InspectionRecord) => void;
  onDeleteRecord: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onNavigate: (page: PageId) => void;
}

type StatusFilter = 'all' | 'Fresh' | 'Rotten';
type SortMode = 'newest' | 'confidence' | 'expiry';

export function HistoryPage({
  records,
  onSelectRecord,
  onDeleteRecord,
  onClearAll,
  onNavigate,
}: HistoryPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.produceName.toLowerCase().includes(q) ||
        r.imageName.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'confidence') return b.confidence - a.confidence;
      if (sortMode === 'expiry') return b.expiry.expiryRatePercent - a.expiry.expiryRatePercent;
      return new Date(b.inspectedAt).getTime() - new Date(a.inspectedAt).getTime();
    });
  }, [records, search, statusFilter, sortMode]);

  return (
    <div className="space-y-6 pb-10 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
            Inspection History
          </h1>
          <p className="mt-1 text-sm text-[#64796E]">
            Browse, search, filter, and reopen every saved food freshness inspection record.
          </p>
        </div>

        {records.length > 0 && (
          <div className="flex items-center gap-2 self-start">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="rounded-xl border border-[#E2E9E4] bg-white px-3.5 py-2 text-xs font-medium text-[#64796E] hover:border-[#DC2626]/40 hover:text-[#DC2626] transition-colors whitespace-nowrap"
              >
                Clear History
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-3 py-1.5 text-xs">
                <span className="font-medium text-[#991B1B]">Delete all records?</span>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAll();
                    setConfirmClear(false);
                  }}
                  className="font-semibold text-[#DC2626] hover:underline"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-[#41564B] hover:underline"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64796E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by produce name, category, or filename…"
            className="w-full rounded-xl border border-[#DCE5DE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#10231A] placeholder:text-[#8A9B91] focus:border-[#15803D] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-[#EFF5F1] p-1">
            {(['all', 'Fresh', 'Rotten'] as StatusFilter[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === s
                    ? 'bg-white text-[#10231A] shadow-sm'
                    : 'text-[#41564B] hover:text-[#10231A]'
                }`}
              >
                {s === 'all' ? 'All' : s}
              </button>
            ))}
          </div>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="Sort inspections"
            className="rounded-xl border border-[#DCE5DE] bg-white px-3 py-2 text-xs font-medium text-[#10231A] focus:border-[#15803D] focus:outline-none"
          >
            <option value="newest">Sort: Newest first</option>
            <option value="confidence">Sort: Highest confidence</option>
            <option value="expiry">Sort: Highest expiry rate</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E2E9E4] bg-white overflow-hidden">
        {records.length === 0 ? (
          <div className="p-12 text-center">
            <h2 className="font-display text-lg font-semibold text-[#10231A]">
              Your inspection log is empty
            </h2>
            <p className="mt-1.5 text-sm text-[#64796E]">
              Every fruit or vegetable scan you run is stored here with its Grad-CAM attention data, expiry rate, and nutritional profile.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('inspect')}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
            >
              Start Inspection
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#64796E]">
            No records match your current search or filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EBF0EC] bg-[#F7FAF8] text-xs font-medium text-[#64796E]">
                  <th className="py-3 pl-5 pr-3 sm:pl-6">Produce &amp; File</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Confidence</th>
                  <th className="px-3 py-3 text-right">Expiry Rate</th>
                  <th className="px-3 py-3">Shelf Life (Fridge)</th>
                  <th className="px-3 py-3">Inspected</th>
                  <th className="py-3 pl-3 pr-5 sm:pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF0EC]">
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onSelectRecord(r)}
                    className="cursor-pointer transition-colors hover:bg-[#F7FAF8]"
                  >
                    <td className="py-3 pl-5 pr-3 sm:pl-6">
                      <div className="flex items-center gap-3">
                        <img
                          src={r.imageDataUrl}
                          alt={r.produceName}
                          className="h-11 w-14 shrink-0 rounded-lg object-cover bg-[#EFF5F1]"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#10231A] truncate">
                            {r.produceName}
                          </div>
                          <div className="text-xs text-[#64796E] truncate">
                            {r.category} · {r.imageName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          r.status === 'Fresh' ? 'text-[#15803D]' : 'text-[#DC2626]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#10231A]">
                      {r.confidence.toFixed(1)}%
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono tabular-nums font-medium ${
                        r.expiry.riskLevel === 'Low'
                          ? 'text-[#15803D]'
                          : r.expiry.riskLevel === 'Moderate'
                            ? 'text-[#D97706]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {r.expiry.expiryRatePercent}%
                    </td>
                    <td className="px-3 py-3 text-xs text-[#41564B] whitespace-nowrap">
                      {r.expiry.remainingDaysRefrigerated}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#64796E] whitespace-nowrap">
                      {formatDateTime(r.inspectedAt)}
                    </td>
                    <td
                      className="py-3 pl-3 pr-5 sm:pr-6 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => downloadSingleInspectionPdf(r)}
                          title="Download PDF report"
                          className="rounded-lg p-2 text-[#41564B] hover:bg-[#ECFDF3] hover:text-[#15803D] transition-colors"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(r.id)}
                          title="Delete record"
                          className="rounded-lg p-2 text-[#64796E] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
