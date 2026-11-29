import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { creditsApi, dmApi } from '../services/api';
import {
  Screen, Card, Text, Button, IconButton, SearchField, ChipGroup, Chip, TextField, Sheet, SheetInput, StatusBadge, ProgressBar, SegmentedControl,
  SkeletonList, EmptyState, ErrorState, Appear, useToast, useDialog, useTabBarSpace, ConfettiBurst,
} from '../components/ui';
import { Bell, SlidersHorizontal, MapPin, Leaf, MessageCircle, ShoppingBag, Satellite, Search, X, List, Map as MapIcon } from '../components/ui/icons';
import { FarmerLine, FeaturedCarousel, ProjectDetailSheet } from '../components/buyer/ProjectParts';
import ProjectMap from '../components/buyer/ProjectMap';
import PlotImage from '../components/brand/PlotImage';
import useResource from '../components/greentrade/useResource';
import ChatBot from '../components/greentrade/ChatBot';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import { money, tons, acres, firstName } from '../services/format';
import { k, tr, trp } from '../services/i18n';

// Region and species values are data (sent to the server) — only 'All' is a UI label.
const REGIONS = [{ key: 'All', label: k('All') }, 'Islamabad Rural', 'Rawalpindi', 'Taxila'];
const SPECIES_LIST = [{ key: 'All', label: k('All') }, 'Moso', 'Bambusa Vulgaris', 'Guadua', 'Dendrocalamus', 'Other'];
const SORT_OPTIONS = [
  { key: 'newest', label: k('Newest') },
  { key: 'price_asc', label: k('Lowest price') },
  { key: 'price_desc', label: k('Highest price') },
  { key: 'tons_desc', label: k('Most CO₂') },
];
const RECENT_KEY = 'greentrade_recent_searches';
const DEFAULTS = { region: 'All', species: 'All', minPrice: '', maxPrice: '', minTons: '', maxTons: '', sort: 'newest' };

function applyFilters(credits, search, f) {
  let list = credits.slice();
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(c => `${c.record_ref || ''} ${c.bamboo_species || ''} ${c.region || ''}`.toLowerCase().includes(q));
  }
  if (f.region !== 'All') list = list.filter(c => c.region === f.region);
  if (f.species !== 'All') list = list.filter(c => c.bamboo_species === f.species);
  const minP = Math.max(0, Number(f.minPrice) || 0), maxP = Math.max(0, Number(f.maxPrice) || 0);
  const minT = Math.max(0, Number(f.minTons) || 0), maxT = Math.max(0, Number(f.maxTons) || 0);
  if (minP > 0) list = list.filter(c => Number(c.listed_price) >= minP);
  if (maxP > 0) list = list.filter(c => Number(c.listed_price) <= maxP);
  if (minT > 0) list = list.filter(c => Number(c.sequestration_estimate_tons) >= minT);
  if (maxT > 0) list = list.filter(c => Number(c.sequestration_estimate_tons) <= maxT);
  if (f.sort === 'price_asc') list.sort((a, b) => Number(a.listed_price) - Number(b.listed_price));
  if (f.sort === 'price_desc') list.sort((a, b) => Number(b.listed_price) - Number(a.listed_price));
  if (f.sort === 'tons_desc') list.sort((a, b) => Number(b.sequestration_estimate_tons) - Number(a.sequestration_estimate_tons));
  return list;
}

function countActive(f) {
  return [f.region !== 'All', f.species !== 'All', f.minPrice, f.maxPrice, f.minTons, f.maxTons].filter(Boolean).length;
}

function CreditCard({ item, onBuy, onMessage, onOpen, buying, disabled }) {
  const t = useTheme();
  const c = t.colors;
  const confidence = item.confidence_score != null ? Number(item.confidence_score) : null;
  return (
    <Card padding={0} style={{ overflow: 'hidden' }} onPress={onOpen} accessibilityLabel={tr('{{species}} in {{region}}, {{price}}. Open details', { species: item.bamboo_species || tr('Bamboo project'), region: item.region || tr('unknown region'), price: money(item.listed_price) })}>
      <PlotImage url={item.document_url} height={150} variant={0} radius={0}>
        <View style={{ position: 'absolute', top: t.space.md, left: t.space.md, backgroundColor: c.surface, borderRadius: t.radius.pill }}>
          <StatusBadge status="verified" />
        </View>
      </PlotImage>
      <View style={{ padding: t.space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
          <View style={{ flex: 1 }}>
            <Text variant="h3" numberOfLines={1}>{item.bamboo_species || tr('Bamboo project')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <MapPin size={13} color={c.textSecondary} />
              <Text variant="small" color="textSecondary" numberOfLines={1}>
                {item.region || tr('Location not provided')} · {acres(item.claimed_area_acres)}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="h2" color="primary">{money(item.listed_price)}</Text>
            <Text variant="caption" color="textSecondary">{item.record_ref}</Text>
          </View>
        </View>
        <FarmerLine credit={item} />

        <View style={{ flexDirection: 'row', gap: t.space.lg, marginTop: t.space.lg, padding: t.space.md, backgroundColor: c.surfaceAlt, borderRadius: t.radius.md }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Leaf size={14} color={c.primary} />
              <Text variant="caption" color="textSecondary">{tr('Carbon offset')}</Text>
            </View>
            <Text variant="bodyStrong">{item.sequestration_estimate_tons ? tons(item.sequestration_estimate_tons) : '—'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" color="textSecondary">{tr('Confidence')}</Text>
              <Text variant="caption">{confidence != null ? `${confidence}/100` : '—'}</Text>
            </View>
            <ProgressBar value={(confidence || 0) / 100} tone={confidence >= 70 ? 'success' : 'warning'} height={6} style={{ marginTop: 8 }} accessibilityLabel={confidence != null ? tr('Confidence {{n}} out of 100', { n: confidence }) : undefined} />
          </View>
        </View>
        {item.baseline_ndvi != null && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: t.space.sm }}>
            <Satellite size={13} color={c.textSecondary} />
            <Text variant="caption" color="textSecondary">{tr('Satellite plant health: {{value}}', { value: Number(item.baseline_ndvi).toFixed(2) })}</Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.lg }}>
          <View style={{ flex: 1 }}>
            <Button title={tr('Buy credit')} icon={ShoppingBag} size="md" loading={buying} disabled={disabled} onPress={onBuy} />
          </View>
          <IconButton icon={MessageCircle} variant="soft" size={48} disabled={disabled} onPress={onMessage} accessibilityLabel={tr('Message the farmer about {{ref}}', { ref: item.record_ref })} />
        </View>
      </View>
    </Card>
  );
}

function FilterSheet({ visible, onClose, draft, setDraft, resultCount, onReset }) {
  const t = useTheme();
  const set = patch => setDraft(d => ({ ...d, ...patch }));
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={tr('Filters')}
      footer={(
        <View style={{ flexDirection: 'row', gap: t.space.md }}>
          <Button title={tr('Reset')} variant="secondary" fullWidth={false} style={{ paddingHorizontal: t.space.xl }} onPress={onReset} />
          <View style={{ flex: 1 }}>
            <Button title={trp(resultCount, 'Show {{count}} result', 'Show {{count}} results')} onPress={onClose} />
          </View>
        </View>
      )}
    >
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr('Sort by')}</Text>
      <ChipGroup options={SORT_OPTIONS} value={draft.sort} onChange={v => set({ sort: v })} scroll={false} style={{ marginBottom: t.space.xl }} />
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr('Location')}</Text>
      <ChipGroup options={REGIONS} value={draft.region} onChange={v => set({ region: v })} scroll={false} style={{ marginBottom: t.space.xl }} />
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr('Bamboo species')}</Text>
      <ChipGroup options={SPECIES_LIST} value={draft.species} onChange={v => set({ species: v })} scroll={false} style={{ marginBottom: t.space.xl }} />
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr('Price (USD)')}</Text>
      <View style={{ flexDirection: 'row', gap: t.space.md }}>
        <TextField inputComponent={SheetInput} label={tr('Min')} keyboardType="decimal-pad" value={draft.minPrice} onChangeText={v => set({ minPrice: v.replace(/[^0-9.]/g, '') })} style={{ flex: 1 }} />
        <TextField inputComponent={SheetInput} label={tr('Max')} keyboardType="decimal-pad" value={draft.maxPrice} onChangeText={v => set({ maxPrice: v.replace(/[^0-9.]/g, '') })} style={{ flex: 1 }} />
      </View>
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr('Volume (tonnes CO₂)')}</Text>
      <View style={{ flexDirection: 'row', gap: t.space.md }}>
        <TextField inputComponent={SheetInput} label={tr('Min')} keyboardType="decimal-pad" value={draft.minTons} onChangeText={v => set({ minTons: v.replace(/[^0-9.]/g, '') })} style={{ flex: 1 }} />
        <TextField inputComponent={SheetInput} label={tr('Max')} keyboardType="decimal-pad" value={draft.maxTons} onChangeText={v => set({ maxTons: v.replace(/[^0-9.]/g, '') })} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

export default function MarketplaceScreen({ navigation, user }) {
  const t = useTheme();
  const toast = useToast();
  const dialog = useDialog();
  const tabSpace = useTabBarSpace();
  const { notifications } = useBadges();
  const { data: credits, loading, refreshing, error, reload, refresh } = useResource(creditsApi.marketplace, 'credits');

  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState([]);
  const [filters, setFilters] = useState(DEFAULTS);
  const [showFilters, setShowFilters] = useState(false);
  const [buying, setBuying] = useState(null);
  const [messagingId, setMessagingId] = useState(null);
  const [celebrate, setCelebrate] = useState(false);
  const [view, setView] = useState('list');
  const [detail, setDetail] = useState(null);
  const lock = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY).then(v => v && setRecent(JSON.parse(v))).catch(() => {});
  }, []);
  function rememberSearch(term) {
    const q = (term || '').trim();
    if (q.length < 2) return;
    setRecent(prev => {
      const next = [q, ...prev.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }

  const visible = useMemo(() => applyFilters(credits, search, filters), [credits, search, filters]);
  const active = countActive(filters);
  const clearAll = () => { setSearch(''); setFilters(DEFAULTS); };

  async function buy(item) {
    if (lock.current) return;
    const ok = await dialog.confirm({
      title: tr('Buy this credit?'),
      message: tr('{{tons}} from {{species}} for {{price}}. You\'ll pay securely with Safepay.', {
        tons: tons(item.sequestration_estimate_tons),
        species: item.bamboo_species || tr('a bamboo project'),
        price: money(item.listed_price),
      }),
      confirmLabel: tr('Pay {{price}}', { price: money(item.listed_price) }),
      icon: ShoppingBag,
    });
    if (!ok) return;
    lock.current = true;
    setBuying(item.id);
    try {
      const res = await creditsApi.checkout(item.id);
      if (!res.checkout_page_url || !res.tracker) throw new Error(tr('Checkout could not be opened.'));
      await WebBrowser.openAuthSessionAsync(res.checkout_page_url, 'greentrade://payment-success');
      let status = null;
      for (let attempt = 0; attempt <= 5; attempt++) {
        status = await creditsApi.checkStatus(res.tracker);
        if (status.status === 'sold') break;
        if (attempt < 5) await new Promise(r => setTimeout(r, 2000));
      }
      if (status?.status === 'sold') {
        setCelebrate(true);
        toast.success(tr('Purchase confirmed'), tr('Thank you! Your certificate is ready in Purchases.'), {
          actionLabel: tr('View'), onAction: () => navigation.navigate('PurchaseHistory'),
        });
        reload();
      } else {
        toast.warning(tr('Payment not confirmed yet'), tr('Check Purchases in a minute before trying again.'));
      }
    } catch (e) {
      toast.error(tr('Checkout problem'), e.message);
    } finally {
      lock.current = false;
      setBuying(null);
    }
  }

  async function messageFarmer(item) {
    const text = await dialog.prompt({
      title: tr('Message the farmer'),
      message: tr('About {{species}} ({{ref}}).', { species: item.bamboo_species || tr('this credit'), ref: item.record_ref }),
      defaultValue: tr('Hi, I\'m interested in this carbon credit. Could you tell me more?'),
      multiline: true,
      maxLength: 2000,
      required: true,
      requiredMessage: tr('Write a message first.'),
      confirmLabel: tr('Send message'),
      icon: MessageCircle,
    });
    if (!text) return;
    setMessagingId(item.id);
    try {
      const res = await dmApi.startConversation(item.id, text);
      navigation.navigate('Conversation', {
        conversationId: res.conversation.id,
        title: `${item.record_ref} · ${tr('Farmer')}`,
        subtitle: `${item.bamboo_species} · ${item.region}`,
      });
    } catch (e) {
      toast.error(tr("Couldn't send your message"), e.message);
    } finally {
      setMessagingId(null);
    }
  }

  const filterButton = (
    <IconButton
      icon={SlidersHorizontal}
      variant={active ? 'soft' : 'surface'}
      size={50}
      badge={active}
      accessibilityLabel={tr('Filters')}
      onPress={() => setShowFilters(true)}
    />
  );

  return (
    <Screen
      eyebrow={tr('Welcome, {{name}}!', { name: user.organization || firstName(user.name) || tr('there') })}
      title={tr('Marketplace')}
      subtitle={tr('Verified carbon credits from bamboo farmers in Pakistan.')}
      tabBar
      refreshing={refreshing}
      onRefresh={refresh}
      actions={<IconButton icon={Bell} badge={notifications} accessibilityLabel={tr('Notifications')} onPress={() => navigation.navigate('Notifications')} />}
      overlay={(
        <>
          <ChatBot bottom={tabSpace} />
          {celebrate && <ConfettiBurst onDone={() => setCelebrate(false)} />}
        </>
      )}
    >
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={tr('Search species, region or plot ID')}
        recent={recent}
        onPickRecent={setSearch}
        onClearRecent={() => { setRecent([]); AsyncStorage.removeItem(RECENT_KEY).catch(() => {}); }}
        onSubmit={rememberSearch}
        trailing={filterButton}
        style={{ marginBottom: t.space.md }}
      />

      {active > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm, marginBottom: t.space.md }}>
          {filters.region !== 'All' && <Chip label={filters.region} icon={X} onPress={() => setFilters(f => ({ ...f, region: 'All' }))} accessibilityLabel={tr('Remove filter {{name}}', { name: filters.region })} />}
          {filters.species !== 'All' && <Chip label={filters.species} icon={X} onPress={() => setFilters(f => ({ ...f, species: 'All' }))} accessibilityLabel={tr('Remove filter {{name}}', { name: filters.species })} />}
          {(filters.minPrice || filters.maxPrice) && <Chip label={`$${filters.minPrice || 0}–${filters.maxPrice || '∞'}`} icon={X} onPress={() => setFilters(f => ({ ...f, minPrice: '', maxPrice: '' }))} />}
          {(filters.minTons || filters.maxTons) && <Chip label={`${filters.minTons || 0}–${filters.maxTons || '∞'} t`} icon={X} onPress={() => setFilters(f => ({ ...f, minTons: '', maxTons: '' }))} />}
        </View>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: t.space.md }}>
        <Text variant="small" color="textSecondary" accessibilityLiveRegion="polite">
          {loading ? tr('Loading projects…') : trp(visible.length, '{{count}} project available', '{{count}} projects available')}
        </Text>
        {filters.sort !== 'newest' && <Text variant="caption" color="primary">{tr(SORT_OPTIONS.find(s => s.key === filters.sort)?.label)}</Text>}
      </View>

      <SegmentedControl
        options={[{ key: 'list', label: tr('List'), icon: List }, { key: 'map', label: tr('Map'), icon: MapIcon }]}
        value={view}
        onChange={setView}
        style={{ marginBottom: t.space.lg }}
      />

      <ErrorState error={error} onRetry={reload} inline={credits.length > 0} />
      {loading && <SkeletonList count={2} image lines={3} />}

      {!loading && view === 'list' && !search && !active && <FeaturedCarousel credits={credits} onOpen={setDetail} />}
      {!loading && view === 'map' && visible.length > 0 && <ProjectMap credits={visible} onOpen={setDetail} money={money} />}

      {!loading && view === 'list' && visible.map((item, i) => (
        <Appear key={item.id} index={i}>
          <CreditCard
            item={item}
            buying={buying === item.id}
            disabled={buying !== null || messagingId !== null}
            onBuy={() => buy(item)}
            onMessage={() => messageFarmer(item)}
            onOpen={() => setDetail(item)}
          />
        </Appear>
      ))}

      {!loading && !error && !visible.length && (
        active || search ? (
          <EmptyState scene="search" title={tr('No matching projects')} message={tr('Try a different search or loosen your filters.')} actionLabel={tr('Clear search & filters')} onAction={clearAll} />
        ) : (
          <EmptyState scene="market" title={tr('New projects are growing')} message={tr('Credits listed by farmers will appear here. Pull down to check again.')} />
        )
      )}
      <View style={{ height: 72 }} />

      {detail && (
        <ProjectDetailSheet
          key={detail.id}
          credit={detail}
          busy={buying === detail.id}
          onClose={() => setDetail(null)}
          onBuy={() => { const item = detail; setDetail(null); buy(item); }}
          onMessage={() => { const item = detail; setDetail(null); messageFarmer(item); }}
        />
      )}

      <FilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        draft={filters}
        setDraft={setFilters}
        resultCount={visible.length}
        onReset={() => setFilters(DEFAULTS)}
      />
    </Screen>
  );
}
