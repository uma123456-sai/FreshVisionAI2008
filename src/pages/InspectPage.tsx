import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  RotateCcw,
  ScanLine,
  Upload,
} from 'lucide-react';
import { SAMPLE_PRODUCE_ITEMS } from '../data/samples';
import { GradCamViewer } from '../components/GradCamViewer';
import { NutritionAndExpiryPanel } from '../components/NutritionAndExpiryPanel';
import {
  prepareFileForInspection,
  prepareSampleUrlForInspection,
  formatDateTime,
  type PreparedImagePayload,
} from '../utils/imageUtils';
import { downloadCsvRecords, downloadSingleInspectionPdf } from '../utils/pdfReport';
import { safeFetchJson } from '../utils/apiClient';
import type { InspectionRecord, SystemStatus } from '../types/inspection';

interface InspectPageProps {
  systemStatus: SystemStatus | null;
  pendingSampleId: string | null;
  onClearPendingSample: () => void;
  autoOpenPicker: boolean;
  onClearAutoOpenPicker: () => void;
  onInspectionSaved: (record: InspectionRecord) => void;
}

export function InspectPage({
  systemStatus,
  pendingSampleId,
  onClearPendingSample,
  autoOpenPicker,
  onClearAutoOpenPicker,
  onInspectionSaved,
}: InspectPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPayload, setSelectedPayload] = useState<PreparedImagePayload | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<InspectionRecord | null>(null);
  const [analysisStage, setAnalysisStage] = useState('Preparing image…');

  useEffect(() => {
    if (autoOpenPicker && fileInputRef.current) {
      fileInputRef.current.click();
      onClearAutoOpenPicker();
    }
  }, [autoOpenPicker, onClearAutoOpenPicker]);

  useEffect(() => {
    if (!pendingSampleId) return;
    const sample = SAMPLE_PRODUCE_ITEMS.find((s) => s.id === pendingSampleId);
    onClearPendingSample();
    if (sample) {
      handleSelectSample(sample.imageUrl, sample.fileName, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSampleId]);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setActiveRecord(null);
    try {
      const payload = await prepareFileForInspection(file);
      setSelectedPayload(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load the image.');
    }
  };

  const handleSelectSample = async (imageUrl: string, fileName: string, autoAnalyze = false) => {
    setErrorMsg(null);
    setActiveRecord(null);
    try {
      const payload = await prepareSampleUrlForInspection(imageUrl, fileName);
      setSelectedPayload(payload);
      if (autoAnalyze) {
        await runInspection(payload);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load sample image.');
    }
  };

  const runInspection = async (payloadOverride?: PreparedImagePayload) => {
    const payload = payloadOverride ?? selectedPayload;
    if (!payload) return;

    setErrorMsg(null);
    setIsAnalyzing(true);
    setAnalysisStage('Sending image to inspection engine…');

    const stageTimer1 = window.setTimeout(
      () => setAnalysisStage('Classifying produce type & freshness…'),
      1400
    );
    const stageTimer2 = window.setTimeout(
      () => setAnalysisStage('Computing Grad-CAM regions, expiry rate & nutrition…'),
      3400
    );

    try {
      // Send only base64Data once (server reconstructs imageDataUrl) to keep payload compact for Vercel.
      const data = await safeFetchJson<{ record?: InspectionRecord; error?: string }>(
        '/api/inspect',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageName: payload.imageName,
            mimeType: payload.mimeType,
            base64Data: payload.base64Data,
          }),
          timeoutMs: 55000,
        }
      );

      if (!data.record) {
        throw new Error(
          data.error || 'The backend did not include a prediction record. Please try again.'
        );
      }

      setActiveRecord(data.record);
      onInspectionSaved(data.record);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to complete analysis. Please try again.'
      );
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setSelectedPayload(null);
    setActiveRecord(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-8 pb-10 animate-fade-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231A]">
            Inspect Food Quality
          </h1>
          <p className="mt-1 text-sm text-[#64796E]">
            Upload a clear photo of any fruit or vegetable to classify freshness, generate a Grad-CAM heatmap, estimate expiry rate, and inspect nutrition facts.
          </p>
        </div>
        {selectedPayload && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8D6CC] bg-white px-4 py-2 text-sm font-medium text-[#41564B] hover:bg-[#EFF5F1] transition-colors self-start whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            New Inspection
          </button>
        )}
      </div>

      {/* Honest Configuration Alert when API key is absent */}
      {systemStatus && !systemStatus.aiConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-semibold">Live AI Model Not Configured</div>
            <p className="mt-0.5 leading-relaxed">
              FreshVision AI never returns fake predictions. To enable live freshness detection, configure <span className="font-mono text-xs">GEMINI_API_KEY</span> in your runtime Secrets panel or attach your fine-tuned EfficientNet-B0 PyTorch service (<span className="font-mono text-xs">python_ml/app.py</span>).
            </p>
          </div>
        </div>
      )}

      {/* Upload & Preview Workspace */}
      {!activeRecord && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />

            {!selectedPayload ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFile(file);
                }}
                className={`flex min-h-[360px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition-colors ${
                  isDragging
                    ? 'border-[#15803D] bg-[#ECFDF3]'
                    : 'border-[#C8D6CC] bg-white hover:border-[#15803D]/60 hover:bg-[#F9FCFA]'
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF3] text-[#15803D]">
                  <ImagePlus className="h-7 w-7" />
                </div>
                <h2 className="mt-5 font-display text-lg font-semibold text-[#10231A]">
                  Drop a fruit or vegetable photo here
                </h2>
                <p className="mt-1.5 max-w-sm text-sm text-[#64796E]">
                  Or click to browse from your device. Best results come from bright natural lighting and clear surface visibility.
                </p>
                <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white">
                  <Upload className="h-4 w-4" />
                  Select Image File
                </span>
                <p className="mt-3 text-xs text-[#64796E]">
                  JPG · JPEG · PNG · WebP · Max 10 MB
                </p>
              </div>
            ) : (
              <div className="rounded-3xl border border-[#E2E9E4] bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="min-w-0">
                    <div className="font-display text-base font-semibold text-[#10231A] truncate">
                      {selectedPayload.imageName}
                    </div>
                    <div className="text-xs text-[#64796E]">Ready for computer vision analysis</div>
                  </div>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap disabled:opacity-50"
                  >
                    Replace image
                  </button>
                </div>

                <div className="relative overflow-hidden rounded-2xl border border-[#E2E9E4] bg-[#F4F7F5]">
                  <img
                    src={selectedPayload.imageDataUrl}
                    alt={selectedPayload.imageName}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  {isAnalyzing && (
                    <div className="absolute inset-0 bg-[#10231A]/50 backdrop-blur-[1px] flex flex-col items-center justify-center text-white px-4 text-center">
                      <div className="absolute inset-x-0 top-0 h-1 bg-[#4ADE80] shadow-[0_0_18px_#4ADE80] animate-scan" />
                      <Loader2 className="h-8 w-8 animate-spin mb-3" />
                      <div className="font-display text-base font-semibold">
                        Analyzing produce freshness…
                      </div>
                      <p className="mt-1 text-xs text-white/90">{analysisStage}</p>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => runInspection()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Inspecting…
                      </>
                    ) : (
                      <>
                        <ScanLine className="h-4 w-4" />
                        Analyze Freshness
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleReset}
                    className="rounded-xl border border-[#E2E9E4] px-4 py-3 text-sm font-medium text-[#41564B] hover:bg-[#F7FAF8] disabled:opacity-50"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between rounded-2xl border border-[#DC2626]/25 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-semibold">Inspection Could Not Complete</div>
                    <p className="mt-0.5 leading-relaxed">{errorMsg}</p>
                  </div>
                </div>
                {selectedPayload && !isAnalyzing && (
                  <button
                    type="button"
                    onClick={() => runInspection()}
                    className="shrink-0 rounded-lg border border-[#DC2626]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] transition-colors self-start"
                  >
                    Try Again
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right column: sample selector */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#E2E9E4] bg-white p-5 sm:p-6 h-full">
              <h2 className="font-display text-base font-semibold text-[#10231A]">
                Quick Sample Photos
              </h2>
              <p className="mt-1 text-xs text-[#64796E]">
                Click any test photograph to preview it and run a live analysis immediately.
              </p>

              <div className="mt-4 space-y-2.5">
                {SAMPLE_PRODUCE_ITEMS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleSelectSample(sample.imageUrl, sample.fileName, true)}
                    className="flex w-full items-center gap-3.5 rounded-2xl border border-[#EBF0EC] p-2.5 text-left transition-all hover:border-[#15803D]/50 hover:bg-[#F7FAF8] disabled:opacity-50"
                  >
                    <img
                      src={sample.imageUrl}
                      alt={sample.label}
                      className="h-14 w-18 shrink-0 rounded-xl object-cover bg-[#EFF5F1]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-sm font-semibold text-[#10231A] truncate">
                        {sample.label}
                      </div>
                      <div className="text-xs text-[#64796E] truncate">{sample.subtitle}</div>
                    </div>
                    <span className="text-xs font-medium text-[#15803D] pr-1 whitespace-nowrap">
                      Inspect
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inspection Result View */}
      {activeRecord && (
        <div className="space-y-6 animate-fade-up">
          {/* Primary Verdict Card */}
          <section className="rounded-3xl border border-[#E2E9E4] bg-white p-5 sm:p-7">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-4">
                <div className="overflow-hidden rounded-2xl border border-[#E2E9E4] bg-[#F4F7F5]">
                  <img
                    src={activeRecord.imageDataUrl}
                    alt={activeRecord.produceName}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-8 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64796E]">
                    <span>{activeRecord.category}</span>
                    {activeRecord.scientificName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="italic">{activeRecord.scientificName}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(activeRecord.inspectedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.modelEngine}</span>
                  </div>

                  <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#10231A]">
                      {activeRecord.produceName}
                    </h2>

                    <div
                      className={`inline-flex items-center gap-2 text-lg font-bold whitespace-nowrap ${
                        activeRecord.status === 'Fresh' ? 'text-[#15803D]' : 'text-[#DC2626]'
                      }`}
                    >
                      {activeRecord.status === 'Fresh' ? (
                        <CheckCircle2 className="h-6 w-6 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-6 w-6 shrink-0" />
                      )}
                      <span>{activeRecord.status}</span>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#41564B]">
                    {activeRecord.freshnessSummary}
                  </p>
                </div>

                {/* Key summary strip */}
                <div className="grid grid-cols-2 gap-4 pt-5 border-t border-[#EBF0EC] sm:grid-cols-4">
                  <div>
                    <div className="text-xs text-[#64796E]">Confidence</div>
                    <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
                      {activeRecord.confidence.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#64796E]">Expiry Rate</div>
                    <div
                      className={`mt-0.5 font-mono text-xl font-semibold tabular-nums ${
                        activeRecord.expiry.riskLevel === 'Low'
                          ? 'text-[#15803D]'
                          : activeRecord.expiry.riskLevel === 'Moderate'
                            ? 'text-[#D97706]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {activeRecord.expiry.expiryRatePercent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#64796E]">Room Temp Life</div>
                    <div className="mt-0.5 font-display text-base font-semibold text-[#10231A]">
                      {activeRecord.expiry.remainingDaysRoomTemp}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#64796E]">Energy / 100g</div>
                    <div className="mt-0.5 font-mono text-xl font-semibold text-[#10231A] tabular-nums">
                      {activeRecord.nutrition.calories} kcal
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => downloadSingleInspectionPdf(activeRecord)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" />
                    Download PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsvRecords(
                        [activeRecord],
                        `freshvision_${activeRecord.produceName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-[#C8D6CC] bg-white px-4 py-2.5 text-sm font-semibold text-[#10231A] hover:bg-[#EFF5F1] transition-colors whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Download CSV Record
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#41564B] hover:bg-[#EFF5F1] transition-colors whitespace-nowrap"
                  >
                    Inspect Another Image
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Cues breakdown */}
            {activeRecord.visualCues.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#EBF0EC]">
                <h3 className="font-display text-sm font-semibold text-[#10231A] mb-3">
                  Visual Inspection Cues
                </h3>
                <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                  {activeRecord.visualCues.map((cue, idx) => (
                    <div key={idx} className="text-sm">
                      <span
                        className={`font-semibold ${
                          cue.impact === 'positive'
                            ? 'text-[#15803D]'
                            : cue.impact === 'negative'
                              ? 'text-[#DC2626]'
                              : 'text-[#10231A]'
                        }`}
                      >
                        {cue.label}:
                      </span>{' '}
                      <span className="text-[#41564B]">{cue.finding}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Grad-CAM Heatmap Visualization */}
          <GradCamViewer
            imageDataUrl={activeRecord.imageDataUrl}
            produceName={activeRecord.produceName}
            status={activeRecord.status}
            regions={activeRecord.attentionRegions}
          />

          {/* Expiry Rate & Nutrition / Health Benefits */}
          <NutritionAndExpiryPanel record={activeRecord} />
        </div>
      )}
    </div>
  );
}
