"""
FreshVision AI - Fine-Tuned EfficientNet-B0 Architecture & Inference Module.

Designed for B.Tech Computer Science (Data Science) capstone deployment.
Supports binary freshness classification (Fresh vs. Rotten) and optional
multi-class produce type head on standard datasets (e.g., Fruits Fresh & Rotten
for Classification, Kaggle Produce Quality dataset).
"""

from pathlib import Path
from typing import Dict, List, Tuple
import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image

IMAGE_SIZE = 224
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

FRESHNESS_CLASSES = ["Fresh", "Rotten"]


def build_transforms(train: bool = False) -> transforms.Compose:
    if train:
        return transforms.Compose([
            transforms.Resize((256, 256)),
            transforms.RandomResizedCrop(IMAGE_SIZE, scale=(0.8, 1.0)),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.18, contrast=0.18, saturation=0.15),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ])
    return transforms.Compose([
        transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
        transforms.ToTensor(),
        transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
    ])


class FreshVisionEfficientNet(nn.Module):
    """EfficientNet-B0 backbone with dual classification heads."""

    def __init__(self, num_produce_classes: int = 12, dropout: float = 0.3):
        super().__init__()
        backbone = models.efficientnet_b0(
            weights=models.EfficientNet_B0_Weights.IMAGENET1K_V1
        )
        in_features = backbone.classifier[1].in_features
        self.features = backbone.features
        self.avgpool = backbone.avgpool
        self.shared_dropout = nn.Dropout(p=dropout)

        self.freshness_head = nn.Linear(in_features, len(FRESHNESS_CLASSES))
        self.produce_head = nn.Linear(in_features, num_produce_classes)

    def forward(self, x: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        feat_map = self.features(x)
        pooled = self.avgpool(feat_map)
        flat = torch.flatten(pooled, 1)
        dropped = self.shared_dropout(flat)
        return self.freshness_head(dropped), self.produce_head(dropped)


def load_model(weights_path: str, produce_classes: List[str], device: torch.device) -> FreshVisionEfficientNet:
    model = FreshVisionEfficientNet(num_produce_classes=len(produce_classes))
    ckpt = Path(weights_path)
    if not ckpt.exists():
        raise FileNotFoundError(
            f"Trained checkpoint not found at '{weights_path}'. "
            "Train EfficientNet-B0 first using train.py before running local inference."
        )
    state_dict = torch.load(ckpt, map_location=device)
    model.load_state_dict(state_dict)
    model.to(device).eval()
    return model


@torch.no_grad()
def predict_image(
    model: FreshVisionEfficientNet,
    image: Image.Image,
    produce_classes: List[str],
    device: torch.device,
) -> Dict:
    tfm = build_transforms(train=False)
    tensor = tfm(image.convert("RGB")).unsqueeze(0).to(device)
    fresh_logits, prod_logits = model(tensor)

    fresh_probs = torch.softmax(fresh_logits, dim=1)[0]
    prod_probs = torch.softmax(prod_logits, dim=1)[0]

    fresh_idx = int(torch.argmax(fresh_probs).item())
    prod_idx = int(torch.argmax(prod_probs).item())

    return {
        "status": FRESHNESS_CLASSES[fresh_idx],
        "confidence": round(float(fresh_probs[fresh_idx].item()) * 100.0, 2),
        "produce_name": produce_classes[prod_idx],
        "produce_confidence": round(float(prod_probs[prod_idx].item()) * 100.0, 2),
    }
