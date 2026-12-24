import { loadRecords, saveRecords } from '../../lib/inspectionBackend.ts';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'DELETE') {
    res.setHeader('Allow', 'DELETE');
    res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const rawId = req.query?.id;
    const id = String(Array.isArray(rawId) ? rawId[0] : rawId || '').trim();
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'Invalid inspection ID.', code: 'INVALID_ID' });
      return;
    }
    const records = loadRecords();
    const next = records.filter((r) => r.id !== id);
    saveRecords(next);
    res.status(200).json({ deleted: true, remaining: next.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to delete inspection record.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
}
