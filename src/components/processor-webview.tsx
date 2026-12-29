import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import {
  handleProcessorMessage,
  registerProcessorSender,
  type ProcessorJob,
} from '@/lib/processor-bridge';
import { PROCESSOR_HTML } from '@/lib/processor-html';

export function ProcessorWebView() {
  const ref = useRef<WebView<object>>(null);

  useEffect(() => {
    const send = (job: ProcessorJob) => {
      ref.current?.postMessage(JSON.stringify(job));
    };
    registerProcessorSender(send);
    return () => registerProcessorSender(null);
  }, []);

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView<object>
        ref={ref}
        originWhitelist={['*']}
        source={{ html: PROCESSOR_HTML, baseUrl: 'https://localhost' }}
        onMessage={(e: WebViewMessageEvent) => handleProcessorMessage(e.nativeEvent.data)}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        mixedContentMode="always"
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    top: -100,
    left: -100,
    overflow: 'hidden',
  },
  webview: {
    width: 1,
    height: 1,
  },
});
