import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { adminApi } from '../services/api';
import { Card, Text, Button, TextField, StatusBadge, InfoRow, SkeletonList, EmptyState, ErrorState, Appear, useDialog, useToast } from '../components/ui';
import { Check, Ban, ShieldCheck } from '../components/ui/icons';
import { useTheme } from '../theme';
import { money, tons, date, acres } from '../services/format';
import { tr } from '../services/i18n';

function DisputeCard({ item, onResolve }) {
  const t = useTheme();
  const c = t.colors;
  const dialog = useDialog();
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [busy, setBusy] = useState(null);

  async function act(action) {
    if (!note.trim()) { setNoteError(tr('Write a note first — both parties will see it.')); return; }
    const resolve = action === 'resolve';
    const ok = await dialog.confirm({
      title: tr(resolve ? 'Keep this credit valid?' : 'Revoke this credit?'),
      message: resolve
        ? tr("The buyer's report is dismissed and the credit goes back to sold.")
        : tr('The credit is permanently revoked. Both parties are notified. This can’t be undone.'),
      confirmLabel: tr(resolve ? 'Dismiss report' : 'Revoke credit'),
      destructive: !resolve,
      icon: resolve ? ShieldCheck : Ban,
    });
    if (!ok) return;
    setBusy(action);
    try { await onResolve(item.id, action, note.trim()); }
    finally { setBusy(null); }
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="title">{item.bamboo_species} · {item.record_ref}</Text>
          <Text variant="small" color="textSecondary">{tr('Reported {{date}}', { date: date(item.disputed_at) })}</Text>
        </View>
        <StatusBadge status="disputed" />
      </View>

      <View style={{ marginTop: t.space.md, backgroundColor: c.errorSoft, borderRadius: t.radius.md, padding: t.space.md }}>
        <Text variant="label" style={{ color: c.onErrorSoft }}>{tr("Buyer's reason")}</Text>
        <Text variant="body" style={{ color: c.onErrorSoft, marginTop: 2 }}>{item.dispute_reason}</Text>
      </View>

      <View style={{ marginTop: t.space.sm }}>
        <InfoRow label={tr('Region · area')} value={`${item.region || '—'} · ${acres(item.claimed_area_acres)}`} />
        <InfoRow label={tr('CO₂')} value={tons(item.sequestration_estimate_tons)} />
        <InfoRow label={tr('Sale price')} value={item.listed_price ? money(item.listed_price) : null} />
        <InfoRow label={tr('NDVI')} value={item.baseline_ndvi ?? item.ndvi_value} />
        <InfoRow label={tr('Confidence')} value={item.confidence_score != null ? `${item.confidence_score}/100` : null} />
        <InfoRow label={tr('Farmer')} value={`${item.farmer_name} · ${item.farmer_email}`} />
        <InfoRow label={tr('Buyer')} value={`${item.buyer_name}${item.buyer_organization ? ` (${item.buyer_organization})` : ''} · ${item.buyer_email}`} last />
      </View>

      <View style={{ marginTop: t.space.md }}>
        <TextField
          label={tr('Decision note (required)')}
          multiline
          maxLength={400}
          showCount
          value={note}
          onChangeText={v => { setNote(v); if (noteError) setNoteError(''); }}
          error={noteError}
          helper={tr('Explain your decision. Both the buyer and farmer will see this. Write simply — farmers may read this in Urdu.')}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: t.space.sm }}>
        <View style={{ flex: 1 }}><Button title={tr('Revoke')} icon={Ban} variant="destructiveSoft" size="md" loading={busy === 'revoke'} disabled={!!busy} onPress={() => act('revoke')} /></View>
        <View style={{ flex: 1 }}><Button title={tr('Keep valid')} icon={Check} size="md" loading={busy === 'resolve'} disabled={!!busy} onPress={() => act('resolve')} /></View>
      </View>
    </Card>
  );
}

export default function AdminDisputesScreen({ onChanged }) {
  const t = useTheme();
  const toast = useToast();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (mode) => {
    if (mode === 'refresh') setRefreshing(true);
    try { const res = await adminApi.disputes(); setDisputes(res.disputes ?? []); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function resolve(id, action, note) {
    try {
      const res = await adminApi.resolveDispute(id, action, note);
      toast.success(action === 'resolve' ? tr('Report dismissed') : tr('Credit revoked'), res.message);
      load();
      onChanged?.();
    } catch (err) {
      toast.error(tr("Couldn't update the dispute"), err.message);
    }
  }

  return (
    <FlatList
      data={loading ? [] : disputes}
      keyExtractor={i => String(i.id)}
      renderItem={({ item, index }) => <Appear index={index}><DisputeCard item={item} onResolve={resolve} /></Appear>}
      contentContainerStyle={{ padding: t.space.xl, paddingBottom: t.space['3xl'], flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={t.colors.primary} colors={[t.colors.primary]} />}
      ListHeaderComponent={(
        <>
          <ErrorState error={error} onRetry={() => load('refresh')} inline />
          {loading && <SkeletonList count={2} lines={4} />}
        </>
      )}
      ListEmptyComponent={!loading && !error ? (
        <EmptyState compact scene="calm" title={tr('No open disputes')} message={tr('When a buyer reports a problem with a credit, it appears here for review.')} />
      ) : null}
    />
  );
}
