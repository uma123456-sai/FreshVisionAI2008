import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BarChart3 } from 'lucide-react';
import type { InspectionRecord, PageId } from '../types/inspection';

interface AnalyticsPageProps {
  records: InspectionRecord[];
  onNavigate: (page: PageId) => void;
}

export function AnalyticsPage({ records, onNavigate }: AnalyticsPageProps) {
  if (records.length === 0) {
    return (
      <div className="space-y-6 pb-10 animate-fade-up">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
            Quality &amp; Nutrition Analytics
          </h1>
          <p className="mt-1 text-sm text-[#64796E]">
            Aggregated freshness trends, expiry risk breakdowns, and nutritional comparisons across your inspections.
          </p>
        </div>

        <div className="rounded-3xl border border-[#E2E9E4] bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF3] text-[#15803D]">
            <BarChart3 className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-[#10231A]">
            Analytics appear after your first inspection
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#64796E]">
            Once you analyze one or more fruits or vegetables, charts for freshness rate, expiry risk, confidence, and nutrition density populate automatically.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('inspect')}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
          >
            Inspect Produce
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const total = records.length;
  const freshCount = records.filter((r) => r.status === 'Fresh').length;
  const rottenCount = total - freshCount;
  const freshRate = ((freshCount / total) * 100).toFixed(1);
  const avgConfidence = (
    records.reduce((s, r) => s + r.confidence, 0) / total
  ).toFixed(1);
  const avgExpiry = Math.round(
    records.reduce((s, r) => s + r.expiry.expiryRatePercent, 0) / total
  );
  const avgCalories = Math.round(
    records.reduce((s, r) => s + r.nutrition.calories, 0) / total
  );

  // Produce grouping
  const grouped = new Map<
    string,
    {
      name: string;
      Fresh: number;
      Rotten: number;
      expirySum: number;
      confSum: number;
      calSum: number;
      count: number;
    }
  >();

  for (const r of records) {
    const cur = grouped.get(r.produceName) || {
      name: r.produceName,
      Fresh: 0,
      Rotten: 0,
      expirySum: 0,
      confSum: 0,
      calSum: 0,
      count: 0,
    };
    cur[r.status] += 1;
    cur.expirySum += r.expiry.expiryRatePercent;
    cur.confSum += r.confidence;
    cur.calSum += r.nutrition.calories;
    cur.count += 1;
    grouped.set(r.produceName, cur);
  }

  const produceStats = Array.from(grouped.values()).map((g) => ({
    name: g.name,
    Fresh: g.Fresh,
    Rotten: g.Rotten,
    avgExpiry: Math.round(g.expirySum / g.count),
    avgConfidence: Number((g.confSum / g.count).toFixed(1)),
    avgCalories: Math.round(g.calSum / g.count),
  }));

  const riskCounts = [
    { name: 'Low', value: records.filter((r) => r.expiry.riskLevel === 'Low').length, color: '#15803D' },
    { name: 'Moderate', value: records.filter((r) => r.expiry.riskLevel === 'Moderate').length, color: '#D97706' },
    { name: 'High', value: records.filter((r) => r.expiry.riskLevel === 'High').length, color: '#EA580C' },
    { name: 'Expired', value: records.filter((r) => r.expiry.riskLevel === 'Expired').length, color: '#DC2626' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-8 pb-10 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
          Quality &amp; Nutrition Analytics
        </h1>
        <p className="mt-1 text-sm text-[#64796E]">
          Aggregated freshness rate, expiry risk progression, confidence averages, and calorie density across {total} inspection{total === 1 ? '' : 's'}.
        </p>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="text-xs text-[#64796E]">Freshness Pass Rate</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {freshRate}%
          </div>
          <div className="mt-0.5 text-xs text-[#64796E] tabular-nums">
            {freshCount} fresh · {rottenCount} rotten
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="text-xs text-[#64796E]">Mean Model Confidence</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#10231A] tabular-nums">
            {avgConfidence}%
          </div>
          <div className="mt-0.5 text-xs text-[#64796E]">Across saved predictions</div>
        </div>
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="text-xs text-[#64796E]">Mean Expiry Rate</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#D97706] tabular-nums">
            {avgExpiry}%
          </div>
          <div className="mt-0.5 text-xs text-[#64796E]">Average spoilage progression</div>
        </div>
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
          <div className="text-xs text-[#64796E]">Avg Calories / 100g</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#10231A] tabular-nums">
            {avgCalories} kcal
          </div>
          <div className="mt-0.5 text-xs text-[#64796E]">Per reference portion</div>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#10231A]">
            Fresh vs. Rotten by Produce Category
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={produceStats} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBF0EC" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64796E' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64796E' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E9E4', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Fresh" fill="#15803D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Rotten" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#10231A]">
            Expiry Risk Breakdown
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={riskCounts}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {riskCounts.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E9E4', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-[#41564B]">
            {riskCounts.map((entry) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                {entry.name} ({entry.value})
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6 lg:col-span-12">
          <h2 className="font-display text-base font-semibold text-[#10231A]">
            Average Expiry Rate (%) vs. Model Confidence (%) by Produce
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={produceStats} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBF0EC" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64796E' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64796E' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E9E4', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="avgConfidence" name="Avg Confidence (%)" fill="#15803D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgExpiry" name="Avg Expiry Rate (%)" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
