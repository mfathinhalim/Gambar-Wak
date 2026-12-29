import { upscaleLanczos3 } from './lanczos';
import type { ProgressCallback, UpscaleMode, UpscaleResult, UpscaleScale } from './types';

const MAX_OUTPUT_DIMENSION = 4096;
const TFJS_CDN = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest/dist/tf.min.js';
const UPSCALER_CDN =
  'https://cdn.jsdelivr.net/npm/upscaler@latest/dist/browser/umd/upscaler.min.js';

const loadedScripts = new Set<string>();

function loadScript(src: string): Promise<void> {
  if (loadedScripts.has(src)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      loadedScripts.add(src);
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      loadedScripts.add(src);
      resolve();
    };
    script.onerror = () => reject(new Error(`Gagal memuat modul dari CDN: ${src}`));
    document.head.appendChild(script);
  });
}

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
      if (!blob) return reject(new Error('Gagal mengekspor gambar hasil.'));
      resolve(URL.createObjectURL(blob));
    }, 'image/png');
  });
}

function computeTargetSize(
  width: number,
  height: number,
  scale: UpscaleScale
): { targetW: number; targetH: number } {
  let targetW = Math.round(width * scale);
  let targetH = Math.round(height * scale);
  const maxSide = Math.max(targetW, targetH);
  if (maxSide > MAX_OUTPUT_DIMENSION) {
    const clampFactor = MAX_OUTPUT_DIMENSION / maxSide;
    targetW = Math.max(1, Math.round(targetW * clampFactor));
    targetH = Math.max(1, Math.round(targetH * clampFactor));
  }
  return { targetW, targetH };
}

async function runLanczosUpscale(
  img: HTMLImageElement,
  scale: UpscaleScale,
  sharpen: number,
  onProgress?: ProgressCallback
): Promise<UpscaleResult> {
  const originalWidth = img.naturalWidth;
  const originalHeight = img.naturalHeight;
  const { targetW, targetH } = computeTargetSize(originalWidth, originalHeight, scale);

  onProgress?.('Membaca piksel gambar…', 0.15);
  await new Promise((r) => setTimeout(r, 16));

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = originalWidth;
  srcCanvas.height = originalHeight;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) throw new Error('Canvas tidak tersedia di browser ini.');
  srcCtx.drawImage(img, 0, 0);
  const srcImageData = srcCtx.getImageData(0, 0, originalWidth, originalHeight);

  onProgress?.(`Memperbesar ke ${targetW}×${targetH}…`, 0.45);
  await new Promise((r) => setTimeout(r, 16));

  const outPixels = upscaleLanczos3(
    srcImageData.data,
    originalWidth,
    originalHeight,
    targetW,
    targetH,
    sharpen
  );

  onProgress?.('Menyusun gambar akhir…', 0.85);
  await new Promise((r) => setTimeout(r, 16));

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = targetW;
  dstCanvas.height = targetH;
  const dstCtx = dstCanvas.getContext('2d');
  if (!dstCtx) throw new Error('Canvas output tidak tersedia.');
  const dstImageData = new ImageData(
    new Uint8ClampedArray(outPixels),
    targetW,
    targetH
  );
  dstCtx.putImageData(dstImageData, 0, 0);

  const uri = await canvasToObjectUrl(dstCanvas);
  return {
    uri,
    width: targetW,
    height: targetH,
    originalWidth,
    originalHeight,
  };
}

type UpscalerInstance = {
  upscale: (
    input: HTMLImageElement,
    options?: {
      patchSize?: number;
      padding?: number;
      progress?: (percent: number) => void;
    }
  ) => Promise<string>;
  dispose?: () => Promise<void>;
};

type WindowWithUpscaler = Window & {
  Upscaler?: new (options: { model: unknown }) => UpscalerInstance;
  [key: string]: unknown;
};

async function runAiUpscale(
  img: HTMLImageElement,
  scale: UpscaleScale,
  onProgress?: ProgressCallback
): Promise<UpscaleResult> {
  const originalWidth = img.naturalWidth;
  const originalHeight = img.naturalHeight;

  const modelUrl = `https://cdn.jsdelivr.net/npm/@upscalerjs/esrgan-slim@latest/dist/umd/${scale}x.min.js`;
  const modelGlobalName = `ESRGANSlim${scale}x`;

  onProgress?.('Memuat library AI…', 0.05);
  await loadScript(TFJS_CDN);
  await loadScript(modelUrl);
  await loadScript(UPSCALER_CDN);

  const win = window as unknown as WindowWithUpscaler;
  const UpscalerCtor = win.Upscaler;
  const model = win[modelGlobalName];
  if (!UpscalerCtor || !model) {
    throw new Error('Model AI upscale gagal dimuat. Coba mode Cepat (Lanczos-3).');
  }

  onProgress?.('Menjalankan AI Super Resolution…', 0.15);
  const upscaler = new UpscalerCtor({ model });
  try {
    const dataUrl = await upscaler.upscale(img, {
      patchSize: 64,
      padding: 2,
      progress: (pct: number) => {
        const clamped = Math.min(1, Math.max(0, pct));
        onProgress?.(`AI Upscale ${Math.round(clamped * 100)}%…`, clamped);
      },
    });

    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const outImg = await loadImage(objectUrl);

    return {
      uri: objectUrl,
      width: outImg.naturalWidth,
      height: outImg.naturalHeight,
      originalWidth,
      originalHeight,
    };
  } finally {
    await upscaler.dispose?.();
  }
}

export async function upscaleImage(
  imageUri: string,
  options?: {
    scale?: UpscaleScale;
    mode?: UpscaleMode;
    sharpen?: number;
    onProgress?: ProgressCallback;
  }
): Promise<UpscaleResult> {
  const scale = options?.scale ?? 2;
  const mode = options?.mode ?? 'lanczos';
  const sharpen = options?.sharpen ?? 0.35;
  const onProgress = options?.onProgress;

  const img = await loadImage(imageUri);
  if (mode === 'ai') {
    return runAiUpscale(img, scale, onProgress);
  }
  return runLanczosUpscale(img, scale, sharpen, onProgress);
}
