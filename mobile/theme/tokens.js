// ─────────────────────────────────────────────────────────────────────────────
// GreenTrade design tokens — "Modern Botanical"
// The ONLY place raw colour values, sizes and durations are allowed to live.
// Every text/background pair used by components is checked for WCAG AA
// (see scripts/check-contrast.js).
// ─────────────────────────────────────────────────────────────────────────────

export const palettes = {
  light: {
    // Brand
    primary: '#1E5E3B',          // forest
    onPrimary: '#FFFFFF',
    primarySoft: '#E2EEE4',
    onPrimarySoft: '#154A2D',
    accent: '#C8902E',           // bamboo gold — decorative highlights only
    accentSoft: '#F7ECD6',
    onAccentSoft: '#6E4A0E',

    // Neutrals
    background: '#F7F5EF',
    surface: '#FFFFFF',
    surfaceAlt: '#F0EEE6',
    surfaceSunken: '#EAE7DD',
    border: '#E3DFD3',
    borderStrong: '#CFCABB',
    text: '#14231A',
    textSecondary: '#566159',
    textTertiary: '#68736C',     // placeholders, captions — still AA on surface
    inverseSurface: '#1B2A21',
    onInverse: '#F2F5F1',

    // Semantic
    success: '#1E7A46',
    successSoft: '#E3F2E8',
    onSuccessSoft: '#155C34',
    warning: '#8A5A00',
    warningSoft: '#FFF3D6',
    onWarningSoft: '#704800',
    error: '#B3261E',
    errorSoft: '#FBE7E5',
    onErrorSoft: '#8C1D17',
    info: '#1F5F99',
    infoSoft: '#E3EEF8',
    onInfoSoft: '#184B7A',

    // Effects
    overlay: 'rgba(10, 20, 14, 0.45)',
    shadow: '#1E3A2A',
    skeleton: '#E8E5DC',
    skeletonHighlight: '#F5F3EC',
    ripple: 'rgba(30, 94, 59, 0.12)',

    // Illustration palette (brand art only)
    art: {
      skyTop: '#D9E6D3', skyBottom: '#FBF4DE', sun: '#FFF6D6',
      hillFar: '#BCC8A8', hillMid: '#8FA87F', hillNearA: '#5E8150', hillNearB: '#1E5E3B',
      path: '#E6DCA8', bambooStem: '#2E5A2C', leafA: '#4F7A38', leafB: '#6E954E', node: '#CAD39E',
      turbine: '#FFFBEE', mark: '#1E5E3B',
    },
  },
  dark: {
    primary: '#6FCF97',
    onPrimary: '#08321B',
    primarySoft: '#1C3A29',
    onPrimarySoft: '#A8E6BF',
    accent: '#E5B45A',
    accentSoft: '#3A2E15',
    onAccentSoft: '#F2D59A',

    background: '#0E1512',
    surface: '#16201B',
    surfaceAlt: '#1D2923',
    surfaceSunken: '#0A100D',
    border: '#2A3730',
    borderStrong: '#3A4A41',
    text: '#E8EFE9',
    textSecondary: '#A3B1A8',
    textTertiary: '#8C9A91',
    inverseSurface: '#E8EFE9',
    onInverse: '#14231A',

    success: '#6FCF97',
    successSoft: '#173323',
    onSuccessSoft: '#A8E6BF',
    warning: '#F2C14E',
    warningSoft: '#3A2E12',
    onWarningSoft: '#F6D88C',
    error: '#F2867E',
    errorSoft: '#3D1D1B',
    onErrorSoft: '#F8B4AE',
    info: '#7DB8EE',
    infoSoft: '#172B3F',
    onInfoSoft: '#B5D6F5',

    overlay: 'rgba(0, 0, 0, 0.6)',
    shadow: '#000000',
    skeleton: '#1D2923',
    skeletonHighlight: '#26342D',
    ripple: 'rgba(111, 207, 151, 0.16)',

    art: {
      skyTop: '#132A22', skyBottom: '#1F3A2C', sun: '#E5D59A',
      hillFar: '#24402F', hillMid: '#2C5139', hillNearA: '#2F6040', hillNearB: '#173A26',
      path: '#5C5634', bambooStem: '#7FB36A', leafA: '#5E9450', leafB: '#86B46A', node: '#A9C285',
      turbine: '#C9D6C9', mark: '#6FCF97',
    },
  },
};

// 4/8 spacing scale
export const space = {
  0: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, '3xl': 32, '4xl': 40, '5xl': 56,
};

export const radius = {
  xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, pill: 999,
};

// Font families are resolved after fonts load; system fallback otherwise.
export const fontFiles = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  display: 'Fraunces_600SemiBold',
};

// Urdu is set in Nastaliq — the script Urdu readers know from print. Nastaliq's
// tall stacked letters need much more line height, and letter-spacing must stay 0
// or the joined letters break apart.
export const urduFontFiles = {
  regular: 'NotoNastaliqUrdu_400Regular',
  bold: 'NotoNastaliqUrdu_700Bold',
};
export const urduType = { lineHeightRatio: 1.85, sizeScale: 1.04 };

// Type scale — size / lineHeight / letterSpacing / weight key
export const typeScale = {
  display: { fontSize: 34, lineHeight: 40, letterSpacing: -0.6, weight: 'display' },
  h1:      { fontSize: 28, lineHeight: 34, letterSpacing: -0.5, weight: 'bold' },
  h2:      { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, weight: 'bold' },
  h3:      { fontSize: 18, lineHeight: 24, letterSpacing: -0.2, weight: 'semibold' },
  title:   { fontSize: 16, lineHeight: 22, letterSpacing: -0.1, weight: 'semibold' },
  body:    { fontSize: 15, lineHeight: 22, letterSpacing: 0, weight: 'regular' },
  bodyStrong: { fontSize: 15, lineHeight: 22, letterSpacing: 0, weight: 'semibold' },
  small:   { fontSize: 13, lineHeight: 18, letterSpacing: 0, weight: 'regular' },
  label:   { fontSize: 13, lineHeight: 16, letterSpacing: 0.2, weight: 'semibold' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.1, weight: 'medium' },
  overline:{ fontSize: 12, lineHeight: 16, letterSpacing: 1, weight: 'bold', uppercase: true },
  number:  { fontSize: 26, lineHeight: 32, letterSpacing: -0.6, weight: 'extrabold' },
};

// Motion — durations in ms
export const motion = {
  fast: 150,
  base: 250,
  slow: 350,
  stagger: 45,
  pressScale: 0.96,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  springBouncy: { damping: 12, stiffness: 180, mass: 0.8 },
};

// Elevation — light uses soft tinted shadows, dark relies on surface tint
export const elevation = {
  0: { shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
  1: { shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  2: { shadowOpacity: 0.09, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  3: { shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
};

export const layout = {
  maxContentWidth: 640,
  minTouch: 44,
  tabBarHeight: 64,
};
