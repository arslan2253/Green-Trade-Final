import React, { useRef } from 'react';
import { View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, interpolate, Extrapolation } from 'react-native-reanimated';
import Text from './Text';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';

function Action({ progress, icon: IconCmp, label, bg, fg }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6, 1], [0, 0.6, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.7, 1], Extrapolation.CLAMP) }],
  }));
  return (
    <View style={{ width: 96, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderRadius: 16, marginBottom: 10, marginLeft: 8 }}>
      <Animated.View style={[{ alignItems: 'center', gap: 4 }, style]}>
        <IconCmp size={22} color={fg} />
        <Text variant="caption" style={{ color: fg }}>{label}</Text>
      </Animated.View>
    </View>
  );
}

/**
 * Swipe left to reveal an action (e.g. mark read / archive). A full swipe triggers it.
 * The action is also reachable without gestures — pass it to the row's own UI too.
 */
export default function SwipeableRow({ children, actionIcon, actionLabel, onAction, tone = 'primary', enabled = true }) {
  const t = useTheme();
  const ref = useRef(null);
  const bg = tone === 'error' ? t.colors.errorSoft : t.colors.primarySoft;
  const fg = tone === 'error' ? t.colors.onErrorSoft : t.colors.onPrimarySoft;

  if (!enabled) return children;
  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.6}
      rightThreshold={64}
      overshootRight={false}
      renderRightActions={progress => <Action progress={progress} icon={actionIcon} label={actionLabel} bg={bg} fg={fg} />}
      onSwipeableOpen={() => {
        feedback.select();
        onAction?.();
        ref.current?.close();
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}
