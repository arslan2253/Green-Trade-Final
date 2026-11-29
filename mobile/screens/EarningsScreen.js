import React from 'react';
import { View } from 'react-native';
import { creditsApi } from '../services/api';
import {
  Screen, Card, Text, StatusBadge, ProgressBar, SkeletonList, EmptyState, ErrorState, Appear, SectionHeader, Divider, Skeleton,
} from '../components/ui';
import { Wallet, Building2, Calendar, Leaf } from '../components/ui/icons';
import useResource from '../components/greentrade/useResource';
import { useTheme } from '../theme';
import { money, date, toNumber } from '../services/format';

import { tr } from '../services/i18n';
const EMPTY = { earnings: [], summary: { total_sales: 0, total_earned: 0, total_pending: 0 } };
const selectEarnings = res => ({
  earnings: res.earnings ?? [],
  summary: res.summary ?? EMPTY.summary,
});

function SummaryHero({ summary, loading }) {
  const t = useTheme();
  const c = t.colors;
  const earned = toNumber(summary.total_earned);
  const pending = toNumber(summary.total_pending);
  const total = earned + pending;
  return (
    <Card style={{ backgroundColor: c.inverseSurface, borderColor: c.inverseSurface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
        <Wallet size={18} color={c.onInverse} />
        <Text variant="label" style={{ color: c.onInverse, opacity: 0.85 }}>{tr('Total received')}</Text>
      </View>
      {loading
        ? <Skeleton width={160} height={36} style={{ marginTop: t.space.sm }} />
        : <Text variant="display" style={{ color: c.onInverse, marginTop: t.space.xs }} accessibilityLabel={tr('Total received {{amount}}', { amount: money(earned) })}>{money(earned)}</Text>}

      <ProgressBar
        value={total > 0 ? earned / total : 0}
        tone="accent"
        height={8}
        style={{ marginTop: t.space.lg, backgroundColor: c.textTertiary }}
        accessibilityLabel={tr('Share of earnings already paid out')}
      />
      <View style={{ flexDirection: 'row', marginTop: t.space.lg }}>
        <View style={{ flex: 1 }}>
          <Text variant="caption" style={{ color: c.onInverse, opacity: 0.75 }}>{tr('On the way')}</Text>
          <Text variant="title" style={{ color: c.onInverse }}>{money(pending)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="caption" style={{ color: c.onInverse, opacity: 0.75 }}>{tr('Credits sold')}</Text>
          <Text variant="title" style={{ color: c.onInverse }}>{summary.total_sales}</Text>
        </View>
      </View>
    </Card>
  );
}

function EarningCard({ item }) {
  const t = useTheme();
  const c = t.colors;
  const paid = item.payout_status === 'paid';
  const farmerAmt = item.farmer_amount != null ? item.farmer_amount : toNumber(item.listed_price) * 0.8;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: paid ? c.successSoft : c.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Leaf size={20} color={paid ? c.onSuccessSoft : c.onWarningSoft} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title">{item.bamboo_species || tr('Carbon credit')}</Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>{[item.record_ref, item.region].filter(Boolean).join(' · ')}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="h3" color={paid ? 'success' : 'text'}>{money(farmerAmt)}</Text>
          <Text variant="caption" color="textSecondary">{tr('of {{price}}', { price: money(item.listed_price) })}</Text>
        </View>
      </View>
      <Divider style={{ marginVertical: t.space.md }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.md }}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Building2 size={14} color={c.textSecondary} />
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {item.buyer_name || tr('Buyer')}{item.buyer_organization ? ` · ${item.buyer_organization}` : ''}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} color={c.textSecondary} />
            <Text variant="caption" color="textSecondary">{tr('Sold {{date}}', { date: date(item.sold_at) })}</Text>
          </View>
        </View>
        <StatusBadge status={paid ? 'paid' : 'processing'} label={paid ? tr('Paid out') : tr('Payout on the way')} />
      </View>
    </Card>
  );
}

export default function EarningsScreen({ navigation }) {
  const t = useTheme();
  const { data, loading, refreshing, error, reload, refresh } = useResource(creditsApi.earnings, selectEarnings, EMPTY);
  const { earnings, summary } = data;

  return (
    <Screen
      eyebrow="80% of every sale is yours"
      title={tr('Earnings')}
      tabBar
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {error && !earnings.length ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          <Appear index={0}><SummaryHero summary={summary} loading={loading} /></Appear>
          <ErrorState error={error} onRetry={reload} inline />

          {(loading || earnings.length > 0) && <SectionHeader title={tr('Sales')} subtitle={tr('Payouts go to the bank account in your profile.')} />}
          {loading && <SkeletonList count={2} lines={2} />}
          {!loading && earnings.map((item, i) => (
            <Appear key={item.id} index={i + 1}><EarningCard item={item} /></Appear>
          ))}

          {!loading && !error && earnings.length === 0 && (
            <EmptyState
              compact
              scene="coins"
              title={tr('No earnings yet')}
              message={tr('When a business buys one of your listed credits, the sale and your payout appear here.')}
              actionLabel={tr('View my credits')}
              onAction={() => navigation.navigate('MyCredits')}
            />
          )}
        </>
      )}
    </Screen>
  );
}
