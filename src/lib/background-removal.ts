import { dataUrlToFileUri, uriToDataUrl } from './media';
import { runProcessorJob } from './processor-bridge';
import type { ProgressCallback, RemovalModel } from './types';

export async function removeBackground(
  imageUri: string,
  options?: {
    model?: RemovalModel;
    onProgress?: ProgressCallback;
  }
): Promise<string> {
  const model = options?.model ?? 'isnet_quint8';
  const onProgress = options?.onProgress;

  onProgress?.('Membaca gambar…', 0);
  const dataUrl = await uriToDataUrl(imageUri);

  const result = await runProcessorJob(
    { type: 'remove-bg', dataUrl, model },
    onProgress
  );

  return dataUrlToFileUri(result.dataUrl, 'no-bg.png');
}

export { saveToLibrary, shareImage } from './media';
