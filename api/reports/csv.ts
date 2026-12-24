import { buildCsvFromRecords, loadRecords } from '../../lib/inspectionBackend.ts';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  send: (body: string) => void;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const rawStatus = req.query?.status;
    const filterStatus = String(Array.isArray(rawStatus) ? rawStatus[0] : rawStatus || 'all').toLowerCase();
    const records = loadRecords().filter((r) => {
      if (filterStatus === 'fresh') return r.status === 'Fresh';
      if (filterStatus === 'rotten') return r.status === 'Rotten';
      return true;
    });

    const csv = buildCsvFromRecords(records);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="freshvision_inspection_records_${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.status(200).send(csv);
  } catch (err) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const message = err instanceof Error ? err.message : 'Unable to export CSV.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
}
