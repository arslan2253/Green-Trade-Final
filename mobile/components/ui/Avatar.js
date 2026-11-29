import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import Text from './Text';
import { useTheme } from '../../theme';

const TONES = [
  ['primarySoft', 'onPrimarySoft'],
  ['accentSoft', 'onAccentSoft'],
  ['infoSoft', 'onInfoSoft'],
  ['successSoft', 'onSuccessSoft'],
  ['warningSoft', 'onWarningSoft'],
];

function hash(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Initials avatar with a stable colour per name; optional image. */
export default function Avatar({ name, uri, size = 44, active = false }) {
  const t = useTheme();
  const [bgKey, fgKey] = active ? ['primary', 'onPrimary'] : TONES[hash(name) % TONES.length];
  return (
    <View
      accessible={false}
      style={{
        width: size, height: size, borderRadius: size / 2, overflow: 'hidden',
        backgroundColor: t.colors[bgKey], alignItems: 'center', justifyContent: 'center',
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" transition={t.motion.base} />
      ) : (
        <Text variant={size >= 56 ? 'h3' : 'label'} style={{ color: t.colors[fgKey], fontSize: Math.round(size * 0.38) }} maxFontSizeMultiplier={1}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
}
