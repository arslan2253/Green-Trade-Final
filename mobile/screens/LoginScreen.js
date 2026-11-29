import React, { useRef } from 'react';
import { Pressable, View } from 'react-native';
import { TextField, Button, Text } from '../components/ui';
import { Mail, Lock, ArrowRight, Check } from '../components/ui/icons';
import { AuthLayout, FormError, fieldForError } from '../components/auth/AuthLayout';
import useAuthForm from '../components/auth/useAuthForm';
import { useTheme } from '../theme';
import { feedback } from '../services/feedback';

import { tr } from '../services/i18n';
function RememberMe({ value, onChange, disabled }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <Pressable
      onPress={() => { feedback.select(); onChange(!value); }}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={tr('Keep me signed in')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, minHeight: 44 }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: value ? 0 : 1.5, borderColor: c.borderStrong, backgroundColor: value ? c.primary : c.surface, alignItems: 'center', justifyContent: 'center' }}>
        {value && <Check size={15} color={c.onPrimary} strokeWidth={3} />}
      </View>
      <Text variant="small">{tr('Keep me signed in')}</Text>
    </Pressable>
  );
}

export default function LoginScreen({ navigation, onLoggedIn, onForgotPassword }) {
  const t = useTheme();
  const f = useAuthForm({ onLoggedIn, onForgotPassword });
  const passwordRef = useRef(null);
  const { field, message } = fieldForError(f.error);

  return (
    <AuthLayout
      title={tr('Welcome back')}
      subtitle={tr('Log in to check on your land, credits and trades.')}
      footer={(
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
          <Text variant="body" color="textSecondary">{tr('New to GreenTrade?')}</Text>
          <Pressable onPress={() => navigation.navigate('Signup')} accessibilityRole="link" hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text variant="bodyStrong" color="primary">{tr('Create an account')}</Text>
          </Pressable>
        </View>
      )}
    >
      <TextField
        label={tr('Email')}
        icon={Mail}
        value={f.email}
        onChangeText={f.setEmail}
        error={field === 'email' ? message : undefined}
        editable={!f.loading}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        label={tr('Password')}
        icon={Lock}
        password
        inputRef={passwordRef}
        value={f.password}
        onChangeText={f.setPassword}
        error={field === 'password' ? message : undefined}
        editable={!f.loading}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={f.submit}
      />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: -t.space.xs, marginBottom: t.space.lg }}>
        <RememberMe value={f.remember} onChange={f.setRemember} disabled={f.loading} />
        {typeof onForgotPassword === 'function' && (
          <Pressable onPress={f.forgot} disabled={f.loading} accessibilityRole="link" hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text variant="label" color="primary">{tr('Forgot password?')}</Text>
          </Pressable>
        )}
      </View>

      <FormError message={field ? '' : message} />
      <Button title={tr('Log in')} iconRight={ArrowRight} onPress={f.submit} loading={f.loading} />
    </AuthLayout>
  );
}
