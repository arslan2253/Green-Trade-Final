import React, { useCallback } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The base of every tappable element: spring scale on press (0.96 by default),
 * optional haptic, Android ripple, and a 44pt minimum hit area via hitSlop.
 * Animates transform + opacity only.
 */
export default function PressableScale({
  onPress,
  onLongPress,
  disabled,
  scaleTo,
  haptic = 'tap',          // 'tap' | 'select' | false
  style,
  children,
  ripple = true,
  hitSlop = 6,
  accessibilityRole = 'button',
  ...props
}) {
  const t = useTheme();
  const scale = useSharedValue(1);
  const target = scaleTo ?? t.motion.pressScale;

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const pressIn = useCallback(() => {
    if (t.reducedMotion) return;
    scale.value = withTiming(target, { duration: t.motion.fast });
  }, [t.reducedMotion, target, t.motion.fast]);

  const pressOut = useCallback(() => {
    scale.value = withSpring(1, t.motion.spring);
  }, [t.motion.spring]);

  const handlePress = useCallback(e => {
    if (haptic === 'tap') feedback.tap();
    else if (haptic === 'select') feedback.select();
    onPress?.(e);
  }, [haptic, onPress]);

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: !!disabled, ...props.accessibilityState }}
      disabled={disabled}
      onPress={onPress ? handlePress : undefined}
      onLongPress={onLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      hitSlop={hitSlop}
      android_ripple={ripple ? { color: t.colors.ripple, borderless: false, foreground: true } : undefined}
      // Must be a plain style (not a function): Reanimated wraps the style prop in
      // an array, and Pressable only resolves function styles when passed bare —
      // a function here silently drops every background, border and padding.
      style={[typeof style === 'function' ? style({ pressed: false }) : style, animated]}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}
