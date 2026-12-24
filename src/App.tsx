import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  FileDown,
  Home,
  Info,
  LayoutDashboard,
  Menu,
  ScanLine,
  X,
} from 'lucide-react';
import { FreshVisionLogo } from './components/Logo';
import { InspectionDetailModal } from './components/InspectionDetailModal';
import { HomePage } from './pages/HomePage';
import { DashboardPage } from './pages/DashboardPage';
import { InspectPage } from './pages/InspectPage';
import { HistoryPage } from './pages/HistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AboutPage } from './pages/AboutPage';
import { safeFetchJson } from './utils/apiClient';
import type { InspectionRecord, PageId, SystemStatus } from './types/inspection';

const STORAGE_KEY = 'freshvision_inspection_history_v1';

function readLocalRecords(): InspectionRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRecords(records: InspectionRecord[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 100)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function mergeRecords(
  primary: InspectionRecord[],
  secondary: InspectionRecord[]
): InspectionRecord[] {
  const map = new Map<string, InspectionRecord>();
  for (const r of [...primary, ...secondary]) {
    if (r && r.id && !map.has(r.id)) {
      map.set(r.id, r);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.inspectedAt).getTime() - new Date(a.inspectedAt).getTime()
  );
}

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inspect', label: 'Inspect Food', icon: ScanLine },
  { id: 'history', label: 'Inspection History', icon: Clock },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: FileDown },
  { id: 'about', label: 'About Us', icon: Info },
];

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [records, setRecords] = useState<InspectionRecord[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<InspectionRecord | null>(null);
  const [pendingSampleId, setPendingSampleId] = useState<string | null>(null);
  const [autoOpenPicker, setAutoOpenPicker] = useState(false);

  const loadData = useCallback(async () => {
    const localRecords = readLocalRecords();
    if (localRecords.length > 0) {
      setRecords(localRecords);
    }

    const [statusResult, recordsResult] = await Promise.allSettled([
      safeFetchJson<SystemStatus>('/api/health', { timeoutMs: 12000 }),
      safeFetchJson<{ records?: InspectionRecord[] }>('/api/inspections', { timeoutMs: 12000 }),
    ]);

    if (statusResult.status === 'fulfilled') {
      setSystemStatus(statusResult.value);
    } else {
      setSystemStatus({
        aiConfigured: false,
        engineLabel: 'Backend API unreachable',
        referenceModel: 'EfficientNet-B0 PyTorch Reference',
        totalRecords: localRecords.length,
      });
    }

    if (recordsResult.status === 'fulfilled') {
      const serverRecords = Array.isArray(recordsResult.value.records)
        ? recordsResult.value.records
        : [];
      const merged = mergeRecords(serverRecords, localRecords);
      setRecords(merged);
      writeLocalRecords(merged);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTriggerUpload = () => {
    setAutoOpenPicker(true);
    handleNavigate('inspect');
  };

  const handleSelectSample = (sampleId: string) => {
    setPendingSampleId(sampleId);
    handleNavigate('inspect');
  };

  const handleInspectionSaved = (record: InspectionRecord) => {
    setRecords((prev) => {
      const next = [record, ...prev.filter((r) => r.id !== record.id)];
      writeLocalRecords(next);
      return next;
    });
  };

  const handleDeleteRecord = async (id: string) => {
    setRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      writeLocalRecords(next);
      return next;
    });
    if (selectedRecord?.id === id) setSelectedRecord(null);
    try {
      await safeFetchJson(`/api/inspections/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        timeoutMs: 10000,
      });
    } catch {
      // Already removed locally even if serverless storage is ephemeral
    }
  };

  const handleClearAll = async () => {
    setRecords([]);
    writeLocalRecords([]);
    setSelectedRecord(null);
    try {
      await safeFetchJson('/api/inspections', {
        method: 'DELETE',
        timeoutMs: 10000,
      });
    } catch {
      // Already cleared locally
    }
  };

  const activeNavLabel =
    NAV_ITEMS.find((item) => item.id === activePage)?.label ?? 'FreshVision AI';

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-[#10231A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E9E4] bg-white z-30">
        <div className="flex h-16 items-center px-6 border-b border-[#EBF0EC]">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="text-left"
          >
            <FreshVisionLogo />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#ECFDF3] text-[#15803D] font-semibold'
                    : 'text-[#41564B] hover:bg-[#F4F7F5] hover:text-[#10231A]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#EBF0EC] p-4">
          <div className="rounded-xl bg-[#F7FAF8] p-3.5 text-xs text-[#41564B]">
            <div className="font-semibold text-[#10231A]">
              EfficientNet-B0 Ready
            </div>
            <p className="mt-1 leading-relaxed text-[#64796E]">
              Live vision inspection active with PyTorch + Grad-CAM reference inside <span className="font-mono text-[11px]">python_ml/</span>.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#10231A]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[82vw] bg-white shadow-2xl flex flex-col">
            <div className="flex h-16 items-center justify-between px-5 border-b border-[#EBF0EC]">
              <FreshVisionLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-[#41564B] hover:bg-[#EFF5F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#ECFDF3] text-[#15803D] font-semibold'
                        : 'text-[#41564B] hover:bg-[#F4F7F5]'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E9E4] bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#41564B] hover:bg-[#EFF5F1] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#64796E]">FreshVision AI</span>
              <span className="hidden sm:inline text-[#C8D6CC]">/</span>
              <span className="font-display font-semibold text-[#10231A] truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('inspect')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
          >
            <ScanLine className="h-4 w-4" />
            <span>Inspect Food</span>
          </button>
        </header>

        {/* Active Page Viewport */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          {activePage === 'home' && (
            <HomePage
              onNavigate={handleNavigate}
              onTriggerUpload={handleTriggerUpload}
              onSelectSample={handleSelectSample}
              totalInspections={records.length}
            />
          )}

          {activePage === 'dashboard' && (
            <DashboardPage
              records={records}
              onNavigate={handleNavigate}
              onSelectRecord={setSelectedRecord}
              onSelectSample={handleSelectSample}
            />
          )}

          {activePage === 'inspect' && (
            <InspectPage
              systemStatus={systemStatus}
              pendingSampleId={pendingSampleId}
              onClearPendingSample={() => setPendingSampleId(null)}
              autoOpenPicker={autoOpenPicker}
              onClearAutoOpenPicker={() => setAutoOpenPicker(false)}
              onInspectionSaved={handleInspectionSaved}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              records={records}
              onSelectRecord={setSelectedRecord}
              onDeleteRecord={handleDeleteRecord}
              onClearAll={handleClearAll}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'analytics' && (
            <AnalyticsPage records={records} onNavigate={handleNavigate} />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              records={records}
              onNavigate={handleNavigate}
              onSelectRecord={setSelectedRecord}
            />
          )}

          {activePage === 'about' && <AboutPage onNavigate={handleNavigate} />}
        </main>
      </div>

      {/* Inspection Detail Modal */}
      <InspectionDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />
    </div>
  );
}
