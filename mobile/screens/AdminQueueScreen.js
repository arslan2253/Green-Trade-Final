import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { plotsApi, adminApi, clearSession, notificationsApi, kycApi } from '../services/api';
import {
  Card, Text, Button, IconButton, PressableScale, StatusBadge, StatTile, ChipGroup, InfoRow, SkeletonList,
  EmptyState, ErrorState, Appear, useDialog, useToast, SkeletonRow,
} from '../components/ui';
import {
  ClipboardList, Wallet, IdCard, Scale, ChartColumn, FileText, Bell, Settings, LogOut, Flag, TriangleAlert, Satellite,
  Check, X, BadgeCheck, Clock, Receipt, FileText as DocIcon,
} from '../components/ui/icons';
import { BrandMark } from '../components/brand';
import PlotImage, { isImageUrl } from '../components/brand/PlotImage';
import ReportsScreen from './ReportsScreen';
import AdminAnalyticsScreen from './AdminAnalyticsScreen';
import AdminDisputesScreen from './AdminDisputesScreen';
import AdminKYCScreen from './AdminKYCScreen';
import { NotifRow } from './NotificationsScreen';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import { money, acres, date } from '../services/format';
import { k, tr, trp } from '../services/i18n';

const TABS = [
  { key: 'queue', label: k('Queue'), icon: ClipboardList },
  { key: 'payouts', label: k('Payouts'), icon: Wallet },
  { key: 'kyc', label: k('KYC'), icon: IdCard },
  { key: 'disputes', label: k('Disputes'), icon: Scale },
  { key: 'analytics', label: k('Analytics'), icon: ChartColumn },
  { key: 'reports', label: k('Reports'), icon: FileText },
  { key: 'notifications', label: k('Alerts'), icon: Bell },
];

// ── Plant-health helpers (status colours always paired with a label) ─────────
function health(v, c) {
  if (v == null) return { label: k('Not checked'), fg: c.textSecondary, bg: c.surfaceAlt };
  if (v >= 0.6) return { label: k('Healthy'), fg: c.onSuccessSoft, bg: c.successSoft, bar: c.success };
  if (v >= 0.4) return { label: k('Moderate'), fg: c.onWarningSoft, bg: c.warningSoft, bar: c.warning };
  return { label: k('Low'), fg: c.onErrorSoft, bg: c.errorSoft, bar: c.error };
}

const AGE_CHECK = {
  verified: ['success', k('Age matches satellite history')],
  inconsistent: ['error', k("Age doesn't match satellite history")],
  insufficient_data: ['warning', k('Not enough satellite data')],
  skipped: ['neutral', k('Age not checked')],
};

function NdviHistory({ readings, ageVerified, claimedAge }) {
  const t = useTheme();
  const c = t.colors;
  const available = (readings || []).filter(r => r.available && r.ndvi !== null);
  if (!available.length) return null;
  const max = Math.max(...available.map(r => r.ndvi), 0.9);
  const [tone, label] = AGE_CHECK[ageVerified] || AGE_CHECK.skipped;
  const toneBg = { success: c.successSoft, error: c.errorSoft, warning: c.warningSoft, neutral: c.surfaceAlt }[tone];
  const toneFg = { success: c.onSuccessSoft, error: c.onErrorSoft, warning: c.onWarningSoft, neutral: c.textSecondary }[tone];
  return (
    <View style={{ marginTop: t.space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: toneBg, borderRadius: t.radius.pill, paddingVertical: 4, paddingHorizontal: 10 }}>
        <Satellite size={13} color={toneFg} />
        <Text variant="caption" style={{ color: toneFg }}>{tr(label)}{claimedAge ? ` · ${tr('claimed {{n}} yr', { n: claimedAge })}` : ''}</Text>
      </View>
      <View
        accessible
        accessibilityLabel={tr('Plant health history: {{values}}', { values: available.map(r => `${r.date.slice(0, 7)} ${r.ndvi.toFixed(2)}`).join(', ') })}
        style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 72, marginTop: t.space.md, paddingBottom: 2, borderBottomWidth: 1, borderBottomColor: c.border }}
      >
        {available.map((r, i) => {
          const h = health(r.ndvi, c);
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <View style={{ width: '70%', maxWidth: 16, height: Math.max(4, (r.ndvi / max) * 60), backgroundColor: h.bar, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
        {available.map((r, i) => (
          <Text key={i} variant="caption" color="textTertiary" align="center" style={{ flex: 1, fontSize: 10 }} maxFontSizeMultiplier={1}>
            {r.date.slice(5, 7)}/{r.date.slice(2, 4)}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: t.space.md, marginTop: t.space.sm }}>
        {[[tr('Healthy'), c.success], [tr('Moderate'), c.warning], [tr('Low'), c.error]].map(([l, col]) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: col }} />
            <Text variant="caption" color="textSecondary">{l}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Queue card ───────────────────────────────────────────────────────────────
function PlotCard({ item, onReview }) {
  const t = useTheme();
  const c = t.colors;
  const [open, setOpen] = useState(false);
  const urls = item.document_urls?.length ? item.document_urls : item.document_url ? [item.document_url] : [];
  const images = urls.filter(isImageUrl);
  const docs = urls.filter(u => !isImageUrl(u));
  const h = health(item.ndvi_value, c);
  const reviewable = item.status === 'pending' || item.status === 'flagged';

  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      <PlotImage url={images[0]} height={160} radius={0}>
        <View style={{ position: 'absolute', top: t.space.md, left: t.space.md, backgroundColor: c.surface, borderRadius: t.radius.pill }}>
          <StatusBadge status={item.status} />
        </View>
      </PlotImage>
      {images.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space.sm, padding: t.space.md, paddingBottom: 0 }}>
          {images.slice(1).map((u, i) => (
            <Image key={i} source={{ uri: u }} style={{ width: 84, height: 64, borderRadius: t.radius.sm, backgroundColor: c.skeleton }} contentFit="cover" />
          ))}
        </ScrollView>
      )}

      <View style={{ padding: t.space.lg }}>
        <Text variant="h3">{item.record_ref || item.bamboo_species || tr('Plot')}</Text>
        <Text variant="small" color="textSecondary">{[item.bamboo_species, acres(item.claimed_area_acres)].filter(Boolean).join(' · ')}</Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm, marginTop: t.space.md }}>
          {item.ndvi_value != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: h.bg, borderRadius: t.radius.pill, paddingVertical: 4, paddingHorizontal: 10 }}>
              <Satellite size={13} color={h.fg} />
              <Text variant="caption" style={{ color: h.fg }}>NDVI {item.ndvi_value} · {tr(h.label)}</Text>
            </View>
          )}
          {item.confidence_score != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.surfaceAlt, borderRadius: t.radius.pill, paddingVertical: 4, paddingHorizontal: 10 }}>
              <BadgeCheck size={13} color={c.textSecondary} />
              <Text variant="caption" color="textSecondary">{tr('Confidence {{n}}/100', { n: item.confidence_score })}</Text>
            </View>
          )}
        </View>

        {item.flag_reasons?.length > 0 && (
          <View style={{ marginTop: t.space.md, backgroundColor: c.errorSoft, borderRadius: t.radius.md, padding: t.space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Flag size={14} color={c.onErrorSoft} />
              <Text variant="label" style={{ color: c.onErrorSoft }}>{tr('Flags to check')}</Text>
            </View>
            {item.flag_reasons.map((r, i) => <Text key={i} variant="small" style={{ color: c.onErrorSoft }}>• {r}</Text>)}
          </View>
        )}
        {item.warning_reasons?.length > 0 && (
          <View style={{ marginTop: t.space.sm, backgroundColor: c.warningSoft, borderRadius: t.radius.md, padding: t.space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <TriangleAlert size={14} color={c.onWarningSoft} />
              <Text variant="label" style={{ color: c.onWarningSoft }}>{tr('Notes')}</Text>
            </View>
            {item.warning_reasons.map((r, i) => <Text key={i} variant="small" style={{ color: c.onWarningSoft }}>• {r}</Text>)}
          </View>
        )}

        <Button
          title={tr(open ? 'Hide details' : 'Show details')}
          variant="ghost"
          size="sm"
          fullWidth={false}
          onPress={() => setOpen(v => !v)}
          accessibilityHint={tr('Shows farmer, region and satellite history')}
          style={{ marginTop: t.space.sm, paddingHorizontal: 0 }}
        />
        {open && (
          <View>
            <InfoRow label={tr('Farmer')} value={item.farmer_name} />
            <InfoRow label={tr('Email')} value={item.farmer_email} />
            <InfoRow label={tr('Owner on file')} value={item.owner_name_on_file} />
            <InfoRow label={tr('Region')} value={item.region} last={!docs.length} />
            {docs.map((u, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingVertical: t.space.sm }}>
                <DocIcon size={16} color={c.textSecondary} />
                <Text variant="small" color="textSecondary" numberOfLines={1} style={{ flex: 1 }}>{u.split('/').pop()}</Text>
              </View>
            ))}
            <NdviHistory readings={item.ndvi_history} ageVerified={item.age_verified} claimedAge={item.age_years} />
          </View>
        )}

        {!!item.review_comment && (
          <View style={{ marginTop: t.space.md, backgroundColor: c.surfaceAlt, borderRadius: t.radius.md, padding: t.space.md }}>
            <Text variant="label" color="textSecondary">{tr('Note from our team')}</Text>
            <Text variant="small" style={{ marginTop: 2 }}>{item.review_comment}</Text>
          </View>
        )}

        {reviewable && (
          <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.lg }}>
            <View style={{ flex: 1 }}><Button title={tr('Reject')} icon={X} variant="destructiveSoft" size="md" onPress={() => onReview(item, 'reject')} /></View>
            <View style={{ flex: 1 }}><Button title={tr('Approve')} icon={Check} size="md" onPress={() => onReview(item, 'approve')} /></View>
          </View>
        )}
      </View>
    </Card>
  );
}

// ── Payout card ──────────────────────────────────────────────────────────────
function PayoutCard({ item, paying, rechecking, ndvi, onMarkPaid, onRecheck }) {
  const t = useTheme();
  const c = t.colors;
  const isPaid = item.payout_status === 'paid';
  const farmerAmt = item.farmer_amount ?? (item.listed_price * 0.8);
  const platformAmt = item.admin_amount ?? (item.listed_price * 0.2);
  const n = ndvi;
  const nh = n ? health(n.latest_ndvi, c) : null;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="title">{item.bamboo_species}</Text>
          <Text variant="small" color="textSecondary">{tr('Sold {{date}}', { date: date(item.sold_at) })} · {money(item.listed_price)}</Text>
        </View>
        <StatusBadge status={isPaid ? 'paid' : 'processing'} label={tr(isPaid ? 'Paid' : 'Payout due')} />
      </View>

      <View style={{ marginTop: t.space.md }}>
        <InfoRow label={tr('Buyer')} value={item.buyer_organization ? `${item.buyer_name} (${item.buyer_organization})` : item.buyer_name} />
        <InfoRow label={tr('Farmer')} value={item.farmer_name} />
        <InfoRow label={tr('Pay to account')} value={item.receiving_account || tr('Not on file')} last />
      </View>

      <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.sm }}>
        <View style={{ flex: 1, backgroundColor: c.primarySoft, borderRadius: t.radius.md, padding: t.space.md }}>
          <Text variant="caption" style={{ color: c.onPrimarySoft }}>{tr('Farmer · 80%')}</Text>
          <Text variant="title" style={{ color: c.onPrimarySoft }}>{money(farmerAmt)}</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: t.radius.md, padding: t.space.md }}>
          <Text variant="caption" color="textSecondary">{tr('Platform · 20%')}</Text>
          <Text variant="title">{money(platformAmt)}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.lg }}>
        <View style={{ flex: 1 }}><Button title={tr('Recheck NDVI')} icon={Satellite} variant="secondary" size="md" loading={rechecking} onPress={onRecheck} /></View>
        {!isPaid && <View style={{ flex: 1 }}><Button title={tr('Mark paid')} icon={Check} size="md" loading={paying} onPress={onMarkPaid} /></View>}
      </View>

      {n && (
        <View style={{ marginTop: t.space.md, backgroundColor: nh.bg, borderRadius: t.radius.md, padding: t.space.md }}>
          <Text variant="label" style={{ color: nh.fg }}>{tr('Plant health now: {{label}}', { label: tr(nh.label) })}</Text>
          <Text variant="small" style={{ color: nh.fg, marginTop: 2 }}>
            {tr('Current {{latest}} · baseline {{baseline}} · change {{change}}', { latest: String(n.latest_ndvi), baseline: String(n.baseline_ndvi), change: `${n.change >= 0 ? '+' : ''}${n.change}` })}
          </Text>
        </View>
      )}
    </Card>
  );
}

// ── Alerts tab ───────────────────────────────────────────────────────────────
function AlertsTab() {
  const t = useTheme();
  const { refresh: refreshBadges } = useBadges();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const unread = items.filter(n => !n.is_read).length;

  const load = useCallback(async (mode) => {
    if (mode === 'refresh') setRefreshing(true);
    try { const res = await notificationsApi.list(); setItems(res.notifications ?? []); setError(''); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const markRead = async item => {
    if (item.is_read) return;
    setItems(p => p.map(n => (n.id === item.id ? { ...n, is_read: true } : n)));
    try { await notificationsApi.markRead(item.id); refreshBadges(); } catch {}
  };
  const markAll = async () => {
    setItems(p => p.map(n => ({ ...n, is_read: true })));
    try { await notificationsApi.markAllRead(); refreshBadges(); } catch {}
  };

  return (
    <FlatList
      data={items}
      keyExtractor={i => String(i.id)}
      renderItem={({ item, index }) => <Appear index={index}><NotifRow item={item} onPress={markRead} /></Appear>}
      contentContainerStyle={{ padding: t.space.xl, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={t.colors.primary} colors={[t.colors.primary]} />}
      ListHeaderComponent={(
        <>
          {unread > 0 && <Button title={tr('Mark all {{n}} as read', { n: unread })} icon={Check} variant="secondary" size="sm" fullWidth={false} onPress={markAll} style={{ marginBottom: t.space.lg }} />}
          <ErrorState error={error} onRetry={() => load('refresh')} inline />
          {loading && <><SkeletonRow /><SkeletonRow /><SkeletonRow /></>}
        </>
      )}
      ListEmptyComponent={!loading && !error ? <EmptyState compact scene="calm" title={tr('All caught up')} message={tr('No alerts right now.')} /> : null}
    />
  );
}

// ── Main screen ──────────────────────────────────────────────────────────────
export default function AdminQueueScreen({ navigation, user, onLoggedOut }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const toast = useToast();
  const { notifications: unreadAlerts } = useBadges();
  const [tab, setTab] = useState('queue');
  const [queueFilter, setQueueFilter] = useState('review');
  const [payoutFilter, setPayoutFilter] = useState('due');
  const [plots, setPlots] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [disputeCount, setDisputeCount] = useState(0);
  const [kycPendingCount, setKycPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [payingId, setPayingId] = useState(null);
  const [recheckingId, setRecheckingId] = useState(null);
  const [ndviResults, setNdviResults] = useState({});

  const load = useCallback(async (mode) => {
    if (mode === 'refresh') setRefreshing(true);
    try {
      const [plotsRes, payoutsRes, disputesRes] = await Promise.all([
        plotsApi.all(),
        adminApi.payouts(),
        adminApi.disputes().catch(() => ({ disputes: [] })),
      ]);
      setPlots(plotsRes.plots ?? []);
      setPayouts(payoutsRes.payouts ?? []);
      setDisputeCount((disputesRes.disputes ?? []).length);
      setError('');
      kycApi.adminList()
        .then(r => setKycPendingCount((r.submissions ?? []).filter(s => s.status === 'pending').length))
        .catch(() => {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const counts = useMemo(() => ({
    review: plots.filter(p => p.status === 'pending' || p.status === 'flagged').length,
    verified: plots.filter(p => p.status === 'verified').length,
    rejected: plots.filter(p => p.status === 'rejected').length,
    all: plots.length,
    due: payouts.filter(p => p.payout_status !== 'paid').length,
    paid: payouts.filter(p => p.payout_status === 'paid').length,
  }), [plots, payouts]);

  const queue = plots.filter(p => queueFilter === 'all' ? true
    : queueFilter === 'review' ? (p.status === 'pending' || p.status === 'flagged')
      : p.status === queueFilter);
  const payoutList = payouts.filter(p => payoutFilter === 'all' ? true : payoutFilter === 'paid' ? p.payout_status === 'paid' : p.payout_status !== 'paid');

  async function review(item, action) {
    if (action === 'reject') {
      const comment = await dialog.prompt({
        title: tr('Reason for rejection'),
        message: tr('The farmer will see this. Explain what they need to fix. Write simply — farmers may read this in Urdu.'),
        placeholder: tr("e.g. The photos don't show bamboo on this plot."),
        multiline: true,
        required: true,
        requiredMessage: tr('Please give the farmer a reason.'),
        confirmLabel: tr('Reject plot'),
        destructive: true,
        icon: X,
      });
      if (!comment) return;
      return submitReview(item.id, 'reject', comment);
    }
    const flags = item.flag_reasons || [];
    const notes = item.warning_reasons || [];
    const ok = await dialog.confirm({
      title: tr(flags.length ? 'Approve despite flags?' : 'Approve this plot?'),
      message: flags.length
        ? trp(flags.length, '1 flag:\n{{list}}', '{{count}} flags:\n{{list}}', { list: flags.map(r => `• ${r}`).join('\n') })
        : notes.length
          ? tr('Notes:\n{{list}}\n\nCarbon credits will be issued to the farmer.', { list: notes.map(r => `• ${r}`).join('\n') })
          : tr('The plot will be marked verified and carbon credits issued to the farmer.'),
      confirmLabel: tr('Approve & issue credits'),
      icon: flags.length ? Flag : BadgeCheck,
    });
    if (ok) submitReview(item.id, 'approve', null);
  }

  async function submitReview(id, action, comment) {
    try {
      await plotsApi.review(id, action, comment);
      toast.success(action === 'approve' ? tr('Plot approved') : tr('Plot rejected'), action === 'approve' ? tr('Credits have been issued.') : tr('The farmer has been notified.'));
      load();
    } catch (err) {
      toast.error(tr('Action failed'), err.message);
    }
  }

  async function markPaid(item) {
    const amount = money(item.farmer_amount ?? item.listed_price * 0.8);
    const ok = await dialog.confirm({
      title: tr('Mark {{amount}} as paid?', { amount }),
      message: tr("Only confirm once you've transferred {{amount}} to {{name}}{{account}}.", {
        amount,
        name: item.farmer_name || tr('the farmer'),
        account: item.receiving_account ? tr(' (account {{account}})', { account: item.receiving_account }) : '',
      }),
      confirmLabel: tr("Yes, it's paid"),
      icon: Receipt,
    });
    if (!ok) return;
    setPayingId(item.id);
    try { await adminApi.markPayoutPaid(item.id); toast.success(tr('Payout recorded')); load(); }
    catch (err) { toast.error(tr("Couldn't update the payout"), err.message); }
    finally { setPayingId(null); }
  }

  async function recheck(id) {
    setRecheckingId(id);
    try { const result = await adminApi.recheckNdvi(id); setNdviResults(p => ({ ...p, [id]: result })); }
    catch (err) { toast.error(tr('NDVI recheck failed'), err.message); }
    finally { setRecheckingId(null); }
  }

  async function logout() {
    const ok = await dialog.confirm({ title: tr('Log out?'), message: tr('You can log back in at any time.'), confirmLabel: tr('Log out'), destructive: true, icon: LogOut });
    if (!ok) return;
    await clearSession();
    onLoggedOut();
  }

  const badgeFor = key => (key === 'disputes' ? disputeCount : key === 'notifications' ? unreadAlerts : key === 'kyc' ? kycPendingCount : key === 'queue' ? counts.review : 0);
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.surface} />;

  const header = (
    <View style={{ paddingTop: insets.top, backgroundColor: c.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.xl, height: 60 }}>
        <BrandMark size={32} />
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">{tr('Admin console')}</Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>{user?.name || 'GreenTrade'}</Text>
        </View>
        <IconButton icon={Settings} accessibilityLabel={tr('Settings')} onPress={() => navigation.navigate('Settings')} />
        <IconButton icon={LogOut} accessibilityLabel={tr('Log out')} onPress={logout} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space.sm, paddingHorizontal: t.space.xl, paddingVertical: t.space.sm }}>
        <StatTile icon={Clock} tone="warning" label={tr('Needs review')} value={loading ? '–' : counts.review} onPress={() => { setTab('queue'); setQueueFilter('review'); }} style={{ minWidth: 120 }} />
        <StatTile icon={BadgeCheck} tone="success" label={tr('Verified')} value={loading ? '–' : counts.verified} onPress={() => { setTab('queue'); setQueueFilter('verified'); }} style={{ minWidth: 120 }} />
        <StatTile icon={Wallet} tone="info" label={tr('Payouts due')} value={loading ? '–' : counts.due} onPress={() => { setTab('payouts'); setPayoutFilter('due'); }} style={{ minWidth: 120 }} />
        <StatTile icon={Scale} tone="error" label={tr('Disputes')} value={disputeCount} onPress={() => setTab('disputes')} style={{ minWidth: 120 }} />
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        contentContainerStyle={{ gap: t.space.sm, paddingHorizontal: t.space.xl, paddingTop: t.space.sm, paddingBottom: t.space.md }}
        style={{ borderBottomWidth: 1, borderBottomColor: c.border, flexGrow: 0 }}
      >
        {TABS.map(tb => {
          const active = tab === tb.key;
          const badge = badgeFor(tb.key);
          const IconCmp = tb.icon;
          return (
            <PressableScale
              key={tb.key}
              onPress={() => setTab(tb.key)}
              haptic="select"
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={badge ? tr('{{label}}, {{n}}', { label: tr(tb.label), n: badge }) : tr(tb.label)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: t.radius.pill, backgroundColor: active ? c.primary : c.surface, borderWidth: 1, borderColor: active ? c.primary : c.border }}
            >
              <IconCmp size={16} color={active ? c.onPrimary : c.textSecondary} />
              <Text variant="label" style={{ color: active ? c.onPrimary : c.text }}>{tr(tb.label)}</Text>
              {badge > 0 && (
                <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: active ? c.onPrimary : c.error, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="caption" style={{ fontSize: 11, color: active ? c.primary : c.surface }}>{badge > 99 ? '99+' : badge}</Text>
                </View>
              )}
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );

  const listPad = { padding: t.space.xl, paddingBottom: insets.bottom + t.space['3xl'], flexGrow: 1, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {header}

      {tab === 'queue' && (
        <FlatList
          data={loading ? [] : queue}
          keyExtractor={i => String(i.id)}
          renderItem={({ item, index }) => <Appear index={index}><PlotCard item={item} onReview={review} /></Appear>}
          contentContainerStyle={listPad}
          refreshControl={refreshControl}
          ListHeaderComponent={(
            <>
              <ChipGroup
                options={[
                  { key: 'review', label: tr('Needs review'), count: counts.review },
                  { key: 'verified', label: tr('Verified'), count: counts.verified },
                  { key: 'rejected', label: tr('Rejected'), count: counts.rejected },
                  { key: 'all', label: tr('All'), count: counts.all },
                ]}
                value={queueFilter}
                onChange={setQueueFilter}
                style={{ marginBottom: t.space.lg }}
              />
              <ErrorState error={error} onRetry={() => load('refresh')} inline />
              {loading && <SkeletonList count={2} image lines={2} />}
            </>
          )}
          ListEmptyComponent={!loading ? (
            <EmptyState
              compact
              scene={queueFilter === 'review' ? 'calm' : 'docs'}
              title={queueFilter === 'review' ? tr('Queue is clear') : tr('Nothing here')}
              message={queueFilter === 'review' ? tr('No submissions are waiting for review. Nice work!') : tr('No plots with this status.')}
            />
          ) : null}
        />
      )}

      {tab === 'payouts' && (
        <FlatList
          data={loading ? [] : payoutList}
          keyExtractor={i => String(i.id)}
          renderItem={({ item, index }) => (
            <Appear index={index}>
              <PayoutCard
                item={item}
                paying={payingId === item.id}
                rechecking={recheckingId === item.id}
                ndvi={ndviResults[item.id]}
                onMarkPaid={() => markPaid(item)}
                onRecheck={() => recheck(item.id)}
              />
            </Appear>
          )}
          contentContainerStyle={listPad}
          refreshControl={refreshControl}
          ListHeaderComponent={(
            <>
              <ChipGroup
                options={[{ key: 'due', label: tr('Due'), count: counts.due }, { key: 'paid', label: tr('Paid'), count: counts.paid }, { key: 'all', label: tr('All'), count: payouts.length }]}
                value={payoutFilter}
                onChange={setPayoutFilter}
                style={{ marginBottom: t.space.lg }}
              />
              {loading && <SkeletonList count={2} lines={3} />}
            </>
          )}
          ListEmptyComponent={!loading ? <EmptyState compact scene="coins" title={payoutFilter === 'due' ? tr('All payouts are done') : tr('No payouts yet')} message={tr('Sold credits appear here so you can pay farmers their 80%.')} /> : null}
        />
      )}

      {tab === 'kyc' && <AdminKYCScreen />}
      {tab === 'disputes' && <AdminDisputesScreen onChanged={() => load()} />}
      {tab === 'analytics' && <AdminAnalyticsScreen />}
      {tab === 'reports' && <ReportsScreen user={user} embedded />}
      {tab === 'notifications' && <AlertsTab />}
    </View>
  );
}
