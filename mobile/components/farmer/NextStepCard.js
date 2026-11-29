import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';
import { kycApi, creditsApi } from '../../services/api';
import { Card, Text, Button, ProgressRing, Skeleton } from '../ui';
import { Check, Clock, Lock, ChevronDown, ChevronUp, ArrowRight, Hash, IdCard, MapPin, Satellite, Tag, HandCoins } from '../ui/icons';
import { useTheme } from '../../theme';

import { tr, trp } from '../../services/i18n';
/**
 * Builds the farmer's journey from real data only:
 *   profile (CNIC) → identity (KYC) → land → verification → listing → first sale
 * Each step is: done | action (farmer must act) | waiting (someone else is acting) | locked
 */
export function buildJourney({ user, kycStatus, plots, credits }) {
  const active = plots.filter(p => ['pending', 'flagged', 'verified'].includes(p.status));
  const verified = plots.some(p => p.status === 'verified');
  const inReview = plots.some(p => p.status === 'pending' || p.status === 'flagged');
  const onlyRejected = plots.length > 0 && active.length === 0;
  const issued = credits.filter(c => c.status === 'issued').length;
  const listedOrSold = credits.some(c => ['listed', 'sold', 'disputed'].includes(c.status));
  const sold = credits.some(c => c.status === 'sold');
  const listed = credits.some(c => c.status === 'listed');

  const steps = [];

  steps.push(user.cnic
    ? { key: 'profile', icon: Hash, title: tr('Add your CNIC'), state: 'done' }
    : { key: 'profile', icon: Hash, title: tr('Add your CNIC'), state: 'action',
        body: tr('We use your CNIC to find land registered in your name.'), cta: tr('Add CNIC'), route: ['ProfileSetup'] });

  const kycDone = kycStatus === 'approved';
  steps.push(
    kycDone ? { key: 'kyc', icon: IdCard, title: tr('Verify your identity'), state: 'done' }
      : kycStatus === 'pending' ? { key: 'kyc', icon: IdCard, title: tr('Verify your identity'), state: 'waiting',
          body: tr("Your documents are with our team for review. We'll notify you when it's done."), cta: tr('View status'), route: ['KYC'] }
      : kycStatus === 'rejected' ? { key: 'kyc', icon: IdCard, title: tr('Verify your identity'), state: 'action',
          body: tr('Your last check was rejected. Resubmit clearer photos to continue.'), cta: tr('Resubmit documents'), route: ['KYC'] }
      : { key: 'kyc', icon: IdCard, title: tr('Verify your identity'), state: user.cnic ? 'action' : 'locked',
          body: tr('A selfie and photos of your CNIC — needed before you can register land.'), cta: tr('Start verification'), route: ['KYC'] });

  const canRegister = !!user.cnic && kycDone;
  steps.push(active.length
    ? { key: 'land', icon: MapPin, title: tr('Register your land'), state: 'done' }
    : { key: 'land', icon: MapPin, title: onlyRejected ? tr('Register your land again') : tr('Register your land'), state: canRegister ? 'action' : 'locked',
        body: onlyRejected
          ? tr('Your last submission was rejected. Check the admin note on your plot and submit again.')
          : tr('Choose your land record, add photos and tell us about your bamboo.'),
        cta: tr('Register land'), route: ['LandRegistration'] });

  steps.push(verified
    ? { key: 'verify', icon: Satellite, title: tr('Get your plot verified'), state: 'done' }
    : { key: 'verify', icon: Satellite, title: tr('Get your plot verified'), state: inReview ? 'waiting' : 'locked',
        body: tr("We check your plot by satellite and an admin reviews it. We'll notify you when it's verified.") });

  steps.push(listedOrSold
    ? { key: 'list', icon: Tag, title: tr('List credits for sale'), state: 'done' }
    : { key: 'list', icon: Tag, title: tr('List credits for sale'), state: issued ? 'action' : 'locked',
        body: issued ? trp(issued, 'You have 1 credit ready. Set a price to put it on the marketplace.', 'You have {{count}} credits ready. Set a price to put them on the marketplace.') : tr('Credits are issued once a plot is verified.'),
        cta: tr('Set a price'), route: ['MyCredits'] });

  steps.push(sold
    ? { key: 'sell', icon: HandCoins, title: tr('Make your first sale'), state: 'done' }
    : { key: 'sell', icon: HandCoins, title: tr('Make your first sale'), state: listed ? 'waiting' : 'locked',
        body: tr('Your credit is live on the marketplace. 80% of the sale goes to your bank account.') });

  const doneCount = steps.filter(s => s.state === 'done').length;
  // Current = first step not done (action/waiting take precedence over locked)
  const current = steps.find(s => s.state === 'action' || s.state === 'waiting') || steps.find(s => s.state !== 'done') || null;
  return { steps, doneCount, current };
}

function StepRow({ step, isCurrent }) {
  const t = useTheme();
  const c = t.colors;
  const cfg = {
    done: { bg: c.success, fg: c.surface, Icon: Check },
    action: { bg: c.primary, fg: c.onPrimary, Icon: step.icon },
    waiting: { bg: c.warningSoft, fg: c.onWarningSoft, Icon: Clock },
    locked: { bg: c.surfaceSunken, fg: c.textTertiary, Icon: Lock },
  }[step.state];
  const label = { done: tr('Done'), action: tr('To do'), waiting: tr('In progress'), locked: tr('Not yet') }[step.state];
  return (
    <View accessible accessibilityLabel={tr('{{title}}: {{state}}', { title: step.title, state: label })} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingVertical: 6 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: cfg.bg, alignItems: 'center', justifyContent: 'center' }}>
        <cfg.Icon size={15} color={cfg.fg} strokeWidth={2.4} />
      </View>
      <Text variant={isCurrent ? 'bodyStrong' : 'body'} color={step.state === 'locked' ? 'textTertiary' : 'text'} style={{ flex: 1, textDecorationLine: step.state === 'done' ? 'line-through' : 'none' }}>
        {step.title}
      </Text>
      <Text variant="caption" color={step.state === 'done' ? 'success' : step.state === 'waiting' ? 'warning' : 'textTertiary'}>{label}</Text>
    </View>
  );
}

/** "Your next step" card for the farmer Home tab. Hides itself once every step is done. */
export default function NextStepCard({ user, plots, plotsLoading, navigation }) {
  const t = useTheme();
  const c = t.colors;
  const [kycStatus, setKycStatus] = useState(undefined); // undefined = loading
  const [credits, setCredits] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    kycApi.myStatus().then(r => active && setKycStatus(r.kyc?.status ?? null)).catch(() => active && setKycStatus(null));
    creditsApi.mine().then(r => active && setCredits(r.credits ?? [])).catch(() => active && setCredits([]));
    return () => { active = false; };
  }, []));

  const loading = plotsLoading || kycStatus === undefined || credits === null;
  const journey = useMemo(
    () => (loading ? null : buildJourney({ user, kycStatus, plots, credits })),
    [loading, user, kycStatus, plots, credits],
  );

  if (loading) {
    return (
      <Card>
        <View style={{ flexDirection: 'row', gap: t.space.lg, alignItems: 'center' }}>
          <Skeleton width={64} height={64} radius={32} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="40%" height={12} />
            <Skeleton width="75%" height={18} />
          </View>
        </View>
      </Card>
    );
  }
  if (!journey.current) return null; // all done — nothing to nag about

  const { steps, doneCount, current } = journey;
  const total = steps.length;
  const go = () => {
    const [route, params] = current.route;
    navigation.navigate(route, params);
  };

  return (
    <Animated.View entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.slow)} layout={LinearTransition.duration(t.motion.base)}>
      <Card style={{ borderColor: current.state === 'action' ? c.primary : c.border, borderWidth: current.state === 'action' ? 1.5 : 1 }}>
        <View style={{ flexDirection: 'row', gap: t.space.lg, alignItems: 'center' }}>
          <ProgressRing value={doneCount / total} size={64} tone="primary" accessibilityLabel={tr('{{n}} of {{total}} steps done', { n: doneCount, total })}>
            <Text variant="label">{doneCount}/{total}</Text>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Text variant="overline" color={current.state === 'waiting' ? 'warning' : 'primary'}>
              {current.state === 'waiting' ? tr('In progress') : tr('Your next step')}
            </Text>
            <Text variant="h3" style={{ marginTop: 2 }}>{current.title}</Text>
          </View>
        </View>

        {!!current.body && <Text variant="small" color="textSecondary" style={{ marginTop: t.space.md }}>{current.body}</Text>}

        {current.cta && current.state !== 'locked' && (
          <View style={{ marginTop: t.space.lg }}>
            <Button
              title={current.cta}
              iconRight={ArrowRight}
              size="md"
              variant={current.state === 'waiting' ? 'secondary' : 'primary'}
              onPress={go}
            />
          </View>
        )}

        <Pressable
          onPress={() => setExpanded(v => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          hitSlop={8}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 40, marginTop: t.space.sm }}
        >
          <Text variant="label" color="primary">{expanded ? tr('Hide all steps') : tr('See all steps')}</Text>
          {expanded ? <ChevronUp size={16} color={c.primary} /> : <ChevronDown size={16} color={c.primary} />}
        </Pressable>

        {expanded && (
          <Animated.View entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.base)} style={{ marginTop: t.space.xs }}>
            {steps.map(s => <StepRow key={s.key} step={s} isCurrent={s.key === current.key} />)}
          </Animated.View>
        )}
      </Card>
    </Animated.View>
  );
}
