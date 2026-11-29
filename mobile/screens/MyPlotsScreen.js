import React, { useCallback, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { plotsApi, creditsApi } from '../services/api';
import {
  Screen, Card, Text, StatusBadge, ChipGroup, StatTile, StatRow, ProgressBar, SkeletonList,
  EmptyState, ErrorState, IconButton, FAB, Appear, SectionHeader, useTabBarSpace, statusLabel,
} from '../components/ui';
import { Bell, Plus, Wallet, ChevronRight, MapPin, Satellite, Flag, LandPlot, BadgeCheck, Clock } from '../components/ui/icons';
import PlotImage from '../components/brand/PlotImage';
import NextStepCard from '../components/farmer/NextStepCard';
import useResource from '../components/greentrade/useResource';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import { k, tr } from '../services/i18n';
import { localizedReasons } from '../services/serverText';
import { money, acres, greeting, firstName } from '../services/format';

const FILTERS = [
  { key: 'all', label: k('All') },
  { key: 'verified', label: k('Verified') },
  { key: 'pending', label: k('Pending') },
  { key: 'flagged', label: k('Needs review') },
  { key: 'rejected', label: k('Rejected') },
];

function EarningsBanner({ summary, onPress }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <Card variant="tinted" tone="primary" onPress={onPress} accessibilityLabel={tr('Your earnings: {{amount}} received. Open earnings', { amount: money(summary.total_earned) })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Wallet size={22} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="caption" style={{ color: c.onPrimarySoft }}>{tr('Total received')}</Text>
          <Text variant="h2" style={{ color: c.onPrimarySoft }}>{money(summary.total_earned)}</Text>
        </View>
        <ChevronRight size={22} color={c.onPrimarySoft} />
      </View>
      <View style={{ flexDirection: 'row', gap: t.space.xl, marginTop: t.space.md }}>
        {Number(summary.total_pending) > 0 && (
          <Text variant="small" style={{ color: c.onPrimarySoft }}>
            <Text variant="bodyStrong" style={{ color: c.onPrimarySoft }}>{money(summary.total_pending)}</Text> {tr('on the way')}
          </Text>
        )}
        <Text variant="small" style={{ color: c.onPrimarySoft }}>
          <Text variant="bodyStrong" style={{ color: c.onPrimarySoft }}>{summary.total_sales}</Text> {tr('credits sold')}
        </Text>
      </View>
    </Card>
  );
}

function PlotCard({ item, onOpen }) {
  const t = useTheme();
  const c = t.colors;
  const photoRef = useRef(null);
  // Server reasons render in the user's language when the row carries codes
  const flags = localizedReasons(item.flag_reasons, item.flag_codes);
  const confidence = item.confidence_score != null ? Number(item.confidence_score) : null;
  // Measure the photo so the detail screen can expand it from exactly here.
  const open = () => {
    if (!photoRef.current) return onOpen(item, null);
    photoRef.current.measureInWindow((x, y, width, height) => {
      onOpen(item, width > 0 ? { x, y, width, height, radius: t.radius.xl } : null);
    });
  };
  return (
    <Card
      padding={0}
      style={{ overflow: 'hidden' }}
      onPress={open}
      accessibilityLabel={tr('{{name}}, {{status}}. Open plot details', { name: item.record_ref || item.bamboo_species || tr('Plot'), status: statusLabel(item.status) })}
    >
      <View ref={photoRef} collapsable={false}>
        <PlotImage url={item.document_url} height={150} radius={0}>
          <View style={{ position: 'absolute', top: t.space.md, left: t.space.md }}>
            <View style={{ backgroundColor: c.surface, borderRadius: t.radius.pill }}>
              <StatusBadge status={item.status} />
            </View>
          </View>
        </PlotImage>
      </View>
      <View style={{ padding: t.space.lg }}>
        <Text variant="h3" numberOfLines={1}>{item.record_ref || item.bamboo_species || tr('Registered plot')}</Text>
        <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>
          {[item.bamboo_species, acres(item.claimed_area_acres)].filter(Boolean).join(' · ')}
        </Text>
        {!!item.region && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
            <MapPin size={14} color={c.textSecondary} />
            <Text variant="small" color="textSecondary">{item.region}</Text>
          </View>
        )}

        {(confidence != null || item.ndvi_value != null) && (
          <View style={{ flexDirection: 'row', gap: t.space.lg, marginTop: t.space.lg }}>
            {confidence != null && (
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text variant="caption" color="textSecondary">{tr('Confidence')}</Text>
                  <Text variant="caption">{confidence}/100</Text>
                </View>
                <ProgressBar value={confidence / 100} tone={confidence >= 70 ? 'success' : confidence >= 40 ? 'warning' : 'error'} height={6} accessibilityLabel={tr('Confidence {{n}} out of 100', { n: confidence })} />
              </View>
            )}
            {item.ndvi_value != null && (
              <View style={{ alignItems: 'flex-end' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Satellite size={14} color={c.textSecondary} />
                  <Text variant="caption" color="textSecondary">{tr('Plant health')}</Text>
                </View>
                <Text variant="bodyStrong">{Number(item.ndvi_value).toFixed(2)}</Text>
              </View>
            )}
          </View>
        )}

        {flags.length > 0 && (
          <View style={{ marginTop: t.space.lg, backgroundColor: c.warningSoft, borderRadius: t.radius.md, padding: t.space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Flag size={14} color={c.onWarningSoft} />
              <Text variant="label" style={{ color: c.onWarningSoft }}>{tr('Waiting for an admin to check')}</Text>
            </View>
            {flags.map((reason, i) => (
              <Text key={i} variant="small" style={{ color: c.onWarningSoft }}>• {reason}</Text>
            ))}
          </View>
        )}
      </View>
    </Card>
  );
}

export default function MyPlotsScreen({ navigation, user }) {
  const t = useTheme();
  const tabSpace = useTabBarSpace();
  const { notifications } = useBadges();
  const { data: plots, loading, refreshing, error, reload, refresh } = useResource(plotsApi.mine, 'plots');
  const [filter, setFilter] = useState('all');
  const [earningSummary, setEarningSummary] = useState(null);

  // Refresh the earnings banner every time Home is shown
  useFocusEffect(useCallback(() => {
    let active = true;
    creditsApi.earnings().then(res => { if (active) setEarningSummary(res.summary); }).catch(() => {});
    return () => { active = false; };
  }, []));

  const counts = useMemo(() => {
    const by = s => plots.filter(p => p.status === s).length;
    return { all: plots.length, verified: by('verified'), pending: by('pending'), flagged: by('flagged'), rejected: by('rejected') };
  }, [plots]);
  const visible = plots.filter(p => filter === 'all' || p.status === filter);
  const add = () => navigation.navigate(user.cnic ? 'LandRegistration' : 'ProfileSetup');
  const openPlot = (plot, origin) => navigation.navigate('PlotDetail', { plotId: plot.id, plot, origin });
  const hasEarnings = earningSummary && (Number(earningSummary.total_earned) > 0 || Number(earningSummary.total_pending) > 0);

  return (
    <Screen
      eyebrow={greeting()}
      title={firstName(user.name) || tr('Your farm')}
      subtitle={tr("Here's how your land is doing.")}
      tabBar
      refreshing={refreshing}
      onRefresh={refresh}
      actions={<IconButton icon={Bell} badge={notifications} accessibilityLabel={tr('Notifications')} onPress={() => navigation.navigate('Notifications')} />}
      overlay={<FAB icon={Plus} label={tr('Register land')} onPress={add} bottom={tabSpace} />}
    >
      <NextStepCard user={user} plots={plots} plotsLoading={loading} navigation={navigation} />

      {hasEarnings && (
        <Appear index={0}>
          <EarningsBanner summary={earningSummary} onPress={() => navigation.navigate('Earnings')} />
        </Appear>
      )}

      <Appear index={1}>
        <StatRow style={{ marginTop: hasEarnings ? t.space.xs : 0 }}>
          <StatTile icon={LandPlot} label={tr('Registered plots')} value={loading ? '–' : counts.all} />
          <StatTile icon={BadgeCheck} tone="success" label={tr('Verified')} value={loading ? '–' : counts.verified} />
          <StatTile icon={Clock} tone="warning" label={tr('In review')} value={loading ? '–' : counts.pending + counts.flagged} />
        </StatRow>
      </Appear>

      <SectionHeader title={tr('My plots')} style={{ marginTop: t.space.sm }} />
      {plots.length > 0 && (
        <ChipGroup
          options={FILTERS.map(f => ({ ...f, label: tr(f.label), count: counts[f.key] }))}
          value={filter}
          onChange={setFilter}
          inset={t.space.xl}
          style={{ marginBottom: t.space.lg, marginHorizontal: -t.space.xl }}
        />
      )}

      <ErrorState error={error} onRetry={reload} inline={plots.length > 0} />
      {loading && <SkeletonList count={2} image lines={2} />}

      {!loading && visible.map((item, i) => (
        <Appear key={item.id} index={i}>
          <PlotCard item={item} onOpen={openPlot} />
        </Appear>
      ))}

      {!loading && !error && !visible.length && (
        plots.length ? (
          <EmptyState
            compact
            scene="sprout"
            title={tr('No plots with this status')}
            message={tr('Try a different filter to see your other plots.')}
            secondaryLabel={tr('Show all plots')}
            onSecondary={() => setFilter('all')}
          />
        ) : (
          <EmptyState
            scene="field"
            title={tr('Your greener future starts here')}
            message={tr("Register your first plot of land. We'll verify it by satellite and turn your bamboo into credits.")}
            actionLabel={tr('Register land')}
            onAction={add}
          />
        )
      )}
      <View style={{ height: 72 }} />
    </Screen>
  );
}
