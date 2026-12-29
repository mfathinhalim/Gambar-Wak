import type { Config } from '@imgly/background-removal';

import type { ProgressCallback, RemovalModel } from './types';

type ImglyModule = {
  removeBackground: (image: string | Blob, configuration?: Config) => Promise<Blob>;
  default?: (image: string | Blob, configuration?: Config) => Promise<Blob>;
};

const IMGLY_ESM_URL = 'https://esm.sh/@imgly/background-removal@1.7.0';

let cachedModule: Promise<ImglyModule> | null = null;

function loadImgly(): Promise<ImglyModule> {
  if (!cachedModule) {
    // Load via native browser ESM so Metro does not try to transform
    // onnxruntime-web's `import(/*webpackIgnore:true*/...)` calls.
    const dynamicImport = new Function('url', 'return import(url)') as (
      url: string
    ) => Promise<ImglyModule>;
    cachedModule = dynamicImport(IMGLY_ESM_URL).catch((err) => {
      cachedModule = null;
      throw err;
    });
  }
  return cachedModule;
}

function formatProgressKey(key: string): string {
  if (key.includes('model')) return 'Mengunduh model AI';
  if (key.includes('wasm')) return 'Menyiapkan engine';
  if (key.includes('compute') || key.includes('inference')) return 'Menghapus background';
  return 'Memproses';
}

export async function removeBackground(
  imageUri: string,
  options?: {
    model?: RemovalModel;
    onProgress?: ProgressCallback;
  }
): Promise<string> {
  const model = options?.model ?? 'isnet_quint8';
  const onProgress = options?.onProgress;

  onProgress?.('Memuat @imgly/background-removal…', 0);
  const mod = await loadImgly();
  const fn = mod.removeBackground ?? mod.default;
  if (typeof fn !== 'function') {
    throw new Error('Gagal memuat fungsi @imgly/background-removal.');
  }

  const blob = await fn(imageUri, {
    model,
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => {
      if (!onProgress) return;
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : undefined;
      const pct = ratio !== undefined ? ` ${Math.round(ratio * 100)}%` : '';
      onProgress(`${formatProgressKey(key)}${pct}…`, ratio);
    },
  });

  return URL.createObjectURL(blob);
}

export { saveToLibrary, shareImage } from './media.web';
