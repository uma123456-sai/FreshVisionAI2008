export interface PreparedImagePayload {
  imageName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
  imageDataUrl: string;
}

const MAX_DIMENSION = 960;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function prepareFileForInspection(file: File): Promise<PreparedImagePayload> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Unsupported file format. Please upload a JPG, JPEG, PNG, or WebP image.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image is larger than 10 MB. Please choose a smaller photograph.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const optimizedUrl = await resizeImageDataUrl(rawDataUrl, MAX_DIMENSION, 0.86);
  const base64Data = optimizedUrl.split(',')[1] || '';

  return {
    imageName: file.name || 'uploaded_produce.jpg',
    mimeType: 'image/jpeg',
    base64Data,
    imageDataUrl: optimizedUrl,
  };
}

export async function prepareSampleUrlForInspection(
  imageUrl: string,
  fileName: string
): Promise<PreparedImagePayload> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Could not load sample image (${response.status}).`);
  }
  const blob = await response.blob();
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not process sample image.'));
    reader.readAsDataURL(blob);
  });

  const optimizedUrl = await resizeImageDataUrl(rawDataUrl, MAX_DIMENSION, 0.88);
  const base64Data = optimizedUrl.split(',')[1] || '';

  return {
    imageName: fileName,
    mimeType: 'image/jpeg',
    base64Data,
    imageDataUrl: optimizedUrl,
  };
}

function resizeImageDataUrl(dataUrl: string, maxDim: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    img.src = dataUrl;
  });
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
