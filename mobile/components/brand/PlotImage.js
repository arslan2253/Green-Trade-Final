import React, { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Landscape } from './index';
import { useTheme } from '../../theme';

const IMAGE_EXTS = /\.(jpg|jpeg|png|webp|heic)(\?|$)/i;
export const isImageUrl = url => !!url && IMAGE_EXTS.test(url);

/**
 * Lazy, cached plot photo with a fade-in; falls back to the brand landscape
 * when there's no photo or it fails to load. `height` may be '100%'.
 */
export default function PlotImage({ url, height = 140, variant = 0, radius, style, children, fade = true }) {
  const t = useTheme();
  const [failed, setFailed] = useState(false);
  const r = radius ?? t.radius.lg;
  const show = isImageUrl(url) && !failed;
  return (
    <View style={[{ height, borderRadius: r, overflow: 'hidden', backgroundColor: t.colors.skeleton }, style]}>
      {show ? (
        <Image
          source={{ uri: url }}
          style={{ width: '100%', height }}
          contentFit="cover"
          transition={t.reducedMotion || !fade ? 0 : t.motion.slow}
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Landscape height={height} variant={variant} rounded={false} />
      )}
      {children}
    </View>
  );
}
