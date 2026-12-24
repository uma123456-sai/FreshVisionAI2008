# FreshVision AI — Setup & Deployment Guide

## 1. Web Application (Active Live Deployment)

This repository runs a full-stack **React + Vite + Express + TypeScript** web application with real multimodal vision inference powered server-side via the Gemini Vision API.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Configure `GEMINI_API_KEY` in the runtime environment (`Settings > Secrets` in AI Studio, or `.env` locally).

## 2. Local PyTorch EfficientNet-B0 + FastAPI Reference Backend

For B.Tech Computer Science (Data Science) viva presentations and offline GPU training, the complete PyTorch reference pipeline is provided under `python_ml/`:

- `python_ml/model.py` — Fine-tuned dual-head EfficientNet-B0 architecture (Fresh/Rotten + produce category)
- `python_ml/gradcam.py` — Native Grad-CAM activation hook on `model.features[-1]`
- `python_ml/app.py` — FastAPI `/predict` and `/health` REST server
- `python_ml/requirements.txt` — Python package dependencies

```bash
cd python_ml
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn python_ml.app:app --host 0.0.0.0 --port 8000 --reload
```

Place your fine-tuned checkpoint at `weights/efficientnet_b0_freshvision.pth` (or set `FRESHVISION_WEIGHTS`). If weights are absent, the FastAPI service returns an honest `503` configuration error instead of fabricated predictions.

## 3. Recommended Datasets for Fine-Tuning EfficientNet-B0

- **Fruits Fresh and Rotten for Classification** (Kaggle) — Apples, Bananas, Oranges
- **Fruit and Vegetable Image Recognition + Spoilage Datasets** (Roboflow / Kaggle) — Multi-class produce quality imagery

## 4. Production Build (Node / Express)

```bash
npm run build
npm start
```

## 5. Vercel Deployment

This repository includes `vercel.json` and serverless API routes inside `api/` (`api/health.ts`, `api/inspect.ts`, `api/inspections/index.ts`, `api/inspections/[id].ts`, `api/reports/csv.ts`) so `/api/*` requests return valid JSON on Vercel instead of 404 pages.

1. Push the repository to GitHub and import it into Vercel.
2. Vercel auto-detects `vercel.json` (`vite build` → `dist/`, serverless functions in `api/`).
3. In **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` — required for live vision inspection, nutrition facts, and expiry estimates.
   - `EFFICIENTNET_API_URL` *(optional)* — URL of a deployed `python_ml/app.py` FastAPI service running your fine-tuned EfficientNet-B0 PyTorch model.
4. Redeploy after saving environment variables. Inspection history is automatically mirrored in browser `localStorage` so dashboards, charts, and PDF/CSV exports stay intact across serverless cold starts.

