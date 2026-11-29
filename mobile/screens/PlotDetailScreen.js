import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { plotsApi } from '../services/api';
import {
  Text, Card, Button, IconButton, StatusBadge, InfoRow, SectionHeader, Skeleton, ErrorState, ListItem,
} from '../components/ui';
import { ChevronLeft, MapPin, Flag, Info, FileText, RotateCcw, Leaf } from '../components/ui/icons';
import PlotImage, { isImageUrl } from '../components/brand/PlotImage';
import VerificationTimeline, { buildTimeline } from '../components/farmer/VerificationTimeline';
import NdviChart from '../components/farmer/NdviChart';
import PlotBoundaryMap from '../components/farmer/PlotBoundaryMap';
import useResource from '../components/greentrade/useResource';
import { useTheme } from '../theme';
import { k, tr, trp } from '../services/i18n';
import { localizedReasons } from '../services/serverText';
import { acres, date, money, tons } from '../services/format';

const EASE = Easing.bezier(0.2, 0, 0, 1);
const OPEN_MS = 380;
const CLOSE_MS = 300;

const AGE_CHECK = {
  verified: k('Matches satellite history'),
  inconsistent: k("Doesn't match satellite history"),
  insufficient_data: k('Not enough satellite data to confirm'),
};

/**
 * Plot detail. Opened from a plot card with `origin` (the card photo's window
 * rect), the photo expands from the card into the header and shrinks back on close.
 * Presented as a transparent modal so the list stays visible underneath while it morphs.
 */
export default function PlotDetailScreen({ navigation, route }) {
  const { plotId, plot: initialPlot, origin } = route.params || {};
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const HERO = Math.min(320, Math.round(W * 0.72));

  const fetcher = useCallback(() => plotsApi.get(plotId), [plotId]);
  const { data, loading, refreshing, error, reload, refresh } = useResource(fetcher, r => r, null);
  const plot = data?.plot || initialPlot || {};
  const credits = data?.credits || [];
  const readings = data?.ndvi_readings || [];

  // ── Transition ──────────────────────────────────────────────
  const animate = !t.reducedMotion;
  const canMorph = animate && !!origin;
  const p = useSharedValue(animate ? 0 : 1); // 0 = closed (at the card), 1 = open
  const scrollY = useSharedValue(0);
  const heroTop = useSharedValue(0); // hero's on-screen top when closing (after scrolling)
  const [morphing, setMorphing] = useState(canMorph);
  const closing = useRef(false);

  useEffect(() => {
    if (!animate) return undefined;
    p.value = withTiming(1, { duration: OPEN_MS, easing: EASE });
    const id = setTimeout(() => setMorphing(false), OPEN_MS);
    return () => clearTimeout(id);
  }, []);

  // Back button, Android back and swipe all go through here so the close is animated.
  useEffect(() => navigation.addListener('beforeRemove', e => {
    if (closing.current || !animate) return;
    e.preventDefault();
    closing.current = true;
    heroTop.value = -scrollY.value;
    if (canMorph) setMorphing(true);
    p.value = withTiming(0, { duration: CLOSE_MS, easing: EASE });
    setTimeout(() => navigation.dispatch(e.data.action), CLOSE_MS);
  }), [navigation, animate, canMorph]);

  const overlayStyle = useAnimatedStyle(() => {
    if (!origin) return {};
    return {
      left: interpolate(p.value, [0, 1], [origin.x, 0]),
      top: interpolate(p.value, [0, 1], [origin.y, heroTop.value]),
      width: interpolate(p.value, [0, 1], [origin.width, W]),
      height: interpolate(p.value, [0, 1], [origin.height, HERO]),
      borderRadius: interpolate(p.value, [0, 1], [origin.radius ?? t.radius.lg, 0]),
    };
  });
  const bgStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.7], [0, 1], Extrapolation.CLAMP) }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.45, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(p.value, [0.45, 1], [24, 0], Extrapolation.CLAMP) }],
  }));
  const barBg = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [HERO - 140, HERO - 70], [0, 1], Extrapolation.CLAMP) }));
  const chromeStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.6, 1], [0, 1], Extrapolation.CLAMP) }));
  const onScroll = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  // ── Content ─────────────────────────────────────────────────
  const title = plot.record_ref || plot.bamboo_species || tr('Your plot');
  const timeline = data ? buildTimeline(plot, credits) : null;
  // Server reasons render in the user's language when the row carries codes
  const flags = localizedReasons(plot.flag_reasons, plot.flag_codes);
  const warnings = localizedReasons(plot.warning_reasons, plot.warning_codes);
  const photos = (plot.document_urls || []).filter(isImageUrl);
  const age = plot.age_years != null ? Number(plot.age_years) : null;

  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.background }, bgStyle]} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + t.space['4xl'] }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.surface} progressViewOffset={insets.top + 56} />}
      >
        <View style={{ height: HERO, opacity: morphing ? 0 : 1 }}>
          <PlotImage url={plot.document_url} height={HERO} radius={0} fade={false} />
          <View style={{ position: 'absolute', left: t.space.xl, bottom: t.space.lg, backgroundColor: c.surface, borderRadius: t.radius.pill }}>
            <StatusBadge status={plot.status} />
          </View>
        </View>

        <Animated.View style={[{ paddingHorizontal: t.space.xl, paddingTop: t.space.xl, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' }, contentStyle]}>
          <Text variant="h1" accessibilityRole="header">{title}</Text>
          <Text variant="body" color="textSecondary" style={{ marginTop: 4 }}>
            {[plot.bamboo_species, acres(plot.claimed_area_acres)].filter(Boolean).join(' · ')}
          </Text>
          {!!plot.region && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <MapPin size={14} color={c.textSecondary} />
              <Text variant="small" color="textSecondary">{plot.region}</Text>
            </View>
          )}

          <ErrorState error={error} onRetry={reload} inline />

          {/* Where is my land in the process? */}
          <SectionHeader title={tr('Where your plot is')} style={{ marginTop: t.space.xxl }} />
          <Card>
            {timeline ? <VerificationTimeline steps={timeline.steps} /> : (
              <View style={{ gap: t.space.lg }}>
                {[0, 1, 2, 3, 4].map(i => (
                  <View key={i} style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'center' }}>
                    <Skeleton width={30} height={30} radius={15} />
                    <View style={{ flex: 1, gap: 6 }}><Skeleton width="45%" height={14} /><Skeleton width="80%" height={10} /></View>
                  </View>
                ))}
              </View>
            )}
            {plot.status === 'rejected' && (
              <View style={{ marginTop: t.space.lg }}>
                <Button title={tr('Register this land again')} icon={RotateCcw} variant="secondary" size="md" onPress={() => navigation.navigate('LandRegistration')} />
              </View>
            )}
          </Card>

          {(flags.length > 0 || warnings.length > 0) && (
            <Card variant="tinted" tone={flags.length ? 'warning' : 'info'}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                {flags.length ? <Flag size={16} color={c.onWarningSoft} /> : <Info size={16} color={c.onInfoSoft} />}
                <Text variant="label" style={{ color: flags.length ? c.onWarningSoft : c.onInfoSoft }}>
                  {flags.length ? tr('Sent to an admin to check') : tr('Notes for the admin')}
                </Text>
              </View>
              {[...flags, ...warnings].map((reason, i) => (
                <Text key={i} variant="small" style={{ color: flags.length ? c.onWarningSoft : c.onInfoSoft, marginTop: 2 }}>• {reason}</Text>
              ))}
            </Card>
          )}

          {/* Boundary */}
          {!!plot.claimed_boundary_geojson && (
            <>
              <SectionHeader title={tr('Your land')} style={{ marginTop: t.space.lg }} />
              <PlotBoundaryMap boundary={plot.claimed_boundary_geojson} />
              <Text variant="caption" color="textSecondary" style={{ marginTop: t.space.sm, marginBottom: t.space.lg }}>
                {plot.calculated_area_acres != null
                  ? tr('The boundary you registered, about {{area}}. Pinch to zoom.', { area: acres(plot.calculated_area_acres) })
                  : tr('The boundary you registered. Pinch to zoom.')}
              </Text>
            </>
          )}

          {/* Plant health */}
          <SectionHeader title={tr('Plant health (NDVI)')} style={{ marginTop: t.space.sm }} />
          <Card>
            {data ? <NdviChart readings={readings} /> : <Skeleton width="100%" height={120} />}
            <Text variant="caption" color="textTertiary" style={{ marginTop: t.space.md }}>
              {tr('NDVI measures how green and dense the plants are from space: 0 is bare ground, 1 is dense green cover. Healthy bamboo usually reads 0.6–0.9.')}
            </Text>
          </Card>

          {/* Facts */}
          <SectionHeader title={tr('Plot details')} style={{ marginTop: t.space.sm }} />
          <Card>
            <InfoRow label={tr('Land record')} value={plot.record_ref} />
            {!!plot.region && <InfoRow label={tr('Region')} value={plot.region} />}
            <InfoRow label={tr('Bamboo species')} value={plot.bamboo_species} />
            <InfoRow label={tr('Area')} value={acres(plot.claimed_area_acres)} />
            {data?.plot?.registered_area_acres != null && <InfoRow label={tr('Area on land record')} value={acres(data.plot.registered_area_acres)} />}
            {age != null && <InfoRow label={tr('Bamboo age')} value={trp(age, '{{count}} year', '{{count}} years')} />}
            {AGE_CHECK[plot.age_verified] && <InfoRow label={tr('Age check')} value={tr(AGE_CHECK[plot.age_verified])} />}
            {plot.density_per_acre != null && <InfoRow label={tr('Planting density')} value={tr('{{n}} plants / acre', { n: plot.density_per_acre })} />}
            {plot.confidence_score != null && <InfoRow label={tr('Confidence score')} value={`${plot.confidence_score}/100`} />}
            <InfoRow label={tr('Submitted')} value={date(plot.created_at)} last />
          </Card>

          {photos.length > 1 && (
            <>
              <SectionHeader title={tr('Photos ({{n}})', { n: photos.length })} style={{ marginTop: t.space.sm }} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space.sm, paddingHorizontal: t.space.xl }} style={{ marginHorizontal: -t.space.xl, marginBottom: t.space.lg }}>
                {photos.map((u, i) => (
                  <Image key={u} source={{ uri: u }} style={{ width: 180, height: 130, borderRadius: t.radius.lg, backgroundColor: c.skeleton }} contentFit="cover" cachePolicy="memory-disk" accessibilityLabel={tr('Plot photo {{n}} of {{total}}', { n: i + 1, total: photos.length })} />
                ))}
              </ScrollView>
            </>
          )}

          {credits.length > 0 && (
            <>
              <SectionHeader title={tr('Credits from this plot')} style={{ marginTop: t.space.sm }} />
              <Card padding="md" style={{ paddingVertical: t.space.xs }}>
                {credits.map(cr => (
                  <ListItem
                    key={cr.id}
                    icon={Leaf}
                    title={tons(cr.sequestration_estimate_tons)}
                    subtitle={cr.listed_price != null ? tr('Listed at {{price}}', { price: money(cr.listed_price) }) : cr.suggested_price != null ? tr('Suggested price {{price}}', { price: money(cr.suggested_price) }) : tr('Issued {{date}}', { date: date(cr.created_at) })}
                    trailing={<StatusBadge status={cr.status} size="sm" />}
                    onPress={() => navigation.navigate('Tabs', { screen: 'MyCredits' })}
                  />
                ))}
              </Card>
            </>
          )}

          <View style={{ marginTop: t.space.md }}>
            <Button title={tr('Compliance report')} icon={FileText} variant="outline" size="md" onPress={() => navigation.navigate('Reports')} />
          </View>
          {loading && !data && <Text variant="caption" color="textTertiary" align="center" style={{ marginTop: t.space.md }}>{tr('Loading the latest from GreenTrade…')}</Text>}
        </Animated.View>
      </Animated.ScrollView>

      {/* Floating top bar: solid once the photo scrolls away */}
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top }, chromeStyle]}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.background, borderBottomWidth: 1, borderBottomColor: c.border }, barBg]} />
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.space.md, gap: t.space.sm }}>
          <IconButton icon={ChevronLeft} iconSize={24} variant="surface" accessibilityLabel={tr('Go back')} onPress={() => navigation.goBack()} />
          <Animated.View style={[{ flex: 1 }, barBg]}>
            <Text variant="title" numberOfLines={1}>{title}</Text>
          </Animated.View>
        </View>
      </Animated.View>

      {morphing && origin && (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', overflow: 'hidden' }, overlayStyle]}>
          <PlotImage url={plot.document_url} height="100%" radius={0} fade={false} />
        </Animated.View>
      )}
    </View>
  );
}
