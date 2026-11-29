import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Button, ConfettiBurst } from '../components/ui';
import { MapPinned, Satellite, Wallet, Store, BadgeCheck, Receipt, ArrowRight } from '../components/ui/icons';
import { BrandMark, Landscape } from '../components/brand';
import { useTheme } from '../theme';
import { k, tr } from '../services/i18n';

const STEPS = {
  farmer: [
    { icon: MapPinned, title: k('Register your land'), body: k('We find the records linked to your CNIC.') },
    { icon: Satellite, title: k('Get verified'), body: k('Satellite checks confirm your bamboo is healthy.') },
    { icon: Wallet, title: k('Sell credits, get paid'), body: k('80% of every sale goes to your bank account.') },
  ],
  buyer: [
    { icon: Store, title: k('Browse verified projects'), body: k('Filter by region, species, price and volume.') },
    { icon: BadgeCheck, title: k('Buy with confidence'), body: k('Every credit carries a satellite-backed score.') },
    { icon: Receipt, title: k('Keep your certificates'), body: k('Download proof of impact for every purchase.') },
  ],
};

/** One-time greeting after first login: what happens next, in three steps. */
export default function WelcomeScreen({ navigation, user }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const farmer = user.role === 'farmer';
  const [celebrate, setCelebrate] = useState(true);
  const firstName = (user.name || '').trim().split(/\s+/)[0];
  const enter = d => (t.reducedMotion ? undefined : FadeInDown.duration(t.motion.slow).delay(d));

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Landscape height={240 + insets.top} variant={farmer ? 0 : 1} rounded={false} />
      <View style={{ flex: 1, marginTop: -t.space['3xl'], backgroundColor: c.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: t.space.xxl, paddingTop: t.space.xxl }}>
        <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', flex: 1 }}>
          <Animated.View entering={enter(0)}>
            <BrandMark size={44} />
            <Text variant="h1" style={{ marginTop: t.space.lg }} accessibilityRole="header">
              {firstName ? tr('Welcome, {{name}}!', { name: firstName }) : tr('Welcome!')}
            </Text>
            <Text variant="body" color="textSecondary" style={{ marginTop: t.space.xs }}>
              {farmer ? tr("Here's how your bamboo turns into income.") : tr("Here's how you'll create verified impact.")}
            </Text>
          </Animated.View>

          <View style={{ marginTop: t.space.xxl, gap: t.space.lg }}>
            {STEPS[farmer ? 'farmer' : 'buyer'].map((s, i) => {
              const IconCmp = s.icon;
              return (
                <Animated.View key={s.title} entering={enter(120 + i * 90)} style={{ flexDirection: 'row', gap: t.space.lg, alignItems: 'center' }}>
                  <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <IconCmp size={22} color={c.onPrimarySoft} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="title">{tr(s.title)}</Text>
                    <Text variant="small" color="textSecondary">{tr(s.body)}</Text>
                  </View>
                </Animated.View>
              );
            })}
          </View>
        </View>
        <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', paddingBottom: Math.max(insets.bottom, t.space.lg) + t.space.sm }}>
          <Button
            title={farmer ? tr('Go to my farm') : tr('Explore the marketplace')}
            iconRight={ArrowRight}
            onPress={() => navigation.replace('Tabs')}
          />
        </View>
      </View>
      {celebrate && <ConfettiBurst onDone={() => setCelebrate(false)} />}
    </View>
  );
}
