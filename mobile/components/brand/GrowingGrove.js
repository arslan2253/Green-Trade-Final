import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { Landscape } from './index';
import { useTheme } from '../../theme';

import { tr } from '../../services/i18n';
// x and height are fractions of the scene; dir is the sway direction.
const STALKS = [
  { x: 0.1, h: 0.62, delay: 0, dir: 1 },
  { x: 0.22, h: 0.8, delay: 140, dir: -1 },
  { x: 0.34, h: 0.55, delay: 300, dir: 1 },
  { x: 0.72, h: 0.7, delay: 220, dir: -1 },
  { x: 0.86, h: 0.88, delay: 380, dir: 1 },
];
const W = 64; // width of one stalk's drawing box

function StalkArt({ height, layer }) {
  const t = useTheme();
  const a = t.colors.art;
  const cx = W / 2;
  if (layer === 'stem') {
    const nodes = [];
    for (let y = height - 24; y > 14; y -= 24) nodes.push(y);
    return (
      <Svg width={W} height={height}>
        <Line x1={cx} y1={height} x2={cx} y2={4} stroke={a.bambooStem} strokeWidth={6} strokeLinecap="round" />
        {nodes.map(y => <Line key={y} x1={cx - 4} y1={y} x2={cx + 4} y2={y} stroke={a.node} strokeWidth={2} />)}
      </Svg>
    );
  }
  const ys = [0.12, 0.34, 0.56].map(f => Math.round(f * height) + 14);
  return (
    <Svg width={W} height={height}>
      {ys.map((y, j) => (
        <React.Fragment key={y}>
          <Path d={`M${cx} ${y}Q${cx - 26} ${y - 18} ${cx - 26} ${y - 26}Q${cx - 2} ${y - 22} ${cx} ${y}Z`} fill={j % 2 ? a.leafA : a.leafB} />
          <Path d={`M${cx} ${y + 8}Q${cx + 24} ${y - 10} ${cx + 28} ${y - 18}Q${cx + 3} ${y - 12} ${cx} ${y + 8}Z`} fill={j % 2 ? a.leafB : a.leafA} />
        </React.Fragment>
      ))}
    </Svg>
  );
}

function Stalk({ cfg, width, height, play }) {
  const t = useTheme();
  const still = t.reducedMotion;
  const grow = useSharedValue(still ? 1 : 0);
  const leaves = useSharedValue(still ? 1 : 0);
  const sway = useSharedValue(0);
  const h = Math.round(cfg.h * height);

  useEffect(() => {
    if (still) { grow.value = 1; leaves.value = 1; return undefined; }
    if (!play) return undefined;
    // Restart from the soil every time the slide comes into view.
    grow.value = 0;
    leaves.value = 0;
    sway.value = 0;
    grow.value = withDelay(cfg.delay, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    leaves.value = withDelay(cfg.delay + 800, withSpring(1, { damping: 11, stiffness: 140 }));
    sway.value = withDelay(cfg.delay + 1200, withRepeat(withSequence(
      withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
      withTiming(-1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
    ), -1, true));
    return () => { cancelAnimation(grow); cancelAnimation(leaves); cancelAnimation(sway); };
  }, [play, still]);

  const swayStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * 1.6 * cfg.dir}deg` }] }));
  const stemStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  const leafStyle = useAnimatedStyle(() => ({
    opacity: leaves.value > 0.01 ? 1 : 0,
    transform: [{ translateY: (1 - grow.value) * h }, { scale: 0.3 + 0.7 * leaves.value }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', left: cfg.x * width - W / 2, bottom: height * 0.03, width: W, height: h, transformOrigin: 'bottom' }, swayStyle]}>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, transformOrigin: 'bottom' }, stemStyle]}>
        <StalkArt height={h} layer="stem" />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0 }, leafStyle]}>
        <StalkArt height={h} layer="leaves" />
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Animated onboarding scene: bamboo grows out of bare hills, leaves unfurl,
 * then the grove sways gently. Replays whenever `play` turns true.
 * Theme-aware and static under reduced motion.
 */
export default function GrowingGrove({ height = 260, play = true }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  return (
    <View
      accessible
      accessibilityLabel={tr('Illustration: bamboo growing on green hills')}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: t.radius.xl, overflow: 'hidden' }}
    >
      <Landscape height={height} variant={3} rounded={false} />
      {width > 0 && STALKS.map((s, i) => <Stalk key={i} cfg={s} width={width} height={height} play={play} />)}
    </View>
  );
}
