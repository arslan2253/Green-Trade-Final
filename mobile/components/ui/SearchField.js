import React, { useState } from 'react';
import { TextInput, View, Pressable } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';
import { Search, X, History } from './icons';
import Text from './Text';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/**
 * Pill search field with instant results (caller filters on every keystroke),
 * a clear button and an optional recent-searches dropdown shown while focused.
 */
export default function SearchField({
  value,
  onChangeText,
  placeholder = tr('Search'),
  recent = [],
  onPickRecent,
  onClearRecent,
  onSubmit,
  trailing,
  style,
}) {
  const t = useTheme();
  const c = t.colors;
  const [focused, setFocused] = useState(false);
  const showRecent = focused && !value && recent.length > 0;

  return (
    <View style={[{ zIndex: 10 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
        <View
          style={{
            flex: 1,
            height: 50,
            borderRadius: t.radius.pill,
            backgroundColor: c.surface,
            borderWidth: focused ? 2 : 1,
            borderColor: focused ? c.primary : c.border,
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: 16,
            paddingRight: 4,
          }}
        >
          <Search size={19} color={focused ? c.primary : c.textSecondary} />
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={c.textTertiary}
            selectionColor={c.primary}
            returnKeyType="search"
            onSubmitEditing={() => onSubmit?.(value)}
            onFocus={() => setFocused(true)}
            onBlur={() => { setFocused(false); if (value) onSubmit?.(value); }}
            accessibilityLabel={placeholder}
            maxFontSizeMultiplier={1.35}
            style={[t.type.body, { flex: 1, color: c.text, paddingHorizontal: 10, height: '100%' }, t.lang === 'ur' && { lineHeight: undefined, paddingVertical: 0 }]}
          />
          {!!value && (
            <Pressable
              onPress={() => onChangeText('')}
              accessibilityRole="button"
              accessibilityLabel={tr('Clear search')}
              style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.surfaceSunken, alignItems: 'center', justifyContent: 'center' }}>
                <X size={14} color={c.textSecondary} strokeWidth={2.5} />
              </View>
            </Pressable>
          )}
        </View>
        {trailing}
      </View>

      {showRecent && (
        <Animated.View
          entering={FadeInUp.duration(t.motion.fast)}
          exiting={FadeOut.duration(t.motion.fast)}
          style={[{
            marginTop: t.space.sm,
            backgroundColor: c.surface,
            borderRadius: t.radius.lg,
            borderWidth: 1,
            borderColor: c.border,
            paddingVertical: t.space.xs,
          }, t.elevation(2)]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text variant="overline" color="textSecondary">{tr('Recent')}</Text>
            {onClearRecent && (
              <Pressable onPress={onClearRecent} hitSlop={10} accessibilityRole="button">
                <Text variant="label" color="primary">{tr('Clear')}</Text>
              </Pressable>
            )}
          </View>
          {recent.map(term => (
            <Pressable
              key={term}
              onPress={() => onPickRecent?.(term)}
              accessibilityRole="button"
              accessibilityLabel={tr('Search for {{term}}', { term })}
              style={({ pressed }) => ({
                minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12,
                paddingHorizontal: 16, backgroundColor: pressed ? c.surfaceAlt : 'transparent',
              })}
            >
              <History size={17} color={c.textSecondary} />
              <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>{term}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}
    </View>
  );
}
