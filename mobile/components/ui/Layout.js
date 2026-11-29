import React from 'react';
import { View, Pressable } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { ChevronRight } from './icons';
import Text from './Text';
import PressableScale from './PressableScale';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/**
 * Staggered entrance for list items: fade + 12pt rise, 45ms apart, capped so
 * long lists don't wait. Disabled automatically for reduced motion.
 */
export function Appear({ index = 0, children, style, layout = true }) {
  const t = useTheme();
  if (t.reducedMotion) return <View style={style}>{children}</View>;
  return (
    <Animated.View
      entering={FadeInDown.duration(t.motion.slow).delay(Math.min(index, 8) * t.motion.stagger)}
      layout={layout ? LinearTransition.duration(t.motion.base) : undefined}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/** Section title with optional trailing action ("See all"). */
export function SectionHeader({ title, actionLabel, onAction, style, subtitle }) {
  const t = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: t.space.xxl, marginBottom: t.space.md }, style]}>
      <View style={{ flex: 1 }}>
        <Text variant="h3" accessibilityRole="header">{title}</Text>
        {!!subtitle && <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {!!actionLabel && (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button" style={{ minHeight: 32, justifyContent: 'center' }}>
          <Text variant="label" color="primary">{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Divider({ inset = 0, style }) {
  const t = useTheme();
  return <View style={[{ height: 1, backgroundColor: t.colors.border, marginLeft: inset }, style]} />;
}

/** Key / value row for detail cards. */
export function InfoRow({ label, value, last = false, strong = false }) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value ?? tr('not provided')}`}
      style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space.lg, paddingVertical: t.space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.colors.border }}
    >
      <Text variant="small" color="textSecondary">{label}</Text>
      <Text variant={strong ? 'bodyStrong' : 'small'} style={{ flex: 1, textAlign: 'right' }} numberOfLines={3}>{value ?? '—'}</Text>
    </View>
  );
}

/**
 * Tappable list row: leading (icon or node), title, subtitle, trailing text/node, chevron.
 */
export function ListItem({ icon: IconCmp, leading, title, subtitle, trailing, onPress, chevron = !!onPress, tone = 'primary', accessibilityLabel, destructive = false }) {
  const t = useTheme();
  const c = t.colors;
  const iconBg = destructive ? c.errorSoft : { primary: c.primarySoft, accent: c.accentSoft, info: c.infoSoft, warning: c.warningSoft }[tone];
  const iconFg = destructive ? c.onErrorSoft : { primary: c.onPrimarySoft, accent: c.onAccentSoft, info: c.onInfoSoft, warning: c.onWarningSoft }[tone];

  const content = (
    <>
      {leading ?? (IconCmp && (
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: iconBg, alignItems: 'center', justifyContent: 'center' }}>
          <IconCmp size={20} color={iconFg} />
        </View>
      ))}
      <View style={{ flex: 1 }}>
        <Text variant="title" color={destructive ? 'error' : 'text'} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text variant="small" color="textSecondary" numberOfLines={2} style={{ marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {typeof trailing === 'string' ? <Text variant="small" color="textSecondary">{trailing}</Text> : trailing}
      {chevron && <ChevronRight size={20} color={c.textTertiary} />}
    </>
  );
  const rowStyle = { flexDirection: 'row', alignItems: 'center', gap: t.space.md, minHeight: 60, paddingVertical: t.space.sm };

  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} ripple accessibilityLabel={accessibilityLabel || title} style={rowStyle}>
      {content}
    </PressableScale>
  );
}

/** Big-number stat tile. tone colours the value. */
export function StatTile({ label, value, icon: IconCmp, tone = 'primary', hint, style, onPress }) {
  const t = useTheme();
  const c = t.colors;
  const fg = { primary: c.primary, accent: c.onAccentSoft, success: c.success, warning: c.warning, error: c.error, info: c.info, neutral: c.text }[tone];
  const bg = { primary: c.primarySoft, accent: c.accentSoft, success: c.successSoft, warning: c.warningSoft, error: c.errorSoft, info: c.infoSoft, neutral: c.surfaceAlt }[tone];
  const body = (
    <>
      {IconCmp && (
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', marginBottom: t.space.md }}>
          <IconCmp size={17} color={fg} strokeWidth={2.2} />
        </View>
      )}
      <Text variant="number" style={{ color: fg }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text>
      <Text variant="caption" color="textSecondary" style={{ marginTop: 2 }} numberOfLines={2}>{label}</Text>
      {!!hint && <Text variant="caption" color="textTertiary" style={{ marginTop: 2 }}>{hint}</Text>}
    </>
  );
  const s = [{ flex: 1, minWidth: 96, backgroundColor: c.surface, borderRadius: t.radius.lg, borderWidth: 1, borderColor: c.border, padding: t.space.lg }, style];
  return onPress
    ? <PressableScale onPress={onPress} scaleTo={0.97} style={s} accessibilityLabel={`${label}: ${value}`}>{body}</PressableScale>
    : <View style={s} accessible accessibilityLabel={`${label}: ${value}`}>{body}</View>;
}

export function StatRow({ children, style }) {
  const t = useTheme();
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md, marginBottom: t.space.lg }, style]}>{children}</View>;
}
