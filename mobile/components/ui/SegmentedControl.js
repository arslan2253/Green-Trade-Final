import React, { useEffect, useState } from 'react';
import { I18nManager, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Text from './Text';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';

/** iOS-style segmented control with a sliding thumb. options: {key,label,icon?}[] */
export default function SegmentedControl({ options, value, onChange, style }) {
  const t = useTheme();
  const c = t.colors;
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex(o => o.key === value));
  const segW = width ? (width - 8) / options.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    const to = index * segW;
    x.value = t.reducedMotion ? withTiming(to, { duration: 0 }) : withSpring(to, t.motion.spring);
  }, [index, segW, t.reducedMotion]);

  const dir = I18nManager.isRTL ? -1 : 1; // segments run from the right in RTL
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * dir }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[{ flexDirection: 'row', backgroundColor: c.surfaceSunken, borderRadius: t.radius.md, padding: 4, height: 48 }, style]}
    >
      {segW > 0 && (
        <Animated.View
          style={[{ position: 'absolute', top: 4, left: 4, bottom: 4, width: segW, borderRadius: t.radius.sm + 2, backgroundColor: c.surface }, t.elevation(1), thumb]}
        />
      )}
      {options.map(o => {
        const active = o.key === value;
        const IconCmp = o.icon;
        return (
          <Pressable
            key={o.key}
            onPress={() => { if (!active) { feedback.select(); onChange(o.key); } }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}
          >
            {IconCmp && <IconCmp size={16} color={active ? c.text : c.textSecondary} />}
            <Text variant="label" color={active ? 'text' : 'textSecondary'} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
