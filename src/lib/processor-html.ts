export const PROCESSOR_HTML = String.raw`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body>
<script>
(function () {
  var loadedScripts = {};
  var imglyModule = null;

  function post(msg) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    }
  }

  function loadScript(src) {
    if (loadedScripts[src]) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = function () { loadedScripts[src] = true; resolve(); };
      s.onerror = function () { reject(new Error('Gagal memuat modul: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Gagal memuat gambar.')); };
      img.src = src;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onloadend = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('Gagal membaca hasil gambar.')); };
      reader.readAsDataURL(blob);
    });
  }

  function formatKey(key) {
    if (!key) return 'Memproses';
    if (key.indexOf('model') !== -1) return 'Mengunduh model AI';
    if (key.indexOf('wasm') !== -1) return 'Menyiapkan engine';
    if (key.indexOf('compute') !== -1 || key.indexOf('inference') !== -1) return 'Menghapus background';
    return 'Memproses';
  }

  function lanczosKernel(x, a) {
    if (x === 0) return 1;
    if (x <= -a || x >= a) return 0;
    var px = Math.PI * x;
    return (a * Math.sin(px) * Math.sin(px / a)) / (px * px);
  }

  function buildFilterTable(srcSize, dstSize, a) {
    var ratio = srcSize / dstSize;
    var scale = Math.max(1, ratio);
    var support = a * scale;
    var table = new Array(dstSize);
    for (var dst = 0; dst < dstSize; dst++) {
      var center = (dst + 0.5) * ratio - 0.5;
      var start = Math.max(0, Math.floor(center - support + 1));
      var end = Math.min(srcSize - 1, Math.ceil(center + support - 1));
      var count = end - start + 1;
      var indices = new Int32Array(count);
      var weights = new Float32Array(count);
      var sum = 0;
      for (var i = 0; i < count; i++) {
        var src = start + i;
        var w = lanczosKernel((src - center) / scale, a);
        indices[i] = src;
        weights[i] = w;
        sum += w;
      }
      if (sum !== 0) {
        var inv = 1 / sum;
        for (var j = 0; j < count; j++) weights[j] *= inv;
      }
      table[dst] = { indices: indices, weights: weights };
    }
    return table;
  }

  function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  }

  function applyUnsharpMask(data, w, h, amount, threshold) {
    var copy = new Uint8ClampedArray(data);
    var stride = w * 4;
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var idx = y * stride + x * 4;
        if (copy[idx + 3] < 8) continue;
        var top = idx - stride;
        var bot = idx + stride;
        var left = idx - 4;
        var right = idx + 4;
        var br = (copy[top - 4] + 2 * copy[top] + copy[top + 4] + 2 * copy[left] + 4 * copy[idx] + 2 * copy[right] + copy[bot - 4] + 2 * copy[bot] + copy[bot + 4]) / 16;
        var bg = (copy[top - 3] + 2 * copy[top + 1] + copy[top + 5] + 2 * copy[left + 1] + 4 * copy[idx + 1] + 2 * copy[right + 1] + copy[bot - 3] + 2 * copy[bot + 1] + copy[bot + 5]) / 16;
        var bb = (copy[top - 2] + 2 * copy[top + 2] + copy[top + 6] + 2 * copy[left + 2] + 4 * copy[idx + 2] + 2 * copy[right + 2] + copy[bot - 2] + 2 * copy[bot + 2] + copy[bot + 6]) / 16;
        var dr = copy[idx] - br;
        var dg = copy[idx + 1] - bg;
        var db = copy[idx + 2] - bb;
        if (Math.abs(0.299 * dr + 0.587 * dg + 0.114 * db) < threshold) continue;
        data[idx] = clampByte(copy[idx] + dr * amount);
        data[idx + 1] = clampByte(copy[idx + 1] + dg * amount);
        data[idx + 2] = clampByte(copy[idx + 2] + db * amount);
      }
    }
  }

  function upscaleLanczos3(srcData, srcW, srcH, dstW, dstH, sharpen) {
    var tmp = new Float32Array(dstW * srcH * 4);
    var hTable = buildFilterTable(srcW, dstW, 3);
    for (var y = 0; y < srcH; y++) {
      var srcRow = y * srcW * 4;
      var dstRow = y * dstW * 4;
      for (var x = 0; x < dstW; x++) {
        var entry = hTable[x];
        var r = 0, g = 0, b = 0, a = 0;
        for (var i = 0; i < entry.indices.length; i++) {
          var w = entry.weights[i];
          var idx = srcRow + entry.indices[i] * 4;
          var sa = srcData[idx + 3] / 255;
          r += srcData[idx] * sa * w;
          g += srcData[idx + 1] * sa * w;
          b += srcData[idx + 2] * sa * w;
          a += sa * w;
        }
        var oIdx = dstRow + x * 4;
        tmp[oIdx] = r; tmp[oIdx + 1] = g; tmp[oIdx + 2] = b; tmp[oIdx + 3] = a;
      }
    }
    var dst = new Uint8ClampedArray(dstW * dstH * 4);
    var vTable = buildFilterTable(srcH, dstH, 3);
    for (var y2 = 0; y2 < dstH; y2++) {
      var ve = vTable[y2];
      var dr2 = y2 * dstW * 4;
      for (var x2 = 0; x2 < dstW; x2++) {
        var r2 = 0, g2 = 0, b2 = 0, a2 = 0;
        for (var j = 0; j < ve.indices.length; j++) {
          var w2 = ve.weights[j];
          var idx2 = (ve.indices[j] * dstW + x2) * 4;
          r2 += tmp[idx2] * w2;
          g2 += tmp[idx2 + 1] * w2;
          b2 += tmp[idx2 + 2] * w2;
          a2 += tmp[idx2 + 3] * w2;
        }
        var ca = a2 < 0 ? 0 : a2 > 1 ? 1 : a2;
        var oi = dr2 + x2 * 4;
        if (ca > 0.001) {
          dst[oi] = clampByte(r2 / ca);
          dst[oi + 1] = clampByte(g2 / ca);
          dst[oi + 2] = clampByte(b2 / ca);
        }
        dst[oi + 3] = clampByte(ca * 255);
      }
    }
    if (sharpen > 0) applyUnsharpMask(dst, dstW, dstH, sharpen, 4);
    return dst;
  }

  async function handleRemoveBg(job) {
    post({ id: job.id, event: 'progress', status: 'Memuat @imgly/background-removal…', progress: 0 });
    if (!imglyModule) {
      imglyModule = await import('https://esm.sh/@imgly/background-removal@1.7.0');
    }
    var removeBackground = imglyModule.removeBackground || imglyModule.default;
    var blob = await removeBackground(job.dataUrl, {
      model: job.model || 'isnet_quint8',
      proxyToWorker: false,
      output: { format: 'image/png', quality: 1 },
      progress: function (key, current, total) {
        var ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : undefined;
        var pct = ratio !== undefined ? ' ' + Math.round(ratio * 100) + '%' : '';
        post({ id: job.id, event: 'progress', status: formatKey(key) + pct + '…', progress: ratio });
      }
    });
    var dataUrl = await blobToDataUrl(blob);
    post({ id: job.id, event: 'result', dataUrl: dataUrl });
  }

  async function handleUpscale(job) {
    var img = await loadImage(job.dataUrl);
    var origW = img.naturalWidth;
    var origH = img.naturalHeight;
    var scale = job.scale || 2;

    if (job.mode === 'ai') {
      post({ id: job.id, event: 'progress', status: 'Memuat library AI…', progress: 0.05 });
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest/dist/tf.min.js');
      await loadScript('https://cdn.jsdelivr.net/npm/@upscalerjs/esrgan-slim@latest/dist/umd/' + scale + 'x.min.js');
      await loadScript('https://cdn.jsdelivr.net/npm/upscaler@latest/dist/browser/umd/upscaler.min.js');
      var model = window['ESRGANSlim' + scale + 'x'];
      if (!window.Upscaler || !model) {
        throw new Error('Model AI upscale gagal dimuat. Coba mode Cepat (Lanczos-3).');
      }
      var upscaler = new window.Upscaler({ model: model });
      try {
        var outUrl = await upscaler.upscale(img, {
          patchSize: 64,
          padding: 2,
          progress: function (pct) {
            var c = Math.min(1, Math.max(0, pct));
            post({ id: job.id, event: 'progress', status: 'AI Upscale ' + Math.round(c * 100) + '%…', progress: c });
          }
        });
        var outImg = await loadImage(outUrl);
        post({
          id: job.id,
          event: 'result',
          dataUrl: outUrl,
          width: outImg.naturalWidth,
          height: outImg.naturalHeight,
          originalWidth: origW,
          originalHeight: origH
        });
      } finally {
        if (upscaler.dispose) await upscaler.dispose();
      }
      return;
    }

    var targetW = Math.round(origW * scale);
    var targetH = Math.round(origH * scale);
    var maxSide = Math.max(targetW, targetH);
    if (maxSide > 4096) {
      var f = 4096 / maxSide;
      targetW = Math.max(1, Math.round(targetW * f));
      targetH = Math.max(1, Math.round(targetH * f));
    }
    post({ id: job.id, event: 'progress', status: 'Memperbesar ke ' + targetW + '×' + targetH + '…', progress: 0.4 });
    var srcCanvas = document.createElement('canvas');
    srcCanvas.width = origW;
    srcCanvas.height = origH;
    var srcCtx = srcCanvas.getContext('2d');
    srcCtx.drawImage(img, 0, 0);
    var srcData = srcCtx.getImageData(0, 0, origW, origH).data;
    var out = upscaleLanczos3(srcData, origW, origH, targetW, targetH, job.sharpen || 0.35);
    var dstCanvas = document.createElement('canvas');
    dstCanvas.width = targetW;
    dstCanvas.height = targetH;
    var dstCtx = dstCanvas.getContext('2d');
    dstCtx.putImageData(new ImageData(out, targetW, targetH), 0, 0);
    post({
      id: job.id,
      event: 'result',
      dataUrl: dstCanvas.toDataURL('image/png'),
      width: targetW,
      height: targetH,
      originalWidth: origW,
      originalHeight: origH
    });
  }

  function applyPhotoAdjustments(data, preset, brightness, contrast, saturation) {
    var bOffset = brightness * 2.55;
    var cVal = contrast * 2.55;
    var cFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));
    var satFactor = 1 + saturation / 100;
    if (preset === 'bw') satFactor = 0;
    if (preset === 'vivid') satFactor *= 1.35;
    var extraContrast = preset === 'vivid' ? 1.12 : 1;
    for (var i = 0; i < data.length; i += 4) {
      var r = data[i] + bOffset;
      var g = data[i + 1] + bOffset;
      var b = data[i + 2] + bOffset;
      r = cFactor * (r - 128) + 128;
      g = cFactor * (g - 128) + 128;
      b = cFactor * (b - 128) + 128;
      if (extraContrast !== 1) {
        r = extraContrast * (r - 128) + 128;
        g = extraContrast * (g - 128) + 128;
        b = extraContrast * (b - 128) + 128;
      }
      if (satFactor !== 1) {
        var lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lum + (r - lum) * satFactor;
        g = lum + (g - lum) * satFactor;
        b = lum + (b - lum) * satFactor;
      }
      if (preset === 'sepia') {
        var sr = 0.393 * r + 0.769 * g + 0.189 * b;
        var sg = 0.349 * r + 0.686 * g + 0.168 * b;
        var sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r = sr; g = sg; b = sb;
      } else if (preset === 'warm') {
        r += 18; g += 6; b -= 18;
      } else if (preset === 'cool') {
        r -= 16; g += 2; b += 20;
      }
      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }

  function applyBoxBlur(data, width, height, radius) {
    var r = Math.max(0, Math.min(10, Math.round(radius)));
    if (r === 0) return;
    var tmp = new Uint8ClampedArray(data.length);
    for (var pass = 0; pass < 2; pass++) {
      for (var y = 0; y < height; y++) {
        var row = y * width;
        for (var x = 0; x < width; x++) {
          var rr = 0, gg = 0, bb = 0, aa = 0, cnt = 0;
          var x0 = Math.max(0, x - r), x1 = Math.min(width - 1, x + r);
          for (var kx = x0; kx <= x1; kx++) {
            var idx = (row + kx) * 4;
            rr += data[idx]; gg += data[idx + 1]; bb += data[idx + 2]; aa += data[idx + 3];
            cnt++;
          }
          var oi = (row + x) * 4;
          tmp[oi] = rr / cnt; tmp[oi + 1] = gg / cnt; tmp[oi + 2] = bb / cnt; tmp[oi + 3] = aa / cnt;
        }
      }
      for (var y2 = 0; y2 < height; y2++) {
        var y0 = Math.max(0, y2 - r), y1 = Math.min(height - 1, y2 + r);
        for (var x2 = 0; x2 < width; x2++) {
          var rr2 = 0, gg2 = 0, bb2 = 0, aa2 = 0, cnt2 = 0;
          for (var ky = y0; ky <= y1; ky++) {
            var idx2 = (ky * width + x2) * 4;
            rr2 += tmp[idx2]; gg2 += tmp[idx2 + 1]; bb2 += tmp[idx2 + 2]; aa2 += tmp[idx2 + 3];
            cnt2++;
          }
          var oi2 = (y2 * width + x2) * 4;
          data[oi2] = rr2 / cnt2; data[oi2 + 1] = gg2 / cnt2; data[oi2 + 2] = bb2 / cnt2; data[oi2 + 3] = aa2 / cnt2;
        }
      }
    }
  }

  async function handleCompress(job) {
    var img = await loadImage(job.dataUrl);
    var origW = img.naturalWidth;
    var origH = img.naturalHeight;
    var w = origW, h = origH;
    if (job.maxDimension && job.maxDimension > 0) {
      var maxSide = Math.max(origW, origH);
      if (maxSide > job.maxDimension) {
        var f = job.maxDimension / maxSide;
        w = Math.max(1, Math.round(origW * f));
        h = Math.max(1, Math.round(origH * f));
      }
    }
    post({ id: job.id, event: 'progress', status: 'Mengompres ke ' + w + '×' + h + '…', progress: 0.6 });
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    if (job.format === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    var outUrl = canvas.toDataURL(job.format || 'image/jpeg', job.quality || 0.72);
    var approxBytes = Math.round(((outUrl.length - outUrl.indexOf(',') - 1) * 3) / 4);
    post({
      id: job.id,
      event: 'result',
      dataUrl: outUrl,
      width: w,
      height: h,
      originalWidth: origW,
      originalHeight: origH,
      bytes: approxBytes
    });
  }

  async function handleEdit(job) {
    var img = await loadImage(job.dataUrl);
    var opts = job.options || {};
    var srcW = img.naturalWidth;
    var srcH = img.naturalHeight;
    var swapped = opts.rotate === 90 || opts.rotate === 270;
    var outW = swapped ? srcH : srcW;
    var outH = swapped ? srcW : srcH;
    post({ id: job.id, event: 'progress', status: 'Menerapkan edit…', progress: 0.4 });
    var canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    var ctx = canvas.getContext('2d');
    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate(((opts.rotate || 0) * Math.PI) / 180);
    ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
    ctx.drawImage(img, -srcW / 2, -srcH / 2);
    ctx.restore();
    var needsFilter = (opts.preset && opts.preset !== 'none') || opts.brightness || opts.contrast || opts.saturation;
    if (needsFilter || (opts.blur && opts.blur > 0)) {
      post({ id: job.id, event: 'progress', status: 'Menerapkan filter & warna…', progress: 0.7 });
      var imgData = ctx.getImageData(0, 0, outW, outH);
      if (needsFilter) {
        applyPhotoAdjustments(imgData.data, opts.preset || 'none', opts.brightness || 0, opts.contrast || 0, opts.saturation || 0);
      }
      if (opts.blur && opts.blur > 0) {
        applyBoxBlur(imgData.data, outW, outH, opts.blur);
      }
      ctx.putImageData(imgData, 0, 0);
    }
    post({
      id: job.id,
      event: 'result',
      dataUrl: canvas.toDataURL('image/png'),
      width: outW,
      height: outH
    });
  }

  async function onJob(job) {
    try {
      if (job.type === 'remove-bg') {
        await handleRemoveBg(job);
      } else if (job.type === 'upscale') {
        await handleUpscale(job);
      } else if (job.type === 'compress') {
        await handleCompress(job);
      } else if (job.type === 'edit') {
        await handleEdit(job);
      }
    } catch (err) {
      post({ id: job.id, event: 'error', message: (err && err.message) ? err.message : 'Proses gagal.' });
    }
  }

  function onMessage(ev) {
    try {
      var job = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
      if (job && job.id && job.type) onJob(job);
    } catch (e) {}
  }

  window.addEventListener('message', onMessage);
  document.addEventListener('message', onMessage);
  window.__runProcessorJob = onJob;
  post({ event: 'ready' });
})();
</script>
</body>
</html>`;
