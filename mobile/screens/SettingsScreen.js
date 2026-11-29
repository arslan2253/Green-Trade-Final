import React from 'react';
import { Linking, View } from 'react-native';
import Constants from 'expo-constants';
import { Screen, Card, Text, Switch, SegmentedControl, SectionHeader, ListItem, Divider, Appear, useDialog } from '../components/ui';
import { Sun, Moon, SunMoon, Volume2, Vibrate, Accessibility, BellRing, Smartphone, Languages } from '../components/ui/icons';
import { useSettings, useTheme, useChangeLanguage } from '../theme';
import { k, LANGUAGES, tr } from '../services/i18n';
import { feedback } from '../services/feedback';

const THEME_OPTIONS = [
  { key: 'system', label: k('Auto'), icon: SunMoon },
  { key: 'light', label: k('Light'), icon: Sun },
  { key: 'dark', label: k('Dark'), icon: Moon },
];

export default function SettingsScreen() {
  const t = useTheme();
  const { settings, update } = useSettings();
  const version = Constants.expoConfig?.version;
  const dialog = useDialog();
  const changeLanguage = useChangeLanguage();

  // Each language is named in its own script so it can be found by someone who can't read the other.
  const languageOptions = LANGUAGES.map(l => ({ key: l.key, label: l.native }));
  async function pickLanguage(lang) {
    if (lang === t.lang) return;
    const ok = await dialog.confirm({
      title: lang === 'ur' ? 'اردو میں بدلیں؟' : 'Switch to English?',
      message: lang === 'ur'
        ? 'ایپ دائیں سے بائیں ترتیب کے لیے ایک بار دوبارہ شروع ہوگی۔'
        : 'The app will restart once to switch to left-to-right layout.',
      confirmLabel: lang === 'ur' ? 'بدلیں' : 'Switch',
      cancelLabel: lang === 'ur' ? 'رہنے دیں' : 'Cancel',
      icon: Languages,
    });
    if (ok) changeLanguage(lang);
  }

  return (
    <Screen title={tr('Settings')} back>
      <Appear index={0}>
        <SectionHeader title={tr('Language')} subtitle="Language · زبان" style={{ marginTop: 0 }} />
        <Card>
          <SegmentedControl options={languageOptions} value={t.lang} onChange={pickLanguage} />
          <Text variant="small" color="textSecondary" style={{ marginTop: t.space.md }}>
            {tr('Urdu uses a right-to-left layout. Changing the language restarts the app once.')}
          </Text>
        </Card>
        <SectionHeader title={tr('Appearance')} />
        <Card>
          <Text variant="small" color="textSecondary" style={{ marginBottom: t.space.md }}>
            {tr("Auto follows your phone's light or dark setting.")}
          </Text>
          <SegmentedControl
            options={THEME_OPTIONS.map(o => ({ ...o, label: tr(o.label) }))}
            value={settings.themePreference}
            onChange={v => update({ themePreference: v })}
          />
        </Card>
      </Appear>

      <Appear index={1}>
        <SectionHeader title={tr('Sound & touch')} />
        <Card padding="md">
          <Switch
            icon={Volume2}
            label={tr('Sound effects')}
            description={tr('Soft sounds for taps, success and errors')}
            value={settings.soundsEnabled}
            onValueChange={v => {
              update({ soundsEnabled: v });
              // Preview once enabled (preferences apply on next tick)
              if (v) setTimeout(() => feedback.success(), 150);
            }}
          />
          <Divider inset={52} style={{ marginVertical: t.space.xs }} />
          <Switch
            icon={Vibrate}
            label={tr('Haptic feedback')}
            description={tr('Gentle vibrations when you tap and confirm')}
            value={settings.hapticsEnabled}
            onValueChange={v => update({ hapticsEnabled: v })}
          />
        </Card>
      </Appear>

      <Appear index={2}>
        <SectionHeader title={tr('Accessibility')} />
        <Card padding="md">
          <Switch
            icon={Accessibility}
            label={tr('Reduce motion')}
            description={tr("Turn off sliding, bouncing and confetti. Also follows your phone's setting.")}
            value={settings.reduceMotion || t.reducedMotion}
            disabled={t.reducedMotion && !settings.reduceMotion}
            onValueChange={v => update({ reduceMotion: v })}
          />
        </Card>
      </Appear>

      <Appear index={3}>
        <SectionHeader title={tr('Notifications')} />
        <Card padding="md">
          <Switch
            icon={BellRing}
            label={tr('In-app alerts')}
            description={tr("Show a banner when something new happens while you're using the app")}
            value={settings.inAppAlerts}
            onValueChange={v => update({ inAppAlerts: v })}
          />
          <Divider inset={52} style={{ marginVertical: t.space.xs }} />
          <ListItem
            icon={Smartphone}
            title={tr('Push notifications')}
            subtitle={tr("Manage in your phone's settings")}
            onPress={() => Linking.openSettings()}
          />
        </Card>
      </Appear>

      <View style={{ alignItems: 'center', marginTop: t.space.xxl }}>
        <Text variant="caption" color="textTertiary">GreenTrade{version ? ` · v${version}` : ''}</Text>
      </View>
    </Screen>
  );
}
