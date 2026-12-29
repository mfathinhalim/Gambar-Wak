import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { buildWebFilterCss } from '@/lib/image-ops';
import { uriToDataUrl } from '@/lib/media';
import type { PhotoEditOptions } from '@/lib/types';

const PREVIEW_HTML = String.raw`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: transparent;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    #img {
      max-width: 100%;
      max-height: 100%;
      width: 100%;
      height: 100%;
      object-fit: contain;
      will-change: filter, transform;
      transition: filter 60ms linear, transform 120ms ease-out;
    }
  </style>
</head>
<body>
  <img id="img" alt="" />
  <script>
    (function () {
      var imgEl = document.getElementById('img');
      function applyState(filterCss, transformCss) {
        imgEl.style.filter = filterCss || 'none';
        imgEl.style.webkitFilter = filterCss || 'none';
        imgEl.style.transform = transformCss || 'none';
      }
      function setSource(dataUrl) {
        var tmp = new Image();
        tmp.onload = function () {
          var maxSide = 1000;
          var w = tmp.naturalWidth;
          var h = tmp.naturalHeight;
          if (Math.max(w, h) > maxSide) {
            var s = maxSide / Math.max(w, h);
            w = Math.max(1, Math.round(w * s));
            h = Math.max(1, Math.round(h * s));
            var c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            var ctx = c.getContext('2d');
            ctx.drawImage(tmp, 0, 0, w, h);
            imgEl.src = c.toDataURL('image/png');
          } else {
            imgEl.src = dataUrl;
          }
        };
        tmp.src = dataUrl;
      }
      window.__setPreviewSource = setSource;
      window.__updatePreview = applyState;
      window.addEventListener('message', function (ev) {
        try {
          var m = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
          if (m && m.type === 'source') setSource(m.dataUrl);
          if (m && m.type === 'style') applyState(m.filter, m.transform);
        } catch (e) {}
      });
      document.addEventListener('message', function (ev) {
        try {
          var m = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
          if (m && m.type === 'source') setSource(m.dataUrl);
          if (m && m.type === 'style') applyState(m.filter, m.transform);
        } catch (e) {}
      });
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage('ready');
      }
    })();
  </script>
</body>
</html>`;

function buildTransformCss(edits: PhotoEditOptions): string {
  const parts: string[] = [];
  if (edits.rotate !== 0) parts.push(`rotate(${edits.rotate}deg)`);
  if (edits.flipX || edits.flipY) {
    parts.push(`scale(${edits.flipX ? -1 : 1}, ${edits.flipY ? -1 : 1})`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function EditorPreview({
  uri,
  edits,
  showOriginal,
}: {
  uri: string;
  edits: PhotoEditOptions;
  showOriginal?: boolean;
}) {
  const webViewRef = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);

  const filterCss = showOriginal ? 'none' : buildWebFilterCss(edits);
  const transformCss = showOriginal ? 'none' : buildTransformCss(edits);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    uriToDataUrl(uri)
      .then((dataUrl) => {
        if (cancelled) return;
        webViewRef.current?.postMessage(JSON.stringify({ type: 'source', dataUrl }));
      })
      .catch(() => {
        // Ignore preview read errors
      });
    return () => {
      cancelled = true;
    };
  }, [uri, ready]);

  useEffect(() => {
    if (!ready) return;
    const f = JSON.stringify(filterCss);
    const t = JSON.stringify(transformCss);
    webViewRef.current?.injectJavaScript(
      `window.__updatePreview && window.__updatePreview(${f}, ${t}); true;`
    );
  }, [filterCss, transformCss, ready]);

  return (
    <View style={styles.wrap} pointerEvents="none">
      <WebView<object>
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: PREVIEW_HTML }}
        onMessage={(e) => {
          if (e.nativeEvent.data === 'ready') setReady(true);
        }}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'transparent' },
  webview: { flex: 1, backgroundColor: 'transparent' },
});
