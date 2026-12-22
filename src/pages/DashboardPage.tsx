import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ScanLine,
} from 'lucide-react';
import { SAMPLE_PRODUCE_ITEMS } from '../data/samples';
import { formatShortDate } from '../utils/imageUtils';
import type { InspectionRecord, PageId } from '../types/inspection';

interface DashboardPageProps {
  records: InspectionRecord[];
  onNavigate: (page: PageId) => void;
  onSelectRecord: (record: InspectionRecord) => void;
  onSelectSample: (sampleId: string) => void;
}

export function DashboardPage({
  records,
  onNavigate,
  onSelectRecord,
  onSelectSample,
}: DashboardPageProps) {
  const total = records.length;
  const freshCount = records.filter((r) => r.status === 'Fresh').length;
  const rottenCount = total - freshCount;
  const avgExpiry =
    total > 0
      ? Math.round(records.reduce((s, r) => s + r.expiry.expiryRatePercent, 0) / total)
      : 0;
  const avgConfidence =
    total > 0
      ? (records.reduce((s, r) => s + r.confidence, 0) / total).toFixed(1)
      : '0.0';

  const pieData = [
    { name: 'Fresh', value: freshCount, color: '#15803D' },
    { name: 'Rotten', value: rottenCount, color: '#DC2626' },
  ].filter((d) => d.value > 0);

  const produceMap = new Map<string, { name: string; Fresh: number; Rotten: number }>();
  for (const r of records) {
    const entry = produceMap.get(r.produceName) || { name: r.produceName, Fresh: 0, Rotten: 0 };
    entry[r.status] += 1;
    produceMap.set(r.produceName, entry);
  }
  const barData = Array.from(produceMap.values()).slice(0, 8);

  if (total === 0) {
    return (
      <div className="space-y-8 pb-10 animate-fade-up">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
            Inspection Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#64796E]">
            Live metrics, freshness distribution, and recent quality inspections will appear here once you analyze produce.
          </p>
        </div>

        <div className="rounded-3xl border border-[#E2E9E4] bg-white p-8 sm:p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF3] text-[#15803D]">
            <ScanLine className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold text-[#10231A]">
            No inspections recorded yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#64796E] leading-relaxed">
            Run your first live inspection with an uploaded photograph or pick one of the sample produce images below. All metrics here reflect real model predictions only.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('inspect')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
            >
              Inspect Food Now
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 pt-8 border-t border-[#EBF0EC] grid grid-cols-2 gap-3 sm:grid-cols-5">
            {SAMPLE_PRODUCE_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSample(item.id)}
                className="group overflow-hidden rounded-xl border border-[#EBF0EC] text-left hover:border-[#15803D]/50 transition-colors"
              >
                <img
                  src={item.imageUrl}
                  alt={item.label}
                  className="aspect-[4/3] w-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="p-2 text-xs font-medium text-[#10231A] truncate">
                  {item.label}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
            Inspection Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#64796E]">
            Overview of freshness verdicts, spoilage rates, and recent quality inspections.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('inspect')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors self-start whitespace-nowrap"
        >
          <ScanLine className="h-4 w-4" />
          New Inspection
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64796E]">
            <span>Total Inspections</span>
            <ClipboardCheck className="h-4 w-4 text-[#41564B]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#10231A] tabular-nums">
            {total}
          </div>
          <div className="mt-1 text-xs text-[#64796E] tabular-nums">
            Avg confidence {avgConfidence}%
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64796E]">
            <span>Fresh Produce</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#15803D] tabular-nums">
            {freshCount}
          </div>
          <div className="mt-1 text-xs text-[#64796E] tabular-nums">
            {((freshCount / total) * 100).toFixed(0)}% of total inspected
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64796E]">
            <span>Rotten Produce</span>
            <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#DC2626] tabular-nums">
            {rottenCount}
          </div>
          <div className="mt-1 text-xs text-[#64796E] tabular-nums">
            {((rottenCount / total) * 100).toFixed(0)}% flagged spoiled
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64796E]">
            <span>Avg Expiry Rate</span>
            <Clock className="h-4 w-4 text-[#D97706]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#10231A] tabular-nums">
            {avgExpiry}%
          </div>
          <div className="mt-1 text-xs text-[#64796E]">
            Mean spoilage progression
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#10231A]">
            Freshness Distribution
          </h2>
          <p className="mt-0.5 text-xs text-[#64796E]">
            Fresh vs. Rotten split across all recorded inspections
          </p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value} item(s)`, 'Count']}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E2E9E4',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-center gap-6 text-xs text-[#41564B]">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
              Fresh ({freshCount})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
              Rotten ({rottenCount})
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#10231A]">
            Inspections by Produce Type
          </h2>
          <p className="mt-0.5 text-xs text-[#64796E]">
            Fresh and rotten counts grouped by identified fruit or vegetable
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBF0EC" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64796E' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64796E' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E2E9E4',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="Fresh" stackId="a" fill="#15803D" radius={[0, 0, 4, 4]} />
                <Bar dataKey="Rotten" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Inspections Table */}
      <section className="rounded-2xl border border-[#E2E9E4] bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 sm:px-6 border-b border-[#EBF0EC]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#10231A]">
              Recent Inspection History
            </h2>
            <p className="text-xs text-[#64796E]">
              Click any row to view Grad-CAM heatmap, expiry rate, and full nutrition details
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap"
          >
            View all →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EBF0EC] bg-[#F7FAF8] text-xs font-medium text-[#64796E]">
                <th className="py-3 pl-5 pr-3 sm:pl-6">Produce</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Confidence</th>
                <th className="px-3 py-3 text-right">Expiry Rate</th>
                <th className="px-3 py-3">Calories / 100g</th>
                <th className="py-3 pl-3 pr-5 sm:pr-6 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF0EC]">
              {records.slice(0, 6).map((r) => (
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
                        className="h-10 w-12 shrink-0 rounded-lg object-cover bg-[#EFF5F1]"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-[#10231A] truncate">
                          {r.produceName}
                        </div>
                        <div className="text-xs text-[#64796E] truncate">{r.category}</div>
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
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-[#41564B]">
                    {r.expiry.expiryRatePercent}%
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-[#41564B]">
                    {r.nutrition.calories} kcal
                  </td>
                  <td className="py-3 pl-3 pr-5 sm:pr-6 text-right text-xs text-[#64796E] whitespace-nowrap">
                    {formatShortDate(r.inspectedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
