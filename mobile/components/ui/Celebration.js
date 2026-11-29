import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';
import { tr } from '../../services/i18n';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Animated success checkmark: circle pops, then the tick draws itself. */
export function SuccessCheck({ size = 96, tone = 'success', haptic = true }) {
  const t = useTheme();
  const color = t.colors[tone] ?? t.colors.success;
  const bg = t.colors[`${tone}Soft`] ?? t.colors.successSoft;
  const pop = useSharedValue(t.reducedMotion ? 1 : 0.4);
  const draw = useSharedValue(t.reducedMotion ? 1 : 0);
  const ring = useSharedValue(t.reducedMotion ? 1 : 0);

  useEffect(() => {
    if (haptic) feedback.success();
    if (t.reducedMotion) return;
    pop.value = withSpring(1, t.motion.springBouncy);
    ring.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) });
    draw.value = withDelay(180, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
  }, []);

  const wrap = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const TICK = 40; // approximate path length
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: TICK * (1 - draw.value) }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: 151 * (1 - ring.value) }));

  return (
    <Animated.View style={[{ width: size, height: size, alignSelf: 'center' }, wrap]} accessible accessibilityLabel={tr('Success')}>
      <Svg width={size} height={size} viewBox="0 0 56 56">
        <Circle cx="28" cy="28" r="26" fill={bg} />
        <AnimatedCircle cx="28" cy="28" r="24" stroke={color} strokeWidth="2.5" fill="none" strokeDasharray="151" animatedProps={ringProps} strokeLinecap="round" rotation="-90" origin="28,28" />
        <AnimatedPath d="M17 29l7.5 7.5L40 21" stroke={color} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={TICK} animatedProps={tickProps} />
      </Svg>
    </Animated.View>
  );
}

function Particle({ spec, width, height, colors }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(spec.delay, withTiming(1, { duration: spec.duration, easing: Easing.out(Easing.quad) }));
  }, []);
  const style = useAnimatedStyle(() => {
    const prog = p.value;
    const x = spec.x0 * width + spec.dx * prog;
    const y = spec.y0 + spec.vy * prog + 900 * prog * prog * spec.g; // gravity arc
    return {
      opacity: prog < 0.8 ? 1 : 1 - (prog - 0.8) / 0.2,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${spec.rot * prog}deg` }],
    };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', top: 0, left: 0, width: spec.w, height: spec.h, borderRadius: spec.round ? spec.w / 2 : 2, backgroundColor: colors[spec.color] }, style]}
    />
  );
}

/**
 * One-shot confetti burst for big moments (first sale, plot verified, KYC approved).
 * Render it conditionally: {celebrate && <ConfettiBurst onDone={() => setCelebrate(false)} />}
 * Skipped entirely when reduced motion is on.
 */
export function ConfettiBurst({ onDone, count = 36 }) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const colors = [t.colors.primary, t.colors.accent, t.colors.success, t.colors.info, t.colors.warning];
  const specs = useMemo(() => Array.from({ length: count }, (_, i) => ({
    x0: 0.5 + (Math.random() - 0.5) * 0.2,
    y0: height * 0.32,
    dx: (Math.random() - 0.5) * width * 1.1,
    vy: -(220 + Math.random() * 260),
    g: 0.55 + Math.random() * 0.3,
    rot: (Math.random() - 0.5) * 900,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    round: i % 4 === 0,
    color: i % colors.length,
    delay: Math.random() * 120,
    duration: 1300 + Math.random() * 600,
  })), [count, width, height]);

  useEffect(() => {
    if (t.reducedMotion) { onDone?.(); return; }
    const timer = setTimeout(() => onDone?.(), 2200);
    return () => clearTimeout(timer);
  }, []);

  if (t.reducedMotion) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 999 }]} accessible={false}>
      {specs.map((s, i) => <Particle key={i} spec={s} width={width} height={height} colors={colors} />)}
    </View>
  );
}
