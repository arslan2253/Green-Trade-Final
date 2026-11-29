import React, { useEffect, useState } from 'react';
import { I18nManager, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Text from './Text';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';
import { tr } from '../../services/i18n';

function TabItem({ route, focused, options, onPress, onLongPress }) {
  const t = useTheme();
  const c = t.colors;
  const scale = useSharedValue(focused ? 1 : 0.92);
  const fill = useSharedValue(focused ? 1 : 0); // 0 = outline, 1 = filled
  useEffect(() => {
    scale.value = t.reducedMotion ? withTiming(focused ? 1 : 0.92, { duration: 0 }) : withSpring(focused ? 1.06 : 0.94, t.motion.springBouncy);
    fill.value = t.reducedMotion ? withTiming(focused ? 1 : 0, { duration: 0 }) : withTiming(focused ? 1 : 0, { duration: t.motion.base });
  }, [focused]);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  // The filled icon grows out of the outline one as the tab is selected.
  const filledStyle = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ scale: 0.6 + fill.value * 0.4 }] }));
  const outlineStyle = useAnimatedStyle(() => ({ opacity: 1 - fill.value }));
  const IconCmp = options.tabBarIconComponent;
  const label = options.tabBarLabel ?? options.title ?? route.name;
  const badge = options.tabBarBadge;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={badge ? tr('{{label}}, {{n}} new', { label, n: badge }) : label}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%', gap: 3 }}
    >
      <Animated.View style={iconStyle}>
        {IconCmp && (
          <View style={{ width: 23, height: 23 }}>
            <Animated.View style={[{ position: 'absolute' }, outlineStyle]}>
              <IconCmp size={23} color={c.textSecondary} strokeWidth={2} />
            </Animated.View>
            <Animated.View style={[{ position: 'absolute' }, filledStyle]}>
              <IconCmp size={23} color={c.primary} fill={c.primary} fillOpacity={0.28} strokeWidth={2.3} />
            </Animated.View>
          </View>
        )}
        {!!badge && (
          <View style={{ position: 'absolute', top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: c.error, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.surface }}>
            <Text variant="caption" style={{ color: c.surface, fontSize: 10, lineHeight: 12 }} maxFontSizeMultiplier={1}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </Animated.View>
      <Text variant="caption" color={focused ? 'primary' : 'textSecondary'} numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontSize: 11.5 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Floating, blurred bottom tab bar with a spring-animated active pill.
 * Use as `tabBar={props => <TabBar {...props} />}` on a bottom-tab navigator,
 * and give each screen `options={{ tabBarIconComponent: Leaf, title: 'Plots' }}`.
 */
export default function TabBar({ state, descriptors, navigation }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const itemW = width / count;
  const x = useSharedValue(0);

  useEffect(() => {
    const to = state.index * itemW;
    x.value = t.reducedMotion || !itemW ? withTiming(to, { duration: 0 }) : withSpring(to, t.motion.spring);
  }, [state.index, itemW, t.reducedMotion]);

  // In right-to-left the tabs run from the right, so the pill travels the other way.
  const dir = I18nManager.isRTL ? -1 : 1;
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * dir }] }));
  const bottom = Math.max(insets.bottom, 12);

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: bottom, paddingHorizontal: t.space.lg, alignItems: 'center' }}>
      <View
        accessibilityRole="tablist"
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
        style={[{
          width: '100%', maxWidth: 560, height: t.layout.tabBarHeight, borderRadius: t.radius.xxl,
          flexDirection: 'row', overflow: 'hidden',
          borderWidth: 1, borderColor: c.border,
          backgroundColor: Platform.OS === 'ios' ? 'transparent' : c.surface,
        }, t.elevation(2)]}
      >
        {Platform.OS === 'ios' && (
          <BlurView intensity={60} tint={t.isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={StyleSheet.absoluteFill} />
        )}
        {itemW > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', top: 6, bottom: 6, left: 6, width: itemW - 12, borderRadius: t.radius.xl, backgroundColor: c.primarySoft }, pill]}
          />
        )}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              feedback.select();
              navigation.navigate(route.name, route.params);
            }
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
          return <TabItem key={route.key} route={route} focused={focused} options={options} onPress={onPress} onLongPress={onLongPress} />;
        })}
      </View>
    </View>
  );
}
