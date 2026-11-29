import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Button } from '../components/ui';
import { Sprout, Satellite, HandCoins, ArrowRight } from '../components/ui/icons';
import { BrandLockup, Landscape } from '../components/brand';
import GrowingGrove from '../components/brand/GrowingGrove';
import { SatelliteScan, TradeFlow } from '../components/brand/OnboardingScenes';
import { useTheme } from '../theme';
import { k, tr } from '../services/i18n';
import LanguageSwitch from '../components/greentrade/LanguageSwitch';
import { feedback } from '../services/feedback';

export const ONBOARDING_STORAGE_KEY = 'greentrade_onboarding_v';

const SLIDES = [
  {
    key: 'grow',
    icon: Sprout,
    art: 'grow', // animated bamboo-growing scene
    eyebrow: k('For farmers'),
    title: k('Grow bamboo.\nEarn from every tonne.'),
    body: k('Register your land, and the carbon your bamboo captures becomes credits you can sell.'),
  },
  {
    key: 'verify',
    icon: Satellite,
    art: 'scan', // satellite sweeps the bamboo field
    eyebrow: k('Verified impact'),
    title: k('Checked from space,\ntrusted on the ground.'),
    body: k('Satellite health checks and transparent scores make every credit easy to trust.'),
  },
  {
    key: 'trade',
    icon: HandCoins,
    art: 'trade', // coins to the farmer, credits to the business
    eyebrow: k('For businesses'),
    title: k('Offset with purpose.\nPay farmers directly.'),
    body: k('80% of every sale goes straight to the farmer who grew it.'),
  },
];

function Slide({ slide, index, scrollX, width, active }) {
  const t = useTheme();
  const c = t.colors;
  const IconCmp = slide.icon;
  const range = [(index - 1) * width, index * width, (index + 1) * width];
  const artHeight = Math.min(300, width * 0.78);

  const artStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(scrollX.value, range, [width * 0.25, 0, -width * 0.25], Extrapolation.CLAMP) },
      { scale: interpolate(scrollX.value, range, [0.9, 1, 0.9], Extrapolation.CLAMP) },
    ],
  }));
  // The icon chip pops in each time its slide becomes the active one.
  const pop = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    if (t.reducedMotion) { pop.value = 1; return; }
    if (active) {
      pop.value = 0;
      pop.value = withSpring(1, { damping: 9, stiffness: 160 });
    } else {
      pop.value = withTiming(0, { duration: t.motion.fast });
    }
  }, [active, t.reducedMotion]);
  const chipStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(pop.value, [0, 1], [0.4, 1]) },
      { rotate: `${interpolate(pop.value, [0, 1], [-25, 0])}deg` },
    ],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollX.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollX.value, range, [16, 0, 16], Extrapolation.CLAMP) }],
  }));

  return (
    <View style={{ width, paddingHorizontal: t.space.xxl, direction: t.isRTL ? 'rtl' : 'ltr' }}>
      <Animated.View style={artStyle}>
        {slide.art === 'grow' ? <GrowingGrove height={artHeight} play={active} />
          : slide.art === 'scan' ? <SatelliteScan height={artHeight} play={active} />
            : slide.art === 'trade' ? <TradeFlow height={artHeight} play={active} />
              : <Landscape height={artHeight} variant={slide.art} />}
        <Animated.View
          style={[chipStyle, {
            position: 'absolute', bottom: -28, left: t.space.xxl,
            width: 64, height: 64, borderRadius: 22, backgroundColor: c.surface,
            alignItems: 'center', justifyContent: 'center',
          }, t.elevation(2)]}
        >
          <IconCmp size={30} color={c.primary} strokeWidth={2} />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[{ marginTop: t.space['4xl'] + t.space.sm }, textStyle]}>
        <Text variant="overline" color="primary">{tr(slide.eyebrow)}</Text>
        <Text variant="h1" style={{ marginTop: t.space.sm }} accessibilityRole="header">{tr(slide.title)}</Text>
        <Text variant="body" color="textSecondary" style={{ marginTop: t.space.md, maxWidth: 420 }}>{tr(slide.body)}</Text>
      </Animated.View>
    </View>
  );
}

function Dot({ index, scrollX, width }) {
  const t = useTheme();
  const style = useAnimatedStyle(() => {
    const p = interpolate(scrollX.value / width, [index - 1, index, index + 1], [0, 1, 0], Extrapolation.CLAMP);
    return { width: 8 + p * 20, opacity: 0.35 + p * 0.65 };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: t.colors.primary }, style]} />;
}

export default function OnboardingScreen({ onComplete }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrollX = useSharedValue(0);
  const listRef = useRef(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  const onScroll = useAnimatedScrollHandler(e => { scrollX.value = e.contentOffset.x; });

  const goTo = i => {
    listRef.current?.scrollTo({ x: i * width, animated: !t.reducedMotion });
    setIndex(i);
  };

  // Android back steps backwards through the slides
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index > 0) { goTo(index - 1); return true; }
      return false;
    });
    return () => sub.remove();
  }, [index, width]);

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: t.space.xl }}>
        <BrandLockup size="sm" align="left" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
        <LanguageSwitch />
        {!last && (
          <Pressable
            onPress={() => { feedback.tap(); onComplete('Login'); }}
            accessibilityRole="button"
            accessibilityLabel={tr('Skip introduction')}
            hitSlop={12}
            style={{ minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }}
          >
            <Text variant="label" color="textSecondary">{tr('Skip')}</Text>
          </Pressable>
        )}
        </View>
      </View>

      <Animated.ScrollView
        ref={listRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={e => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== index) { feedback.select(); setIndex(i); }
        }}
        // The pager stays left-to-right so swipe maths match the offsets; each slide sets its own direction.
        style={{ flex: 1, direction: 'ltr' }}
        contentContainerStyle={{ paddingTop: t.space.xl }}
      >
        {SLIDES.map((s, i) => <Slide key={s.key} slide={s} index={i} scrollX={scrollX} width={width} active={index === i} />)}
      </Animated.ScrollView>

      <View style={{ paddingHorizontal: t.space.xxl, paddingBottom: Math.max(insets.bottom, t.space.lg) + t.space.sm, gap: t.space.xl }}>
        <View
          accessible
          accessibilityLabel={tr('Page {{n}} of {{total}}', { n: index + 1, total: SLIDES.length })}
          style={{ flexDirection: 'row', gap: t.space.sm, justifyContent: 'center', direction: 'ltr' }}
        >
          {SLIDES.map((s, i) => <Dot key={s.key} index={i} scrollX={scrollX} width={width} />)}
        </View>
        {last ? (
          <View style={{ gap: t.space.sm }}>
            <Button title={tr('Create an account')} iconRight={ArrowRight} onPress={() => onComplete('Signup')} />
            <Button title={tr('I already have an account')} variant="ghost" size="md" onPress={() => onComplete('Login')} />
          </View>
        ) : (
          <Button title={tr('Next')} iconRight={ArrowRight} onPress={() => goTo(index + 1)} />
        )}
      </View>
    </View>
  );
}
