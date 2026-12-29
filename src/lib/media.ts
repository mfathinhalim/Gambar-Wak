import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Image } from 'react-native';

import type { ImageDimensions } from './types';

export async function getImageDimensions(uri: string): Promise<ImageDimensions> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => reject(new Error('Gagal membaca ukuran gambar.'))
    );
  });
}

export async function getFileSize(uri: string): Promise<number> {
  const file = new File(uri);
  const info = file.info();
  return info.size ?? 0;
}

function guessMimeType(uri: string): string {
  const lower = uri.toLowerCase().split('?')[0];
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

export async function uriToDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const file = new File(uri);
  const base64 = await file.base64();
  return `data:${guessMimeType(uri)};base64,${base64}`;
}

export async function dataUrlToFileUri(dataUrl: string, filename: string): Promise<string> {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const uniqueName = `${Date.now()}-${filename}`;
  const file = new File(Paths.cache, uniqueName);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}

async function ensureLocalFileUri(uri: string, filename: string): Promise<string> {
  if (uri.startsWith('data:')) {
    return dataUrlToFileUri(uri, filename);
  }
  return uri;
}

export async function saveToLibrary(uri: string, filename = 'hasil.png'): Promise<string> {
  const perm = await MediaLibrary.requestPermissionsAsync(true);
  if (!perm.granted) {
    throw new Error('Izin penyimpanan ditolak.');
  }
  const localUri = await ensureLocalFileUri(uri, filename);
  await MediaLibrary.Asset.create(localUri);
  return 'Tersimpan ke galeri.';
}

export async function shareImage(
  uri: string,
  filename = 'hasil.png',
  mimeType?: string
): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Fitur bagikan tidak tersedia di perangkat ini.');
  }
  const localUri = await ensureLocalFileUri(uri, filename);
  await Sharing.shareAsync(localUri, { mimeType: mimeType ?? guessMimeType(filename) });
}
