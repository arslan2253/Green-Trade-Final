import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import PressableScale from './PressableScale';
import Text from './Text';
import { useTheme } from '../../theme';

const SIZES = {
  sm: { height: 40, padH: 14, icon: 16, text: 'label' },
  md: { height: 48, padH: 18, icon: 18, text: 'bodyStrong' },
  lg: { height: 56, padH: 22, icon: 20, text: 'bodyStrong' },
};

function variantColors(c, variant) {
  switch (variant) {
    case 'secondary':   return { bg: c.primarySoft, fg: c.onPrimarySoft, border: 'transparent' };
    case 'outline':     return { bg: 'transparent', fg: c.primary, border: c.borderStrong };
    case 'ghost':       return { bg: 'transparent', fg: c.primary, border: 'transparent' };
    case 'destructive': return { bg: c.error, fg: c.surface, border: 'transparent' };
    case 'destructiveSoft': return { bg: c.errorSoft, fg: c.onErrorSoft, border: 'transparent' };
    case 'inverse':     return { bg: c.inverseSurface, fg: c.onInverse, border: 'transparent' };
    default:            return { bg: c.primary, fg: c.onPrimary, border: 'transparent' };
  }
}

/**
 * <Button title="Save" onPress={…} />
 * variants: primary | secondary | outline | ghost | destructive | destructiveSoft | inverse
 * sizes: sm | md | lg · icon / iconRight: a lucide icon component
 */
export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon: IconLeft,
  iconRight: IconRight,
  loading = false,
  busy,               // legacy alias
  disabled = false,
  fullWidth = true,
  style,
  accessibilityLabel,
  accessibilityHint,
}) {
  const t = useTheme();
  const isLoading = loading || busy;
  const sz = SIZES[size];
  const v = variantColors(t.colors, variant);
  const inactive = disabled || isLoading;

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      haptic={variant === 'destructive' ? false : 'tap'}
      accessibilityLabel={accessibilityLabel || title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: !!isLoading }}
      style={[
        {
          minHeight: sz.height,
          paddingHorizontal: sz.padH,
          borderRadius: t.radius.md,
          backgroundColor: v.bg,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderColor: v.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: t.space.sm,
          overflow: 'hidden',
          opacity: disabled ? 0.45 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        variant === 'primary' && !disabled && t.elevation(1),
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {IconLeft && <IconLeft size={sz.icon} color={v.fg} strokeWidth={2.2} />}
          {!!title && (
            <Text variant={sz.text} style={{ color: v.fg }} numberOfLines={1}>
              {title}
            </Text>
          )}
          {IconRight && <View><IconRight size={sz.icon} color={v.fg} strokeWidth={2.2} /></View>}
        </>
      )}
    </PressableScale>
  );
}
