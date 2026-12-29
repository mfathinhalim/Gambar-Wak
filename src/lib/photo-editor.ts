import { dataUrlToFileUri, uriToDataUrl } from './media';
import { runProcessorJob } from './processor-bridge';
import type { PhotoEditOptions, PhotoEditResult, ProgressCallback } from './types';

export async function applyPhotoEdit(
  imageUri: string,
  options: PhotoEditOptions,
  onProgress?: ProgressCallback
): Promise<PhotoEditResult> {
  onProgress?.('Membaca gambar…', 0.15);
  const dataUrl = await uriToDataUrl(imageUri);

  const result = await runProcessorJob(
    { type: 'edit', dataUrl, options },
    onProgress
  );

  const uri = await dataUrlToFileUri(result.dataUrl, 'edited.png');
  return {
    uri,
    width: result.width ?? 0,
    height: result.height ?? 0,
  };
}
