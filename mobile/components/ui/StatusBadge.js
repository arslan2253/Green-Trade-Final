import React from 'react';
import { View } from 'react-native';
import { BadgeCheck, Clock, Flag, CircleX, Scale, Tag, Sparkles, CircleCheck, Hourglass, Ban } from './icons';
import Text from './Text';
import { useTheme } from '../../theme';
import { tr, k } from '../../services/i18n';

// Colour is never the only signal: every status has an icon AND a word.
const STATUS = {
  verified:  { tone: 'success', icon: BadgeCheck, label: k('Verified') },
  approved:  { tone: 'success', icon: BadgeCheck, label: k('Approved') },
  paid:      { tone: 'success', icon: CircleCheck, label: k('Paid') },
  sold:      { tone: 'info',    icon: CircleCheck, label: k('Sold') },
  listed:    { tone: 'primary', icon: Tag,         label: k('Listed') },
  issued:    { tone: 'accent',  icon: Sparkles,    label: k('Ready to list') },
  pending:   { tone: 'warning', icon: Clock,       label: k('Pending') },
  processing:{ tone: 'warning', icon: Hourglass,   label: k('Processing') },
  flagged:   { tone: 'error',   icon: Flag,        label: k('Needs review') },
  disputed:  { tone: 'error',   icon: Scale,       label: k('Disputed') },
  rejected:  { tone: 'error',   icon: CircleX,     label: k('Rejected') },
  revoked:   { tone: 'error',   icon: Ban,         label: k('Revoked') },
};

/** Translated, human label for a status code ('flagged' → 'Needs review'). */
export function statusLabel(status) {
  return STATUS[status] ? tr(STATUS[status].label) : String(status || '').replace(/_/g, ' ');
}

export function statusTone(status) {
  return STATUS[status]?.tone ?? 'neutral';
}

export default function StatusBadge({ status, label, size = 'md' }) {
  const t = useTheme();
  const c = t.colors;
  const cfg = STATUS[status] || { tone: 'neutral', icon: Clock, label: String(status || 'Pending').replace(/_/g, ' ') };
  // Known statuses are translated; unknown server values are shown as-is.
  const tones = {
    success: [c.successSoft, c.onSuccessSoft],
    info: [c.infoSoft, c.onInfoSoft],
    primary: [c.primarySoft, c.onPrimarySoft],
    accent: [c.accentSoft, c.onAccentSoft],
    warning: [c.warningSoft, c.onWarningSoft],
    error: [c.errorSoft, c.onErrorSoft],
    neutral: [c.surfaceSunken, c.textSecondary],
  };
  const [bg, fg] = tones[cfg.tone];
  const IconCmp = cfg.icon;
  const small = size === 'sm';
  const text = label || tr(cfg.label);

  return (
    <View
      accessible
      accessibilityLabel={tr('Status: {{status}}', { status: text })}
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: bg,
        borderRadius: t.radius.pill,
        paddingVertical: small ? 3 : 5,
        paddingHorizontal: small ? 8 : 10,
      }}
    >
      <IconCmp size={small ? 12 : 14} color={fg} strokeWidth={2.4} />
      <Text variant="caption" style={{ color: fg, textTransform: 'capitalize' }}>{text}</Text>
    </View>
  );
}
