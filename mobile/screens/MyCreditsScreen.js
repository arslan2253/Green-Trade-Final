import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { creditsApi } from '../services/api';
import {
  Screen, Card, Text, Button, TextField, StatusBadge, ChipGroup, StatTile, StatRow, SkeletonList,
  EmptyState, ErrorState, Sheet, SheetInput, InfoRow, Appear, SectionHeader, IconButton, useToast, ConfettiBurst,
} from '../components/ui';
import { Leaf, Sparkles, Tag, CircleCheck, ChartColumn, Bell, ArrowRight, CircleDollarSign } from '../components/ui/icons';
import useResource from '../components/greentrade/useResource';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import { k, tr } from '../services/i18n';
import { money, tons } from '../services/format';

const FILTERS = [
  { key: 'all', label: k('All') },
  { key: 'issued', label: k('Ready to list') },
  { key: 'listed', label: k('Listed') },
  { key: 'sold', label: k('Sold') },
];

function CreditCard({ item, onList }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Leaf size={24} color={c.onPrimarySoft} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="h3">{tons(item.sequestration_estimate_tons)}</Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>
            {[item.bamboo_species, item.record_ref].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <StatusBadge status={item.status} />
      </View>

      {(item.listed_price != null || item.suggested_price != null) && (
        <View style={{ flexDirection: 'row', gap: t.space.xl, marginTop: t.space.lg }}>
          {item.listed_price != null && (
            <View>
              <Text variant="caption" color="textSecondary">{tr('Listing price')}</Text>
              <Text variant="title">{money(item.listed_price)}</Text>
            </View>
          )}
          {item.status === 'issued' && item.suggested_price != null && (
            <View>
              <Text variant="caption" color="textSecondary">{tr('Suggested')}</Text>
              <Text variant="title" color="textSecondary">{money(item.suggested_price)}</Text>
            </View>
          )}
        </View>
      )}

      {item.status === 'issued' && (
        <View style={{ marginTop: t.space.lg }}>
          <Button title={tr('Set price & list for sale')} icon={Tag} size="md" onPress={() => onList(item)} />
        </View>
      )}
    </Card>
  );
}

function ListSheet({ item, onClose, onListed }) {
  const t = useTheme();
  const c = t.colors;
  const toast = useToast();
  const [estimate, setEstimate] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [price, setPrice] = useState(item?.suggested_price != null ? String(item.suggested_price) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function fetchEstimate() {
    if (estimating) return;
    setEstimating(true);
    try {
      const result = await creditsApi.estimatePrice(item.id);
      setEstimate(result);
      setPrice(String(result.suggested_price));
      setError('');
    } catch (e) {
      toast.error(tr("Couldn't get a price estimate"), tr(e.message));
    } finally {
      setEstimating(false);
    }
  }

  async function list() {
    if (lock.current) return;
    const value = Number(price);
    if (!Number.isFinite(value) || value <= 0) return setError(tr('Enter a price above $0.'));
    if (value > 100000) return setError(tr('The price can’t be more than $100,000 per credit.'));
    const suggested = Number(estimate?.suggested_price ?? item.suggested_price);
    if (suggested > 0 && value > suggested * 3) {
      return setError(tr("That's more than 3× the market estimate ({{price}}). Try a lower price.", { price: money(suggested) }));
    }
    lock.current = true;
    setBusy(true);
    try {
      await creditsApi.list(item.id, value);
      onListed(value);
    } catch (e) {
      toast.error(tr("Couldn't list your credit"), tr(e.message));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const b = estimate?.breakdown;
  return (
    <Sheet
      visible={!!item}
      onClose={onClose}
      title={tr('List for sale')}
      subtitle={item ? `${tons(item.sequestration_estimate_tons)} · ${item.bamboo_species || ''}` : ''}
      footer={<Button title={busy ? tr('Listing…') : tr('List for sale')} iconRight={ArrowRight} loading={busy} onPress={list} />}
    >
      <Card variant="sunken" padding="lg">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
          <ChartColumn size={20} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="title">{tr('Market estimate')}</Text>
            <Text variant="small" color="textSecondary">{tr('Based on tonnes, plant health, species and age.')}</Text>
          </View>
        </View>
        {estimate ? (
          <>
            <Text variant="number" color="primary" style={{ marginTop: t.space.md }}>{money(estimate.suggested_price)}</Text>
            {b && (
              <View style={{ marginTop: t.space.sm }}>
                {b.base_value != null && <InfoRow label={tr('Base value')} value={`${money(b.base_value)} (${tons(b.tons)} × $22)`} />}
                {b.ndvi_multiplier != null && <InfoRow label={tr('Plant health')} value={`× ${b.ndvi_multiplier}${b.ndvi_score != null ? ` (${tr('score {{n}}', { n: b.ndvi_score })})` : ''}`} />}
                {b.species_multiplier != null && <InfoRow label={tr('Species premium')} value={`× ${b.species_multiplier}`} />}
                {b.confidence_multiplier != null && <InfoRow label={tr('Verification')} value={`× ${b.confidence_multiplier}`} />}
                {b.age_multiplier != null && <InfoRow label={tr('Age factor')} value={`× ${b.age_multiplier}`} last />}
                {b.price_per_tco2e != null && <InfoRow label={tr('Price per tonne')} value={money(b.price_per_tco2e)} last />}
              </View>
            )}
          </>
        ) : null}
        <View style={{ marginTop: t.space.md }}>
          <Button
            title={estimate ? tr('Refresh estimate') : tr('Get market estimate')}
            variant="secondary"
            size="md"
            icon={Sparkles}
            loading={estimating}
            onPress={fetchEstimate}
          />
        </View>
      </Card>

      <View style={{ marginTop: t.space.xl }}>
        <TextField
          label={tr('Your price (USD)')}
          inputComponent={SheetInput}
          icon={CircleDollarSign}
          keyboardType="decimal-pad"
          value={price}
          onChangeText={v => { setPrice(v.replace(/[^0-9.]/g, '')); if (error) setError(''); }}
          error={error}
          helper={tr('Buyers see this price on the marketplace. 80% goes to you.')}
        />
      </View>
    </Sheet>
  );
}

export default function MyCreditsScreen({ navigation }) {
  const t = useTheme();
  const toast = useToast();
  const { notifications } = useBadges();
  const { data: credits, loading, refreshing, error, reload, refresh } = useResource(creditsApi.mine, 'credits');
  const [filter, setFilter] = useState('all');
  const [listing, setListing] = useState(null);
  const [celebrate, setCelebrate] = useState(false);

  const counts = useMemo(() => {
    const by = s => credits.filter(x => x.status === s).length;
    return { all: credits.length, issued: by('issued'), listed: by('listed'), sold: by('sold') };
  }, [credits]);
  const totalTons = credits.reduce((n, x) => n + (Number(x.sequestration_estimate_tons) || 0), 0);
  const visible = credits.filter(x => filter === 'all' || x.status === filter);

  return (
    <Screen
      eyebrow={tr('Your impact')}
      title={tr('Credits')}
      subtitle={tr('Carbon your bamboo has captured, ready to sell.')}
      tabBar
      refreshing={refreshing}
      onRefresh={refresh}
      actions={<IconButton icon={Bell} badge={notifications} accessibilityLabel={tr('Notifications')} onPress={() => navigation.navigate('Notifications')} />}
      overlay={celebrate ? <ConfettiBurst onDone={() => setCelebrate(false)} /> : null}
    >
      <Appear index={0}>
        <StatRow>
          <StatTile icon={Leaf} label={tr('Tonnes captured')} value={loading ? '–' : tons(totalTons, { unit: false })} />
          <StatTile icon={Sparkles} tone="accent" label={tr('Ready to list')} value={loading ? '–' : counts.issued} onPress={counts.issued ? () => setFilter('issued') : undefined} />
          <StatTile icon={CircleCheck} tone="info" label={tr('Sold')} value={loading ? '–' : counts.sold} />
        </StatRow>
      </Appear>

      {credits.length > 0 && (
        <>
          <SectionHeader title={tr('All credits')} style={{ marginTop: t.space.xs }} />
          <ChipGroup
            options={FILTERS.map(f => ({ ...f, label: tr(f.label), count: counts[f.key] }))}
            value={filter}
            onChange={setFilter}
            inset={t.space.xl}
            style={{ marginBottom: t.space.lg, marginHorizontal: -t.space.xl }}
          />
        </>
      )}

      <ErrorState error={error} onRetry={reload} inline={credits.length > 0} />
      {loading && <SkeletonList count={3} lines={1} />}

      {!loading && visible.map((item, i) => (
        <Appear key={item.id} index={i}>
          <CreditCard item={item} onList={setListing} />
        </Appear>
      ))}

      {!loading && !error && !visible.length && (
        credits.length ? (
          <EmptyState compact scene="sprout" title={tr('Nothing here')} message={tr('No credits with this status yet.')} secondaryLabel={tr('Show all credits')} onSecondary={() => setFilter('all')} />
        ) : (
          <EmptyState
            scene="grove"
            title={tr('Your credits will grow here')}
            message={tr('Once a plot is verified, its carbon credits appear here, ready to list on the marketplace.')}
            actionLabel={tr('View my plots')}
            onAction={() => navigation.navigate('MyPlots')}
          />
        )
      )}

      {listing && (
        <ListSheet
          key={listing.id}
          item={listing}
          onClose={() => setListing(null)}
          onListed={price => {
            setListing(null);
            setCelebrate(true);
            toast.success(tr('Listed for sale'), tr('Buyers can now buy this credit for {{price}}.', { price: money(price) }));
            reload();
          }}
        />
      )}
    </Screen>
  );
}
