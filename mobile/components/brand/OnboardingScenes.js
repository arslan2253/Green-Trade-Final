import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, cancelAnimation, interpolate, Extrapolation, useAnimatedStyle, useSharedValue,
  withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { Text } from '../ui';
import { BadgeCheck } from '../ui/icons';
import { Landscape } from './index';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/**
 * Animated onboarding scenes for slides 2 and 3 (slide 1 is GrowingGrove).
 * All loops restart when `play` turns true, stop when it turns false, and the
 * scenes are drawn still under reduced motion. Artwork keeps left-to-right
 * geometry in Urdu too (it's a picture, not text), so the box is pinned LTR.
 */

// ── Shared loop driver ──────────────────────────────────────────────────────
function useLoop(play, duration, { still = 0.5, easing = Easing.linear } = {}) {
  const t = useTheme();
  const v = useSharedValue(t.reducedMotion ? still : 0);
  useEffect(() => {
    if (t.reducedMotion) { v.value = still; return undefined; }
    if (!play) { cancelAnimation(v); return undefined; }
    v.value = 0;
    v.value = withRepeat(withTiming(1, { duration, easing }), -1, false);
    return () => cancelAnimation(v);
  }, [play, t.reducedMotion]);
  return v;
}

function useSway(play, amplitude = 1.4) {
  const t = useTheme();
  const v = useSharedValue(0);
  useEffect(() => {
    if (t.reducedMotion || !play) { cancelAnimation(v); v.value = 0; return undefined; }
    v.value = withRepeat(withSequence(
      withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
      withTiming(-1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
    ), -1, true);
    return () => cancelAnimation(v);
  }, [play, t.reducedMotion]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * amplitude}deg` }] }));
}

function SceneBox({ height, children, label }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  return (
    <View
      accessible
      accessibilityLabel={label}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: t.radius.xl, overflow: 'hidden', direction: 'ltr' }}
    >
      <Landscape height={height} variant={3} rounded={false} />
      {width > 0 && children(width)}
    </View>
  );
}

// ── Small drawings ──────────────────────────────────────────────────────────
/** A clump of bamboo stalks, drawn from the bottom of its box. */
function Clump({ width, height }) {
  const a = useTheme().colors.art;
  const stalks = [
    { x: 0.14, h: 0.62 }, { x: 0.3, h: 0.86 }, { x: 0.47, h: 1 }, { x: 0.64, h: 0.78 }, { x: 0.82, h: 0.58 },
  ];
  return (
    <Svg width={width} height={height}>
      {stalks.map((s, i) => {
        const x = s.x * width;
        const top = height - s.h * (height - 6);
        const nodes = [];
        for (let y = height - 18; y > top + 10; y -= 18) nodes.push(y);
        return (
          <G key={i}>
            <Line x1={x} y1={height} x2={x} y2={top} stroke={a.bambooStem} strokeWidth={4.5} strokeLinecap="round" />
            {nodes.map(y => <Line key={y} x1={x - 3.5} y1={y} x2={x + 3.5} y2={y} stroke={a.node} strokeWidth={1.6} />)}
            <Path d={`M${x} ${top + 10}q-15 -10 -22 -5q11 6 22 5z`} fill={i % 2 ? a.leafA : a.leafB} />
            <Path d={`M${x} ${top + 22}q15 -10 22 -5q-11 6 -22 5z`} fill={i % 2 ? a.leafB : a.leafA} />
            <Path d={`M${x} ${top + 3}q-5 -10 -2 -15q5 7 2 15z`} fill={a.leafB} />
          </G>
        );
      })}
    </Svg>
  );
}

function SatelliteArt() {
  const c = useTheme().colors;
  return (
    <Svg width={76} height={40} viewBox="0 0 76 40">
      <Rect x={2} y={14} width={22} height={12} rx={2} fill={c.info} />
      <Rect x={52} y={14} width={22} height={12} rx={2} fill={c.info} />
      {[9, 16, 59, 66].map(x => <Line key={x} x1={x} y1={14} x2={x} y2={26} stroke={c.surface} strokeWidth={1} opacity={0.7} />)}
      <Line x1={24} y1={20} x2={30} y2={20} stroke={c.borderStrong} strokeWidth={2} />
      <Line x1={46} y1={20} x2={52} y2={20} stroke={c.borderStrong} strokeWidth={2} />
      <Rect x={30} y={10} width={16} height={20} rx={4} fill={c.surface} stroke={c.borderStrong} strokeWidth={1.5} />
      <Circle cx={38} cy={34} r={4} fill={c.accent} />
      <Line x1={38} y1={30} x2={38} y2={33} stroke={c.borderStrong} strokeWidth={1.5} />
      <Line x1={38} y1={10} x2={38} y2={4} stroke={c.borderStrong} strokeWidth={1.5} />
      <Circle cx={38} cy={3} r={2} fill={c.accent} />
    </Svg>
  );
}

function Cloud({ width }) {
  const c = useTheme().colors;
  const h = width * 0.42;
  return (
    <Svg width={width} height={h} viewBox="0 0 100 42">
      <Path d="M14 40h70a14 14 0 0 0 0-28a20 20 0 0 0-38-6a14 14 0 0 0-24 10a11 11 0 0 0-8 24z" fill={c.surface} opacity={0.85} />
    </Svg>
  );
}

function Building({ width, height }) {
  const t = useTheme();
  const c = t.colors;
  const a = c.art;
  const cols = 3;
  const rows = 4;
  const pad = width * 0.14;
  const winW = (width - pad * 2) / (cols * 1.6);
  const winH = (height * 0.62) / (rows * 1.7);
  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={height * 0.12} width={width} height={height * 0.88} rx={4} fill={a.turbine} stroke={c.borderStrong} strokeWidth={1.5} />
      <Rect x={width * 0.1} y={0} width={width * 0.8} height={height * 0.14} rx={3} fill={c.borderStrong} />
      {Array.from({ length: rows * cols }).map((_, i) => {
        const r = Math.floor(i / cols);
        const col = i % cols;
        return (
          <Rect
            key={i}
            x={pad + col * winW * 1.6}
            y={height * 0.2 + r * winH * 1.7}
            width={winW}
            height={winH}
            rx={1.5}
            fill={c.info}
            opacity={(i * 7) % 3 === 0 ? 0.9 : 0.45}
          />
        );
      })}
      <Rect x={width / 2 - width * 0.11} y={height * 0.8} width={width * 0.22} height={height * 0.2} rx={2} fill={a.bambooStem} />
    </Svg>
  );
}

/** Wind turbine whose blades spin around the hub. */
function Turbine({ x, height, bottom, spin, scale = 1 }) {
  const c = useTheme().colors;
  const a = c.art;
  const blade = height * 0.36 * scale;
  const towerH = height * scale;
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - blade, bottom, width: blade * 2, height: towerH + blade }}>
      <Svg width={blade * 2} height={towerH + blade} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={`M${blade - 2} ${blade} L${blade - 4} ${towerH + blade} L${blade + 4} ${towerH + blade} L${blade + 2} ${blade} Z`} fill={a.turbine} stroke={c.borderStrong} strokeWidth={1} />
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: blade * 2, height: blade * 2 }, style]}>
        <Svg width={blade * 2} height={blade * 2}>
          {[0, 120, 240].map(r => (
            <Path
              key={r}
              transform={`rotate(${r} ${blade} ${blade})`}
              d={`M${blade} ${blade} L${blade - 3} ${blade - blade * 0.2} L${blade} 2 L${blade + 3} ${blade - blade * 0.2} Z`}
              fill={a.turbine}
              stroke={c.borderStrong}
              strokeWidth={1}
            />
          ))}
          <Circle cx={blade} cy={blade} r={3.5} fill={c.borderStrong} />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Coin({ size = 26 }) {
  const c = useTheme().colors;
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      <Circle cx={13} cy={13} r={12} fill={c.accent} />
      <Circle cx={13} cy={13} r={8.5} fill="none" stroke={c.accentSoft} strokeWidth={1.5} opacity={0.8} />
      <Path d="M15.5 9.5c-.6-.8-1.6-1.2-2.6-1.2c-1.5 0-2.6.8-2.6 2c0 2.8 5.4 1.5 5.4 4.4c0 1.2-1.2 2.1-2.8 2.1c-1.1 0-2.2-.5-2.8-1.3M13 7v1.4M13 17.6V19" stroke={c.onAccentSoft} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function Leaf({ size = 18 }) {
  const a = useTheme().colors.art;
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M3 17C3 9 8 3 17 3C17 12 11 17 3 17Z" fill={a.leafB} />
      <Path d="M3 17L12 8" stroke={a.bambooStem} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

// ── Slide 2: satellite scan ─────────────────────────────────────────────────
function SatelliteLayer({ w, h, play }) {
  const t = useTheme();
  const c = t.colors;
  const p = useLoop(play, 5600, { still: 0.5 });
  const clouds = useLoop(play, 22000, { still: 0.3 });
  const sway = useSway(play);

  const satY = h * 0.1;
  const fieldTop = h * 0.58;
  const beamH = fieldTop - (satY + 34);
  const beamW = w * 0.46;
  const clumpW = w * 0.44;
  const clumpH = h * 0.42;

  const satStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(p.value, [0, 1], [-0.25 * w, 1.05 * w]) },
      { translateY: Math.sin(p.value * Math.PI) * -6 },
      { rotate: `${interpolate(p.value, [0, 1], [-8, 8])}deg` },
    ],
  }));
  const beamStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.28, 0.38, 0.62, 0.7], [0, 1, 1, 0], Extrapolation.CLAMP) }));
  // A bright band that sweeps across the bamboo while the beam is on it.
  const scanStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.34, 0.4, 0.6, 0.66], [0, 0.9, 0.9, 0], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(p.value, [0.34, 0.66], [0, clumpW - 6], Extrapolation.CLAMP) }],
  }));
  const badgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.66, 0.72, 0.92, 0.98], [0, 1, 1, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(p.value, [0.66, 0.74], [10, 0], Extrapolation.CLAMP) },
      { scale: interpolate(p.value, [0.66, 0.72, 0.76], [0.6, 1.08, 1], Extrapolation.CLAMP) },
    ],
  }));
  const cloudA = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(clouds.value, [0, 1], [-0.3 * w, 1.1 * w]) }] }));
  const cloudB = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate((clouds.value + 0.55) % 1, [0, 1], [-0.3 * w, 1.1 * w]) }] }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: h * 0.2, left: 0 }, cloudA]}><Cloud width={w * 0.22} /></Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: h * 0.06, left: 0 }, cloudB]}><Cloud width={w * 0.16} /></Animated.View>

      {/* Bamboo field */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (w - clumpW) / 2, bottom: h * 0.03, width: clumpW, height: clumpH, transformOrigin: 'bottom' }, sway]}>
        <Clump width={clumpW} height={clumpH} />
        <Animated.View style={[{ position: 'absolute', top: clumpH * 0.15, bottom: 0, left: 0, width: 6, borderRadius: 3, backgroundColor: c.accent }, scanStyle]} />
      </Animated.View>

      {/* Satellite with its beam */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: satY, width: 76 }, satStyle]}>
        <Animated.View style={[{ position: 'absolute', top: 34, left: 38 - beamW / 2, width: beamW, height: beamH }, beamStyle]}>
          <Svg width={beamW} height={beamH}>
            <Path d={`M${beamW / 2 - 4} 0 L${beamW / 2 + 4} 0 L${beamW} ${beamH} L0 ${beamH} Z`} fill={c.accent} opacity={0.22} />
            <Line x1={beamW / 2 - 4} y1={0} x2={0} y2={beamH} stroke={c.accent} strokeWidth={1.5} opacity={0.6} />
            <Line x1={beamW / 2 + 4} y1={0} x2={beamW} y2={beamH} stroke={c.accent} strokeWidth={1.5} opacity={0.6} />
          </Svg>
        </Animated.View>
        <SatelliteArt />
      </Animated.View>

      {/* Result */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: h * 0.3, left: 0, right: 0, alignItems: 'center' }, badgeStyle]}>
        <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.surface, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 5 }, t.elevation(2)]}>
          <BadgeCheck size={16} color={c.success} />
          <Text variant="label" maxFontSizeMultiplier={1.1} style={{ color: c.text }}>NDVI 0.82 · {tr('Healthy')}</Text>
        </View>
      </Animated.View>
    </>
  );
}

export function SatelliteScan({ height = 260, play = true }) {
  return (
    <SceneBox height={height} label={tr('Illustration: a satellite scanning a bamboo field')}>
      {w => <SatelliteLayer w={w} h={height} play={play} />}
    </SceneBox>
  );
}

// ── Slide 3: money to the farmer, credits to the business ───────────────────
const COINS = [0, 1 / 3, 2 / 3];
const LEAVES = [0, 0.5];

function FlyingCoin({ p, offset, from, to, arc }) {
  const style = useAnimatedStyle(() => {
    const tt = (p.value + offset) % 1;
    const u = Math.min(1, tt / 0.8);
    const x = from.x + (to.x - from.x) * u;
    const y = from.y + (to.y - from.y) * u - arc * 4 * u * (1 - u);
    return {
      opacity: interpolate(tt, [0, 0.06, 0.74, 0.82], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: x - 13 }, { translateY: y - 13 }, { scale: interpolate(u, [0, 0.5, 1], [0.7, 1.1, 0.8]) }, { rotate: `${u * 540}deg` }],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}><Coin /></Animated.View>;
}

function FloatingLeaf({ p, offset, from, to }) {
  const style = useAnimatedStyle(() => {
    const tt = (p.value + offset) % 1;
    return {
      opacity: interpolate(tt, [0, 0.1, 0.75, 0.95], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: from.x + (to.x - from.x) * tt + Math.sin(tt * Math.PI * 3) * 8 - 9 },
        { translateY: from.y + (to.y - from.y) * tt - 9 },
        { rotate: `${Math.sin(tt * Math.PI * 2) * 30}deg` },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}><Leaf /></Animated.View>;
}

function TradeLayer({ w, h, play }) {
  const t = useTheme();
  const c = t.colors;
  const coins = useLoop(play, 3900, { still: 0.45 });
  const leaves = useLoop(play, 5200, { still: 0.4 });
  const spin = useLoop(play, 3200, { still: 0.1 });
  const sway = useSway(play);

  const clumpW = w * 0.34;
  const clumpH = h * 0.46;
  const clumpX = w * 0.06;
  const bW = w * 0.22;
  const bH = h * 0.42;
  const bX = w * 0.66;
  const ground = h * 0.05;

  const from = { x: bX + bW / 2, y: h - ground - bH * 0.15 };
  const to = { x: clumpX + clumpW / 2, y: h - ground - clumpH * 0.45 };
  const leafFrom = { x: clumpX + clumpW * 0.6, y: h - ground - clumpH * 0.9 };
  const leafTo = { x: bX + bW * 0.3, y: h * 0.1 };

  // The "80%" badge gives a small bounce each time a coin lands (coins arrive every third of the loop).
  const badgeStyle = useAnimatedStyle(() => {
    const f = (coins.value * 3) % 1;
    const bump = Math.max(0, 1 - Math.abs(f - 0.8) / 0.1);
    return { transform: [{ scale: 1 + 0.12 * bump }] };
  });

  return (
    <>
      <Turbine x={w * 0.56} height={h * 0.42} bottom={ground} spin={spin} scale={0.8} />
      <Turbine x={w * 0.93} height={h * 0.5} bottom={ground} spin={spin} />

      <View pointerEvents="none" style={{ position: 'absolute', left: bX, bottom: ground, width: bW, height: bH }}>
        <Building width={bW} height={bH} />
      </View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: clumpX, bottom: h * 0.03, width: clumpW, height: clumpH, transformOrigin: 'bottom' }, sway]}>
        <Clump width={clumpW} height={clumpH} />
      </Animated.View>

      {LEAVES.map(o => <FloatingLeaf key={o} p={leaves} offset={o} from={leafFrom} to={leafTo} />)}
      {COINS.map(o => <FlyingCoin key={o} p={coins} offset={o} from={from} to={to} arc={h * 0.32} />)}

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: clumpX, width: clumpW, top: h * 0.12, alignItems: 'center' }, badgeStyle]}>
        <View style={[{ backgroundColor: c.primary, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 5 }, t.elevation(2)]}>
          <Text variant="label" maxFontSizeMultiplier={1.1} style={{ color: c.onPrimary }}>{tr('80% to the farmer')}</Text>
        </View>
      </Animated.View>
    </>
  );
}

export function TradeFlow({ height = 260, play = true }) {
  return (
    <SceneBox height={height} label={tr('Illustration: payments flowing from a business to a bamboo farmer')}>
      {w => <TradeLayer w={w} h={height} play={play} />}
    </SceneBox>
  );
}
