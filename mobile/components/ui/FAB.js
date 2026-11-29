import React from 'react';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import PressableScale from './PressableScale';
import Text from './Text';
import { useTheme } from '../../theme';

/**
 * Floating action button. Place it as a sibling of the scroll view (not inside
 * it) — it positions itself above the tab bar / home indicator.
 *   <FAB icon={Plus} label="Register land" onPress={…} bottom={insets.bottom + 16} />
 */
export default function FAB({ icon: IconCmp, label, onPress, bottom = 20, right = 20, accessibilityLabel, variant = 'primary' }) {
  const t = useTheme();
  const bg = variant === 'accent' ? t.colors.inverseSurface : t.colors.primary;
  const fg = variant === 'accent' ? t.colors.onInverse : t.colors.onPrimary;
  return (
    <Animated.View
      entering={t.reducedMotion ? undefined : ZoomIn.springify().damping(14)}
      exiting={t.reducedMotion ? undefined : ZoomOut.duration(t.motion.fast)}
      style={{ position: 'absolute', right, bottom, zIndex: 20 }}
      pointerEvents="box-none"
    >
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel || label}
        scaleTo={0.92}
        style={[{
          minHeight: 56,
          minWidth: 56,
          borderRadius: t.radius.pill,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: label ? t.space.xl : 0,
          gap: t.space.sm,
          overflow: 'hidden',
        }, t.elevation(3)]}
      >
        {IconCmp && <IconCmp size={22} color={fg} strokeWidth={2.2} />}
        {!!label && <Text variant="bodyStrong" style={{ color: fg }}>{label}</Text>}
      </PressableScale>
    </Animated.View>
  );
}
