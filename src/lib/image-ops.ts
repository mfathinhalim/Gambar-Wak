import type { CompressFormat, EditPreset, ImageDimensions, PhotoEditOptions } from './types';

export const DEFAULT_PHOTO_EDIT: PhotoEditOptions = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  rotate: 0,
  flipX: false,
  flipY: false,
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatExtension(format: CompressFormat): string {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}

export function computeResizeDimensions(
  width: number,
  height: number,
  maxDimension: number
): ImageDimensions {
  if (!maxDimension || maxDimension <= 0) {
    return { width, height };
  }
  const maxSide = Math.max(width, height);
  if (maxSide <= maxDimension) {
    return { width, height };
  }
  const ratio = maxDimension / maxSide;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Pure TypeScript pixel filter pass for Photo Editor.
 * Produces identical output across web, iOS WebView, and Android WebView.
 */
export function applyPhotoAdjustments(
  data: Uint8ClampedArray,
  preset: EditPreset,
  brightness: number,
  contrast: number,
  saturation: number
): void {
  const bOffset = brightness * 2.55;
  const cVal = contrast * 2.55;
  const cFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));
  let satFactor = 1 + saturation / 100;

  if (preset === 'bw') satFactor = 0;
  if (preset === 'vivid') satFactor *= 1.35;

  const extraContrast = preset === 'vivid' ? 1.12 : 1;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Brightness
    r += bOffset;
    g += bOffset;
    b += bOffset;

    // Contrast
    r = cFactor * (r - 128) + 128;
    g = cFactor * (g - 128) + 128;
    b = cFactor * (b - 128) + 128;

    if (extraContrast !== 1) {
      r = extraContrast * (r - 128) + 128;
      g = extraContrast * (g - 128) + 128;
      b = extraContrast * (b - 128) + 128;
    }

    // Saturation
    if (satFactor !== 1) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;
    }

    // Preset tint
    if (preset === 'sepia') {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = sr;
      g = sg;
      b = sb;
    } else if (preset === 'warm') {
      r += 18;
      g += 6;
      b -= 18;
    } else if (preset === 'cool') {
      r -= 16;
      g += 2;
      b += 20;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }
}

/**
 * Separable box blur (2 passes approximates Gaussian cleanly and stays fast).
 */
export function applyBoxBlur(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(10, Math.round(radius)));
  if (r === 0) return;

  const tmp = new Uint8ClampedArray(data.length);

  for (let pass = 0; pass < 2; pass++) {
    // Horizontal pass
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let rr = 0;
        let gg = 0;
        let bb = 0;
        let aa = 0;
        let count = 0;
        const x0 = Math.max(0, x - r);
        const x1 = Math.min(width - 1, x + r);
        for (let kx = x0; kx <= x1; kx++) {
          const idx = (row + kx) * 4;
          rr += data[idx];
          gg += data[idx + 1];
          bb += data[idx + 2];
          aa += data[idx + 3];
          count++;
        }
        const oi = (row + x) * 4;
        tmp[oi] = rr / count;
        tmp[oi + 1] = gg / count;
        tmp[oi + 2] = bb / count;
        tmp[oi + 3] = aa / count;
      }
    }

    // Vertical pass
    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(height - 1, y + r);
      for (let x = 0; x < width; x++) {
        let rr = 0;
        let gg = 0;
        let bb = 0;
        let aa = 0;
        let count = 0;
        for (let ky = y0; ky <= y1; ky++) {
          const idx = (ky * width + x) * 4;
          rr += tmp[idx];
          gg += tmp[idx + 1];
          bb += tmp[idx + 2];
          aa += tmp[idx + 3];
          count++;
        }
        const oi = (y * width + x) * 4;
        data[oi] = rr / count;
        data[oi + 1] = gg / count;
        data[oi + 2] = bb / count;
        data[oi + 3] = aa / count;
      }
    }
  }
}

export function buildWebFilterCss(options: PhotoEditOptions): string {
  const parts: string[] = [];
  if (options.brightness !== 0) {
    parts.push(`brightness(${Math.max(0, 1 + options.brightness / 100)})`);
  }
  if (options.contrast !== 0) {
    parts.push(`contrast(${Math.max(0, 1 + options.contrast / 100)})`);
  }
  if (options.saturation !== 0) {
    parts.push(`saturate(${Math.max(0, 1 + options.saturation / 100)})`);
  }
  if (options.preset === 'bw') parts.push('grayscale(1)');
  if (options.preset === 'sepia') parts.push('sepia(1)');
  if (options.preset === 'warm') parts.push('sepia(0.25) saturate(1.15)');
  if (options.preset === 'cool') parts.push('hue-rotate(12deg) saturate(1.05)');
  if (options.preset === 'vivid') parts.push('contrast(1.12) saturate(1.35)');
  if (options.blur > 0) parts.push(`blur(${options.blur}px)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}
