import React, { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usersApi, kycApi } from '../services/api';
import { Screen, Card, Text, TextField, Button, SectionHeader, StatusBadge, Appear, Skeleton, useToast } from '../components/ui';
import { Hash, Phone, CreditCard, Landmark, Lock, IdCard, ShieldCheck, ArrowRight, Check } from '../components/ui/icons';
import { useTheme } from '../theme';

import { tr, k } from '../services/i18n';
// 3520212345671 → 35202-1234567-1 (server normalises either form)
function formatCnic(input) {
  const d = input.replace(/\D/g, '').slice(0, 13);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

const KYC_COPY = {
  approved: { title: k('Identity verified'), body: k('You can register land and submit plots.'), badge: 'approved' },
  pending: { title: k('Verification under review'), body: k('An admin is checking your documents. We\'ll notify you.'), badge: 'pending', cta: k('Check status') },
  rejected: { title: k('Verification needs another try'), body: k('Please resubmit with clearer photos.'), badge: 'rejected', cta: k('Resubmit documents') },
  none: { title: k('Verify your identity'), body: k('Required before registering land. Takes about 2 minutes.'), cta: k('Start verification') },
};

export default function ProfileSetupScreen({ navigation, user, onProfileUpdated, route }) {
  const t = useTheme();
  const c = t.colors;
  const toast = useToast();
  const editOnly = !!route?.params?.editOnly;
  const cnicAlreadySet = !!user.cnic;

  const [cnic, setCnic] = useState(user.cnic || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [receivingAccount, setReceivingAccount] = useState(user.receiving_account || '');
  const [bankName, setBankName] = useState(user.bank_name || '');
  const [branchCode, setBranchCode] = useState(user.branch_code || '');
  const [cnicError, setCnicError] = useState('');
  const [loading, setLoading] = useState(false);
  const [kycStatus, setKycStatus] = useState(undefined); // undefined = loading, null = none
  const lock = useRef(false);

  // Re-check KYC every time the screen is shown (e.g. after returning from KYC)
  useFocusEffect(useCallback(() => {
    if (user.role !== 'farmer') return;
    let active = true;
    kycApi.myStatus()
      .then(res => { if (active) setKycStatus(res.kyc?.status ?? null); })
      .catch(() => { if (active) setKycStatus(null); });
    return () => { active = false; };
  }, [user.role]));

  async function save() {
    if (lock.current) return;
    if (!cnicAlreadySet && cnic.replace(/\D/g, '').length !== 13) {
      setCnicError(tr('Enter all 13 digits of your CNIC.'));
      return;
    }
    lock.current = true;
    setLoading(true);
    try {
      const payload = {
        phone: phone || undefined,
        receiving_account: receivingAccount || undefined,
        bank_name: bankName || undefined,
        branch_code: branchCode || undefined,
      };
      if (!cnicAlreadySet && cnic.trim()) payload.cnic = cnic;

      const { user: updated } = await usersApi.updateMe(payload);
      onProfileUpdated(updated);
      await AsyncStorage.setItem('greentrade_user', JSON.stringify(updated)).catch(() => {});
      toast.success(tr('Profile saved'));
      if (editOnly) navigation.goBack();
      else navigation.replace('LandRegistration');
    } catch (e) {
      toast.error(tr("Couldn't save your profile"), tr(e.message));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  const kyc = KYC_COPY[kycStatus || 'none'];

  return (
    <Screen
      back
      eyebrow={editOnly ? tr('Your account') : tr('Step 1 of 2')}
      title={editOnly ? tr('Profile details') : tr('Complete your profile')}
      subtitle={editOnly ? tr('Keep these up to date for smooth verification and payouts.') : tr('We use your CNIC to find land registered in your name.')}
      footer={<Button title={editOnly ? tr('Save changes') : tr('Save & continue')} iconRight={editOnly ? Check : ArrowRight} loading={loading} onPress={save} />}
    >
      <Appear index={0}>
        <SectionHeader title={tr('Identity')} style={{ marginTop: 0 }} />
        {cnicAlreadySet ? (
          <Card variant="sunken" padding="md" style={{ marginBottom: t.space.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
              <Lock size={18} color={c.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text variant="caption" color="textSecondary">{tr('CNIC')}</Text>
                <Text variant="bodyStrong">{user.cnic}</Text>
              </View>
            </View>
            <Text variant="caption" color="textSecondary" style={{ marginTop: t.space.sm }}>
              {tr('Your CNIC is locked once saved. Contact support if it needs to change.')}
            </Text>
          </Card>
        ) : (
          <TextField
            label={tr('CNIC number')}
            icon={Hash}
            keyboardType="number-pad"
            value={cnic}
            onChangeText={v => { setCnic(formatCnic(v)); if (cnicError) setCnicError(''); }}
            maxLength={15}
            placeholder="35202-1234567-1"
            helper="13 digits, as printed on your card"
            error={cnicError}
          />
        )}
        <TextField label={tr('Phone (optional)')} icon={Phone} keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} />
      </Appear>

      <Appear index={1}>
        <SectionHeader title={tr('Payout account')} subtitle={tr('80% of every credit you sell is paid here.')} />
        <TextField label={tr('Account number')} icon={CreditCard} keyboardType="number-pad" value={receivingAccount} onChangeText={v => setReceivingAccount(v.replace(/[^0-9]/g, ''))} />
        <TextField label={tr('Bank name')} icon={Landmark} placeholder={tr('e.g. HBL, UBL, MCB, Meezan')} autoCapitalize="words" value={bankName} onChangeText={setBankName} />
        <TextField label={tr('Branch code')} icon={Hash} keyboardType="number-pad" value={branchCode} onChangeText={setBranchCode} />
      </Appear>

      {user.role === 'farmer' && (
        <Appear index={2}>
          <SectionHeader title={tr('Verification')} />
          <Card
            variant={kycStatus === 'approved' ? 'tinted' : 'elevated'}
            tone="success"
            onPress={kycStatus === 'approved' || kycStatus === undefined ? undefined : () => navigation.navigate('KYC')}
            accessibilityLabel={`${tr(kyc.title)}. ${tr(kyc.body)}`}
          >
            <View style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'flex-start' }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: kycStatus === 'approved' ? c.surface : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                {kycStatus === 'approved' ? <ShieldCheck size={22} color={c.success} /> : <IdCard size={22} color={c.onPrimarySoft} />}
              </View>
              <View style={{ flex: 1 }}>
                {kycStatus === undefined ? (
                  <>
                    <Skeleton width="60%" height={16} />
                    <Skeleton width="90%" height={12} style={{ marginTop: 8 }} />
                  </>
                ) : (
                  <>
                    <Text variant="title">{tr(kyc.title)}</Text>
                    <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>{tr(kyc.body)}</Text>
                    {kyc.badge && <View style={{ marginTop: t.space.sm }}><StatusBadge status={kyc.badge} /></View>}
                  </>
                )}
              </View>
            </View>
            {kyc.cta && kycStatus !== undefined && (
              <View style={{ marginTop: t.space.lg }}>
                <Button title={tr(kyc.cta)} size="md" variant={kycStatus === 'pending' ? 'secondary' : 'primary'} icon={IdCard} onPress={() => navigation.navigate('KYC')} />
              </View>
            )}
          </Card>
        </Appear>
      )}
    </Screen>
  );
}
