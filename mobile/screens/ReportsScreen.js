import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { reportsApi } from '../services/api';
import { buildReportHtml } from '../services/reportTemplate';
import { Screen, Card, Text, Button, StatusBadge, SkeletonList, EmptyState, ErrorState, Appear, useToast } from '../components/ui';
import { FileText, Download, Satellite, ClipboardCheck, Leaf, Receipt, History, Globe, User } from '../components/ui/icons';
import { useTheme } from '../theme';
import { acres } from '../services/format';

import { tr, k } from '../services/i18n';
const INCLUDED = [
  [Satellite, k('Satellite plant-health data and confidence scores')],
  [ClipboardCheck, k('Full verification history and admin decisions')],
  [Leaf, k('Credits issued and carbon estimates')],
  [Receipt, k('Transactions with the 80/20 payout split')],
  [History, k('Complete chronological audit trail')],
  [Globe, k('VCS / Gold Standard compatible format')],
];

function ReportCard({ plot, onGenerate, generating }) {
  const t = useTheme();
  const c = t.colors;
  const confidence = plot.confidence_score;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <FileText size={22} color={c.onPrimarySoft} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title">{plot.record_ref}</Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>{[plot.bamboo_species, plot.region].filter(Boolean).join(' · ')}</Text>
          {!!plot.farmer_name && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <User size={13} color={c.textSecondary} />
              <Text variant="caption" color="textSecondary">{plot.farmer_name}</Text>
            </View>
          )}
        </View>
        <StatusBadge status={plot.status} size="sm" />
      </View>
      <View style={{ flexDirection: 'row', gap: t.space.xl, marginTop: t.space.lg }}>
        <View><Text variant="caption" color="textSecondary">{tr('Area')}</Text><Text variant="bodyStrong">{acres(plot.claimed_area_acres)}</Text></View>
        {plot.ndvi_value != null && <View><Text variant="caption" color="textSecondary">{tr('Plant health')}</Text><Text variant="bodyStrong">{parseFloat(plot.ndvi_value).toFixed(3)}</Text></View>}
        {confidence != null && <View><Text variant="caption" color="textSecondary">{tr('Confidence')}</Text><Text variant="bodyStrong">{confidence}/100</Text></View>}
      </View>
      <View style={{ marginTop: t.space.lg }}>
        <Button
          title={generating ? tr('Creating PDF…') : tr('Download report')}
          icon={Download}
          size="md"
          variant="secondary"
          loading={generating}
          onPress={() => onGenerate(plot)}
          accessibilityLabel={tr('Download compliance report for {{ref}}', { ref: plot.record_ref })}
        />
      </View>
    </Card>
  );
}

/** Works standalone (farmer, via stack) or embedded in the admin console (`embedded`). */
export default function ReportsScreen({ user, embedded = false }) {
  const t = useTheme();
  const c = t.colors;
  const toast = useToast();
  const [plots, setPlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(null);
  const alive = useRef(true);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async (mode = 'silent') => {
    if (mode === 'refresh') setRefreshing(true);
    try {
      const res = await reportsApi.plots();
      if (alive.current) { setPlots(res.plots || []); setError(''); }
    } catch (e) {
      if (alive.current) setError(e.message);
    } finally {
      if (alive.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function generateReport(plot) {
    setGenerating(plot.id);
    try {
      const { report } = await reportsApi.generate(plot.id);
      const { uri } = await Print.printToFileAsync({ html: buildReportHtml(report), base64: false });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: tr('GreenTrade compliance report — {{ref}}', { ref: plot.record_ref }), UTI: 'com.adobe.pdf' });
      } else {
        toast.success(tr('Report created'), uri);
      }
    } catch (e) {
      toast.error(tr("Couldn't create the report"), tr(e.message));
    } finally {
      if (alive.current) setGenerating(null);
    }
  }

  const isAdmin = user?.role === 'admin';
  const body = (
    <>
      <Card variant="tinted" tone="primary">
        <Text variant="label" style={{ color: c.onPrimarySoft, marginBottom: t.space.sm }}>{tr('Every report includes')}</Text>
        {INCLUDED.map(([IconCmp, label]) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingVertical: 3 }}>
            <IconCmp size={15} color={c.onPrimarySoft} />
            <Text variant="small" style={{ flex: 1, color: c.onPrimarySoft }}>{tr(label)}</Text>
          </View>
        ))}
      </Card>

      <ErrorState error={error} onRetry={() => load('refresh')} inline={plots.length > 0} />
      {loading && <SkeletonList count={3} lines={2} />}
      {!loading && plots.map((plot, i) => (
        <Appear key={plot.id} index={i}>
          <ReportCard plot={plot} onGenerate={generateReport} generating={generating === plot.id} />
        </Appear>
      ))}
      {!loading && !error && plots.length === 0 && (
        <EmptyState
          scene="docs"
          title={tr('No reports yet')}
          message={isAdmin ? tr('Reports become available once land plots are registered.') : tr('Register a plot of land to generate a compliance report for it.')}
        />
      )}
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        contentContainerStyle={{ padding: t.space.xl, paddingBottom: t.space['3xl'] }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.surface} />}
      >
        {body}
      </ScrollView>
    );
  }

  return (
    <Screen
      back
      eyebrow={tr('For regulators & buyers')}
      title={tr('Compliance reports')}
      subtitle={tr('PDF reports ready for international carbon market submissions.')}
      refreshing={refreshing}
      onRefresh={() => load('refresh')}
    >
      {body}
    </Screen>
  );
}
