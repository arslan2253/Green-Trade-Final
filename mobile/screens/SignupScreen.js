import React, { useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { TextField, Button, Text, PressableScale } from '../components/ui';
import { Mail, Lock, User, Sprout, Building2, Landmark, Hash, CreditCard, ArrowRight, Check, CircleCheck } from '../components/ui/icons';
import { AuthLayout, FormError, fieldForError } from '../components/auth/AuthLayout';
import useAuthForm from '../components/auth/useAuthForm';
import { useTheme } from '../theme';
import { k, tr } from '../services/i18n';

const ROLES = [
  { key: 'farmer', title: k('Farmer'), desc: k('I grow bamboo and want to earn carbon credits'), icon: Sprout },
  { key: 'buyer', title: k('Business'), desc: k('I want to buy verified credits to offset emissions'), icon: Building2 },
];

function RoleCard({ role, selected, onPress, disabled }) {
  const t = useTheme();
  const c = t.colors;
  const IconCmp = role.icon;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="select"
      scaleTo={0.97}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={`${tr(role.title)}. ${tr(role.desc)}`}
      style={{
        flex: 1, minHeight: 132, borderRadius: t.radius.lg, padding: t.space.lg,
        borderWidth: selected ? 2 : 1, borderColor: selected ? c.primary : c.border,
        backgroundColor: selected ? c.primarySoft : c.surface,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: selected ? c.primary : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <IconCmp size={22} color={selected ? c.onPrimary : c.textSecondary} />
        </View>
        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: selected ? 0 : 1.5, borderColor: c.borderStrong, backgroundColor: selected ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {selected && <Check size={14} color={c.onPrimary} strokeWidth={3} />}
        </View>
      </View>
      <Text variant="title" style={{ marginTop: t.space.md }}>{tr(role.title)}</Text>
      <Text variant="caption" color="textSecondary" style={{ marginTop: 2 }}>{tr(role.desc)}</Text>
    </PressableScale>
  );
}

function PasswordRules({ password }) {
  const t = useTheme();
  const rules = [
    [tr('At least 8 characters'), password.length >= 8],
    [tr('One uppercase letter'), /[A-Z]/.test(password)],
    [tr('One special character (e.g. @ # !)'), /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(password)],
  ];
  if (!password) return null;
  return (
    <Animated.View entering={t.reducedMotion ? undefined : FadeInDown.duration(t.motion.base)} style={{ marginTop: -t.space.sm, marginBottom: t.space.lg, gap: 4, paddingHorizontal: 4 }}>
      {rules.map(([label, ok]) => (
        <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${label}: ${ok ? tr('done') : tr('not yet')}`}>
          <CircleCheck size={15} color={ok ? t.colors.success : t.colors.borderStrong} strokeWidth={2.4} />
          <Text variant="caption" color={ok ? 'success' : 'textSecondary'}>{label}</Text>
        </View>
      ))}
    </Animated.View>
  );
}

export default function SignupScreen({ navigation, onLoggedIn, onGoogleSignIn }) {
  const t = useTheme();
  const f = useAuthForm({ signup: true, onLoggedIn, onGoogleSignIn });
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const accountRef = useRef(null);
  const bankNameRef = useRef(null);
  const branchRef = useRef(null);
  const { field, message } = fieldForError(f.error);
  const err = k => (field === k ? message : undefined);
  const farmer = f.role === 'farmer';

  return (
    <AuthLayout
      title={tr('Create your account')}
      subtitle={tr('Join a marketplace where bamboo becomes verified climate impact.')}
      compactArt
      onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Login'))}
      footer={(
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
          <Text variant="body" color="textSecondary">{tr('Already have an account?')}</Text>
          <Pressable onPress={() => navigation.navigate('Login')} accessibilityRole="link" hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text variant="bodyStrong" color="primary">{tr('Log in')}</Text>
          </Pressable>
        </View>
      )}
    >
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr("I'm joining as")}</Text>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: t.space.md, marginBottom: t.space.xxl }}>
        {ROLES.map(r => (
          <RoleCard key={r.key} role={r} selected={f.role === r.key} onPress={() => f.setRole(r.key)} disabled={f.loading} />
        ))}
      </View>

      <TextField
        label={tr('Full name')} icon={User} value={f.name} onChangeText={f.setName} error={err('name')}
        editable={!f.loading} autoCapitalize="words" autoComplete="name" textContentType="name"
        returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        label={tr('Email')} icon={Mail} inputRef={emailRef} value={f.email} onChangeText={f.setEmail} error={err('email')}
        editable={!f.loading} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
        autoComplete="email" textContentType="emailAddress"
        returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        label={tr('Password')} icon={Lock} password inputRef={passwordRef} value={f.password} onChangeText={f.setPassword}
        error={err('password')} editable={!f.loading} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword"
        returnKeyType={farmer ? 'next' : 'done'}
        onSubmitEditing={farmer ? () => accountRef.current?.focus() : f.submit}
      />
      <PasswordRules password={f.password} />

      {farmer && (
        <Animated.View
          entering={t.reducedMotion ? undefined : FadeInDown.duration(t.motion.slow)}
          exiting={t.reducedMotion ? undefined : FadeOut.duration(t.motion.fast)}
          layout={LinearTransition.duration(t.motion.base)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, marginTop: t.space.sm, marginBottom: t.space.xs }}>
            <Landmark size={18} color={t.colors.primary} />
            <Text variant="title">{tr('Where should we send your earnings?')}</Text>
          </View>
          <Text variant="small" color="textSecondary" style={{ marginBottom: t.space.lg }}>
            {tr('80% of every credit you sell is paid into this account. You can change it later.')}
          </Text>
          <TextField
            label={tr('Account number')} icon={CreditCard} inputRef={accountRef} value={f.receivingAccount}
            onChangeText={v => f.setReceivingAccount(v.replace(/[^0-9]/g, '').slice(0, 14))}
            error={err('account')} helper={tr('10–14 digits')} editable={!f.loading} keyboardType="number-pad"
            returnKeyType="next" onSubmitEditing={() => bankNameRef.current?.focus()}
          />
          <TextField
            label={tr('Bank name (optional)')} icon={Landmark} inputRef={bankNameRef} value={f.bankName} onChangeText={f.setBankName}
            error={err('bank')} placeholder={tr('e.g. HBL, UBL, Meezan')} editable={!f.loading} autoCapitalize="words"
            returnKeyType="next" onSubmitEditing={() => branchRef.current?.focus()}
          />
          <TextField
            label={tr('Branch code (optional)')} icon={Hash} inputRef={branchRef} value={f.branchCode} onChangeText={f.setBranchCode}
            error={err('branch')} editable={!f.loading} keyboardType="number-pad" returnKeyType="done" onSubmitEditing={f.submit}
          />
        </Animated.View>
      )}

      <FormError message={field ? '' : message} />
      <Button title={tr('Create account')} iconRight={ArrowRight} onPress={f.submit} loading={f.loading} />
    </AuthLayout>
  );
}
