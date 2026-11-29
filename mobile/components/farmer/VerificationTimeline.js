import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { Text } from '../ui';
import { Check, X, Clock, FileText, Satellite, ShieldCheck, BadgeCheck, Leaf } from '../ui/icons';
import { useTheme } from '../../theme';
import { date as fmtDate, tons } from '../../services/format';
import { k, tr, trp } from '../../services/i18n';
import { localizedReasons } from '../../services/serverText';

/**
 * Submitted → Satellite check → Admin review → Verified → Credits issued,
 * derived only from what the server has on record. Each step is one of:
 *   done | current (waiting on someone) | failed | upcoming | skipped
 */
export function buildTimeline(plot, credits = []) {
  // Server reasons render in the user's language when the row carries codes
  const flags = localizedReasons(plot.flag_reasons, plot.flag_codes);
  const warnings = localizedReasons(plot.warning_reasons, plot.warning_codes);
  const status = plot.status;
  const reviewed = status === 'verified' || status === 'rejected';
  const steps = [];

  steps.push({
    key: 'submitted', icon: FileText, title: tr('Submitted'), state: 'done', at: plot.created_at,
    body: tr('You registered this plot with photos and bamboo details.'),
  });

  const hasNdvi = plot.ndvi_value != null;
  steps.push({
    key: 'satellite', icon: Satellite, title: tr('Satellite check'),
    state: hasNdvi || plot.confidence_score != null ? 'done' : 'skipped',
    at: plot.created_at,
    body: hasNdvi || plot.confidence_score != null
      ? [
          plot.confidence_score != null && tr('Confidence score {{n}}/100.', { n: plot.confidence_score }),
          flags.length ? trp(flags.length, '1 issue sent to an admin to check.', '{{count}} issues sent to an admin to check.')
            : warnings.length ? trp(warnings.length, '1 note for the admin.', '{{count}} notes for the admin.') : tr('Nothing was flagged.'),
        ].filter(Boolean).join(' ')
      : tr('No satellite reading was recorded for this plot.'),
    attention: flags.length > 0,
  });

  steps.push(
    status === 'verified' ? { key: 'review', icon: ShieldCheck, title: tr('Admin review'), state: 'done', at: plot.verified_at, body: tr('An admin checked the evidence and approved it.') }
    : status === 'rejected' ? { key: 'review', icon: ShieldCheck, title: tr('Admin review'), state: 'failed', at: plot.verified_at, body: plot.review_comment ? tr('Not approved: {{reason}}', { reason: plot.review_comment }) : tr('Not approved.') }
    : { key: 'review', icon: ShieldCheck, title: tr('Admin review'), state: 'current', body: status === 'flagged' ? tr("An admin is checking the flagged issues. We'll notify you when it's done.") : tr("Waiting for an admin. We'll notify you when it's done.") },
  );

  steps.push(
    status === 'verified' ? { key: 'verified', icon: BadgeCheck, title: tr('Verified'), state: 'done', at: plot.verified_at, body: tr('Your plot is officially verified.') }
    : { key: 'verified', icon: BadgeCheck, title: tr('Verified'), state: status === 'rejected' ? 'skipped' : 'upcoming',
        body: status === 'rejected' ? tr('Register the land again with the fixes the admin asked for.') : null },
  );

  const totalTons = credits.reduce((s, c) => s + (Number(c.sequestration_estimate_tons) || 0), 0);
  const sold = credits.filter(c => c.status === 'sold').length;
  const listed = credits.filter(c => c.status === 'listed').length;
  steps.push(
    credits.length ? {
      key: 'credits', icon: Leaf, title: tr('Credits issued'), state: 'done', at: credits[0].created_at,
      body: [tr('{{tons}} of carbon credits.', { tons: tons(totalTons) }), listed && tr('{{n}} listed for sale.', { n: listed }), sold && tr('{{n}} sold.', { n: sold })].filter(Boolean).join(' '),
    }
    : { key: 'credits', icon: Leaf, title: tr('Credits issued'), state: status === 'rejected' ? 'skipped' : status === 'verified' ? 'current' : 'upcoming',
        body: status === 'verified' ? tr('Your credits are being prepared.') : null },
  );

  const current = steps.find(s => s.state === 'current' || s.state === 'failed') || null;
  return { steps, current };
}

function Pulse({ color, size }) {
  const t = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!t.reducedMotion) p.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
  }, [t.reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - p.value), transform: [{ scale: 1 + p.value * 0.8 }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

const STATE_LABEL = { done: k('Done'), current: k('In progress'), failed: k('Not approved'), upcoming: k('Not yet'), skipped: k('Not reached') };

export default function VerificationTimeline({ steps }) {
  const t = useTheme();
  const c = t.colors;
  const DOT = 30;
  return (
    <View>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const cfg = {
          done: { bg: s.attention ? c.warning : c.success, fg: c.surface, Icon: Check },
          current: { bg: c.warningSoft, fg: c.onWarningSoft, Icon: Clock },
          failed: { bg: c.error, fg: c.surface, Icon: X },
          upcoming: { bg: c.surfaceSunken, fg: c.textTertiary, Icon: s.icon },
          skipped: { bg: c.surfaceSunken, fg: c.textTertiary, Icon: s.icon },
        }[s.state];
        const nextDone = !last && steps[i + 1].state === 'done';
        const muted = s.state === 'upcoming' || s.state === 'skipped';
        return (
          <View
            key={s.key}
            accessible
            accessibilityLabel={`${s.title}: ${tr(STATE_LABEL[s.state])}${s.at ? `, ${fmtDate(s.at)}` : ''}. ${s.body || ''}`}
            style={{ flexDirection: 'row', gap: t.space.md }}
          >
            <View style={{ alignItems: 'center', width: DOT }}>
              <View style={{ width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' }}>
                {s.state === 'current' && <Pulse color={c.warning} size={DOT} />}
                <View style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: cfg.bg, alignItems: 'center', justifyContent: 'center' }}>
                  <cfg.Icon size={15} color={cfg.fg} strokeWidth={2.4} />
                </View>
              </View>
              {!last && <View style={{ flex: 1, width: 2, minHeight: 16, marginVertical: 2, borderRadius: 1, backgroundColor: nextDone ? c.success : c.border }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : t.space.lg, paddingTop: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space.sm }}>
                <Text variant={s.state === 'current' || s.state === 'failed' ? 'bodyStrong' : 'body'} color={muted ? 'textTertiary' : 'text'} style={{ flex: 1 }}>
                  {s.title}
                </Text>
                <Text variant="caption" color={s.state === 'failed' ? 'error' : s.state === 'current' ? 'warning' : 'textTertiary'}>
                  {s.at && s.state !== 'current' ? fmtDate(s.at) : tr(STATE_LABEL[s.state])}
                </Text>
              </View>
              {!!s.body && <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>{s.body}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}
