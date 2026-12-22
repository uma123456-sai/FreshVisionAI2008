import {
  ArrowRight,
  BarChart3,
  Clock,
  FileDown,
  HeartPulse,
  ScanEye,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { HERO_IMAGE_URL, SAMPLE_PRODUCE_ITEMS } from '../data/samples';
import type { PageId } from '../types/inspection';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onTriggerUpload: () => void;
  onSelectSample: (sampleId: string) => void;
  totalInspections: number;
}

const FEATURES = [
  {
    icon: ScanEye,
    title: 'Fresh vs. Rotten Classification',
    description:
      'Identifies fruits and vegetables automatically and classifies visual freshness with calibrated confidence percentages.',
  },
  {
    icon: ShieldCheck,
    title: 'Grad-CAM Visual Explanations',
    description:
      'Interactive side-by-side heatmaps highlight discoloration, bruising, surface mold, or crisp turgor regions behind each verdict.',
  },
  {
    icon: Clock,
    title: 'Expiry Rate & Shelf-Life Tracking',
    description:
      'Estimates current spoilage progression, remaining room-temperature and refrigerated days, and practical storage tips.',
  },
  {
    icon: HeartPulse,
    title: 'Nutrition & Health Benefits',
    description:
      'Delivers per-100g macronutrient breakdowns, key vitamins and minerals (% DV), and evidence-based health benefits per item.',
  },
  {
    icon: BarChart3,
    title: 'Quality Analytics Dashboard',
    description:
      'Tracks inspection totals, freshness ratios, category spoilage risk, and confidence trends across every saved scan.',
  },
  {
    icon: FileDown,
    title: 'PDF & CSV Export Reports',
    description:
      'Generates formatted PDF inspection certificates and spreadsheet-ready CSV logs including expiry and nutrition metrics.',
  },
];

export function HomePage({
  onNavigate,
  onTriggerUpload,
  onSelectSample,
  totalInspections,
}: HomePageProps) {
  return (
    <div className="space-y-12 pb-10 animate-fade-up">
      {/* Hero Split */}
      <section className="grid grid-cols-1 items-stretch gap-8 rounded-3xl border border-[#E2E9E4] bg-white p-6 sm:p-8 lg:grid-cols-12 lg:p-10">
        <div className="flex flex-col justify-center lg:col-span-6 lg:pr-4">
          <p className="text-xs font-medium text-[#15803D] tracking-wide">
            Intelligent Food Freshness Detection · Quality Inspection
          </p>
          <h1 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-tight text-[#10231A] text-balance">
            Inspect produce freshness with clarity and nutrition insight.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#41564B]">
            FreshVision AI analyzes fruit and vegetable photographs to detect freshness or spoilage, explain predictions with Grad-CAM heatmaps, estimate expiry rates, and surface complete nutritional benefits in seconds.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('inspect')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap"
            >
              Start Inspection
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 rounded-xl border border-[#C8D6CC] bg-white px-5 py-3 text-sm font-semibold text-[#10231A] transition-colors hover:bg-[#EFF5F1] whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              Upload Image
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64796E]">
            <span>JPG, JPEG, PNG &amp; WebP supported</span>
            <span aria-hidden="true">·</span>
            <span>EfficientNet-B0 PyTorch reference included</span>
            {totalInspections > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-medium text-[#15803D]">
                  {totalInspections} saved inspection{totalInspections === 1 ? '' : 's'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl bg-[#EFF5F1]">
            <img
              src={HERO_IMAGE_URL}
              alt="Fresh organic apples, broccoli, strawberries, avocado, cherry tomatoes, and kiwi arranged on a white marble table"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>

      {/* Quick-Test Sample Produce Strip */}
      <section>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#10231A]">
              Try a Live Sample Inspection
            </h2>
            <p className="mt-1 text-sm text-[#64796E]">
              Select any studio photograph below to run real AI freshness classification, expiry estimation, and nutritional analysis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inspect')}
            className="text-sm font-semibold text-[#15803D] hover:text-[#166534] whitespace-nowrap self-start sm:self-auto"
          >
            Open inspection workspace →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SAMPLE_PRODUCE_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSample(item.id)}
              className="group overflow-hidden rounded-2xl border border-[#E2E9E4] bg-white text-left transition-all hover:border-[#15803D]/50 hover:shadow-sm"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFF5F1]">
                <img
                  src={item.imageUrl}
                  alt={item.label}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-3.5">
                <div className="font-display text-sm font-semibold text-[#10231A] truncate">
                  {item.label}
                </div>
                <div className="mt-0.5 text-xs text-[#64796E] truncate">
                  {item.expectedHint} · Inspect now
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Features and Benefits */}
      <section className="pt-2">
        <div className="max-w-2xl mb-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#10231A]">
            Core Capabilities &amp; Benefits
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#64796E]">
            Built to reduce household and supply-chain food waste by pairing deep-learning quality screening with transparent visual evidence and nutritional guidance.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-7 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="border-t border-[#DCE5DE] pt-5"
              >
                <Icon className="h-5 w-5 text-[#15803D]" />
                <h3 className="mt-3 font-display text-base font-semibold text-[#10231A]">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#41564B]">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* About Our AI Technology */}
      <section className="rounded-3xl border border-[#E2E9E4] bg-white p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#10231A]">
              About Our AI Technology
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#41564B]">
              This project pairs a live server-side multimodal vision engine for real-time inspection in the browser with a complete PyTorch fine-tuned <strong className="font-semibold text-[#10231A]">EfficientNet-B0</strong> reference pipeline included in <span className="font-mono text-xs text-[#10231A]">python_ml/</span>.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#41564B]">
              EfficientNet-B0 balances network depth, width, and input resolution through compound scaling—making it ideal for accurate fruit and vegetable freshness classification while staying lightweight enough for university laptops, edge cameras, and FastAPI deployment.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C8D6CC] bg-[#F7FAF8] px-4 py-2.5 text-sm font-medium text-[#10231A] hover:bg-[#EFF5F1] transition-colors whitespace-nowrap"
              >
                Read Technical Architecture
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#15803D] hover:bg-[#ECFDF3] transition-colors whitespace-nowrap"
              >
                View Analytics Dashboard
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[#EBF0EC] pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            <div>
              <div className="font-mono text-2xl font-semibold text-[#10231A] tabular-nums">224×224</div>
              <div className="mt-0.5 text-xs text-[#64796E]">EfficientNet-B0 input tensor</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#10231A] tabular-nums">5.3M</div>
              <div className="mt-0.5 text-xs text-[#64796E]">Backbone parameters</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#15803D]">2-Class</div>
              <div className="mt-0.5 text-xs text-[#64796E]">Fresh or Rotten output</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#10231A]">Grad-CAM</div>
              <div className="mt-0.5 text-xs text-[#64796E]">Layer attribution heatmap</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
