import { readJsonBody, runProduceInspection } from '../lib/inspectionBackend.ts';

interface ApiRequest {
  method?: string;
  body?: unknown;
  on?: (event: string, cb: (chunk: Buffer) => void) => void;
}

interface ApiResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).json({});
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: 'Method not allowed. Send a POST request with JSON image data.',
      code: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const outcome = await runProduceInspection(body);
    res.status(outcome.statusCode).json(outcome.body);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected server error.';
    if (msg === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({
        error: 'The uploaded image is too large for processing. Please try a smaller photo.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({
        error: 'Invalid JSON payload received by the server.',
        code: 'INVALID_JSON',
      });
      return;
    }
    res.status(500).json({
      error: `Inspection endpoint error: ${msg}`,
      code: 'SERVER_ERROR',
    });
  }
}
