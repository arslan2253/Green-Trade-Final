import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dmApi } from '../services/api';
import { Screen, Text, Avatar, PressableScale, SkeletonRow, EmptyState, ErrorState, Divider, Appear, useTabBarSpace } from '../components/ui';
import { Leaf } from '../components/ui/icons';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import { timeAgo } from '../services/format';

import { tr } from '../services/i18n';
function otherParty(item, myId) {
  return myId === item.buyer_id
    ? item.farmer_name
    : (item.buyer_organization ? `${item.buyer_name} · ${item.buyer_organization}` : item.buyer_name);
}

function ConversationRow({ item, myId, onPress }) {
  const t = useTheme();
  const c = t.colors;
  const unread = parseInt(item.unread_count, 10) || 0;
  const name = otherParty(item, myId) || tr('GreenTrade user');
  return (
    <PressableScale
      onPress={() => onPress(item)}
      scaleTo={0.98}
      accessibilityLabel={`${name}. ${unread ? tr('{{n}} unread.', { n: unread }) + ' ' : ''}${item.last_message || tr('No messages yet')}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingVertical: t.space.md, paddingHorizontal: t.space.xl, minHeight: 76 }}
    >
      <Avatar name={name} size={48} active={unread > 0} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: t.space.sm }}>
          <Text variant={unread ? 'bodyStrong' : 'body'} numberOfLines={1} style={{ flex: 1 }}>{name}</Text>
          <Text variant="caption" color={unread ? 'primary' : 'textTertiary'}>{timeAgo(item.last_message_at)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
          <Leaf size={12} color={c.primary} />
          <Text variant="caption" color="primary" numberOfLines={1} style={{ flex: 1 }}>
            {[item.bamboo_species, item.record_ref].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, marginTop: 2 }}>
          <Text variant="small" color={unread ? 'text' : 'textSecondary'} numberOfLines={1} style={{ flex: 1, fontWeight: unread ? '600' : undefined }}>
            {item.last_message || tr('Start the conversation')}
          </Text>
          {unread > 0 && (
            <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" style={{ color: c.onPrimary, fontSize: 11 }}>{unread > 99 ? '99+' : unread}</Text>
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
}

export default function MessagesScreen({ navigation, user }) {
  const t = useTheme();
  const tabSpace = useTabBarSpace();
  const insets = useSafeAreaInsets();
  const { refresh: refreshBadges } = useBadges();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (mode = 'silent') => {
    if (mode === 'refresh') setRefreshing(true);
    try {
      const res = await dmApi.conversations();
      setConversations(res.conversations ?? []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); refreshBadges(); }, [load, refreshBadges]));

  const open = item => {
    navigation.navigate('Conversation', {
      conversationId: item.id,
      title: otherParty(item, user.id),
      subtitle: [item.bamboo_species, item.record_ref].filter(Boolean).join(' · '),
    });
  };
  const buyer = user.role === 'buyer';

  return (
    <Screen title={tr('Messages')} appBar={false} scroll={false} tabBar>
      <FlatList
        data={loading ? [] : conversations}
        keyExtractor={item => String(item.id)}
        renderItem={({ item, index }) => (
          <Appear index={index}><ConversationRow item={item} myId={user.id} onPress={open} /></Appear>
        )}
        ItemSeparatorComponent={() => <Divider inset={t.space.xl + 48 + t.space.md} />}
        contentContainerStyle={{ paddingBottom: tabSpace, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={t.colors.primary} colors={[t.colors.primary]} progressBackgroundColor={t.colors.surface} />}
        ListHeaderComponent={(
          <View style={{ paddingHorizontal: t.space.xl, paddingTop: insets.top + t.space.xl, paddingBottom: t.space.md }}>
            <Text variant="h1" accessibilityRole="header">{tr('Messages')}</Text>
            <Text variant="body" color="textSecondary" style={{ marginTop: t.space.xs }}>
              {buyer ? tr('Chat with farmers about their credits.') : tr('Questions from businesses about your credits.')}
            </Text>
            {!!error && <View style={{ marginTop: t.space.lg }}><ErrorState error={error} onRetry={() => load('refresh')} inline /></View>}
            {loading && <View style={{ marginTop: t.space.md }}><SkeletonRow /><SkeletonRow /><SkeletonRow /></View>}
          </View>
        )}
        ListEmptyComponent={!loading && !error ? (
          <EmptyState
            scene="messages"
            title={tr('No conversations yet')}
            message={buyer
              ? tr('Find a credit on the marketplace and tap the message button to ask the farmer a question.')
              : tr("When a business messages you about one of your credits, you'll see it here.")}
            actionLabel={buyer ? tr('Browse the marketplace') : undefined}
            onAction={() => navigation.navigate('Marketplace')}
          />
        ) : null}
      />
    </Screen>
  );
}
