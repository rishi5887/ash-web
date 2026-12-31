const MAX_DATA_URL_LENGTH = 440_000; // safely below firestore.rules 450,000 char cap (~300 KB JPEG)
const MAX_DIMENSION = 1280;

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

/**
 * Compresses an uploaded image file in-browser via Canvas to JPEG format,
 * targeting 150-250 KB and strictly enforcing <= 300 KB for Firestore storage.
 */
export async function compressImageToJpeg(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (JPEG, PNG, or WebP).');
  }

  const image = await loadImage(file);
  let width = image.naturalWidth || image.width;
  let height = image.naturalHeight || image.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize browser canvas for image compression.');
  }

  let currentWidth = width;
  let currentHeight = height;
  let quality = 0.82;
  let dataUrl = '';

  for (let attempt = 0; attempt < 8; attempt++) {
    canvas.width = currentWidth;
    canvas.height = currentHeight;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, currentWidth, currentHeight);
    ctx.drawImage(image, 0, 0, currentWidth, currentHeight);

    dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
      break;
    }

    if (quality > 0.45) {
      quality -= 0.1;
    } else {
      currentWidth = Math.max(320, Math.round(currentWidth * 0.82));
      currentHeight = Math.max(240, Math.round(currentHeight * 0.82));
    }
  }

  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error('Image could not be compressed below 300 KB. Please choose a smaller photo.');
  }

  const base64Body = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const padding = base64Body.endsWith('==') ? 2 : base64Body.endsWith('=') ? 1 : 0;
  const sizeBytes = Math.round((base64Body.length * 3) / 4 - padding);

  return {
    dataUrl,
    sizeBytes,
    width: currentWidth,
    height: currentHeight,
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return `${kb.toFixed(0)} KB`;
}
