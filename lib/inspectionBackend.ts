import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import type { InspectionRecord } from '../src/types/inspection.ts';

const MAX_RECORDS = 200;

/**
 * Resolves a writable storage directory.
 * On serverless runtimes (like Vercel) where the project root is read-only,
 * automatically falls back to the OS temp directory.
 */
function resolveDataFile(): { dataDir: string; dataFile: string } {
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const preferredDir = isServerless
    ? path.resolve(os.tmpdir(), 'freshvision-data')
    : path.resolve(process.cwd(), 'data');
  const dataFile = path.resolve(preferredDir, 'inspections.json');
  if (!dataFile.startsWith(preferredDir + path.sep)) {
    throw new Error('Invalid data storage path configuration.');
  }
  return { dataDir: preferredDir, dataFile };
}

function ensureStorageDir(dataDir: string) {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

export function loadRecords(): InspectionRecord[] {
  try {
    const { dataDir, dataFile } = resolveDataFile();
    ensureStorageDir(dataDir);
    if (!fs.existsSync(dataFile)) {
      return [];
    }
    const raw = fs.readFileSync(dataFile, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to read inspection records:', err);
    return [];
  }
}

export function saveRecords(records: InspectionRecord[]): void {
  try {
    const { dataDir, dataFile } = resolveDataFile();
    ensureStorageDir(dataDir);
    const trimmed = records.slice(0, MAX_RECORDS);
    const tmpFile = path.resolve(dataDir, `inspections.${process.pid}.${Date.now()}.tmp`);
    if (!tmpFile.startsWith(dataDir + path.sep)) {
      throw new Error('Invalid temporary storage path.');
    }
    fs.writeFileSync(tmpFile, JSON.stringify(trimmed, null, 2), 'utf-8');
    fs.renameSync(tmpFile, dataFile);
  } catch (err) {
    // Non-fatal in read-only/ephemeral environments; client also persists records locally.
    console.error('Failed to persist inspection records on server:', err);
  }
}

export function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getEfficientNetEndpoint(): string | null {
  const raw = process.env.EFFICIENTNET_API_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getSystemStatus() {
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const efficientNetUrl = getEfficientNetEndpoint();
  const records = loadRecords();

  let engineLabel = 'Live Vision AI Engine (API Key Required)';
  if (efficientNetUrl && aiConfigured) {
    engineLabel = 'EfficientNet-B0 + Live Vision Engine (Connected)';
  } else if (efficientNetUrl) {
    engineLabel = 'EfficientNet-B0 PyTorch Service (Connected)';
  } else if (aiConfigured) {
    engineLabel = 'Live Vision AI Engine (Connected)';
  }

  return {
    aiConfigured: aiConfigured || Boolean(efficientNetUrl),
    geminiConfigured: aiConfigured,
    efficientNetConnected: Boolean(efficientNetUrl),
    engineLabel,
    referenceModel: 'EfficientNet-B0 PyTorch Reference',
    totalRecords: records.length,
  };
}

export const InspectRequestSchema = z.object({
  imageName: z.string().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(50).max(8_000_000),
  imageDataUrl: z.string().min(50).max(8_500_000).optional(),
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

function clamp(num: number, min: number, max: number): number {
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function sanitizeImageDataUrl(url: string): string {
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/.test(url)) {
    return url.replace(/\s+/g, '');
  }
  return '';
}

function extractJsonFromText(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('The AI model returned an unexpected response format. Please retry.');
  }
}

export function sanitizeCsvField(val: unknown): string {
  const str = String(val ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildCsvFromRecords(records: InspectionRecord[]): string {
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

  return [headers.map(sanitizeCsvField).join(','), ...rows].join('\r\n');
}

export interface InspectOutcome {
  statusCode: number;
  body: Record<string, unknown>;
}

/**
 * Optionally calls an externally hosted PyTorch EfficientNet-B0 FastAPI server
 * when EFFICIENTNET_API_URL is configured (e.g., for B.Tech capstone deployments).
 */
async function callEfficientNetService(
  endpoint: string,
  imageName: string,
  mimeType: string,
  cleanBase64: string
): Promise<{ status: 'Fresh' | 'Rotten'; confidence: number; produceName?: string } | null> {
  try {
    const buffer = Buffer.from(cleanBase64, 'base64');
    const blob = new Blob([buffer], { type: mimeType });
    const form = new FormData();
    form.append('file', blob, imageName);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${endpoint}/predict`, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const text = await res.text();
    const json = JSON.parse(text);
    if (json && (json.status === 'Fresh' || json.status === 'Rotten')) {
      return {
        status: json.status,
        confidence: clamp(Number(json.confidence), 50, 99.8),
        produceName: typeof json.produceName === 'string' ? json.produceName : undefined,
      };
    }
    return null;
  } catch (err) {
    console.warn('Optional EfficientNet-B0 endpoint unavailable, falling back if configured:', err);
    return null;
  }
}

export async function runProduceInspection(rawBody: unknown): Promise<InspectOutcome> {
  const aiClient = getAiClient();
  const efficientNetUrl = getEfficientNetEndpoint();

  if (!aiClient && !efficientNetUrl) {
    return {
      statusCode: 503,
      body: {
        error:
          'Live Vision API key is not configured on this server. Add GEMINI_API_KEY in your environment variables (Settings > Secrets or Vercel Project Settings > Environment Variables) to run real freshness inspections.',
        code: 'API_KEY_MISSING',
      },
    };
  }

  const parsedBody = InspectRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return {
      statusCode: 400,
      body: {
        error: 'Please upload a valid JPG, PNG, or WebP image under 4 MB.',
        code: 'INVALID_UPLOAD',
      },
    };
  }

  const { imageName, mimeType, base64Data, imageDataUrl } = parsedBody.data;
  const cleanBase64 = base64Data
    .replace(/^data:image\/[a-zA-Z]+;base64,/, '')
    .replace(/\s+/g, '');

  const reconstructedUrl = `data:${mimeType};base64,${cleanBase64}`;
  const safePreviewUrl = sanitizeImageDataUrl(imageDataUrl || reconstructedUrl);
  if (!safePreviewUrl || cleanBase64.length < 50) {
    return {
      statusCode: 400,
      body: {
        error: 'The uploaded image data could not be processed. Please try another photo.',
        code: 'INVALID_IMAGE_URL',
      },
    };
  }

  const efficientNetResult = efficientNetUrl
    ? await callEfficientNetService(efficientNetUrl, imageName, mimeType, cleanBase64)
    : null;

  if (!aiClient && !efficientNetResult) {
    return {
      statusCode: 503,
      body: {
        error:
          'The configured EfficientNet-B0 PyTorch service did not respond, and no fallback GEMINI_API_KEY is set.',
        code: 'MODEL_UNAVAILABLE',
      },
    };
  }

  // If only EfficientNet-B0 is configured (no Gemini key), return a valid structured record honestly.
  if (!aiClient && efficientNetResult) {
    const safeName = efficientNetResult.produceName || 'Inspected Produce';
    const isFresh = efficientNetResult.status === 'Fresh';
    const record: InspectionRecord = {
      id: crypto.randomUUID(),
      imageName: path.basename(imageName).slice(0, 120),
      imageDataUrl: safePreviewUrl,
      produceName: safeName,
      category: 'Other',
      scientificName: '',
      status: efficientNetResult.status,
      confidence: Math.round(efficientNetResult.confidence * 10) / 10,
      freshnessSummary: isFresh
        ? `Classified as Fresh (${efficientNetResult.confidence.toFixed(1)}% confidence) by your connected EfficientNet-B0 PyTorch model.`
        : `Classified as Rotten (${efficientNetResult.confidence.toFixed(1)}% confidence) by your connected EfficientNet-B0 PyTorch model.`,
      visualCues: [
        {
          label: 'EfficientNet-B0 Prediction',
          finding: `${efficientNetResult.status} with ${efficientNetResult.confidence.toFixed(1)}% softmax confidence.`,
          impact: isFresh ? 'positive' : 'negative',
        },
      ],
      attentionRegions: [
        {
          x: 0.5,
          y: 0.5,
          radius: 0.28,
          intensity: 0.9,
          label: isFresh ? 'Primary fresh surface' : 'Flagged spoilage area',
          type: isFresh ? 'fresh' : 'spoilage',
        },
      ],
      expiry: {
        expiryRatePercent: isFresh ? 20 : 95,
        riskLevel: isFresh ? 'Low' : 'Expired',
        remainingDaysRoomTemp: isFresh ? 'Estimated 3–5 days' : '0 days (Spoiled)',
        remainingDaysRefrigerated: isFresh ? 'Estimated 7–14 days' : '0 days (Discard)',
        spoilageVelocity: isFresh ? 'Moderate' : 'Past Peak',
        recommendedAction: isFresh
          ? 'Store appropriately and consume while firm.'
          : 'Discard or compost safely; avoid consumption.',
        storageTips: isFresh
          ? ['Keep dry and away from direct sunlight.', 'Refrigerate sensitive produce to extend shelf life.']
          : ['Remove from contact with fresh produce to prevent mold spread.', 'Discard safely.'],
      },
      nutrition: {
        servingBasis: 'Per 100g edible portion',
        calories: 0,
        waterPercent: 0,
        carbsG: 0,
        fiberG: 0,
        sugarG: 0,
        proteinG: 0,
        fatG: 0,
        glycemicIndex: 'Unavailable',
        vitaminsAndMinerals: [],
        healthBenefits: [],
        safetyNote:
          'Add GEMINI_API_KEY alongside EFFICIENTNET_API_URL to automatically enrich predictions with detailed USDA nutrition facts and health benefits.',
      },
      modelEngine: 'EfficientNet-B0 PyTorch Service',
      inspectedAt: new Date().toISOString(),
    };
    const existing = loadRecords();
    saveRecords([record, ...existing]);
    return { statusCode: 201, body: { record } };
  }

  try {
    const interaction = await aiClient!.interactions.create({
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

    const result = extractJsonFromText(rawText) as Record<string, any>;

    if (result.isProduce === false) {
      return {
        statusCode: 422,
        body: {
          error:
            String(result.notProduceReason || '').trim() ||
            'The uploaded image does not appear to contain a fruit or vegetable. Please upload a clear photo of produce.',
          code: 'NOT_PRODUCE',
        },
      };
    }

    const status: 'Fresh' | 'Rotten' = efficientNetResult
      ? efficientNetResult.status
      : result.status === 'Rotten'
        ? 'Rotten'
        : 'Fresh';

    const confidence = efficientNetResult
      ? Math.round(clamp(efficientNetResult.confidence, 50, 99.8) * 10) / 10
      : Math.round(clamp(Number(result.confidence), 50, 99.8) * 10) / 10;

    const record: InspectionRecord = {
      id: crypto.randomUUID(),
      imageName: path.basename(imageName).slice(0, 120),
      imageDataUrl: safePreviewUrl,
      produceName: String(
        efficientNetResult?.produceName || result.produceName || 'Unknown Produce'
      ).slice(0, 80),
      category:
        result.category === 'Fruit' || result.category === 'Vegetable'
          ? result.category
          : 'Other',
      scientificName: String(result.scientificName || '').slice(0, 80),
      status,
      confidence,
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
      modelEngine: efficientNetResult
        ? 'EfficientNet-B0 + FreshVision Vision Engine'
        : 'FreshVision Live Vision Engine',
      inspectedAt: new Date().toISOString(),
    };

    const existing = loadRecords();
    saveRecords([record, ...existing]);

    return { statusCode: 201, body: { record } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected analysis error.';
    console.error('Vision inspection error:', message);

    if (/PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(message)) {
      return {
        statusCode: 401,
        body: {
          error:
            'Vision API authentication failed. Please verify GEMINI_API_KEY in your environment variables.',
          code: 'API_AUTH_ERROR',
        },
      };
    }

    if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
      return {
        statusCode: 429,
        body: {
          error: 'Vision API quota limit reached. Please wait a moment and try again.',
          code: 'RATE_LIMIT',
        },
      };
    }

    return {
      statusCode: 502,
      body: {
        error: `Could not complete AI inspection: ${message}`,
        code: 'UPSTREAM_ERROR',
      },
    };
  }
}

/**
 * Safely parses JSON request body on serverless runtimes where req.body
 * may arrive already parsed, as a raw Buffer/string, or via stream.
 */
export async function readJsonBody(req: {
  body?: unknown;
  on?: (event: string, cb: (chunk: Buffer) => void) => void;
}): Promise<unknown> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  if (Buffer.isBuffer(req.body)) {
    return JSON.parse(req.body.toString('utf-8'));
  }
  if (typeof req.on === 'function') {
    const raw = await new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      const limit = 10 * 1024 * 1024;
      req.on!('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > limit) {
          reject(new Error('PAYLOAD_TOO_LARGE'));
          return;
        }
        chunks.push(chunk);
      });
      req.on!('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
      req.on!('error', reject);
    });
    if (!raw.trim()) return {};
    return JSON.parse(raw);
  }
  return {};
}
