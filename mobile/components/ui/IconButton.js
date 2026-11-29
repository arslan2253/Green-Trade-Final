import React from 'react';
import { View } from 'react-native';
import PressableScale from './PressableScale';
import Text from './Text';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/**
 * Round 44pt icon button with optional count badge.
 * variants: ghost | soft | filled | surface
 */
export default function IconButton({
  icon: IconCmp,
  onPress,
  variant = 'ghost',
  size = 44,
  iconSize = 22,
  color,
  badge = 0,
  disabled,
  accessibilityLabel,
  style,
}) {
  const t = useTheme();
  const c = t.colors;
  const bg = { ghost: 'transparent', soft: c.primarySoft, filled: c.primary, surface: c.surface }[variant];
  const fg = color ? c[color] ?? color : { ghost: c.text, soft: c.onPrimarySoft, filled: c.onPrimary, surface: c.text }[variant];

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={badge > 0 ? tr('{{label}}, {{n}} new', { label: accessibilityLabel, n: badge }) : accessibilityLabel}
      scaleTo={0.9}
      style={[{
        width: size, height: size, borderRadius: size / 2,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: bg,
        borderWidth: variant === 'surface' ? 1 : 0,
        borderColor: c.border,
        opacity: disabled ? 0.45 : 1,
      }, style]}
    >
      <IconCmp size={iconSize} color={fg} strokeWidth={2} />
      {badge > 0 && (
        <View
          accessible={false}
          style={{
            position: 'absolute', top: 4, right: 4,
            minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
            backgroundColor: c.error, alignItems: 'center', justifyContent: 'center',
            borderWidth: 2, borderColor: c.background,
          }}
        >
          <Text variant="caption" style={{ color: c.surface, fontSize: 10, lineHeight: 12 }} maxFontSizeMultiplier={1}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}
