import { loadRecords, saveRecords } from '../../lib/inspectionBackend.ts';

interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    if (req.method === 'GET') {
      res.status(200).json({ records: loadRecords() });
      return;
    }
    if (req.method === 'DELETE') {
      saveRecords([]);
      res.status(200).json({ cleared: true });
      return;
    }
    res.setHeader('Allow', 'GET, DELETE');
    res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to access inspection history.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
}
