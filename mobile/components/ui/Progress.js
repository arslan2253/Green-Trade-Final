import React, { useEffect } from 'react';
import { I18nManager, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Circular progress (0..1) — animates the stroke; children render in the centre. */
export function ProgressRing({ value = 0, size = 64, stroke = 7, tone = 'primary', children, accessibilityLabel }) {
  const t = useTheme();
  const c = t.colors;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, value)), { duration: t.reducedMotion ? 0 : 700, easing: Easing.out(Easing.cubic) });
  }, [value, t.reducedMotion]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - p.value) }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceSunken} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={r}
          stroke={c[tone] ?? c.primary} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`} animatedProps={props}
          rotation="-90" origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children}
    </View>
  );
}
import { Check } from './icons';
import Text from './Text';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/** Linear progress bar — animates scaleX (transform only). value: 0..1 */
export function ProgressBar({ value = 0, tone = 'primary', height = 8, style, accessibilityLabel }) {
  const t = useTheme();
  const c = t.colors;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, value)), { duration: t.motion.slow, easing: Easing.out(Easing.cubic) });
  }, [value, t.motion.slow]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={[{ height, borderRadius: height / 2, backgroundColor: c.surfaceSunken, overflow: 'hidden' }, style]}
    >
      <Animated.View style={[{ flex: 1, borderRadius: height / 2, backgroundColor: c[tone] ?? c.primary, transformOrigin: I18nManager.isRTL ? 'right center' : 'left center' }, fill]} />
    </View>
  );
}

/** Wizard step indicator: numbered dots joined by animated connectors. steps: string[] */
export function Steps({ steps, current, style }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <View
      accessible
      accessibilityLabel={tr('Step {{n}} of {{total}}: {{label}}', { n: Math.min(current + 1, steps.length), total: steps.length, label: steps[Math.min(current, steps.length - 1)] })}
      style={[{ flexDirection: 'row', alignItems: 'flex-start' }, style]}
    >
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <React.Fragment key={label}>
            <View style={{ alignItems: 'center', width: 64 }}>
              <View
                style={{
                  width: 30, height: 30, borderRadius: 15,
                  alignItems: 'center', justifyContent: 'center',
                  backgroundColor: done || active ? c.primary : c.surface,
                  borderWidth: done || active ? 0 : 1.5,
                  borderColor: c.borderStrong,
                }}
              >
                {done
                  ? <Check size={16} color={c.onPrimary} strokeWidth={3} />
                  : <Text variant="label" style={{ color: active ? c.onPrimary : c.textSecondary }}>{i + 1}</Text>}
              </View>
              <Text variant="caption" color={active ? 'primary' : 'textSecondary'} align="center" numberOfLines={2} style={{ marginTop: 6 }}>
                {label}
              </Text>
            </View>
            {i < steps.length - 1 && (
              <View style={{ flex: 1, height: 2, marginTop: 14, backgroundColor: c.border, borderRadius: 1, overflow: 'hidden' }}>
                <ProgressBar value={done ? 1 : 0} height={2} style={{ backgroundColor: 'transparent' }} />
              </View>
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}
