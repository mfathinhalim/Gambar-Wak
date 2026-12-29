import { Image, type ImageStyle, StyleSheet } from 'react-native';

import { buildWebFilterCss } from '@/lib/image-ops';
import type { PhotoEditOptions } from '@/lib/types';

export function EditorPreview({
  uri,
  edits,
  showOriginal,
}: {
  uri: string;
  edits: PhotoEditOptions;
  showOriginal?: boolean;
}) {
  const style: ImageStyle | undefined = showOriginal
    ? undefined
    : ({
        transform: [
          { rotate: `${edits.rotate}deg` },
          { scaleX: edits.flipX ? -1 : 1 },
          { scaleY: edits.flipY ? -1 : 1 },
        ],
        filter: buildWebFilterCss(edits),
      } as ImageStyle);

  return <Image source={{ uri }} style={[styles.image, style]} resizeMode="contain" />;
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
