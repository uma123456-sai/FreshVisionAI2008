import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import type { InspectionRecord } from './src/types/inspection.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'inspections.json');
const MAX_RECORDS = 200;

if (!DATA_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid data storage path configuration.');
}

function ensureStorageDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadRecords(): InspectionRecord[] {
  try {
    ensureStorageDir();
    if (!fs.existsSync(DATA_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to read inspection records:', err);
    return [];
  }
}

function saveRecords(records: InspectionRecord[]) {
  ensureStorageDir();
  const trimmed = records.slice(0, MAX_RECORDS);
  const tmpFile = path.resolve(DATA_DIR, `inspections.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary storage path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(trimmed, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

const aiApiKey = process.env.GEMINI_API_KEY?.trim();
const aiClient = aiApiKey
  ? new GoogleGenAI({
      apiKey: aiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const InspectRequestSchema = z.object({
  imageName: z.string().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(100).max(12_000_000),
  imageDataUrl: z.string().min(100).max(12_500_000),
});

const MODEL_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isProduce: {
      type: 'boolean',
      description: 'True only if the image clearly shows a fruit, vegetable, herb, or edible plant produce.',
    },
    notProduceReason: {
      type: 'string',
      description: 'If isProduce is false, brief explanation of what the image shows instead.',
    },
    produceName: {
      type: 'string',
      description: 'Common specific name of the fruit or vegetable (e.g. Honeycrisp Apple, Cavendish Banana, Broccoli Crown, Red Tomato).',
    },
    category: {
      type: 'string',
      enum: ['Fruit', 'Vegetable', 'Other'],
    },
    scientificName: {
      type: 'string',
      description: 'Botanical Latin binomial name (e.g. Malus domestica).',
    },
    status: {
      type: 'string',
      enum: ['Fresh', 'Rotten'],
      description: 'Binary freshness classification.',
    },
    confidence: {
      type: 'number',
      description: 'Calibrated confidence percentage between 50 and 99.8.',
    },
    freshnessSummary: {
      type: 'string',
      description: 'Concise 2-sentence visual assessment explaining color, texture, turgor, bruising, or spoilage signs observed.',
    },
    visualCues: {
      type: 'array',
      description: '3 to 5 specific visual features observed on the produce.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          finding: { type: 'string' },
          impact: { type: 'string', enum: ['positive', 'negative', 'neutral'] },
        },
        required: ['label', 'finding', 'impact'],
      },
    },
    attentionRegions: {
      type: 'array',
      description: '3 to 6 spatial focal regions normalized (0 to 1) over the produce where visual freshness or spoilage evidence is strongest, used to render a Grad-CAM activation overlay.',
      items: {
        type: 'object',
        properties: {
          x: { type: 'number', description: 'Normalized horizontal center 0..1' },
          y: { type: 'number', description: 'Normalized vertical center 0..1' },
          radius: { type: 'number', description: 'Normalized radius 0.08..0.32' },
          intensity: { type: 'number', description: 'Activation weight 0.25..1.0' },
          label: { type: 'string', description: 'Short 2-4 word description of what is in this region' },
          type: { type: 'string', enum: ['fresh', 'spoilage', 'structure'] },
        },
        required: ['x', 'y', 'radius', 'intensity', 'label', 'type'],
      },
    },
    expiry: {
      type: 'object',
      properties: {
        expiryRatePercent: {
          type: 'number',
          description: 'Estimated percentage of shelf life elapsed / spoilage progression (0=just harvested, 100=completely spoiled/expired). Fresh items typically 5-35; borderline 45-70; rotten 80-100.',
        },
        riskLevel: {
          type: 'string',
          enum: ['Low', 'Moderate', 'High', 'Expired'],
        },
        remainingDaysRoomTemp: { type: 'string', description: 'e.g. "4–6 days" or "0 days (Spoiled)"' },
        remainingDaysRefrigerated: { type: 'string', description: 'e.g. "2–3 weeks" or "0 days (Discard)"' },
        spoilageVelocity: { type: 'string', description: 'e.g. "Slow", "Moderate", "Rapid", "Past Peak"' },
        recommendedAction: { type: 'string', description: 'Short practical food handling recommendation.' },
        storageTips: {
          type: 'array',
          items: { type: 'string' },
          description: '3 concise storage or disposal tips tailored to this produce and status.',
        },
      },
      required: [
        'expiryRatePercent',
        'riskLevel',
        'remainingDaysRoomTemp',
        'remainingDaysRefrigerated',
        'spoilageVelocity',
        'recommendedAction',
        'storageTips',
      ],
    },
    nutrition: {
      type: 'object',
      properties: {
        servingBasis: { type: 'string', description: 'Always "Per 100g edible portion"' },
        calories: { type: 'number' },
        waterPercent: { type: 'number' },
        carbsG: { type: 'number' },
        fiberG: { type: 'number' },
        sugarG: { type: 'number' },
        proteinG: { type: 'number' },
        fatG: { type: 'number' },
        glycemicIndex: { type: 'string', description: 'e.g. "Low (36)" or "Moderate (51)"' },
        vitaminsAndMinerals: {
          type: 'array',
          description: '5 to 6 key vitamins and minerals with typical fresh USDA amount per 100g and % Daily Value.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              amount: { type: 'string' },
              dailyValuePercent: { type: 'number' },
            },
            required: ['name', 'amount', 'dailyValuePercent'],
          },
        },
        healthBenefits: {
          type: 'array',
          description: '4 concise evidence-based health benefits of eating this produce item when fresh.',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
            },
            required: ['title', 'description'],
          },
        },
        safetyNote: {
          type: 'string',
          description: 'If Rotten, clearly warn about mold/bacterial/mycotoxin risk and note nutritional values are baseline reference for fresh produce only. If Fresh, provide a brief wash/prep reminder.',
        },
      },
      required: [
        'servingBasis',
        'calories',
        'waterPercent',
        'carbsG',
        'fiberG',
        'sugarG',
        'proteinG',
        'fatG',
        'glycemicIndex',
        'vitaminsAndMinerals',
        'healthBenefits',
        'safetyNote',
      ],
    },
  },
  required: [
    'isProduce',
    'notProduceReason',
    'produceName',
    'category',
    'scientificName',
    'status',
    'confidence',
    'freshnessSummary',
    'visualCues',
    'attentionRegions',
    'expiry',
    'nutrition',
  ],
};

function sanitizeCsvField(val: unknown): string {
  const str = String(val ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function clamp(num: number, min: number, max: number): number {
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function sanitizeImageDataUrl(url: string): string {
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url;
  }
  return '';
}

const app = express();
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', (_req, res) => {
  const records = loadRecords();
  res.json({
    aiConfigured: Boolean(aiClient),
    engineLabel: aiClient
      ? 'Live Vision AI Engine (Connected)'
      : 'Live Vision AI Engine (API Key Required)',
    referenceModel: 'EfficientNet-B0 PyTorch Reference',
    totalRecords: records.length,
  });
});

app.get('/api/inspections', (_req, res) => {
  const records = loadRecords();
  res.json({ records });
});

app.delete('/api/inspections/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Invalid inspection ID.' });
    return;
  }
  const records = loadRecords();
  const next = records.filter((r) => r.id !== id);
  if (next.length === records.length) {
    res.status(404).json({ error: 'Inspection record not found.' });
    return;
  }
  saveRecords(next);
  res.json({ deleted: true, remaining: next.length });
});

app.delete('/api/inspections', (_req, res) => {
  saveRecords([]);
  res.json({ cleared: true });
});

app.post('/api/inspect', async (req, res) => {
  if (!aiClient) {
    res.status(503).json({
      error:
        'Live Vision API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run real freshness inspections.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  const parsedBody = InspectRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      error: 'Please upload a valid JPG, PNG, or WebP image under 8 MB.',
      code: 'INVALID_UPLOAD',
    });
    return;
  }

  const { imageName, mimeType, base64Data, imageDataUrl } = parsedBody.data;
  const safePreviewUrl = sanitizeImageDataUrl(imageDataUrl);
  if (!safePreviewUrl) {
    res.status(400).json({
      error: 'Image data URL format is invalid.',
      code: 'INVALID_IMAGE_URL',
    });
    return;
  }

  const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z]+;base64,/, '');

  try {
    const interaction = await aiClient.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are FreshVision AI, a rigorous food-quality computer vision inspector and nutritional analyst. Examine the uploaded photograph objectively. Classify visible fruits and vegetables strictly as Fresh or Rotten based on surface color, turgor, bruising, necrosis, wrinkling, dehydration, fungal/mold growth, slime, and calyx/stem condition. If the image does not show edible fruit, vegetable, or plant produce, set isProduce=false. Provide accurate normalized (0..1) spatial attentionRegions highlighting where the visual evidence appears on the image (for Grad-CAM visualization), honest expiry/spoilage rate estimates, and accurate USDA-style per-100g nutritional data and evidence-based health benefits.',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: `Inspect this image (filename: "${imageName.slice(0, 80)}"). Identify the fruit or vegetable, classify its freshness as Fresh or Rotten, estimate its expiry/spoilage progression rate, pinpoint key spatial attention regions for the Grad-CAM heatmap overlay, and supply detailed per-100g nutrition facts and health benefits.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: MODEL_RESPONSE_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Empty response received from vision analysis model.');
    }

    const result = JSON.parse(rawText);

    if (!result.isProduce) {
      res.status(422).json({
        error:
          result.notProduceReason ||
          'The uploaded image does not appear to contain a fruit or vegetable. Please upload a clear photo of produce.',
        code: 'NOT_PRODUCE',
      });
      return;
    }

    const status = result.status === 'Rotten' ? 'Rotten' : 'Fresh';
    const record: InspectionRecord = {
      id: crypto.randomUUID(),
      imageName: path.basename(imageName).slice(0, 120),
      imageDataUrl: safePreviewUrl,
      produceName: String(result.produceName || 'Unknown Produce').slice(0, 80),
      category:
        result.category === 'Fruit' || result.category === 'Vegetable'
          ? result.category
          : 'Other',
      scientificName: String(result.scientificName || '').slice(0, 80),
      status,
      confidence: Math.round(clamp(Number(result.confidence), 50, 99.8) * 10) / 10,
      freshnessSummary: String(result.freshnessSummary || '').slice(0, 500),
      visualCues: Array.isArray(result.visualCues)
        ? result.visualCues.slice(0, 6).map((cue: Record<string, unknown>) => ({
            label: String(cue.label || '').slice(0, 60),
            finding: String(cue.finding || '').slice(0, 200),
            impact:
              cue.impact === 'positive' || cue.impact === 'negative'
                ? cue.impact
                : 'neutral',
          }))
        : [],
      attentionRegions: Array.isArray(result.attentionRegions)
        ? result.attentionRegions.slice(0, 8).map((r: Record<string, unknown>) => ({
            x: clamp(Number(r.x), 0.05, 0.95),
            y: clamp(Number(r.y), 0.05, 0.95),
            radius: clamp(Number(r.radius), 0.08, 0.34),
            intensity: clamp(Number(r.intensity), 0.25, 1),
            label: String(r.label || 'Focus region').slice(0, 48),
            type:
              r.type === 'fresh' || r.type === 'spoilage'
                ? r.type
                : 'structure',
          }))
        : [],
      expiry: {
        expiryRatePercent: Math.round(
          clamp(Number(result.expiry?.expiryRatePercent), 0, 100)
        ),
        riskLevel:
          result.expiry?.riskLevel === 'Low' ||
          result.expiry?.riskLevel === 'Moderate' ||
          result.expiry?.riskLevel === 'High' ||
          result.expiry?.riskLevel === 'Expired'
            ? result.expiry.riskLevel
            : status === 'Rotten'
              ? 'Expired'
              : 'Low',
        remainingDaysRoomTemp: String(
          result.expiry?.remainingDaysRoomTemp || (status === 'Rotten' ? '0 days' : 'N/A')
        ).slice(0, 60),
        remainingDaysRefrigerated: String(
          result.expiry?.remainingDaysRefrigerated || (status === 'Rotten' ? '0 days' : 'N/A')
        ).slice(0, 60),
        spoilageVelocity: String(result.expiry?.spoilageVelocity || 'Moderate').slice(0, 40),
        recommendedAction: String(
          result.expiry?.recommendedAction ||
            (status === 'Rotten' ? 'Discard safely.' : 'Store properly and consume fresh.')
        ).slice(0, 180),
        storageTips: Array.isArray(result.expiry?.storageTips)
          ? result.expiry.storageTips
              .slice(0, 4)
              .map((tip: unknown) => String(tip).slice(0, 180))
          : [],
      },
      nutrition: {
        servingBasis: String(
          result.nutrition?.servingBasis || 'Per 100g edible portion'
        ).slice(0, 60),
        calories: Math.round(clamp(Number(result.nutrition?.calories), 0, 900)),
        waterPercent: Math.round(clamp(Number(result.nutrition?.waterPercent), 0, 100)),
        carbsG: Math.round(clamp(Number(result.nutrition?.carbsG), 0, 100) * 10) / 10,
        fiberG: Math.round(clamp(Number(result.nutrition?.fiberG), 0, 60) * 10) / 10,
        sugarG: Math.round(clamp(Number(result.nutrition?.sugarG), 0, 100) * 10) / 10,
        proteinG: Math.round(clamp(Number(result.nutrition?.proteinG), 0, 50) * 10) / 10,
        fatG: Math.round(clamp(Number(result.nutrition?.fatG), 0, 100) * 10) / 10,
        glycemicIndex: String(result.nutrition?.glycemicIndex || 'Low').slice(0, 40),
        vitaminsAndMinerals: Array.isArray(result.nutrition?.vitaminsAndMinerals)
          ? result.nutrition.vitaminsAndMinerals
              .slice(0, 8)
              .map((v: Record<string, unknown>) => ({
                name: String(v.name || '').slice(0, 40),
                amount: String(v.amount || '').slice(0, 30),
                dailyValuePercent: Math.round(clamp(Number(v.dailyValuePercent), 0, 400)),
              }))
          : [],
        healthBenefits: Array.isArray(result.nutrition?.healthBenefits)
          ? result.nutrition.healthBenefits
              .slice(0, 5)
              .map((b: Record<string, unknown>) => ({
                title: String(b.title || '').slice(0, 60),
                description: String(b.description || '').slice(0, 220),
              }))
          : [],
        safetyNote: String(result.nutrition?.safetyNote || '').slice(0, 280),
      },
      modelEngine: 'FreshVision Live Vision Engine',
      inspectedAt: new Date().toISOString(),
    };

    const existing = loadRecords();
    saveRecords([record, ...existing]);

    res.status(201).json({ record });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected analysis error.';
    console.error('Vision inspection error:', message);

    if (/PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(message)) {
      res.status(401).json({
        error:
          'Vision API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.',
        code: 'API_AUTH_ERROR',
      });
      return;
    }

    if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
      res.status(429).json({
        error: 'Vision API quota limit reached. Please try again shortly.',
        code: 'RATE_LIMIT',
      });
      return;
    }

    res.status(502).json({
      error: `Could not complete AI inspection: ${message}`,
      code: 'UPSTREAM_ERROR',
    });
  }
});

app.get('/api/reports/csv', (req, res) => {
  const filterStatus = String(req.query.status || 'all').toLowerCase();
  const records = loadRecords().filter((r) => {
    if (filterStatus === 'fresh') return r.status === 'Fresh';
    if (filterStatus === 'rotten') return r.status === 'Rotten';
    return true;
  });

  const headers = [
    'Inspection ID',
    'Image Name',
    'Produce Type',
    'Category',
    'Scientific Name',
    'Freshness Result',
    'Confidence (%)',
    'Expiry Rate (%)',
    'Expiry Risk',
    'Room Temp Shelf Life',
    'Refrigerated Shelf Life',
    'Calories (per 100g)',
    'Water (%)',
    'Carbs (g)',
    'Fiber (g)',
    'Sugar (g)',
    'Protein (g)',
    'Fat (g)',
    'Key Health Benefits',
    'Inspection Date',
  ];

  const rows = records.map((r) =>
    [
      r.id,
      r.imageName,
      r.produceName,
      r.category,
      r.scientificName,
      r.status,
      r.confidence.toFixed(1),
      r.expiry.expiryRatePercent,
      r.expiry.riskLevel,
      r.expiry.remainingDaysRoomTemp,
      r.expiry.remainingDaysRefrigerated,
      r.nutrition.calories,
      r.nutrition.waterPercent,
      r.nutrition.carbsG,
      r.nutrition.fiberG,
      r.nutrition.sugarG,
      r.nutrition.proteinG,
      r.nutrition.fatG,
      r.nutrition.healthBenefits.map((b) => b.title).join('; '),
      new Date(r.inspectedAt).toISOString(),
    ]
      .map(sanitizeCsvField)
      .join(',')
  );

  const csv = [headers.map(sanitizeCsvField).join(','), ...rows].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="freshvision_inspection_records_${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.send(csv);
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
