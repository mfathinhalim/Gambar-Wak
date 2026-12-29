import { applyBoxBlur, applyPhotoAdjustments } from './image-ops';
import type { PhotoEditOptions, PhotoEditResult, ProgressCallback } from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar.'));
    img.src = src;
  });
}

function canvasToObjectUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('Gagal mengekspor hasil edit.'));
      resolve(URL.createObjectURL(blob));
    }, 'image/png');
  });
}

export async function applyPhotoEdit(
  imageUri: string,
  options: PhotoEditOptions,
  onProgress?: ProgressCallback
): Promise<PhotoEditResult> {
  onProgress?.('Membaca gambar…', 0.15);
  const img = await loadImage(imageUri);
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;

  const swapped = options.rotate === 90 || options.rotate === 270;
  const outW = swapped ? srcH : srcW;
  const outH = swapped ? srcW : srcH;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser ini.');

  onProgress?.('Menerapkan rotasi & transform…', 0.35);
  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((options.rotate * Math.PI) / 180);
  ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
  ctx.drawImage(img, -srcW / 2, -srcH / 2);
  ctx.restore();

  const needsFilter =
    options.preset !== 'none' ||
    options.brightness !== 0 ||
    options.contrast !== 0 ||
    options.saturation !== 0;

  if (needsFilter || options.blur > 0) {
    onProgress?.('Menerapkan filter & warna…', 0.65);
    await new Promise((r) => setTimeout(r, 16));
    const imageData = ctx.getImageData(0, 0, outW, outH);
    if (needsFilter) {
      applyPhotoAdjustments(
        imageData.data,
        options.preset,
        options.brightness,
        options.contrast,
        options.saturation
      );
    }
    if (options.blur > 0) {
      applyBoxBlur(imageData.data, outW, outH, options.blur);
    }
    ctx.putImageData(imageData, 0, 0);
  }

  onProgress?.('Menyimpan hasil edit…', 0.9);
  const uri = await canvasToObjectUrl(canvas);
  return { uri, width: outW, height: outH };
}
