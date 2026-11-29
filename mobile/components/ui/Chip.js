import React from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Check } from './icons';
import PressableScale from './PressableScale';
import Text from './Text';
import { useTheme } from '../../theme';

/** Selectable filter chip — 40pt tall, 44pt hit area, check mark when selected. */
export function Chip({ label, selected = false, onPress, icon: IconCmp, count, accessibilityLabel }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel || label}
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      style={{
        height: 40,
        paddingHorizontal: 14,
        borderRadius: t.radius.pill,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? c.primary : c.surface,
        borderWidth: 1,
        borderColor: selected ? c.primary : c.border,
      }}
    >
      {selected ? (
        <Animated.View entering={t.reducedMotion ? undefined : ZoomIn.duration(t.motion.fast)}>
          <Check size={15} color={c.onPrimary} strokeWidth={2.8} />
        </Animated.View>
      ) : IconCmp ? <IconCmp size={15} color={c.textSecondary} /> : null}
      <Text variant="label" style={{ color: selected ? c.onPrimary : c.text }}>{label}</Text>
      {count != null && (
        <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.onPrimary : c.surfaceSunken }}>
          <Text variant="caption" style={{ color: selected ? c.primary : c.textSecondary, fontSize: 11 }}>{count}</Text>
        </View>
      )}
    </PressableScale>
  );
}

/** Horizontal, scrollable row of single-select chips. options: string[] | {key,label,count}[] */
export function ChipGroup({ options, value, onChange, scroll = true, style, labelFor, inset = 0 }) {
  const t = useTheme();
  const items = options.map(o => (typeof o === 'string' ? { key: o, label: labelFor ? labelFor(o) : o } : o));
  const content = items.map(o => (
    <Chip key={o.key} label={o.label} count={o.count} selected={value === o.key} onPress={() => onChange(o.key)} />
  ));
  if (!scroll) return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm }, style]}>{content}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: t.space.sm, paddingVertical: 2, paddingHorizontal: inset }}
      style={style}
    >
      {content}
    </ScrollView>
  );
}

export default Chip;
