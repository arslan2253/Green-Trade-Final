import React, { useEffect } from 'react';
import { I18nManager, Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Text from './Text';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';

const W = 52, H = 32, KNOB = 26;

/** Animated toggle. With `label`, renders a full-width settings row (whole row tappable). */
export default function Switch({ value, onValueChange, label, description, icon: IconCmp, disabled }) {
  const t = useTheme();
  const c = t.colors;
  const p = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    p.value = t.reducedMotion ? withTiming(value ? 1 : 0, { duration: 0 }) : withSpring(value ? 1 : 0, t.motion.spring);
  }, [value, t.reducedMotion]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [c.borderStrong, c.primary]),
  }));
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: (3 + p.value * (W - KNOB - 6)) * (I18nManager.isRTL ? -1 : 1) }, { scale: 1 + Math.sin(p.value * Math.PI) * 0.08 }],
  }));

  const toggle = () => {
    if (disabled) return;
    feedback.toggle();
    onValueChange?.(!value);
  };

  const control = (
    <Animated.View style={[{ width: W, height: H, borderRadius: H / 2, justifyContent: 'center' }, track]}>
      <Animated.View style={[{ width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: c.surface }, t.elevation(1), knob]} />
    </Animated.View>
  );

  return (
    <Pressable
      onPress={toggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!value, disabled: !!disabled }}
      accessibilityLabel={label}
      accessibilityHint={description}
      style={label ? { flexDirection: 'row', alignItems: 'center', gap: t.space.md, minHeight: 56, opacity: disabled ? 0.5 : 1 } : { opacity: disabled ? 0.5 : 1 }}
    >
      {IconCmp && (
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <IconCmp size={20} color={c.onPrimarySoft} />
        </View>
      )}
      {label && (
        <View style={{ flex: 1 }}>
          <Text variant="title">{label}</Text>
          {!!description && <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>{description}</Text>}
        </View>
      )}
      {control}
    </Pressable>
  );
}
