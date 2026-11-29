import React from 'react';
import { ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Text, Card, Avatar, Button, IconButton, InfoRow, StatusBadge, Sheet, PressableScale, ProgressRing } from '../ui';
import { BadgeCheck, Leaf, ShoppingBag, MessageCircle, Award } from '../ui/icons';
import PlotImage, { isImageUrl } from '../brand/PlotImage';
import { useTheme } from '../../theme';
import { money, tons, acres, date, toNumber } from '../../services/format';
import { k, tr, trp } from '../../services/i18n';

/** One-line "Grown by" trust line used on every marketplace card. */
export function FarmerLine({ credit }) {
  const t = useTheme();
  if (!credit.farmer_display_name) return null;
  const facts = [
    credit.farmer_since && tr('Member since {{date}}', { date: date(credit.farmer_since, { month: 'short', year: 'numeric' }) }),
    credit.farmer_verified_plots != null && trp(credit.farmer_verified_plots, '{{count}} verified plot', '{{count}} verified plots'),
  ].filter(Boolean);
  return (
    <View
      accessible
      accessibilityLabel={`${tr('Grown by {{name}}', { name: credit.farmer_display_name })}. ${facts.join('. ')}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, marginTop: t.space.md }}
    >
      <Avatar name={credit.farmer_display_name} size={32} />
      <View style={{ flex: 1 }}>
        <Text variant="label" numberOfLines={1}>{tr('Grown by {{name}}', { name: credit.farmer_display_name })}</Text>
        {facts.length > 0 && <Text variant="caption" color="textSecondary" numberOfLines={1}>{facts.join(' · ')}</Text>}
      </View>
    </View>
  );
}

/** Horizontal "Highest confidence" carousel — honestly sorted by confidence score. */
export function FeaturedCarousel({ credits, onOpen }) {
  const t = useTheme();
  const c = t.colors;
  const top = credits
    .filter(x => x.confidence_score != null)
    .sort((a, b) => toNumber(b.confidence_score) - toNumber(a.confidence_score))
    .slice(0, 5);
  if (top.length < 2) return null;
  return (
    <View style={{ marginBottom: t.space.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: t.space.md }}>
        <Award size={18} color={c.primary} />
        <Text variant="h3" accessibilityRole="header">{tr('Highest confidence')}</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={232 + t.space.md}
        contentContainerStyle={{ gap: t.space.md, paddingHorizontal: t.space.xl }}
        style={{ marginHorizontal: -t.space.xl }}
      >
        {top.map(cr => {
          const conf = toNumber(cr.confidence_score);
          return (
            <PressableScale
              key={cr.id}
              onPress={() => onOpen(cr)}
              scaleTo={0.97}
              accessibilityLabel={tr('{{species}}, {{region}}, {{price}}. Confidence {{n}} out of 100. Open details', { species: cr.bamboo_species || tr('Bamboo project'), region: cr.region, price: money(cr.listed_price), n: conf })}
              style={[{ width: 232, borderRadius: t.radius.xl, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }, t.elevation(1)]}
            >
              <PlotImage url={cr.document_url} height={110} radius={0} />
              <View style={{ padding: t.space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="title" numberOfLines={1}>{cr.bamboo_species || tr('Bamboo project')}</Text>
                    <Text variant="caption" color="textSecondary" numberOfLines={1}>{cr.region}</Text>
                  </View>
                  <ProgressRing value={conf / 100} size={40} stroke={4} tone={conf >= 70 ? 'success' : 'warning'} accessibilityLabel={tr('Confidence {{n}}', { n: conf })}>
                    <Text variant="caption" style={{ fontSize: 11 }} maxFontSizeMultiplier={1}>{conf}</Text>
                  </ProgressRing>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space.sm }}>
                  <Text variant="bodyStrong" color="primary">{money(cr.listed_price)}</Text>
                  <Text variant="caption" color="textSecondary">{tons(cr.sequestration_estimate_tons)}</Text>
                </View>
              </View>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

const AGE_CHECK = {
  verified: k('Matches satellite history'),
  inconsistent: k("Doesn't match satellite history"),
  insufficient_data: k('Not enough satellite data to confirm'),
};

/** Full project story: photos, farmer, verified facts, and the two actions. */
export function ProjectDetailSheet({ credit, onClose, onBuy, onMessage, busy }) {
  const t = useTheme();
  const c = t.colors;
  if (!credit) return null;
  const photos = (credit.document_urls?.length ? credit.document_urls : [credit.document_url]).filter(isImageUrl);
  const conf = credit.confidence_score != null ? toNumber(credit.confidence_score) : null;
  const age = credit.age_years != null ? toNumber(credit.age_years) : null;

  return (
    <Sheet
      visible
      onClose={onClose}
      title={credit.bamboo_species || tr('Bamboo project')}
      subtitle={`${credit.region || tr('Location not provided')} · ${credit.record_ref}`}
      snapPoints={['88%']}
      footer={(
        <View style={{ flexDirection: 'row', gap: t.space.sm }}>
          <View style={{ flex: 1 }}>
            <Button title={tr('Buy for {{price}}', { price: money(credit.listed_price) })} icon={ShoppingBag} loading={busy} disabled={busy} onPress={onBuy} />
          </View>
          <IconButton icon={MessageCircle} variant="soft" size={56} accessibilityLabel={tr('Message the farmer')} onPress={onMessage} />
        </View>
      )}
    >
      {photos.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space.sm }} style={{ marginBottom: t.space.lg }}>
          {photos.map((u, i) => (
            <Image key={i} source={{ uri: u }} style={{ width: 260, height: 170, borderRadius: t.radius.lg, backgroundColor: c.skeleton }} contentFit="cover" transition={t.motion.base} accessibilityLabel={tr('Plot photo {{n}} of {{total}}', { n: i + 1, total: photos.length })} />
          ))}
        </ScrollView>
      ) : (
        <PlotImage url={photos[0]} height={170} style={{ marginBottom: t.space.lg }} />
      )}

      <View style={{ flexDirection: 'row', gap: t.space.md }}>
        <Card variant="sunken" padding="md" style={{ flex: 1, marginBottom: 0 }}>
          <Leaf size={18} color={c.primary} />
          <Text variant="h3" style={{ marginTop: 6 }}>{tons(credit.sequestration_estimate_tons)}</Text>
          <Text variant="caption" color="textSecondary">{tr('Carbon offset')}</Text>
        </Card>
        <Card variant="sunken" padding="md" style={{ flex: 1, marginBottom: 0 }}>
          <BadgeCheck size={18} color={conf >= 70 ? c.success : c.warning} />
          <Text variant="h3" style={{ marginTop: 6 }}>{conf != null ? `${conf}/100` : '—'}</Text>
          <Text variant="caption" color="textSecondary">{tr('Verification confidence')}</Text>
        </Card>
      </View>

      {!!credit.farmer_display_name && (
        <Card style={{ marginTop: t.space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
            <Avatar name={credit.farmer_display_name} size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="textSecondary">{tr('Grown by')}</Text>
              <Text variant="h3">{credit.farmer_display_name}</Text>
              {!!credit.farmer_since && <Text variant="small" color="textSecondary">{tr('On GreenTrade since {{date}}', { date: date(credit.farmer_since, { month: 'long', year: 'numeric' }) })}</Text>}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: t.space.xl, marginTop: t.space.lg }}>
            <View>
              <Text variant="title">{credit.farmer_verified_plots ?? 0}</Text>
              <Text variant="caption" color="textSecondary">{trp(credit.farmer_verified_plots ?? 0, '{{count}} verified plot', '{{count}} verified plots')}</Text>
            </View>
            <View>
              <Text variant="title">{credit.farmer_credits_sold ?? 0}</Text>
              <Text variant="caption" color="textSecondary">{tr('Credits sold')}</Text>
            </View>
          </View>
          <Text variant="caption" color="textSecondary" style={{ marginTop: t.space.md }}>
            {tr('80% of your payment goes straight to this farmer.')}
          </Text>
        </Card>
      )}

      <Text variant="h3" style={{ marginTop: t.space.lg, marginBottom: t.space.xs }}>{tr('Project facts')}</Text>
      <InfoRow label={tr('Species')} value={credit.bamboo_species} />
      <InfoRow label={tr('Plot area')} value={acres(credit.claimed_area_acres)} />
      {age != null && <InfoRow label={tr('Bamboo age')} value={trp(age, '{{count}} year', '{{count}} years')} />}
      {AGE_CHECK[credit.age_verified] && <InfoRow label={tr('Age check')} value={tr(AGE_CHECK[credit.age_verified])} />}
      {credit.density_per_acre != null && <InfoRow label={tr('Planting density')} value={tr('{{n}} plants / acre', { n: credit.density_per_acre })} />}
      {credit.baseline_ndvi != null && <InfoRow label={tr('Satellite plant health')} value={`${toNumber(credit.baseline_ndvi).toFixed(2)} NDVI`} />}
      {!!credit.verified_at && <InfoRow label={tr('Verified on')} value={date(credit.verified_at)} />}
      <InfoRow label={tr('Listed on')} value={date(credit.listed_at)} last />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: t.space.md }}>
        <StatusBadge status="verified" label={tr('Verified by GreenTrade admin')} size="sm" />
      </View>
    </Sheet>
  );
}
