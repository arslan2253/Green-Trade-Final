import React from 'react';
import { View } from 'react-native';
import { clearSession } from '../services/api';
import { Screen, Card, Text, Avatar, ListItem, Divider, SectionHeader, useDialog, useToast, Appear } from '../components/ui';
import { Pencil, IdCard, FileText, Settings, Play, LogOut, Mail, Phone, Hash, Building2, Sprout } from '../components/ui/icons';
import { useTheme } from '../theme';

import { tr } from '../services/i18n';
export default function ProfileScreen({ navigation, user, onLoggedOut }) {
  const t = useTheme();
  const dialog = useDialog();
  const toast = useToast();
  const farmer = user.role === 'farmer';

  async function logout() {
    const ok = await dialog.confirm({
      title: tr('Log out of GreenTrade?'),
      message: tr('You can log back in at any time.'),
      confirmLabel: tr('Log out'),
      destructive: true,
      icon: LogOut,
    });
    if (!ok) return;
    try {
      await clearSession();
      onLoggedOut();
    } catch (e) {
      toast.error(tr("Couldn't log out"), tr(e.message));
    }
  }

  const details = [
    [Mail, tr('Email'), user.email],
    [Phone, tr('Phone'), user.phone],
    [Hash, tr('CNIC'), user.cnic],
    [Building2, tr('Organization'), user.organization],
  ].filter(([, , v]) => v);

  return (
    <Screen title={tr('Profile')} tabBar>
      <Appear index={0}>
        <Card style={{ alignItems: 'center', paddingVertical: t.space.xxl }}>
          <Avatar name={user.name} size={80} />
          <Text variant="h2" style={{ marginTop: t.space.md }} align="center">{user.name}</Text>
          <View style={{ marginTop: t.space.sm, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.colors.primarySoft, borderRadius: t.radius.pill, paddingVertical: 5, paddingHorizontal: 12 }}>
            {farmer ? <Sprout size={14} color={t.colors.onPrimarySoft} /> : <Building2 size={14} color={t.colors.onPrimarySoft} />}
            <Text variant="caption" style={{ color: t.colors.onPrimarySoft }}>{farmer ? tr('Farmer') : tr('Business')}</Text>
          </View>
          {details.length > 0 && (
            <View style={{ alignSelf: 'stretch', marginTop: t.space.xl }}>
              {details.map(([IconCmp, label, value], i) => (
                <View key={label}>
                  <ListItem icon={IconCmp} title={value} subtitle={label} />
                  {i < details.length - 1 && <Divider inset={52} />}
                </View>
              ))}
            </View>
          )}
        </Card>
      </Appear>

      {farmer && (
        <Appear index={1}>
          <SectionHeader title={tr('Account')} />
          <Card padding="sm">
            <ListItem icon={Pencil} title={tr('Edit profile & payout details')} subtitle={tr('Phone, bank account, CNIC')} onPress={() => navigation.navigate('ProfileSetup', { editOnly: true })} />
            <Divider inset={52} />
            <ListItem icon={IdCard} title={tr('Identity verification')} subtitle={tr('Selfie and CNIC check')} onPress={() => navigation.navigate('KYC')} />
            <Divider inset={52} />
            <ListItem icon={FileText} title={tr('Compliance reports')} subtitle={tr('Download PDF reports for your plots')} onPress={() => navigation.navigate('Reports')} />
          </Card>
        </Appear>
      )}

      <Appear index={2}>
        <SectionHeader title={tr('App')} />
        <Card padding="sm">
          <ListItem icon={Settings} title={tr('Settings')} subtitle={tr('Language, theme, sounds, alerts')} onPress={() => navigation.navigate('Settings')} />
          <Divider inset={52} />
          <ListItem icon={Play} title={tr('Replay the introduction')} onPress={() => navigation.navigate('OnboardingPreview')} />
          <Divider inset={52} />
          <ListItem icon={LogOut} title={tr('Log out')} destructive chevron={false} onPress={logout} />
        </Card>
      </Appear>
    </Screen>
  );
}
