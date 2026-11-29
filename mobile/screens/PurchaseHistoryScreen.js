import React, { useState } from 'react';
import { View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { creditsApi, getAuthToken } from '../services/api';
import {
  Screen, Card, Text, Button, StatusBadge, StatTile, StatRow, SkeletonList, EmptyState, ErrorState, Appear, SectionHeader, Divider, useToast,
} from '../components/ui';
import { Leaf, Receipt, Download, TriangleAlert, MapPin, Calendar, Globe } from '../components/ui/icons';
import useResource from '../components/greentrade/useResource';
import { useTheme } from '../theme';
import { money, tons, date, acres, toNumber } from '../services/format';
import { tr } from '../services/i18n';

function useCertificate() {
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  async function download(credit) {
    setBusyId(credit.id);
    try {
      const res = await fetch(creditsApi.certificateUrl(credit.id), { headers: { Authorization: `Bearer ${getAuthToken()}` } });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server returned ${res.status}`);
      }
      const html = await res.text();
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: tr('Save carbon credit certificate'), UTI: 'com.adobe.pdf' });
      } else {
        toast.success(tr('Certificate saved'), uri);
      }
    } catch (err) {
      toast.error(tr('Certificate unavailable'), err.message);
    } finally {
      setBusyId(null);
    }
  }
  return { download, busyId };
}

function PurchaseCard({ item, onCertificate, certBusy, onDispute }) {
  const t = useTheme();
  const c = t.colors;
  const sold = item.status === 'sold';
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Leaf size={24} color={c.onPrimarySoft} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title">{item.bamboo_species || tr('Bamboo project')}</Text>
          <Text variant="small" color="textSecondary">{item.record_ref}</Text>
        </View>
        <StatusBadge status={item.status} />
      </View>

      <View style={{ flexDirection: 'row', marginTop: t.space.lg }}>
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="textSecondary">{tr('Offset')}</Text>
          <Text variant="h3" color="primary">{tons(item.sequestration_estimate_tons)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="caption" color="textSecondary">{tr('Paid')}</Text>
          <Text variant="h3">{money(item.listed_price)}</Text>
        </View>
      </View>

      <Divider style={{ marginVertical: t.space.md }} />
      <View style={{ gap: 4 }}>
        {!!item.region && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MapPin size={14} color={c.textSecondary} />
            <Text variant="caption" color="textSecondary">{item.region} · {acres(item.claimed_area_acres)}</Text>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Calendar size={14} color={c.textSecondary} />
          <Text variant="caption" color="textSecondary">{tr('Purchased {{date}}', { date: date(item.sold_at) })}</Text>
        </View>
      </View>

      {sold && (
        <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.lg }}>
          <View style={{ flex: 1 }}>
            <Button title={tr('Certificate')} icon={Download} variant="secondary" size="md" loading={certBusy} onPress={onCertificate} />
          </View>
          <Button title={tr('Report a problem')} icon={TriangleAlert} variant="ghost" size="md" fullWidth={false} onPress={onDispute} />
        </View>
      )}
    </Card>
  );
}

export default function PurchaseHistoryScreen({ navigation }) {
  const t = useTheme();
  const { data: credits, loading, refreshing, error, reload, refresh } = useResource(creditsApi.purchases, 'credits');
  const { download, busyId } = useCertificate();
  const totalTons = credits.reduce((n, c) => n + toNumber(c.sequestration_estimate_tons), 0);
  const totalSpent = credits.reduce((n, c) => n + toNumber(c.listed_price), 0);

  return (
    <Screen
      eyebrow={tr('Your portfolio')}
      title={tr('Purchases')}
      subtitle={tr('Every credit you buy pays a bamboo farmer directly.')}
      tabBar
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {error && !credits.length ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          <Appear index={0}>
            <StatRow>
              <StatTile icon={Globe} label={tr('CO₂ offset')} value={loading ? '–' : tons(totalTons)} />
              <StatTile icon={Receipt} tone="neutral" label={tr('Total spent')} value={loading ? '–' : money(totalSpent, { compact: true })} />
              <StatTile icon={Leaf} tone="accent" label={tr('Projects')} value={loading ? '–' : credits.length} />
            </StatRow>
          </Appear>

          <ErrorState error={error} onRetry={reload} inline />
          {(loading || credits.length > 0) && <SectionHeader title={tr('History')} style={{ marginTop: t.space.xs }} />}
          {loading && <SkeletonList count={2} lines={2} />}
          {!loading && credits.map((item, i) => (
            <Appear key={item.id} index={i + 1}>
              <PurchaseCard
                item={item}
                certBusy={busyId === item.id}
                onCertificate={() => download(item)}
                onDispute={() => navigation.navigate('Dispute', { credit: item })}
              />
            </Appear>
          ))}

          {!loading && !error && !credits.length && (
            <EmptyState
              scene="market"
              title={tr('Your impact starts with one project')}
              message={tr('Credits you buy appear here, with a downloadable certificate for each.')}
              actionLabel={tr('Explore the marketplace')}
              onAction={() => navigation.navigate('Marketplace')}
            />
          )}
        </>
      )}
    </Screen>
  );
}
