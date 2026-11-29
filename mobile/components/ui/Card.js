import React from 'react';
import { View } from 'react-native';
import PressableScale from './PressableScale';
import { useTheme } from '../../theme';

/**
 * Surface container. Pass onPress to make it tappable (press = slight scale-down).
 * variant: elevated (default) | outlined | tinted | sunken
 * tone (for tinted): primary | accent | success | warning | error | info
 */
export default function Card({ children, onPress, variant = 'elevated', tone = 'primary', padding = 'lg', style, accessibilityLabel, ...props }) {
  const t = useTheme();
  const c = t.colors;
  const tintBg = { primary: c.primarySoft, accent: c.accentSoft, success: c.successSoft, warning: c.warningSoft, error: c.errorSoft, info: c.infoSoft }[tone];

  const base = [
    {
      borderRadius: t.radius.xl,
      padding: typeof padding === 'number' ? padding : t.space[padding],
      backgroundColor: variant === 'tinted' ? tintBg : variant === 'sunken' ? c.surfaceAlt : c.surface,
      borderWidth: variant === 'tinted' || variant === 'sunken' ? 0 : 1,
      borderColor: c.border,
      marginBottom: t.space.md,
    },
    variant === 'elevated' && t.elevation(1),
    style,
  ];

  if (onPress) {
    return (
      <PressableScale onPress={onPress} scaleTo={0.98} style={[base, { overflow: 'hidden' }]} accessibilityLabel={accessibilityLabel} {...props}>
        {children}
      </PressableScale>
    );
  }
  return <View style={base} accessibilityLabel={accessibilityLabel} {...props}>{children}</View>;
}
