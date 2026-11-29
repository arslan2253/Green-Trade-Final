import React from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { CloudOff, RefreshCw } from './icons';
import Scene from './Scenes';
import Text from './Text';
import Button from './Button';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

function Illustration({ scene }) {
  const t = useTheme();
  return (
    <Animated.View entering={t.reducedMotion ? undefined : ZoomIn.springify().damping(14)} style={{ marginBottom: t.space.lg }}>
      <Scene kind={scene} size={176} />
    </Animated.View>
  );
}

/**
 * Friendly empty state: bamboo scene, short helpful text, one clear action.
 * scene: grove | sprout | field | search | messages | calm | coins | market | docs (see Scenes.js)
 */
export function EmptyState({ scene = 'grove', title, message, actionLabel, onAction, secondaryLabel, onSecondary, compact = false }) {
  const t = useTheme();
  return (
    <Animated.View
      entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.slow)}
      style={{ alignItems: 'center', paddingVertical: compact ? t.space.xxl : t.space['4xl'], paddingHorizontal: t.space.xxl }}
    >
      <Illustration scene={scene} />
      <Text variant="h3" align="center">{title}</Text>
      {!!message && <Text variant="body" color="textSecondary" align="center" style={{ marginTop: t.space.sm, maxWidth: 320 }}>{message}</Text>}
      {!!actionLabel && (
        <View style={{ marginTop: t.space.xxl, alignSelf: 'stretch', alignItems: 'center' }}>
          <Button title={actionLabel} onPress={onAction} fullWidth={false} size="md" />
        </View>
      )}
      {!!secondaryLabel && (
        <View style={{ marginTop: t.space.xs }}>
          <Button title={secondaryLabel} onPress={onSecondary} variant="ghost" fullWidth={false} size="sm" />
        </View>
      )}
    </Animated.View>
  );
}

// Turn raw technical errors into something a person can act on.
export function humanizeError(message = '') {
  const m = String(message);
  if (/timed out|not responding|network|fetch|connect/i.test(m)) {
    return tr("We couldn't reach GreenTrade. Check your internet connection and try again.");
  }
  if (/401|unauthor|token|expired/i.test(m)) return tr('Your session has expired. Please log in again.');
  if (/403|forbidden/i.test(m)) return tr("You don't have access to this yet.");
  if (/500|server/i.test(m)) return tr('Something went wrong on our side. Please try again in a moment.');
  return m ? tr(m) : tr('Something went wrong. Please try again.');
}

/** Error state with a human message and retry. inline = compact banner. */
export function ErrorState({ error, onRetry, inline = false, title = tr('Something went wrong') }) {
  const t = useTheme();
  const c = t.colors;
  if (!error) return null;
  const text = humanizeError(error);

  if (inline) {
    return (
      <Animated.View
        entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.base)}
        accessibilityRole="alert"
        style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, backgroundColor: c.errorSoft, borderRadius: t.radius.lg, padding: t.space.md, marginBottom: t.space.md }}
      >
        <CloudOff size={20} color={c.onErrorSoft} />
        <Text variant="small" style={{ flex: 1, color: c.onErrorSoft }}>{text}</Text>
        {onRetry && <Button title={tr('Retry')} icon={RefreshCw} onPress={onRetry} variant="ghost" size="sm" fullWidth={false} />}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.slow)}
      accessibilityRole="alert"
      style={{ alignItems: 'center', paddingVertical: t.space['4xl'], paddingHorizontal: t.space.xxl }}
    >
      <Illustration scene="wilted" />
      <Text variant="h3" align="center">{title}</Text>
      <Text variant="body" color="textSecondary" align="center" style={{ marginTop: t.space.sm, maxWidth: 320 }}>{text}</Text>
      {onRetry && (
        <View style={{ marginTop: t.space.xxl }}>
          <Button title={tr('Try again')} icon={RefreshCw} onPress={onRetry} variant="secondary" size="md" fullWidth={false} />
        </View>
      )}
    </Animated.View>
  );
}
