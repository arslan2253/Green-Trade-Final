import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Circle, G, Defs, LinearGradient, Stop, Rect, Line } from 'react-native-svg';
import { BRAND_PATH } from '../../assets/auth/brand';
import { Text } from '../ui';
import { useTheme } from '../../theme';

/** GreenTrade brand mark — tinted from the theme so it works in dark mode. */
export function BrandMark({ size = 56, color }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 244 240" accessible={false}>
      <Path d={BRAND_PATH} fill={color || t.colors.art.mark} />
    </Svg>
  );
}

/** Mark + serif wordmark lockup. */
export function BrandLockup({ size = 'md', align = 'center' }) {
  const t = useTheme();
  const mark = size === 'lg' ? 88 : size === 'sm' ? 32 : 56;
  const fontSize = size === 'lg' ? 36 : size === 'sm' ? 20 : 28;
  return (
    <View
      accessible
      accessibilityLabel="GreenTrade"
      style={{ alignItems: align === 'center' ? 'center' : 'flex-start', flexDirection: size === 'sm' ? 'row' : 'column', gap: size === 'sm' ? 8 : 6 }}
    >
      <BrandMark size={mark} />
      <Text style={[t.type.display, { fontFamily: t.font.display, letterSpacing: -0.6, fontSize, lineHeight: fontSize * 1.2, color: t.colors.primary }]} maxFontSizeMultiplier={1.2}>
        GreenTrade
      </Text>
    </View>
  );
}

/**
 * Bamboo landscape illustration (theme-aware).
 * variant 0 = bamboo grove, 1 = wind turbines (industry), 2 = open field, 3 = bare hills (for GrowingGrove)
 */
export function Landscape({ height = 180, variant = 0, rounded = true, style }) {
  const t = useTheme();
  const a = t.colors.art;
  const id = `sky${variant}${t.scheme}`;
  return (
    <View style={[{ height, overflow: 'hidden', borderRadius: rounded ? t.radius.xl : 0 }, style]} accessible={false}>
      <Svg width="100%" height={height} viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={a.skyTop} />
            <Stop offset="1" stopColor={a.skyBottom} />
          </LinearGradient>
        </Defs>
        <Rect width="400" height="230" fill={`url(#${id})`} />
        <Circle cx="300" cy="58" r="24" fill={a.sun} />
        <Path d="M0 150L65 70 125 125 208 50 310 139 400 75V230H0" fill={a.hillFar} />
        <Path d="M0 162Q82 99 173 165Q274 74 400 136V230H0" fill={a.hillMid} />
        <Path d="M0 186Q125 135 220 195Q331 110 400 166V230H0" fill={a.hillNearA} />
        <Path d="M0 206Q140 170 230 212Q330 160 400 196V230H0" fill={a.hillNearB} />
        <Path d="M140 230Q231 207 215 186Q201 171 251 157Q270 145 280 132" fill="none" stroke={a.path} strokeWidth="7" strokeLinecap="round" />
        {variant === 1
          ? [240, 325].map((x, i) => (
            <G key={x} transform={`translate(${x} ${70 + i * 35})`}>
              <Path d="M0 0L-4 95H4Z" fill={a.turbine} />
              <Path d="M0 0L-4-50 3-48 3 0 43 26 39 31 0 5-38 29-41 24Z" fill={a.turbine} />
              <Circle r="4" fill={a.bambooStem} />
            </G>
          ))
          : (variant === 0 ? [25, 55, 88, 335, 370] : variant === 3 ? [] : [30, 370]).map((x, i) => (
            <G key={x} transform={`translate(${x} ${90 + (i % 2) * 22})`}>
              <Path d="M0 120Q4 70 0 0" stroke={a.bambooStem} strokeWidth="5" />
              {[12, 35, 58, 80].map((y, j) => (
                <G key={y}>
                  <Path d={`M0 ${y}Q-35 ${y - 29} -30 ${y - 36}Q0 ${y - 31} 0 ${y}M0 ${y + 7}Q32 ${y - 19} 34 ${y - 30}Q3 ${y - 23} 0 ${y + 7}`} fill={j % 2 ? a.leafA : a.leafB} />
                  <Line x1="-4" y1={y + 10} x2="4" y2={y + 10} stroke={a.node} />
                </G>
              ))}
            </G>
          ))}
      </Svg>
    </View>
  );
}
