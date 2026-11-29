import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, IconButton } from '../ui';
import { ChevronLeft, CircleAlert } from '../ui/icons';
import { BrandLockup, Landscape } from '../brand';
import { useTheme } from '../../theme';
import LanguageSwitch from '../greentrade/LanguageSwitch';
import { tr } from '../../services/i18n';

/** Shared shell for Login / Signup: brand, title, form card, footer link. */
export function AuthLayout({ title, subtitle, children, footer, onBack, compactArt = false }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const enter = d => (t.reducedMotion ? undefined : FadeInDown.duration(t.motion.slow).delay(d));

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + t.space.xxl }}
        >
          <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', flex: 1 }}>
            <View>
              <Landscape height={compactArt ? 150 : 210} variant={0} rounded={false} />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: 48, backgroundColor: c.background, borderTopLeftRadius: 32, borderTopRightRadius: 32 }} />
              <View style={{ position: 'absolute', top: insets.top + t.space.sm, right: t.space.md }}>
                <LanguageSwitch />
              </View>
              {onBack && (
                <View style={{ position: 'absolute', top: insets.top + t.space.xs, left: t.space.md }}>
                  <IconButton icon={ChevronLeft} variant="surface" iconSize={24} onPress={onBack} accessibilityLabel={tr('Back')} />
                </View>
              )}
            </View>

            <View style={{ paddingHorizontal: t.space.xxl, marginTop: -t.space['3xl'] }}>
              <Animated.View entering={enter(0)}>
                <BrandLockup size="sm" align="left" />
                <Text variant="h1" style={{ marginTop: t.space.xl }} accessibilityRole="header">{title}</Text>
                {!!subtitle && <Text variant="body" color="textSecondary" style={{ marginTop: t.space.xs }}>{subtitle}</Text>}
              </Animated.View>

              <Animated.View entering={enter(80)} style={{ marginTop: t.space.xxl }}>
                {children}
              </Animated.View>

              {footer && <Animated.View entering={enter(160)} style={{ marginTop: t.space.xl }}>{footer}</Animated.View>}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Form-level error banner (for errors not tied to one field, e.g. wrong password). */
export function FormError({ message }) {
  const t = useTheme();
  if (!message) return null;
  return (
    <Animated.View
      entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.base)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', gap: t.space.sm, alignItems: 'flex-start', backgroundColor: t.colors.errorSoft, borderRadius: t.radius.md, padding: t.space.md, marginBottom: t.space.lg }}
    >
      <CircleAlert size={18} color={t.colors.onErrorSoft} style={{ marginTop: 1 }} />
      <Text variant="small" style={{ flex: 1, color: t.colors.onErrorSoft }}>{message}</Text>
    </Animated.View>
  );
}

/**
 * Route a validation message to the field it's about so it renders inline.
 * Returns { field, message } — field is null for general errors.
 */
export function fieldForError(error) {
  if (!error) return { field: null, message: '' };
  const e = error.toLowerCase();
  const map = [
    ['name', /full name|^name /],
    ['email', /email/],
    ['password', /password/],
    ['account', /account number/],
    ['bank', /bank name/],
    ['branch', /branch code/],
  ];
  // Matching uses the English text; the message shown is translated.
  const message = tr(error);
  for (const [field, re] of map) if (re.test(e) && !/invalid (email|credentials)|incorrect/.test(e)) return { field, message };
  return { field: null, message };
}
