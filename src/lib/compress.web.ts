import { computeResizeDimensions } from './image-ops';
import type { CompressOptions, CompressResult } from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Gagal mengompres gambar.'));
        resolve(blob);
      },
      format,
      quality
    );
  });
}

export async function compressImage(
  imageUri: string,
  options?: CompressOptions
): Promise<CompressResult> {
  const format = options?.format ?? 'image/jpeg';
  const quality = options?.quality ?? 0.72;
  const maxDimension = options?.maxDimension ?? 0;
  const onProgress = options?.onProgress;

  onProgress?.('Membaca gambar…', 0.2);
  const res = await fetch(imageUri);
  const srcBlob = await res.blob();
  const originalBytes = srcBlob.size;

  const img = await loadImage(imageUri);
  const originalWidth = img.naturalWidth;
  const originalHeight = img.naturalHeight;
  const { width, height } = computeResizeDimensions(originalWidth, originalHeight, maxDimension);

  onProgress?.(`Mengompres ke ${width}×${height}…`, 0.6);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser ini.');

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await canvasToBlob(canvas, format, quality);
  const uri = URL.createObjectURL(blob);

  return {
    uri,
    width,
    height,
    originalWidth,
    originalHeight,
    originalBytes,
    compressedBytes: blob.size,
    format,
  };
}
