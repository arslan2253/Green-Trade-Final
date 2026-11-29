import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notificationsApi, dmApi } from '../services/api';
import { AppBar, Text, Button, PressableScale, SwipeableRow, SkeletonRow, EmptyState, ErrorState, Appear } from '../components/ui';
import { CircleCheck, CircleAlert, TriangleAlert, Info, Check, MessageCircle } from '../components/ui/icons';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import { timeAgo, dayLabel } from '../services/format';
import { localizedNotification } from '../services/serverText';

import { tr } from '../services/i18n';
function tone(type, c) {
  switch (type) {
    case 'success': return { icon: CircleCheck, bg: c.successSoft, fg: c.onSuccessSoft };
    case 'error': return { icon: CircleAlert, bg: c.errorSoft, fg: c.onErrorSoft };
    case 'warning': return { icon: TriangleAlert, bg: c.warningSoft, fg: c.onWarningSoft };
    default: return { icon: Info, bg: c.infoSoft, fg: c.onInfoSoft };
  }
}

export function NotifRow({ item, onPress }) {
  const t = useTheme();
  const c = t.colors;
  const meta = item.metadata || {};
  const isMessage = meta.action === 'open_messages' || meta.action === 'open_conversation';
  const cfg = isMessage ? { icon: MessageCircle, bg: c.primarySoft, fg: c.onPrimarySoft } : tone(item.type, c);
  const IconCmp = cfg.icon;
  // Server keys render in the user's language; rows without a key (old data,
  // or a message someone typed) keep their stored text.
  const { title, body } = localizedNotification(item);
  return (
    <PressableScale
      onPress={() => onPress(item)}
      scaleTo={0.98}
      accessibilityLabel={`${item.is_read ? '' : tr('Unread.') + ' '}${title}. ${body}. ${timeAgo(item.created_at)}`}
      style={{
        flexDirection: 'row', gap: t.space.md, alignItems: 'flex-start', padding: t.space.lg, marginBottom: t.space.sm + 2,
        borderRadius: t.radius.lg, backgroundColor: item.is_read ? c.surface : c.primarySoft,
        borderWidth: 1, borderColor: item.is_read ? c.border : c.primarySoft,
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: item.is_read ? c.surfaceAlt : c.surface, alignItems: 'center', justifyContent: 'center' }}>
        <IconCmp size={20} color={item.is_read ? c.textSecondary : cfg.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.sm }}>
          <Text variant={item.is_read ? 'body' : 'bodyStrong'} style={{ flex: 1 }}>{title}</Text>
          <Text variant="caption" color="textTertiary">{timeAgo(item.created_at)}</Text>
        </View>
        <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>{body}</Text>
      </View>
      {!item.is_read && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.primary, marginTop: 6 }} accessible={false} />}
    </PressableScale>
  );
}

export default function NotificationsScreen({ navigation, user }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { refresh: refreshBadges } = useBadges();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const unread = notifications.filter(n => !n.is_read).length;

  const load = useCallback(async (mode = 'silent') => {
    if (mode === 'refresh') setRefreshing(true);
    try {
      const res = await notificationsApi.list();
      setNotifications(res.notifications ?? []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const markRead = useCallback(async item => {
    if (item.is_read) return;
    // Optimistic — feels instant, rolls back on failure
    setNotifications(prev => prev.map(n => (n.id === item.id ? { ...n, is_read: true } : n)));
    try { await notificationsApi.markRead(item.id); refreshBadges(); }
    catch { setNotifications(prev => prev.map(n => (n.id === item.id ? { ...n, is_read: false } : n))); }
  }, [refreshBadges]);

  async function markAll() {
    const before = notifications;
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    try { await notificationsApi.markAllRead(); refreshBadges(); }
    catch { setNotifications(before); }
  }

  async function handlePress(item) {
    markRead(item);
    const meta = item.metadata || {};
    if (meta.action === 'open_messages') {
      navigation.navigate('Tabs', { screen: 'Messages' });
    } else if (meta.action === 'open_conversation' && meta.conversation_id) {
      try {
        const res = await dmApi.conversations();
        const conv = (res.conversations || []).find(x => x.id === meta.conversation_id);
        if (conv) {
          const otherName = user?.id === conv.buyer_id
            ? conv.farmer_name
            : (conv.buyer_organization ? `${conv.buyer_name} (${conv.buyer_organization})` : conv.buyer_name);
          navigation.navigate('Conversation', { conversationId: conv.id, title: otherName, subtitle: `${conv.bamboo_species} · ${conv.record_ref}` });
        } else {
          navigation.navigate('Tabs', { screen: 'Messages' });
        }
      } catch {
        navigation.navigate('Tabs', { screen: 'Messages' });
      }
    }
  }

  // Group into Today / Yesterday / date sections
  const rows = useMemo(() => {
    const out = [];
    let last = '';
    notifications.forEach(n => {
      const label = dayLabel(n.created_at);
      if (label !== last) { out.push({ type: 'header', key: `h-${label}-${n.id}`, label }); last = label; }
      out.push({ type: 'item', key: String(n.id), item: n });
    });
    return out;
  }, [notifications]);

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <AppBar
        title={tr('Notifications')}
        back
        alwaysShowTitle
        actions={unread > 0 ? (
          <Button title={tr('Mark all read')} icon={Check} variant="ghost" size="sm" fullWidth={false} onPress={markAll} accessibilityLabel={tr('Mark all {{n}} notifications as read', { n: unread })} />
        ) : null}
      />
      <FlatList
        data={loading ? [] : rows}
        keyExtractor={r => r.key}
        renderItem={({ item: r, index }) => r.type === 'header' ? (
          <Text variant="overline" color="textSecondary" style={{ marginTop: index === 0 ? 0 : t.space.lg, marginBottom: t.space.sm }}>{r.label}</Text>
        ) : (
          <Appear index={index}>
            <SwipeableRow enabled={!r.item.is_read} actionIcon={Check} actionLabel={tr('Read')} onAction={() => markRead(r.item)}>
              <NotifRow item={r.item} onPress={handlePress} />
            </SwipeableRow>
          </Appear>
        )}
        contentContainerStyle={{ padding: t.space.xl, paddingBottom: insets.bottom + t.space.xxl, flexGrow: 1, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={t.colors.primary} colors={[t.colors.primary]} progressBackgroundColor={t.colors.surface} />}
        ListHeaderComponent={(
          <>
            {unread > 0 && (
              <Text variant="small" color="textSecondary" style={{ marginBottom: t.space.lg }}>
                {tr('{{n}} unread · swipe left on one to mark it read', { n: unread })}
              </Text>
            )}
            {!!error && <ErrorState error={error} onRetry={() => load('refresh')} inline={notifications.length > 0} />}
            {loading && <><SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow /></>}
          </>
        )}
        ListEmptyComponent={!loading && !error ? (
          <EmptyState
            scene="calm"
            title={tr("You're all caught up")}
            message={tr("We'll let you know when your plots are reviewed, credits are sold, or someone messages you.")}
          />
        ) : null}
      />
    </View>
  );
}
