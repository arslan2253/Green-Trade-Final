import React from 'react';
import { Text as RNText } from 'react-native';
import { useTheme } from '../../theme';

/**
 * Themed text.
 *   <Text variant="h2">Title</Text>
 *   <Text variant="small" color="textSecondary">Caption</Text>
 * `color` is a palette key (preferred) — raw colours are not allowed outside the theme.
 */
export default function Text({
  variant = 'body',
  color = 'text',
  align,
  style,
  children,
  maxFontSizeMultiplier = 1.35,
  ...props
}) {
  const t = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[t.type[variant], { color: t.colors[color] ?? t.colors.text }, align && { textAlign: align }, style]}
      {...props}
    >
      {children}
    </RNText>
  );
}
