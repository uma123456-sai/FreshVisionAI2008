"""
FreshVision AI - Grad-CAM Explainability Generator for EfficientNet-B0.

Hooks into the final convolutional block (`model.features[-1]`) to compute
class-discriminative localization heatmaps highlighting discoloration,
bruising, mold, or fresh skin texture regions.
"""

from typing import Tuple
import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image


class EfficientNetGradCAM:
    def __init__(self, model, target_layer=None):
        self.model = model
        self.target_layer = target_layer or model.features[-1]
        self.activations = None
        self.gradients = None

        self._fwd_handle = self.target_layer.register_forward_hook(self._save_activation)
        self._bwd_handle = self.target_layer.register_full_backward_hook(self._save_gradient)

    def _save_activation(self, _module, _inputs, output):
        self.activations = output.detach()

    def _save_gradient(self, _module, _grad_input, grad_output):
        self.gradients = grad_output[0].detach()

    def remove_hooks(self):
        self._fwd_handle.remove()
        self._bwd_handle.remove()

    def generate(
        self,
        input_tensor: torch.Tensor,
        original_image: Image.Image,
        target_class_idx: int = None,
        alpha: float = 0.45,
    ) -> Tuple[np.ndarray, np.ndarray]:
        self.model.zero_grad()
        fresh_logits, _ = self.model(input_tensor)

        if target_class_idx is None:
            target_class_idx = int(torch.argmax(fresh_logits, dim=1).item())

        score = fresh_logits[:, target_class_idx].sum()
        score.backward()

        weights = torch.mean(self.gradients, dim=(2, 3), keepdim=True)
        cam = torch.sum(weights * self.activations, dim=1, keepdim=True)
        cam = F.relu(cam)
        cam = F.interpolate(
            cam,
            size=(original_image.height, original_image.width),
            mode="bilinear",
            align_corners=False,
        )
        cam_np = cam.squeeze().cpu().numpy()
        cam_np = (cam_np - cam_np.min()) / (cam_np.max() - cam_np.min() + 1e-8)

        heatmap_bgr = cv2.applyColorMap(np.uint8(255 * cam_np), cv2.COLORMAP_JET)
        heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)
        orig_rgb = np.array(original_image.convert("RGB"))
        overlay = np.uint8(orig_rgb * (1 - alpha) + heatmap_rgb * alpha)
        return cam_np, overlay
