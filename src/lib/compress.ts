import { formatExtension } from './image-ops';
import { dataUrlToFileUri, getFileSize, uriToDataUrl } from './media';
import { runProcessorJob } from './processor-bridge';
import type { CompressOptions, CompressResult } from './types';

export async function compressImage(
  imageUri: string,
  options?: CompressOptions
): Promise<CompressResult> {
  const format = options?.format ?? 'image/jpeg';
  const quality = options?.quality ?? 0.72;
  const maxDimension = options?.maxDimension ?? 0;
  const onProgress = options?.onProgress;

  onProgress?.('Membaca gambar…', 0.15);
  const originalBytes = await getFileSize(imageUri).catch(() => 0);
  const dataUrl = await uriToDataUrl(imageUri);

  const result = await runProcessorJob(
    { type: 'compress', dataUrl, format, quality, maxDimension },
    onProgress
  );

  const ext = formatExtension(format);
  const uri = await dataUrlToFileUri(result.dataUrl, `compress.${ext}`);
  const compressedBytes = await getFileSize(uri).catch(() => result.bytes ?? 0);

  return {
    uri,
    width: result.width ?? 0,
    height: result.height ?? 0,
    originalWidth: result.originalWidth ?? 0,
    originalHeight: result.originalHeight ?? 0,
    originalBytes,
    compressedBytes,
    format,
  };
}
