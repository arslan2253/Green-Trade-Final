import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dmApi } from '../services/api';
import { Text, Avatar, IconButton, ErrorState, SkeletonRow, EmptyState } from '../components/ui';
import { ChevronLeft, ArrowUp, Check, Clock, CircleAlert } from '../components/ui/icons';
import { useBadges } from '../services/session';
import { useTheme } from '../theme';
import VoiceButton from '../components/greentrade/VoiceButton';
import { time, dayLabel } from '../services/format';

import { tr } from '../services/i18n';
const POLL_MS = 3000;

function Bubble({ msg, mine, animate }) {
  const t = useTheme();
  const c = t.colors;
  const failed = msg._status === 'failed';
  const sending = msg._status === 'sending';
  return (
    <Animated.View
      entering={animate && !t.reducedMotion ? FadeInDown.duration(t.motion.base) : undefined}
      style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: t.space.xs }}
    >
      <View style={{
        maxWidth: '80%', paddingVertical: t.space.sm + 2, paddingHorizontal: t.space.md + 2, borderRadius: t.radius.xl,
        backgroundColor: mine ? (failed ? c.errorSoft : c.primary) : c.surface,
        borderBottomRightRadius: mine ? 6 : t.radius.xl, borderBottomLeftRadius: mine ? t.radius.xl : 6,
        borderWidth: mine ? 0 : 1, borderColor: c.border, opacity: sending ? 0.75 : 1,
      }}>
        <Text variant="body" style={{ color: mine ? (failed ? c.onErrorSoft : c.onPrimary) : c.text }}>{msg.body}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
          <Text variant="caption" style={{ fontSize: 11, color: mine ? (failed ? c.onErrorSoft : c.onPrimary) : c.textTertiary, opacity: mine ? 0.85 : 1 }}>
            {failed ? tr('Not sent') : time(msg.created_at)}
          </Text>
          {mine && (failed
            ? <CircleAlert size={12} color={c.onErrorSoft} />
            : sending
              ? <Clock size={12} color={c.onPrimary} />
              : <View style={{ flexDirection: 'row' }}>
                  <Check size={12} color={c.onPrimary} strokeWidth={2.6} />
                  {msg.is_read && <Check size={12} color={c.onPrimary} strokeWidth={2.6} style={{ marginLeft: -7 }} />}
                </View>)}
        </View>
      </View>
    </Animated.View>
  );
}

function DaySeparator({ label }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', marginVertical: t.space.md }}>
      <View style={{ backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.pill, paddingVertical: 4, paddingHorizontal: 12 }}>
        <Text variant="caption" color="textSecondary">{label}</Text>
      </View>
    </View>
  );
}

export default function ConversationScreen({ navigation, route, user }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const { refresh: refreshBadges } = useBadges();
  const { conversationId, title, subtitle } = route.params;
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState([]); // optimistic, not yet confirmed by the server
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const nearBottom = useRef(true);
  const seenIds = useRef(new Set());
  const alive = useRef(true);
  const myId = user?.id;

  const load = useCallback(async (silent = false) => {
    try {
      const res = await dmApi.messages(conversationId);
      if (!alive.current) return;
      setMessages(res.messages ?? []);
      setError('');
    } catch (e) {
      if (!silent && alive.current) setError(e.message);
    } finally {
      if (!silent && alive.current) setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    alive.current = true;
    load().then(refreshBadges);
    const timer = setInterval(() => load(true), POLL_MS);
    return () => { alive.current = false; clearInterval(timer); };
  }, [load]);

  const items = useMemo(() => {
    const out = [];
    let lastDay = '';
    [...messages, ...pending].forEach(m => {
      const label = dayLabel(m.created_at);
      if (label !== lastDay) { out.push({ type: 'day', label, key: `day-${label}-${m.id}` }); lastDay = label; }
      out.push({ type: 'msg', key: String(m.id), msg: m });
    });
    return out;
  }, [messages, pending]);

  // Only auto-scroll if the reader is already at the bottom (or just sent)
  const onContentSizeChange = () => {
    if (nearBottom.current) listRef.current?.scrollToEnd({ animated: !t.reducedMotion });
  };

  async function send(text = draft.trim(), retryId) {
    if (!text) return;
    const tempId = retryId || `tmp-${Date.now()}`;
    const optimistic = { id: tempId, body: text, sender_id: myId, created_at: new Date().toISOString(), _status: 'sending' };
    setPending(p => [...p.filter(m => m.id !== tempId), optimistic]);
    if (!retryId) setDraft('');
    nearBottom.current = true;
    try {
      await dmApi.sendMessage(conversationId, text);
      const res = await dmApi.messages(conversationId).catch(() => null);
      if (!alive.current) return;
      // Swap the optimistic bubble for the server copy in the same render
      if (res) setMessages(res.messages ?? []);
      setPending(p => p.filter(m => m.id !== tempId));
    } catch (e) {
      setPending(p => p.map(m => (m.id === tempId ? { ...m, _status: 'failed' } : m)));
      setError(e.message);
    }
  }

  const retryFailed = () => pending.filter(m => m._status === 'failed').forEach(m => send(m.body, m.id));
  const hasFailed = pending.some(m => m._status === 'failed');
  const canSend = !!draft.trim();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingHorizontal: t.space.sm }}>
          <IconButton icon={ChevronLeft} iconSize={26} accessibilityLabel={tr('Back to messages')} onPress={() => navigation.goBack()} />
          <Avatar name={title} size={40} />
          <View style={{ flex: 1 }}>
            <Text variant="title" numberOfLines={1} accessibilityRole="header">{title}</Text>
            {!!subtitle && <Text variant="caption" color="textSecondary" numberOfLines={1}>{subtitle}</Text>}
          </View>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, padding: t.space.xl }}><SkeletonRow /><SkeletonRow /><SkeletonRow /></View>
      ) : (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={i => i.key}
          renderItem={({ item }) => item.type === 'day'
            ? <DaySeparator label={item.label} />
            : (() => {
              const isNew = !seenIds.current.has(item.key);
              seenIds.current.add(item.key);
              return <Bubble msg={item.msg} mine={item.msg.sender_id === myId} animate={isNew && messages.length > 0} />;
            })()}
          contentContainerStyle={{ padding: t.space.lg, flexGrow: 1 }}
          onContentSizeChange={onContentSizeChange}
          onScroll={e => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            nearBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 120;
          }}
          scrollEventThrottle={64}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          ListHeaderComponent={error && !hasFailed ? <ErrorState error={error} inline onRetry={() => load()} /> : null}
          ListEmptyComponent={<EmptyState compact scene="messages" title={tr('Say hello')} message={tr('Ask about the plot, the bamboo, or how the credit was verified.')} />}
        />
      )}

      {hasFailed && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingHorizontal: t.space.lg, paddingVertical: t.space.sm, backgroundColor: c.errorSoft }}>
          <CircleAlert size={16} color={c.onErrorSoft} />
          <Text variant="small" style={{ flex: 1, color: c.onErrorSoft }}>{tr("Some messages didn't send.")}</Text>
          <Text variant="label" style={{ color: c.onErrorSoft }} onPress={retryFailed} accessibilityRole="button">{tr('Retry')}</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm, paddingHorizontal: t.space.md, paddingTop: t.space.sm, paddingBottom: Math.max(insets.bottom, t.space.md), backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={tr('Write a message…')}
          placeholderTextColor={c.textTertiary}
          selectionColor={c.primary}
          multiline
          maxLength={2000}
          accessibilityLabel={tr('Message')}
          maxFontSizeMultiplier={1.35}
          style={[t.type.body, { flex: 1, color: c.text, minHeight: 44, maxHeight: 120, paddingHorizontal: t.space.lg, paddingTop: 11, paddingBottom: 11, borderRadius: 22, backgroundColor: c.surfaceAlt }]}
        />
        <VoiceButton onText={text => setDraft(prev => (prev.trim() ? `${prev.trim()} ${text}` : text))} />
        <IconButton icon={ArrowUp} variant="filled" disabled={!canSend} onPress={() => send()} accessibilityLabel={tr('Send message')} />
      </View>
    </KeyboardAvoidingView>
  );
}
