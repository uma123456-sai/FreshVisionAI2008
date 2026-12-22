"""
FreshVision AI - FastAPI Inference & Grad-CAM Server (Local PyTorch Mode).

Run locally once your fine-tuned checkpoint is saved at `weights/efficientnet_b0_freshvision.pth`:
    pip install -r python_ml/requirements.txt
    uvicorn python_ml.app:app --host 0.0.0.0 --port 8000 --reload
"""

import base64
import io
import os
from datetime import datetime
from typing import List
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import torch

from .model import build_transforms, load_model, FRESHNESS_CLASSES
from .gradcam import EfficientNetGradCAM

WEIGHTS_PATH = os.getenv("FRESHVISION_WEIGHTS", "weights/efficientnet_b0_freshvision.pth")
PRODUCE_CLASSES: List[str] = [
    "Apple", "Banana", "Bell Pepper", "Broccoli", "Carrot", "Cucumber",
    "Grape", "Mango", "Orange", "Potato", "Strawberry", "Tomato",
]

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
app = FastAPI(title="FreshVision AI — EfficientNet-B0 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

model = None
if os.path.exists(WEIGHTS_PATH):
    model = load_model(WEIGHTS_PATH, PRODUCE_CLASSES, DEVICE)


@app.get("/health")
def health():
    return {
        "model_loaded": model is not None,
        "weights_path": WEIGHTS_PATH,
        "device": str(DEVICE),
        "classes": FRESHNESS_CLASSES,
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    if model is None:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Trained EfficientNet-B0 weights not found at '{WEIGHTS_PATH}'. "
                "Place your fine-tuned .pth checkpoint there and restart the server."
            ),
        )

    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, and WebP images are supported.")

    raw_bytes = await file.read()
    image = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    tensor = build_transforms(train=False)(image).unsqueeze(0).to(DEVICE)

    cam_engine = EfficientNetGradCAM(model)
    try:
        fresh_logits, prod_logits = model(tensor)
        fresh_probs = torch.softmax(fresh_logits, dim=1)[0]
        prod_probs = torch.softmax(prod_logits, dim=1)[0]
        fresh_idx = int(torch.argmax(fresh_probs).item())
        prod_idx = int(torch.argmax(prod_probs).item())

        _, overlay_rgb = cam_engine.generate(tensor, image, target_class_idx=fresh_idx)
        buf = io.BytesIO()
        Image.fromarray(overlay_rgb).save(buf, format="PNG")
        gradcam_b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    finally:
        cam_engine.remove_hooks()

    return {
        "imageName": file.filename,
        "produceName": PRODUCE_CLASSES[prod_idx],
        "status": FRESHNESS_CLASSES[fresh_idx],
        "confidence": round(float(fresh_probs[fresh_idx].item()) * 100.0, 2),
        "gradcamOverlayPngBase64": f"data:image/png;base64,{gradcam_b64}",
        "inspectedAt": datetime.utcnow().isoformat() + "Z",
    }
