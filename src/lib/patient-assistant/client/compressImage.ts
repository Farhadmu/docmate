export interface CompressedImageResult {
  file: File;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  savedPercent: number;
  previewUrl: string;
}

const MAX_DIMENSION = 1400;
const JPEG_QUALITY = 0.82;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export async function compressMedicalImage(file: File): Promise<CompressedImageResult> {
  const originalSizeBytes = file.size;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('ছবি পড়তে সমস্যা হয়েছে।'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('অবৈধ ছবি ফাইল।'));
    image.src = dataUrl;
  });

  let { width, height } = img;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      file,
      originalSizeBytes,
      compressedSizeBytes: originalSizeBytes,
      savedPercent: 0,
      previewUrl: URL.createObjectURL(file),
    };
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  );

  if (!blob || (blob.size >= originalSizeBytes && originalSizeBytes <= 600 * 1024)) {
    return {
      file,
      originalSizeBytes,
      compressedSizeBytes: originalSizeBytes,
      savedPercent: 0,
      previewUrl: URL.createObjectURL(file),
    };
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'medical-scan';
  const compressedFile = new File([blob], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });

  const savedPercent = Math.max(
    0,
    Math.round(((originalSizeBytes - compressedFile.size) / originalSizeBytes) * 100)
  );

  return {
    file: compressedFile,
    originalSizeBytes,
    compressedSizeBytes: compressedFile.size,
    savedPercent,
    previewUrl: URL.createObjectURL(compressedFile),
  };
}
