import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation } from 'react-native-reanimated';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/** Shimmering placeholder block (opacity pulse only — cheap and 60fps). */
export function Skeleton({ width = '100%', height = 14, radius, style }) {
  const t = useTheme();
  const o = useSharedValue(1);
  useEffect(() => {
    if (t.reducedMotion) return;
    o.value = withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(o);
  }, [t.reducedMotion]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      accessible={false}
      style={[{ width, height, borderRadius: radius ?? t.radius.sm, backgroundColor: t.colors.skeleton }, anim, style]}
    />
  );
}

/** Card-shaped placeholder matching list cards. */
export function SkeletonCard({ image = false, lines = 2 }) {
  const t = useTheme();
  return (
    <View
      accessibilityLabel={tr('Loading')}
      style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.xl, borderWidth: 1, borderColor: t.colors.border, padding: t.space.lg, marginBottom: t.space.md }}
    >
      {image && <Skeleton height={140} radius={t.radius.lg} style={{ marginBottom: t.space.lg }} />}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: t.space.md }}>
        <Skeleton width="55%" height={18} />
        <Skeleton width={72} height={22} radius={t.radius.pill} />
      </View>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '40%' : '85%'} height={12} style={{ marginBottom: 8 }} />
      ))}
    </View>
  );
}

/** A list of skeleton cards — drop-in while the first fetch runs. */
export function SkeletonList({ count = 3, image = false, lines = 2 }) {
  return Array.from({ length: count }).map((_, i) => <SkeletonCard key={i} image={image} lines={lines} />);
}

/** Row placeholder (avatar + two lines) for message/notification lists. */
export function SkeletonRow() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingVertical: t.space.md }}>
      <Skeleton width={44} height={44} radius={22} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width="50%" height={14} />
        <Skeleton width="80%" height={12} />
      </View>
    </View>
  );
}
