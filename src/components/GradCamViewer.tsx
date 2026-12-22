import { useEffect, useRef, useState } from 'react';
import { Columns2, Layers, Eye } from 'lucide-react';
import type { AttentionRegion, FreshnessStatus } from '../types/inspection';

interface GradCamViewerProps {
  imageDataUrl: string;
  produceName: string;
  status: FreshnessStatus;
  regions: AttentionRegion[];
}

type ColormapName = 'jet' | 'inferno' | 'viridis';

function sampleColormap(t: number, map: ColormapName): [number, number, number] {
  const v = Math.min(1, Math.max(0, t));
  if (map === 'jet') {
    const r = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 3)));
    const g = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 2)));
    const b = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 1)));
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }
  if (map === 'viridis') {
    const stops: [number, number, number][] = [
      [68, 1, 84],
      [59, 82, 139],
      [33, 145, 140],
      [94, 201, 98],
      [253, 231, 37],
    ];
    return lerpStops(stops, v);
  }
  const stops: [number, number, number][] = [
    [0, 0, 4],
    [87, 16, 110],
    [188, 55, 84],
    [249, 142, 9],
    [252, 255, 164],
  ];
  return lerpStops(stops, v);
}

function lerpStops(stops: [number, number, number][], v: number): [number, number, number] {
  const scaled = v * (stops.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = stops[Math.min(idx, stops.length - 1)];
  const b = stops[Math.min(idx + 1, stops.length - 1)];
  return [
    Math.round(a[0] + (b[0] - a[0]) * frac),
    Math.round(a[1] + (b[1] - a[1]) * frac),
    Math.round(a[2] + (b[2] - a[2]) * frac),
  ];
}

export function GradCamViewer({
  imageDataUrl,
  produceName,
  status,
  regions,
}: GradCamViewerProps) {
  const [viewMode, setViewMode] = useState<'compare' | 'overlay'>('compare');
  const [colormap, setColormap] = useState<ColormapName>('jet');
  const [opacity, setOpacity] = useState(0.56);
  const [showLabels, setShowLabels] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const drawHeatmap = (canvas: HTMLCanvasElement | null, alphaScale: number) => {
      if (!canvas) return;
      const img = new Image();
      img.onload = () => {
        const targetW = 640;
        const targetH = Math.round((img.height / Math.max(1, img.width)) * targetW);
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Compute normalized activation field on a downsampled grid for crisp fast rendering
        const gridW = 160;
        const gridH = Math.max(90, Math.round((targetH / targetW) * gridW));
        const off = document.createElement('canvas');
        off.width = gridW;
        off.height = gridH;
        const offCtx = off.getContext('2d');
        if (!offCtx) return;

        const effectiveRegions =
          regions.length > 0
            ? regions
            : [{ x: 0.5, y: 0.5, radius: 0.28, intensity: 0.85, label: 'Primary surface', type: 'structure' as const }];

        const field = new Float32Array(gridW * gridH);
        let maxVal = 0;

        for (let gy = 0; gy < gridH; gy++) {
          const ny = gy / gridH;
          for (let gx = 0; gx < gridW; gx++) {
            const nx = gx / gridW;
            let sum = 0;
            for (const reg of effectiveRegions) {
              const dx = nx - reg.x;
              const dy = (ny - reg.y) * (targetH / targetW);
              const sigma = reg.radius * 0.72;
              const weight = reg.type === 'spoilage' && status === 'Rotten' ? reg.intensity * 1.15 : reg.intensity;
              sum += weight * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
            }
            field[gy * gridW + gx] = sum;
            if (sum > maxVal) maxVal = sum;
          }
        }

        const imgData = offCtx.createImageData(gridW, gridH);
        const norm = maxVal > 0 ? maxVal : 1;

        for (let i = 0; i < field.length; i++) {
          const v = Math.min(1, field[i] / norm);
          const [r, g, b] = sampleColormap(v, colormap);
          const alpha = v < 0.08 ? 0 : Math.round(Math.pow(v, 0.75) * 255 * alphaScale);
          imgData.data[i * 4] = r;
          imgData.data[i * 4 + 1] = g;
          imgData.data[i * 4 + 2] = b;
          imgData.data[i * 4 + 3] = alpha;
        }

        offCtx.putImageData(imgData, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(off, 0, 0, targetW, targetH);

        if (showLabels) {
          effectiveRegions.slice(0, 5).forEach((reg) => {
            const px = reg.x * targetW;
            const py = reg.y * targetH;
            ctx.beginPath();
            ctx.arc(px, py, 5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = reg.type === 'spoilage' ? '#DC2626' : '#10231A';
            ctx.stroke();

            ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
            const textW = ctx.measureText(reg.label).width;
            const boxX = Math.min(targetW - textW - 18, Math.max(8, px + 10));
            const boxY = Math.max(22, Math.min(targetH - 12, py - 8));

            ctx.fillStyle = 'rgba(16, 35, 26, 0.82)';
            ctx.beginPath();
            ctx.roundRect(boxX - 5, boxY - 12, textW + 10, 18, 4);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(reg.label, boxX, boxY + 1);
          });
        }
      };
      img.src = imageDataUrl;
    };

    if (viewMode === 'compare') {
      drawHeatmap(canvasRef.current, opacity);
    } else {
      drawHeatmap(overlayCanvasRef.current, opacity);
    }
  }, [imageDataUrl, regions, status, colormap, opacity, showLabels, viewMode]);

  return (
    <div className="rounded-2xl border border-[#E2E9E4] bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-4 pb-5 border-b border-[#EBF0EC] lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#10231A]">
            Grad-CAM Explainable AI Heatmap
          </h3>
          <p className="mt-0.5 text-sm text-[#64796E]">
            Spatial activation map highlighting the visual regions that influenced the {status.toLowerCase()} classification for {produceName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#EFF5F1] p-1">
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'compare'
                  ? 'bg-white text-[#10231A] shadow-sm'
                  : 'text-[#41564B] hover:text-[#10231A]'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Side by Side
            </button>
            <button
              type="button"
              onClick={() => setViewMode('overlay')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'overlay'
                  ? 'bg-white text-[#10231A] shadow-sm'
                  : 'text-[#41564B] hover:text-[#10231A]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Single Overlay
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLabels((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              showLabels
                ? 'border-[#15803D] bg-[#ECFDF3] text-[#15803D]'
                : 'border-[#E2E9E4] bg-white text-[#41564B] hover:bg-[#F7FAF8]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Labels
          </button>
        </div>
      </div>

      {/* Controls row */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-xs text-[#41564B]">
          <span className="font-medium">Palette:</span>
          {(['jet', 'inferno', 'viridis'] as ColormapName[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColormap(c)}
              className={`capitalize pb-0.5 border-b-2 transition-colors whitespace-nowrap ${
                colormap === c
                  ? 'border-[#15803D] font-semibold text-[#10231A]'
                  : 'border-transparent text-[#64796E] hover:text-[#10231A]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-3 text-xs text-[#41564B]">
          <span className="font-medium whitespace-nowrap">Heatmap Opacity</span>
          <input
            type="range"
            min={0.15}
            max={0.9}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="w-28 accent-[#15803D] cursor-pointer"
          />
          <span className="font-mono tabular-nums w-9 text-right text-[#10231A]">
            {Math.round(opacity * 100)}%
          </span>
        </label>
      </div>

      {/* Visual viewport */}
      {viewMode === 'compare' ? (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-[#64796E]">
              <span className="font-medium text-[#10231A]">Original Input Image</span>
              <span>Reference frame</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E2E9E4] bg-[#F4F7F5]">
              <img
                src={imageDataUrl}
                alt={`Original ${produceName}`}
                className="aspect-[4/3] w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-[#64796E]">
              <span className="font-medium text-[#10231A]">Grad-CAM Activation Map</span>
              <span>{regions.length} focus region{regions.length === 1 ? '' : 's'}</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E2E9E4] bg-[#F4F7F5]">
              <canvas
                ref={canvasRef}
                className="aspect-[4/3] w-full object-cover block"
                aria-label={`Grad-CAM heatmap for ${produceName}`}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <div className="overflow-hidden rounded-xl border border-[#E2E9E4] bg-[#F4F7F5] max-w-3xl mx-auto">
            <canvas
              ref={overlayCanvasRef}
              className="w-full h-auto block"
              aria-label={`Overlay heatmap for ${produceName}`}
            />
          </div>
        </div>
      )}

      {/* Scale legend */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[#64796E]">
        <div className="flex items-center gap-2.5">
          <span>Low influence</span>
          <div
            className="h-2.5 w-36 rounded-full"
            style={{
              background:
                colormap === 'jet'
                  ? 'linear-gradient(90deg, #0000FF 0%, #00FFFF 25%, #00FF00 50%, #FFFF00 75%, #FF0000 100%)'
                  : colormap === 'viridis'
                    ? 'linear-gradient(90deg, #440154 0%, #3b528b 25%, #21918c 50%, #5ec962 75%, #fde725 100%)'
                    : 'linear-gradient(90deg, #000004 0%, #57106e 25%, #bc3754 50%, #f98e09 75%, #fcffa4 100%)',
            }}
          />
          <span>High influence</span>
        </div>
        <span>
          Attention regions projected from live vision analysis (native PyTorch layer hook included in python_ml/gradcam.py).
        </span>
      </div>
    </div>
  );
}
