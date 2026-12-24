import { getSystemStatus } from '../lib/inspectionBackend.ts';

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
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    res.status(200).json(getSystemStatus());
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to read system status.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
}
