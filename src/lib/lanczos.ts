/**
 * Separable Lanczos-3 resampling + luminance unsharp mask.
 * Pure TypeScript, zero dependencies, 100% offline.
 */

function lanczosKernel(x: number, a: number): number {
  if (x === 0) return 1;
  if (x <= -a || x >= a) return 0;
  const px = Math.PI * x;
  return (a * Math.sin(px) * Math.sin(px / a)) / (px * px);
}

type FilterEntry = {
  indices: Int32Array;
  weights: Float32Array;
};

function buildFilterTable(srcSize: number, dstSize: number, a = 3): FilterEntry[] {
  const ratio = srcSize / dstSize;
  const scale = Math.max(1, ratio);
  const support = a * scale;
  const table: FilterEntry[] = new Array(dstSize);

  for (let dst = 0; dst < dstSize; dst++) {
    const center = (dst + 0.5) * ratio - 0.5;
    const start = Math.max(0, Math.floor(center - support + 1));
    const end = Math.min(srcSize - 1, Math.ceil(center + support - 1));
    const count = end - start + 1;

    const indices = new Int32Array(count);
    const weights = new Float32Array(count);
    let sum = 0;

    for (let i = 0; i < count; i++) {
      const src = start + i;
      const w = lanczosKernel((src - center) / scale, a);
      indices[i] = src;
      weights[i] = w;
      sum += w;
    }

    if (sum !== 0) {
      const inv = 1 / sum;
      for (let i = 0; i < count; i++) {
        weights[i] *= inv;
      }
    }

    table[dst] = { indices, weights };
  }

  return table;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function upscaleLanczos3(
  srcData: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  sharpenAmount = 0.35
): Uint8ClampedArray {
  // Pass 1: Horizontal resample using premultiplied alpha to avoid dark halos
  const tmp = new Float32Array(dstW * srcH * 4);
  const hTable = buildFilterTable(srcW, dstW, 3);

  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW * 4;
    const dstRow = y * dstW * 4;
    for (let x = 0; x < dstW; x++) {
      const { indices, weights } = hTable[x];
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let i = 0; i < indices.length; i++) {
        const w = weights[i];
        const idx = srcRow + indices[i] * 4;
        const sa = srcData[idx + 3] / 255;
        r += srcData[idx] * sa * w;
        g += srcData[idx + 1] * sa * w;
        b += srcData[idx + 2] * sa * w;
        a += sa * w;
      }

      const oIdx = dstRow + x * 4;
      tmp[oIdx] = r;
      tmp[oIdx + 1] = g;
      tmp[oIdx + 2] = b;
      tmp[oIdx + 3] = a;
    }
  }

  // Pass 2: Vertical resample and un-premultiply alpha
  const dst = new Uint8ClampedArray(dstW * dstH * 4);
  const vTable = buildFilterTable(srcH, dstH, 3);

  for (let y = 0; y < dstH; y++) {
    const { indices, weights } = vTable[y];
    const dstRow = y * dstW * 4;
    for (let x = 0; x < dstW; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let i = 0; i < indices.length; i++) {
        const w = weights[i];
        const idx = (indices[i] * dstW + x) * 4;
        r += tmp[idx] * w;
        g += tmp[idx + 1] * w;
        b += tmp[idx + 2] * w;
        a += tmp[idx + 3] * w;
      }

      const clampedA = a < 0 ? 0 : a > 1 ? 1 : a;
      const oIdx = dstRow + x * 4;
      if (clampedA > 0.001) {
        dst[oIdx] = clampByte(r / clampedA);
        dst[oIdx + 1] = clampByte(g / clampedA);
        dst[oIdx + 2] = clampByte(b / clampedA);
      } else {
        dst[oIdx] = 0;
        dst[oIdx + 1] = 0;
        dst[oIdx + 2] = 0;
      }
      dst[oIdx + 3] = clampByte(clampedA * 255);
    }
  }

  if (sharpenAmount > 0) {
    applyUnsharpMask(dst, dstW, dstH, sharpenAmount, 4);
  }

  return dst;
}

/**
 * Lightweight 3x3 luminance-based unsharp mask with threshold
 * to sharpen edges without amplifying flat-area noise.
 */
function applyUnsharpMask(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  amount: number,
  threshold: number
): void {
  const copy = new Uint8ClampedArray(data);
  const stride = w * 4;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * stride + x * 4;
      if (copy[idx + 3] < 8) continue;

      const top = idx - stride;
      const bottom = idx + stride;
      const left = idx - 4;
      const right = idx + 4;

      // 3x3 Gaussian blur approximation weights: [1,2,1; 2,4,2; 1,2,1] / 16
      const br =
        (copy[top - 4] +
          2 * copy[top] +
          copy[top + 4] +
          2 * copy[left] +
          4 * copy[idx] +
          2 * copy[right] +
          copy[bottom - 4] +
          2 * copy[bottom] +
          copy[bottom + 4]) /
        16;
      const bg =
        (copy[top - 3] +
          2 * copy[top + 1] +
          copy[top + 5] +
          2 * copy[left + 1] +
          4 * copy[idx + 1] +
          2 * copy[right + 1] +
          copy[bottom - 3] +
          2 * copy[bottom + 1] +
          copy[bottom + 5]) /
        16;
      const bb =
        (copy[top - 2] +
          2 * copy[top + 2] +
          copy[top + 6] +
          2 * copy[left + 2] +
          4 * copy[idx + 2] +
          2 * copy[right + 2] +
          copy[bottom - 2] +
          2 * copy[bottom + 2] +
          copy[bottom + 6]) /
        16;

      const dr = copy[idx] - br;
      const dg = copy[idx + 1] - bg;
      const db = copy[idx + 2] - bb;

      const lumDiff = Math.abs(0.299 * dr + 0.587 * dg + 0.114 * db);
      if (lumDiff < threshold) continue;

      data[idx] = clampByte(copy[idx] + dr * amount);
      data[idx + 1] = clampByte(copy[idx + 1] + dg * amount);
      data[idx + 2] = clampByte(copy[idx + 2] + db * amount);
    }
  }
}
