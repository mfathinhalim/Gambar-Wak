import { dataUrlToFileUri, uriToDataUrl } from './media';
import { runProcessorJob } from './processor-bridge';
import type { ProgressCallback, UpscaleMode, UpscaleResult, UpscaleScale } from './types';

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

  onProgress?.('Membaca gambar…', 0.05);
  const dataUrl = await uriToDataUrl(imageUri);

  const result = await runProcessorJob(
    { type: 'upscale', dataUrl, scale, mode, sharpen },
    onProgress
  );

  const uri = await dataUrlToFileUri(result.dataUrl, `upscale-${scale}x.png`);
  return {
    uri,
    width: result.width ?? 0,
    height: result.height ?? 0,
    originalWidth: result.originalWidth ?? 0,
    originalHeight: result.originalHeight ?? 0,
  };
}
