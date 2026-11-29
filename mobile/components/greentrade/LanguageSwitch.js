import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '../ui';
import { Languages } from '../ui/icons';
import { useTheme, useChangeLanguage, urduFontFiles } from '../../theme';
import { feedback } from '../../services/feedback';

/**
 * Compact pill that switches between English and Urdu. It always shows the
 * *other* language in its own script ("اردو" / "English") so someone who can't
 * read the current language can still find it. Switching restarts the app once
 * to flip the layout direction.
 */
export default function LanguageSwitch({ style }) {
  const t = useTheme();
  const c = t.colors;
  const change = useChangeLanguage();
  const [busy, setBusy] = useState(false);
  const target = t.lang === 'ur' ? 'en' : 'ur';
  const label = target === 'ur' ? 'اردو' : 'English';

  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    feedback.select();
    await change(target);
  };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={target === 'ur' ? 'Switch to Urdu — اردو' : 'Switch to English — انگریزی'}
      hitSlop={8}
      style={[{ minHeight: 40, paddingHorizontal: t.space.md, borderRadius: t.radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, flexDirection: 'row', alignItems: 'center', gap: 6 }, style]}
    >
      {busy ? <ActivityIndicator size="small" color={c.primary} /> : <Languages size={16} color={c.primary} />}
      <View>
        {/* Each label is set in its own script's font regardless of the app language */}
        <Text
          variant="label"
          color="primary"
          maxFontSizeMultiplier={1.2}
          style={target === 'ur'
            ? { fontFamily: urduFontFiles.bold, fontSize: 15, lineHeight: 26, letterSpacing: 0 }
            : { fontFamily: t.font.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.2 }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
