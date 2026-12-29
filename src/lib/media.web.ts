import type { ImageDimensions } from './types';

export async function getImageDimensions(uri: string): Promise<ImageDimensions> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => reject(new Error('Gagal membaca ukuran gambar.'));
    img.src = uri;
  });
}

export async function getFileSize(uri: string): Promise<number> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return blob.size;
}

export async function saveToLibrary(uri: string, filename = 'hasil.png'): Promise<string> {
  const link = document.createElement('a');
  link.href = uri;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return 'Gambar mulai diunduh.';
}

export async function shareImage(
  uri: string,
  filename = 'hasil.png',
  mimeType?: string
): Promise<void> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const file = new File([blob], filename, { type: mimeType ?? (blob.type || 'image/png') });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  await saveToLibrary(uri, filename);
}
