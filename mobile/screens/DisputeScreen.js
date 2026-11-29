import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { creditsApi } from '../services/api';
import { Screen, Card, Text, Button, TextField, PressableScale, useDialog, useToast } from '../components/ui';
import { Leaf, Check, Gavel, Info } from '../components/ui/icons';
import { useTheme } from '../theme';
import { money, tons } from '../services/format';
import { k, tr } from '../services/i18n';

// Reason values are stored in English (the server keeps them for the admin);
// LABELS holds what the buyer actually reads, translated where it's rendered.
const OTHER = 'Other (describe below)';
const DISPUTE_REASONS = [
  'Bamboo was harvested/cleared after sale',
  'Plot area was misrepresented',
  'NDVI data does not match ground reality',
  'Ownership documents were fraudulent',
  OTHER,
];
const LABELS = {
  'Bamboo was harvested/cleared after sale': k('The bamboo was cut down after I bought it'),
  'Plot area was misrepresented': k('The plot size was misrepresented'),
  'NDVI data does not match ground reality': k("Satellite data doesn't match the ground"),
  'Ownership documents were fraudulent': k('Ownership documents look fraudulent'),
  [OTHER]: k('Something else'),
};

function ReasonRow({ label, selected, onPress }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      scaleTo={0.98}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: t.space.md, minHeight: 56, paddingHorizontal: t.space.lg, marginBottom: t.space.sm,
        borderRadius: t.radius.lg, borderWidth: selected ? 2 : 1, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : c.surface,
      }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: selected ? 0 : 2, borderColor: c.borderStrong, backgroundColor: selected ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {selected && <Check size={14} color={c.onPrimary} strokeWidth={3} />}
      </View>
      <Text variant="body" style={{ flex: 1 }}>{label}</Text>
    </PressableScale>
  );
}

export default function DisputeScreen({ navigation, route }) {
  const t = useTheme();
  const c = t.colors;
  const dialog = useDialog();
  const toast = useToast();
  const { credit } = route.params;
  const [selectedReason, setSelectedReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isOther = selectedReason === OTHER;
  const finalReason = isOther ? customReason.trim() : selectedReason;


  async function handleSubmit() {
    if (!finalReason) { setError(isOther ? tr('Describe what went wrong.') : tr('Choose a reason.')); return; }
    if (finalReason.length < 10) { setError(tr('Please add a bit more detail (at least 10 characters).')); return; }
    const ok = await dialog.confirm({
      title: tr('Submit this report?'),
      message: tr('An admin will review credit {{ref}} and contact both you and the farmer.', { ref: credit.record_ref }),
      confirmLabel: tr('Submit report'),
      destructive: true,
      icon: Gavel,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await creditsApi.raiseDispute(credit.id, finalReason);
      toast.success(tr('Report submitted'), tr("We'll notify you when an admin has reviewed it."));
      navigation.goBack();
    } catch (err) {
      toast.error(tr("Couldn't submit your report"), err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      back
      eyebrow={tr('After-sale support')}
      title={tr('Report a problem')}
      subtitle={tr('Use this if you believe a credit you bought is fraudulent or misrepresented.')}
      footer={<Button title={tr('Submit report')} icon={Gavel} loading={busy} disabled={!selectedReason} onPress={handleSubmit} />}
    >
      <Card variant="sunken" padding="md">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
          <Leaf size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="title">{credit.bamboo_species || tr('Bamboo project')}</Text>
            <Text variant="small" color="textSecondary">{[credit.record_ref, credit.region].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="bodyStrong">{money(credit.listed_price)}</Text>
            <Text variant="caption" color="textSecondary">{tons(credit.sequestration_estimate_tons)}</Text>
          </View>
        </View>
      </Card>

      <Text variant="h3" style={{ marginTop: t.space.xl, marginBottom: t.space.md }} accessibilityRole="header">{tr("What's wrong?")}</Text>
      <View accessibilityRole="radiogroup">
        {DISPUTE_REASONS.map(r => (
          <ReasonRow key={r} label={tr(LABELS[r])} selected={selectedReason === r} onPress={() => { setSelectedReason(r); setError(''); }} />
        ))}
      </View>

      {isOther && (
        <Animated.View entering={t.reducedMotion ? undefined : FadeInDown.duration(t.motion.base)} style={{ marginTop: t.space.sm }}>
          <TextField
            label={tr('Describe the problem')}
            multiline
            maxLength={500}
            showCount
            value={customReason}
            onChangeText={v => { setCustomReason(v); if (error) setError(''); }}
            error={error}
          />
        </Animated.View>
      )}
      {!isOther && !!error && <Text variant="caption" color="error" accessibilityRole="alert">{error}</Text>}

      <Card variant="tinted" tone="info" style={{ marginTop: t.space.lg }}>
        <View style={{ flexDirection: 'row', gap: t.space.md }}>
          <Info size={20} color={c.onInfoSoft} />
          <Text variant="small" style={{ flex: 1, color: c.onInfoSoft }}>
            {tr("An admin reviews every report by hand. False reports may lead to account restrictions. You'll hear back in Notifications.")}
          </Text>
        </View>
      </Card>
    </Screen>
  );
}
