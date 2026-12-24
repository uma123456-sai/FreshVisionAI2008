import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  buildCsvFromRecords,
  getSystemStatus,
  loadRecords,
  runProduceInspection,
  saveRecords,
} from './lib/inspectionBackend.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

const app = express();
app.use(express.json({ limit: '10mb' }));

// Always parse/handle JSON body errors cleanly on /api routes
app.use((err: Error & { status?: number; type?: string }, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api')) {
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({
        error: 'The uploaded image payload is too large. Please try a smaller photo.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    if (err instanceof SyntaxError || err.type === 'entity.parse.failed') {
      res.status(400).json({
        error: 'Invalid JSON payload received by the server.',
        code: 'INVALID_JSON',
      });
      return;
    }
    console.error('API middleware error:', err.message);
    res.status(500).json({
      error: 'An unexpected server error occurred while processing your request.',
      code: 'SERVER_ERROR',
    });
    return;
  }
  next(err);
});

app.get('/api/health', (_req, res) => {
  try {
    res.status(200).json(getSystemStatus());
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to read system status.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
});

app.get('/api/inspections', (_req, res) => {
  try {
    const records = loadRecords();
    res.status(200).json({ records });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to load inspection records.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
});

app.delete('/api/inspections/:id', (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'Invalid inspection ID.', code: 'INVALID_ID' });
      return;
    }
    const records = loadRecords();
    const next = records.filter((r) => r.id !== id);
    if (next.length === records.length) {
      res.status(404).json({ error: 'Inspection record not found.', code: 'NOT_FOUND' });
      return;
    }
    saveRecords(next);
    res.status(200).json({ deleted: true, remaining: next.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to delete record.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
});

app.delete('/api/inspections', (_req, res) => {
  try {
    saveRecords([]);
    res.status(200).json({ cleared: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to clear inspection records.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
});

app.post('/api/inspect', async (req, res) => {
  try {
    const outcome = await runProduceInspection(req.body);
    res.status(outcome.statusCode).json(outcome.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected analysis error.';
    console.error('Unhandled /api/inspect error:', message);
    res.status(500).json({
      error: `Could not complete inspection: ${message}`,
      code: 'SERVER_ERROR',
    });
  }
});

app.get('/api/reports/csv', (req, res) => {
  try {
    const filterStatus = String(req.query.status || 'all').toLowerCase();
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
    const message = err instanceof Error ? err.message : 'Unable to generate CSV export.';
    res.status(500).json({ error: message, code: 'SERVER_ERROR' });
  }
});

// Guarantee valid JSON 404 for any unmatched /api route (never return HTML/index.html)
app.all('/api/*', (req, res) => {
  res.status(404).json({
    error: `API endpoint not found: ${req.method} ${req.path}`,
    code: 'API_NOT_FOUND',
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FreshVision AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
