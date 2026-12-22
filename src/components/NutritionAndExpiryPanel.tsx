import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
  HeartPulse,
  ShieldCheck,
  ThermometerSnowflake,
  Timer,
} from 'lucide-react';
import type { InspectionRecord } from '../types/inspection';

interface NutritionAndExpiryPanelProps {
  record: InspectionRecord;
}

export function NutritionAndExpiryPanel({ record }: NutritionAndExpiryPanelProps) {
  const { expiry, nutrition, status } = record;

  const riskColor =
    expiry.riskLevel === 'Low'
      ? '#15803D'
      : expiry.riskLevel === 'Moderate'
        ? '#D97706'
        : '#DC2626';

  const macroTotal = Math.max(0.1, nutrition.carbsG + nutrition.proteinG + nutrition.fatG);
  const carbsPct = (nutrition.carbsG / macroTotal) * 100;
  const proteinPct = (nutrition.proteinG / macroTotal) * 100;
  const fatPct = (nutrition.fatG / macroTotal) * 100;

  return (
    <div className="space-y-6">
      {/* Expiry Rate & Shelf Life Section */}
      <section className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#10231A]">
              Expiry Rate & Shelf-Life Estimation
            </h3>
            <p className="mt-0.5 text-sm text-[#64796E]">
              Estimated spoilage progression based on visible ripeness, surface integrity, and produce category.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: riskColor }}>
            {expiry.riskLevel === 'Low' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{expiry.riskLevel} Expiry Risk</span>
          </div>
        </div>

        {/* Visual Expiry Gauge Bar */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-sm font-medium text-[#41564B]">
              Estimated Spoilage Progression
            </span>
            <span
              className="font-mono text-2xl font-semibold tabular-nums"
              style={{ color: riskColor }}
            >
              {expiry.expiryRatePercent}%
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-[#EFF5F1]">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${Math.min(100, Math.max(2, expiry.expiryRatePercent))}%`,
                backgroundColor: riskColor,
              }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-[#64796E]">
            <span>0% · Just harvested</span>
            <span>50% · Consume soon</span>
            <span>100% · Expired</span>
          </div>
        </div>

        {/* Shelf-life metrics grid (hairline separated, no nested bordered cards) */}
        <div className="mt-6 grid grid-cols-1 gap-5 pt-5 border-t border-[#EBF0EC] sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#41564B]" />
            <div>
              <div className="text-xs text-[#64796E]">Room Temperature</div>
              <div className="mt-0.5 font-display text-base font-semibold text-[#10231A] tabular-nums">
                {expiry.remainingDaysRoomTemp}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <ThermometerSnowflake className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
            <div>
              <div className="text-xs text-[#64796E]">Refrigerated Storage</div>
              <div className="mt-0.5 font-display text-base font-semibold text-[#10231A] tabular-nums">
                {expiry.remainingDaysRefrigerated}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Timer className="mt-0.5 h-5 w-5 shrink-0 text-[#41564B]" />
            <div>
              <div className="text-xs text-[#64796E]">Spoilage Velocity</div>
              <div className="mt-0.5 font-display text-base font-semibold text-[#10231A]">
                {expiry.spoilageVelocity}
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Action & Tips */}
        <div className="mt-6 pt-5 border-t border-[#EBF0EC] grid grid-cols-1 gap-5 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="text-xs font-medium text-[#64796E]">Recommended Action</div>
            <p className="mt-1 text-sm font-medium text-[#10231A] leading-relaxed">
              {expiry.recommendedAction}
            </p>
          </div>
          <div className="md:col-span-7">
            <div className="text-xs font-medium text-[#64796E]">
              {status === 'Rotten' ? 'Safe Disposal & Prevention Tips' : 'Storage Tips to Extend Shelf Life'}
            </div>
            <ul className="mt-1.5 space-y-1.5">
              {expiry.storageTips.map((tip, idx) => (
                <li key={idx} className="text-sm text-[#41564B] flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#15803D]" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Nutritional Information & Health Benefits */}
      <section className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[#EBF0EC]">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#10231A]">
              Detailed Nutritional Information & Health Benefits
            </h3>
            <p className="mt-0.5 text-sm text-[#64796E]">
              {nutrition.servingBasis} · Glycemic Index: {nutrition.glycemicIndex}
            </p>
          </div>
          {status === 'Rotten' && (
            <span className="text-xs font-medium text-[#DC2626]">
              Reference values for fresh produce only — do not consume spoiled food
            </span>
          )}
        </div>

        {/* High-level nutrition strip */}
        <div className="mt-5 grid grid-cols-2 gap-y-5 gap-x-4 sm:grid-cols-4 lg:grid-cols-7">
          <div>
            <div className="text-xs text-[#64796E]">Calories</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.calories}
            </div>
            <div className="text-xs text-[#64796E]">kcal</div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-xs text-[#64796E]">
              <Droplets className="h-3 w-3 text-[#15803D]" /> Water
            </div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.waterPercent}%
            </div>
            <div className="text-xs text-[#64796E]">hydration</div>
          </div>
          <div>
            <div className="text-xs text-[#64796E]">Carbs</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.carbsG}g
            </div>
            <div className="text-xs text-[#64796E]">total</div>
          </div>
          <div>
            <div className="text-xs text-[#64796E]">Fiber</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.fiberG}g
            </div>
            <div className="text-xs text-[#64796E]">dietary</div>
          </div>
          <div>
            <div className="text-xs text-[#64796E]">Sugars</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.sugarG}g
            </div>
            <div className="text-xs text-[#64796E]">natural</div>
          </div>
          <div>
            <div className="text-xs text-[#64796E]">Protein</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.proteinG}g
            </div>
            <div className="text-xs text-[#64796E]">plant-based</div>
          </div>
          <div>
            <div className="text-xs text-[#64796E]">Total Fat</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
              {nutrition.fatG}g
            </div>
            <div className="text-xs text-[#64796E]">lipids</div>
          </div>
        </div>

        {/* Macronutrient Ratio Bar */}
        <div className="mt-6">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFF5F1] flex">
            <div
              className="h-full bg-[#15803D]"
              style={{ width: `${carbsPct}%` }}
              title={`Carbs: ${nutrition.carbsG}g`}
            />
            <div
              className="h-full bg-[#65A30D]"
              style={{ width: `${proteinPct}%` }}
              title={`Protein: ${nutrition.proteinG}g`}
            />
            <div
              className="h-full bg-[#D97706]"
              style={{ width: `${fatPct}%` }}
              title={`Fat: ${nutrition.fatG}g`}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#41564B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              Carbohydrates ({carbsPct.toFixed(0)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#65A30D]" />
              Protein ({proteinPct.toFixed(0)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              Fat ({fatPct.toFixed(0)}%)
            </span>
          </div>
        </div>

        {/* Vitamins & Minerals + Health Benefits split */}
        <div className="mt-8 grid grid-cols-1 gap-8 pt-6 border-t border-[#EBF0EC] lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h4 className="font-display text-sm font-semibold text-[#10231A] mb-4">
              Key Vitamins & Minerals (% Daily Value)
            </h4>
            <div className="space-y-3.5">
              {nutrition.vitaminsAndMinerals.map((item, idx) => (
                <div key={idx}>
                  <div className="flex items-baseline justify-between text-xs mb-1">
                    <span className="font-medium text-[#10231A]">{item.name}</span>
                    <span className="font-mono text-[#41564B] tabular-nums">
                      {item.amount} · {item.dailyValuePercent}% DV
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFF5F1]">
                    <div
                      className="h-full rounded-full bg-[#15803D]"
                      style={{ width: `${Math.min(100, item.dailyValuePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 mb-4">
              <HeartPulse className="h-4 w-4 text-[#15803D]" />
              <h4 className="font-display text-sm font-semibold text-[#10231A]">
                Evidence-Based Health Benefits
              </h4>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              {nutrition.healthBenefits.map((benefit, idx) => (
                <div key={idx} className="pb-4 border-b border-[#EBF0EC]">
                  <div className="font-display text-sm font-semibold text-[#10231A]">
                    {benefit.title}
                  </div>
                  <p className="mt-1 text-sm text-[#41564B] leading-relaxed">
                    {benefit.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Food safety advisory */}
        {nutrition.safetyNote && (
          <div
            className={`mt-6 flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${
              status === 'Rotten'
                ? 'bg-[#FEF2F2] text-[#991B1B]'
                : 'bg-[#ECFDF3] text-[#14532D]'
            }`}
          >
            {status === 'Rotten' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <p className="leading-relaxed">{nutrition.safetyNote}</p>
          </div>
        )}
      </section>
    </div>
  );
}
