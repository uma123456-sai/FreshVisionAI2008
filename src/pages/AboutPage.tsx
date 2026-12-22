import { ArrowRight, BookOpen, Cpu, Layers, Terminal } from 'lucide-react';
import type { PageId } from '../types/inspection';

interface AboutPageProps {
  onNavigate: (page: PageId) => void;
}

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Image Acquisition',
    desc: 'Users upload JPG, JPEG, PNG, or WebP fruit/vegetable photos. Images are validated and resized before server-side analysis.',
  },
  {
    step: '02',
    title: 'Deep Vision Classification',
    desc: 'Classifies produce type and Fresh vs. Rotten status with calibrated confidence percentages and visual cues.',
  },
  {
    step: '03',
    title: 'Grad-CAM Explainability',
    desc: 'Highlights surface discoloration, lesions, mold, or fresh firmness cues using spatial activation heatmaps.',
  },
  {
    step: '04',
    title: 'Expiry & Nutrition Intelligence',
    desc: 'Computes spoilage progression percentage, shelf life estimates, per-100g nutrition facts, and evidence-based health benefits.',
  },
];

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="space-y-8 pb-10 animate-fade-up">
      <div className="rounded-3xl border border-[#E2E9E4] bg-white p-6 sm:p-8 lg:p-10">
        <p className="text-xs font-medium text-[#15803D]">
          B.Tech Computer Science (Data Science) · Group Capstone Project
        </p>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
          About FreshVision AI
        </h1>
        <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#41564B]">
          FreshVision AI addresses post-harvest food waste and manual quality sorting by combining computer vision freshness detection, explainable Grad-CAM heatmaps, expiry rate forecasting, and accessible nutritional education inside one unified web platform.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={() => onNavigate('inspect')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
          >
            Open Food Inspector
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Pipeline */}
      <section>
        <h2 className="font-display text-xl font-bold text-[#10231A] mb-4">
          End-to-End Inspection Pipeline
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((item) => (
            <div key={item.step} className="rounded-2xl border border-[#E2E9E4] bg-white p-5">
              <div className="font-mono text-xs font-semibold text-[#15803D]">
                {item.step}.
              </div>
              <h3 className="mt-2 font-display text-base font-semibold text-[#10231A]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#41564B] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture comparison */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-6">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-[#15803D]" />
            <h2 className="font-display text-lg font-semibold text-[#10231A]">
              EfficientNet-B0 PyTorch Architecture
            </h2>
          </div>
          <p className="mt-2 text-sm text-[#41564B] leading-relaxed">
            The repository includes a complete fine-tuned PyTorch implementation inside <span className="font-mono text-xs text-[#10231A]">python_ml/</span> using <span className="font-mono text-xs text-[#10231A]">torchvision.models.efficientnet_b0</span> with ImageNet pretrained weights and dual classification heads.
          </p>
          <dl className="mt-5 divide-y divide-[#EBF0EC] text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64796E]">Input Resolution</dt>
              <dd className="font-mono text-[#10231A]">224 × 224 × 3 (RGB)</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64796E]">Core Building Blocks</dt>
              <dd className="font-mono text-[#10231A]">MBConv + Squeeze-and-Excite</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64796E]">Grad-CAM Target Layer</dt>
              <dd className="font-mono text-[#10231A]">model.features[-1]</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64796E]">Output Heads</dt>
              <dd className="font-mono text-[#10231A]">Fresh/Rotten + Produce Type</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64796E]">Local API Framework</dt>
              <dd className="font-mono text-[#10231A]">FastAPI + Uvicorn</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#E2E9E4] bg-white p-6">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-[#15803D]" />
            <h2 className="font-display text-lg font-semibold text-[#10231A]">
              Live Web Stack &amp; Honesty Policy
            </h2>
          </div>
          <p className="mt-2 text-sm text-[#41564B] leading-relaxed">
            In this live browser deployment, the React + TypeScript frontend communicates with a Node.js Express backend (<span className="font-mono text-xs text-[#10231A]">server.ts</span>) that executes real multimodal vision inference for freshness classification, spatial attention regions, expiry rates, and nutritional profiles.
          </p>
          <p className="mt-3 text-sm text-[#41564B] leading-relaxed">
            No predictions are ever hardcoded or fabricated. If the vision API key or trained PyTorch <span className="font-mono text-xs text-[#10231A]">.pth</span> checkpoint is absent, the backend explicitly returns a clear configuration notice.
          </p>

          <div className="mt-5 rounded-xl bg-[#F7FAF8] border border-[#EBF0EC] p-4 font-mono text-xs text-[#10231A] space-y-1.5 overflow-x-auto">
            <div className="flex items-center gap-2 text-[#64796E] font-sans font-medium mb-2">
              <Terminal className="h-3.5 w-3.5" />
              Project Folder Structure
            </div>
            <div>├── src/pages/ (7 responsive React views)</div>
            <div>├── src/components/ (Grad-CAM, Nutrition, Modal)</div>
            <div>├── server.ts (Express API + CSV export)</div>
            <div>├── python_ml/model.py (EfficientNet-B0)</div>
            <div>├── python_ml/gradcam.py (Grad-CAM hooks)</div>
            <div>├── python_ml/app.py (FastAPI server)</div>
            <div>├── python_ml/requirements.txt</div>
            <div>└── README_SETUP.md</div>
          </div>
        </div>
      </section>

      {/* Setup instructions summary */}
      <section className="rounded-2xl border border-[#E2E9E4] bg-white p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <BookOpen className="h-5 w-5 text-[#15803D]" />
          <h2 className="font-display text-lg font-semibold text-[#10231A]">
            Local PyTorch Setup Instructions
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm text-[#41564B]">
          <div>
            <div className="font-semibold text-[#10231A] mb-2">1. Install &amp; Run Web App</div>
            <pre className="rounded-xl bg-[#10231A] p-4 text-xs text-[#ECFDF3] overflow-x-auto font-mono leading-relaxed">
{`npm install
npm run dev
# Opens http://localhost:3000`}
            </pre>
          </div>
          <div>
            <div className="font-semibold text-[#10231A] mb-2">2. Run Optional Python FastAPI Backend</div>
            <pre className="rounded-xl bg-[#10231A] p-4 text-xs text-[#ECFDF3] overflow-x-auto font-mono leading-relaxed">
{`pip install -r python_ml/requirements.txt
uvicorn python_ml.app:app --port 8000 --reload`}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
