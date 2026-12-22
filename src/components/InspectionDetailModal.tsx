import { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import type { InspectionRecord } from '../types/inspection';
import { GradCamViewer } from './GradCamViewer';
import { NutritionAndExpiryPanel } from './NutritionAndExpiryPanel';
import { formatDateTime } from '../utils/imageUtils';
import { downloadCsvRecords, downloadSingleInspectionPdf } from '../utils/pdfReport';

interface InspectionDetailModalProps {
  record: InspectionRecord | null;
  onClose: () => void;
}

export function InspectionDetailModal({ record, onClose }: InspectionDetailModalProps) {
  useEffect(() => {
    if (!record) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [record, onClose]);

  if (!record) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#10231A]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-[#F7FAF8] p-5 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#DCE5DE]">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64796E]">
              <span>{record.category}</span>
              <span aria-hidden="true">·</span>
              <span>{record.imageName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateTime(record.inspectedAt)}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl font-bold text-[#10231A]">
                {record.produceName}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 text-base font-bold ${
                  record.status === 'Fresh' ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {record.status === 'Fresh' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
                {record.status} · <span className="font-mono tabular-nums">{record.confidence.toFixed(1)}%</span>
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[#41564B] max-w-3xl">
              {record.freshnessSummary}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspection details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE5DE] bg-white text-[#41564B] hover:bg-[#EFF5F1] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadSingleInspectionPdf(record)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
          >
            <Download className="h-4 w-4" />
            Download PDF Report
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsvRecords(
                [record],
                `freshvision_${record.produceName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#C8D6CC] bg-white px-4 py-2 text-sm font-semibold text-[#10231A] hover:bg-[#EFF5F1] transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download CSV
          </button>
        </div>

        <div className="mt-6 space-y-6">
          <GradCamViewer
            imageDataUrl={record.imageDataUrl}
            produceName={record.produceName}
            status={record.status}
            regions={record.attentionRegions}
          />
          <NutritionAndExpiryPanel record={record} />
        </div>
      </div>
    </div>
  );
}
