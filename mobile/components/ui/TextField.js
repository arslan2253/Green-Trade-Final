import React, { useEffect, useState } from 'react';
import { I18nManager, TextInput, View, Pressable } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Eye, EyeOff, X, CircleAlert } from './icons';
import Text from './Text';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/**
 * Text field with floating label, focus ring, inline validation, password
 * toggle and a clear (x) button.
 *   <TextField label="Email" value={v} onChangeText={setV} error={err} icon={Mail} />
 */
export default function TextField({
  label,
  value = '',
  onChangeText,
  error,
  helper,
  icon: LeadingIcon,
  password = false,
  clearable = true,
  multiline = false,
  showCount = false,
  maxLength,
  inputRef,
  inputComponent: InputCmp = TextInput, // e.g. BottomSheetTextInput inside a Sheet
  editable = true,
  style,
  onFocus,
  onBlur,
  ...props
}) {
  const t = useTheme();
  // Nastaliq (Urdu) letters are much taller, so the field and its floating label need more room.
  const urdu = t.lang === 'ur';
  const c = t.colors;
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const hasValue = String(value ?? '').length > 0;
  const floated = focused || hasValue;

  const progress = useSharedValue(hasValue ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(floated ? 1 : 0, { duration: t.motion.fast });
  }, [floated, t.motion.fast]);

  const labelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: progress.value * (multiline ? -8 : urdu ? -15 : -11) },
      { scale: 1 - progress.value * 0.2 },
    ],
  }));

  const borderColor = error ? c.error : focused ? c.primary : c.border;
  const showClear = clearable && !password && hasValue && focused && editable && !multiline;
  const leftPad = LeadingIcon ? 46 : 16;
  const fieldH = multiline ? 112 : urdu ? 68 : 56;

  return (
    <View style={[{ marginBottom: t.space.lg }, style]}>
      <View
        style={{
          minHeight: fieldH,
          borderRadius: t.radius.md,
          borderWidth: focused || error ? 2 : 1,
          borderColor,
          backgroundColor: editable ? c.surface : c.surfaceAlt,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          // keep text from jumping when the border thickens
          paddingHorizontal: focused || error ? 0 : 1,
        }}
      >
        {LeadingIcon && (
          <View style={{ position: 'absolute', left: 14, top: multiline ? 18 : undefined }} pointerEvents="none">
            <LeadingIcon size={20} color={error ? c.error : focused ? c.primary : c.textSecondary} strokeWidth={2} />
          </View>
        )}

        {!!label && (
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', left: leftPad, top: multiline ? 18 : urdu ? 14 : 17, transformOrigin: I18nManager.isRTL ? 'right center' : 'left center' }, labelStyle]}
          >
            <Text variant="body" color={error ? 'error' : focused ? 'primary' : 'textSecondary'} numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
        )}

        <InputCmp
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          multiline={multiline}
          maxLength={maxLength}
          secureTextEntry={password && !visible}
          accessibilityLabel={label}
          accessibilityHint={error || helper}
          placeholderTextColor={c.textTertiary}
          selectionColor={c.primary}
          cursorColor={c.primary}
          maxFontSizeMultiplier={1.35}
          onFocus={e => { setFocused(true); onFocus?.(e); }}
          onBlur={e => { setFocused(false); onBlur?.(e); }}
          {...props}
          placeholder={floated ? props.placeholder : undefined}
          style={[
            t.type.body,
            {
              flex: 1,
              color: c.text,
              paddingLeft: leftPad,
              paddingRight: password || showClear ? 48 : 16,
              paddingTop: label ? (urdu ? 30 : 24) : 14,
              paddingBottom: multiline ? 14 : urdu ? 4 : 8,
              minHeight: fieldH - 2,
              // Explicit line height clips Nastaliq inside a single-line input; let the font decide.
              ...(urdu && !multiline ? { lineHeight: undefined } : null),
              textAlignVertical: multiline ? 'top' : 'center',
            },
          ]}
        />

        {password && (
          <Pressable
            onPress={() => setVisible(v => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? tr('Hide password') : tr('Show password')}
            hitSlop={8}
            style={{ position: 'absolute', right: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            {visible ? <EyeOff size={20} color={c.textSecondary} /> : <Eye size={20} color={c.textSecondary} />}
          </Pressable>
        )}

        {showClear && (
          <Pressable
            onPress={() => onChangeText?.('')}
            accessibilityRole="button"
            accessibilityLabel={label ? tr('Clear {{label}}', { label }) : tr('Clear text')}
            hitSlop={8}
            style={{ position: 'absolute', right: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.surfaceSunken, alignItems: 'center', justifyContent: 'center' }}>
              <X size={14} color={c.textSecondary} strokeWidth={2.5} />
            </View>
          </Pressable>
        )}
      </View>

      {(error || helper || showCount) && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6, paddingHorizontal: 4 }}>
          {!!error && (
            <Animated.View entering={FadeIn.duration(t.motion.fast)} exiting={FadeOut.duration(t.motion.fast)}>
              <CircleAlert size={14} color={c.error} style={{ marginTop: 2 }} />
            </Animated.View>
          )}
          <Text
            variant="caption"
            color={error ? 'error' : 'textSecondary'}
            style={{ flex: 1 }}
            accessibilityLiveRegion={error ? 'polite' : 'none'}
            accessibilityRole={error ? 'alert' : undefined}
          >
            {error || helper || ''}
          </Text>
          {showCount && maxLength != null && (
            <Text variant="caption" color="textTertiary">{String(value ?? '').length}/{maxLength}</Text>
          )}
        </View>
      )}
    </View>
  );
}
