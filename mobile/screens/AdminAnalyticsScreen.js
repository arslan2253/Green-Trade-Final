import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { adminApi } from '../services/api';
import { Card, Text, StatTile, StatRow, SectionHeader, SkeletonList, ErrorState, Appear, StatusBadge } from '../components/ui';
import { Leaf, CircleDollarSign, Users, Building2, Tag, Wallet } from '../components/ui/icons';
import { useTheme } from '../theme';
import { money, toNumber, time } from '../services/format';
import { tr } from '../services/i18n';

const fmt = (v, unit = '') => `${Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { maximumFractionDigits: 1 })}${unit}`;

/**
 * Horizontal bar chart — one series, one hue (title names it, so no legend).
 * Thin bars, 4px rounded data-end anchored at the baseline, values in text ink.
 */
function HBarChart({ data, valueKey, labelKey, unit = '', title }) {
  const t = useTheme();
  const c = t.colors;
  if (!data?.length) return null;
  const rows = data.map(d => ({ label: d[labelKey] || '—', value: toNumber(d[valueKey]) }));
  const max = Math.max(...rows.map(r => r.value), 1);
  return (
    <View accessible accessibilityLabel={tr('{{title}}: {{values}}', { title, values: rows.map(r => `${r.label} ${fmt(r.value, unit)}`).join('; ') })} style={{ gap: t.space.md }}>
      {rows.map((r, i) => (
        <View key={i}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text variant="small" numberOfLines={1} style={{ flex: 1 }}>{r.label}</Text>
            <Text variant="label">{fmt(r.value, unit)}</Text>
          </View>
          <View style={{ height: 10, borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, height: 10, backgroundColor: c.primary, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Column chart for change over time (monthly revenue). Recessive baseline, labels in text ink. */
function ColumnChart({ data, valueKey, labelKey, title, format }) {
  const t = useTheme();
  const c = t.colors;
  if (!data?.length) return null;
  const rows = data.map(d => ({ label: String(d[labelKey] ?? ''), value: toNumber(d[valueKey]) }));
  const max = Math.max(...rows.map(r => r.value), 1);
  const H = 140;
  const peak = rows.reduce((best, r, i) => (r.value > rows[best].value ? i : best), 0);
  return (
    <View accessible accessibilityLabel={tr('{{title}}: {{values}}', { title, values: rows.map(r => `${r.label} ${format(r.value)}`).join('; ') })}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: H + 22, borderBottomWidth: 1, borderBottomColor: c.border }}>
        {rows.map((r, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {i === peak && <Text variant="caption" style={{ marginBottom: 4 }} numberOfLines={1} maxFontSizeMultiplier={1.1}>{format(r.value)}</Text>}
            <View style={{ width: '72%', maxWidth: 28, height: Math.max(3, (r.value / max) * H), backgroundColor: c.primary, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
        {rows.map((r, i) => (
          <Text key={i} variant="caption" color="textSecondary" align="center" numberOfLines={1} style={{ flex: 1, fontSize: 11 }} maxFontSizeMultiplier={1.1}>
            {r.label.length > 5 ? r.label.slice(-5) : r.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function AdminAnalyticsScreen() {
  const t = useTheme();
  const c = t.colors;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (mode) => {
    if (mode === 'refresh') setRefreshing(true);
    try { setData(await adminApi.analytics()); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.surface} />;
  const pad = { padding: t.space.xl, paddingBottom: t.space['3xl'] };

  if (loading) return <ScrollView contentContainerStyle={pad}><SkeletonList count={3} lines={3} /></ScrollView>;
  if (error && !data) return <ScrollView contentContainerStyle={pad} refreshControl={refreshControl}><ErrorState error={error} onRetry={() => load('refresh')} /></ScrollView>;

  const { overview = {}, co2_by_region, revenue_by_month, top_species, queue_breakdown } = data || {};
  const q = {};
  (queue_breakdown || []).forEach(r => { q[r.status] = parseInt(r.count, 10) || 0; });

  return (
    <ScrollView contentContainerStyle={pad} refreshControl={refreshControl}>
      <ErrorState error={error} onRetry={() => load('refresh')} inline />

      <Appear index={0}>
        <SectionHeader title={tr('Platform overview')} style={{ marginTop: 0 }} />
        <StatRow>
          <StatTile icon={Leaf} label={tr('Tonnes of CO₂')} value={fmt(toNumber(overview.total_co2_tons))} />
          <StatTile icon={CircleDollarSign} tone="info" label={tr('Platform revenue')} value={money(overview.total_revenue_usd, { compact: true })} />
        </StatRow>
        <StatRow>
          <StatTile icon={Users} tone="neutral" label={tr('Farmers')} value={overview.total_farmers ?? 0} />
          <StatTile icon={Building2} tone="neutral" label={tr('Buyers')} value={overview.total_buyers ?? 0} />
        </StatRow>
        <StatRow>
          <StatTile icon={Tag} tone="accent" label={tr('Credits sold')} value={overview.sold_credits ?? 0} hint={tr('of {{count}} issued', { count: overview.total_credits ?? 0 })} />
          <StatTile icon={Wallet} tone="warning" label={tr('Payouts owed')} value={money(overview.pending_payouts_usd, { compact: true })} />
        </StatRow>
      </Appear>

      <Appear index={1}>
        <SectionHeader title={tr('Verification queue')} />
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.lg }}>
            {['pending', 'flagged', 'verified', 'rejected'].map(s => (
              <View key={s} style={{ minWidth: '40%', flex: 1, gap: 6 }}>
                <Text variant="number">{q[s] || 0}</Text>
                <StatusBadge status={s} size="sm" />
              </View>
            ))}
          </View>
        </Card>
      </Appear>

      {co2_by_region?.length > 0 && (
        <Appear index={2}>
          <SectionHeader title={tr('CO₂ captured by region')} subtitle={tr('Tonnes')} />
          <Card><HBarChart data={co2_by_region} valueKey="co2_tons" labelKey="region" unit=" t" title={tr('CO₂ captured by region')} /></Card>
        </Appear>
      )}

      {revenue_by_month?.length > 0 && (
        <Appear index={3}>
          <SectionHeader title={tr('Monthly revenue')} subtitle={tr('USD · peak month labelled')} />
          <Card><ColumnChart data={revenue_by_month} valueKey="revenue_usd" labelKey="month" title={tr('Monthly revenue')} format={v => money(v, { compact: true })} /></Card>
        </Appear>
      )}

      {top_species?.length > 0 && (
        <Appear index={4}>
          <SectionHeader title={tr('Top species by CO₂')} subtitle={tr('Tonnes')} />
          <Card>
            <HBarChart data={top_species} valueKey="co2_tons" labelKey="bamboo_species" unit=" t" title={tr('Top species by CO₂')} />
            <View style={{ marginTop: t.space.lg, gap: 6 }}>
              {top_species.map((sp, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="caption" color="textSecondary">{sp.bamboo_species}</Text>
                  <Text variant="caption" color="textSecondary">{tr('{{n}} plots · avg NDVI {{ndvi}}', { n: sp.plot_count, ndvi: Number.isFinite(parseFloat(sp.avg_ndvi)) ? parseFloat(sp.avg_ndvi).toFixed(2) : '—' })}</Text>
                </View>
              ))}
            </View>
          </Card>
        </Appear>
      )}

      <Text variant="caption" color="textTertiary" align="center" style={{ marginTop: t.space.md }}>
        {tr('Updated {{time}}', { time: data?.generated_at ? time(data.generated_at) : '—' })}
      </Text>
    </ScrollView>
  );
}
