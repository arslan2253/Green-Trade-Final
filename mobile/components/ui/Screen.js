import React, { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, View } from 'react-native';
import Animated, {
  Extrapolation, interpolate, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue,
  withRepeat, withTiming, cancelAnimation, Easing,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft } from './icons';
import Text from './Text';
import IconButton from './IconButton';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/** Bottom space to leave for the floating tab bar. */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  return t.layout.tabBarHeight + Math.max(insets.bottom, 12) + t.space.lg;
}

/** Top app bar. The compact title fades in once the large title scrolls away. */
export function AppBar({ title, back, onBack, actions, scrollY, alwaysShowTitle = false, transparent = false }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const titleStyle = useAnimatedStyle(() => {
    if (alwaysShowTitle || !scrollY) return { opacity: 1 };
    return {
      opacity: interpolate(scrollY.value, [24, 64], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(scrollY.value, [24, 64], [6, 0], Extrapolation.CLAMP) }],
    };
  });
  const hairline = useAnimatedStyle(() => ({
    opacity: scrollY ? interpolate(scrollY.value, [0, 24], [0, 1], Extrapolation.CLAMP) : 0,
  }));

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: transparent ? 'transparent' : c.background, zIndex: 5 }}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.space.sm, gap: t.space.xs }}>
        <View style={{ minWidth: 44 }}>
          {back && (
            <IconButton
              icon={ChevronLeft}
              iconSize={26}
              accessibilityLabel={tr('Go back')}
              onPress={onBack || (() => navigation.goBack())}
            />
          )}
        </View>
        <Animated.View style={[{ flex: 1, alignItems: 'center' }, titleStyle]}>
          {!!title && <Text variant="title" numberOfLines={1} accessibilityRole="header">{title}</Text>}
        </Animated.View>
        <View style={{ minWidth: 44, flexDirection: 'row', justifyContent: 'flex-end', gap: 2 }}>{actions}</View>
      </View>
      <Animated.View style={[{ height: 1, backgroundColor: c.border }, hairline]} />
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const STEM = 12; // stem length in the 24×24 viewBox

/**
 * Pull indicator (iOS bounce): a sprout that grows as you pull —
 * first the stem, then the left leaf, then the right — and spins while refreshing.
 */
function PullIndicator({ scrollY, refreshing, top }) {
  const t = useTheme();
  const c = t.colors;
  const spin = useSharedValue(0);
  const busy = useSharedValue(refreshing ? 1 : 0);
  useEffect(() => {
    busy.value = refreshing ? 1 : 0;
    if (refreshing && !t.reducedMotion) {
      spin.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
    } else {
      cancelAnimation(spin);
      spin.value = withTiming(0, { duration: t.motion.fast });
    }
  }, [refreshing, t.reducedMotion]);

  // 0..1 growth: driven by the pull, held at 1 while refreshing
  const grow = useDerivedValue(() => (busy.value ? 1 : interpolate(Math.max(0, -scrollY.value), [0, 80], [0, 1], Extrapolation.CLAMP)));

  const stemProps = useAnimatedProps(() => ({
    strokeDashoffset: STEM * (1 - interpolate(grow.value, [0, 0.35], [0, 1], Extrapolation.CLAMP)),
  }));
  // Leaves are drawn from their base outwards by scaling the control points.
  const leftProps = useAnimatedProps(() => {
    const k = interpolate(grow.value, [0.3, 0.7], [0, 1], Extrapolation.CLAMP);
    return { d: `M12 15C${12 - 4 * k} ${15 - 0.5 * k} ${12 - 7 * k} ${15 - 3 * k} ${12 - 7 * k} ${15 - 7 * k}C${12 - 3 * k} ${15 - 7 * k} 12 ${15 - 4 * k} 12 15Z` };
  });
  const rightProps = useAnimatedProps(() => {
    const k = interpolate(grow.value, [0.6, 1], [0, 1], Extrapolation.CLAMP);
    return { d: `M12 11C${12 + 3 * k} ${11 - 0.5 * k} ${12 + 6 * k} ${11 - 2.5 * k} ${12 + 6 * k} ${11 - 6 * k}C${12 + 2.5 * k} ${11 - 6 * k} 12 ${11 - 3.5 * k} 12 11Z` };
  });

  const style = useAnimatedStyle(() => {
    const pull = Math.max(0, -scrollY.value);
    const p = busy.value ? 1 : interpolate(pull, [0, 40], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [
        { translateY: interpolate(grow.value, [0, 1], [-10, 12]) },
        { scale: interpolate(p, [0, 1], [0.6, 1]) },
        { rotate: `${busy.value ? spin.value * 360 : 0}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top, alignSelf: 'center', zIndex: 4 }, style]}>
      <View style={[{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }, t.elevation(2)]}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d="M7 21h10" stroke={c.textTertiary} strokeWidth={2} strokeLinecap="round" />
          <AnimatedPath d="M12 21V9" stroke={c.primary} strokeWidth={2} strokeLinecap="round" strokeDasharray={`${STEM} ${STEM}`} animatedProps={stemProps} />
          <AnimatedPath fill={c.primary} animatedProps={leftProps} />
          <AnimatedPath fill={c.success} animatedProps={rightProps} />
        </Svg>
      </View>
    </Animated.View>
  );
}

/** Large page title block (scrolls with content). */
export function PageHeader({ eyebrow, title, subtitle, right, style }) {
  const t = useTheme();
  return (
    <View style={[{ marginTop: t.space.xs, marginBottom: t.space.xl, flexDirection: 'row', alignItems: 'flex-end', gap: t.space.md }, style]}>
      <View style={{ flex: 1 }}>
        {!!eyebrow && <Text variant="overline" color="primary" style={{ marginBottom: t.space.xs }}>{eyebrow}</Text>}
        <Text variant="h1" accessibilityRole="header">{title}</Text>
        {!!subtitle && <Text variant="body" color="textSecondary" style={{ marginTop: t.space.xs }}>{subtitle}</Text>}
      </View>
      {right}
    </View>
  );
}

/**
 * Standard screen shell: safe areas, app bar, large title, themed scroll view,
 * pull-to-refresh, sticky footer CTA, keyboard avoidance, tablet max-width.
 *
 * scroll={false} renders children in a flex View (bring your own FlatList).
 * tabBar: reserve room for the floating tab bar.
 */
export default function Screen({
  children,
  title,
  eyebrow,
  subtitle,
  headerRight,
  back = false,
  onBack,
  actions,
  appBar = true,
  scroll = true,
  refreshing = false,
  onRefresh,
  footer,
  tabBar = false,
  contentStyle,
  overlay,
}) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const tabSpace = useTabBarSpace();
  const bottomSpace = tabBar ? tabSpace : footer ? t.space.lg : insets.bottom + t.space.xxl;

  const onScroll = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });
  const ios = Platform.OS === 'ios';

  const header = title ? <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} right={headerRight} /> : null;
  const inner = { width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {appBar && <AppBar title={title} back={back} onBack={onBack} actions={actions} scrollY={scroll ? scrollY : undefined} alwaysShowTitle={!scroll} />}
      {onRefresh && scroll && ios && <PullIndicator scrollY={scrollY} refreshing={refreshing} top={insets.top + 56} />}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={ios ? 'padding' : undefined}>
        {scroll ? (
          <Animated.ScrollView
            onScroll={onScroll}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={[{ paddingHorizontal: t.space.xl, paddingTop: t.space.xs, paddingBottom: bottomSpace, flexGrow: 1 }]}
            refreshControl={onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={ios ? 'transparent' : c.primary}
                colors={[c.primary]}
                progressBackgroundColor={c.surface}
              />
            ) : undefined}
          >
            <View style={[inner, contentStyle]}>
              {header}
              {children}
            </View>
          </Animated.ScrollView>
        ) : (
          <View style={[{ flex: 1 }, inner, contentStyle]}>{children}</View>
        )}
        {footer && (
          <View style={{ backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.border, paddingHorizontal: t.space.xl, paddingTop: t.space.md, paddingBottom: tabBar ? tabSpace : Math.max(insets.bottom, t.space.md) + t.space.xs }}>
            <View style={inner}>{footer}</View>
          </View>
        )}
      </KeyboardAvoidingView>
      {overlay}
    </View>
  );
}
