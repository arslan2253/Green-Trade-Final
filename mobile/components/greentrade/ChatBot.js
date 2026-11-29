import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chatApi } from '../../services/api';
import { Text, IconButton, FAB } from '../ui';
import { Sprout, X, ArrowUp, Sparkles } from '../ui/icons';
import { useTheme } from '../../theme';
import VoiceButton from './VoiceButton';
import { feedback } from '../../services/feedback';

import { tr, k } from '../../services/i18n';
const SUGGESTIONS = [
  k('What are carbon credits?'),
  k('How is bamboo verified?'),
  k('How do I buy credits?'),
  k('What is an NDVI score?'),
];

function BotAvatar({ size = 30 }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Sprout size={size * 0.55} color={t.colors.onPrimary} />
    </View>
  );
}

function Bubble({ item }) {
  const t = useTheme();
  const c = t.colors;
  const isUser = item.role === 'user';
  return (
    <View
      style={{ flexDirection: 'row', justifyContent: isUser ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: t.space.sm, marginBottom: t.space.md }}
    >
      {!isUser && <BotAvatar />}
      <View style={{
        maxWidth: '78%', paddingVertical: t.space.md, paddingHorizontal: t.space.lg, borderRadius: t.radius.xl,
        backgroundColor: isUser ? c.primary : c.surface,
        borderBottomRightRadius: isUser ? 6 : t.radius.xl,
        borderBottomLeftRadius: isUser ? t.radius.xl : 6,
        borderWidth: isUser ? 0 : 1, borderColor: c.border,
      }}>
        <Text variant="body" style={{ color: isUser ? c.onPrimary : c.text }}>{item.content}</Text>
      </View>
    </View>
  );
}

function Dot({ delay }) {
  const t = useTheme();
  const y = useSharedValue(0);
  useEffect(() => {
    if (t.reducedMotion) return;
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-4, { duration: 280 }), withTiming(0, { duration: 280 })), -1));
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: t.colors.textTertiary }, style]} />;
}

function Typing() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm, marginBottom: t.space.md }} accessibilityLabel={tr('GreenBot is typing')}>
      <BotAvatar />
      <View style={{ flexDirection: 'row', gap: 5, paddingVertical: 16, paddingHorizontal: 18, borderRadius: t.radius.xl, borderBottomLeftRadius: 6, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border }}>
        <Dot delay={0} /><Dot delay={150} /><Dot delay={300} />
      </View>
    </View>
  );
}

function ChatModal({ visible, onClose }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([
    { id: 'welcome', role: 'bot', content: tr("Hi! I'm GreenBot 🌿\nAsk me anything about bamboo carbon credits, the marketplace, or how GreenTrade works.") },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: !t.reducedMotion }), 80);
  }, [t.reducedMotion]);

  async function send(text) {
    const content = (text || input).trim();
    if (!content || loading) return;
    feedback.tap();
    setInput('');
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content }]);
    setLoading(true);
    scrollToBottom();
    try {
      const history = messages.filter(m => m.id !== 'welcome').map(m => ({ role: m.role, content: m.content }));
      // The bot replies in the app language (Urdu or English).
      const { reply } = await chatApi.send(content, history, t.lang);
      setMessages(prev => [...prev, { id: `${Date.now()}b`, role: 'bot', content: reply }]);
    } catch (err) {
      setMessages(prev => [...prev, { id: `${Date.now()}e`, role: 'bot', content: tr("Sorry, I couldn't answer that right now. Please try again in a moment.") }]);
    } finally {
      setLoading(false);
      scrollToBottom();
    }
  }

  const canSend = !!input.trim() && !loading;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.background, paddingTop: Platform.OS === 'android' ? insets.top : 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg, paddingVertical: t.space.md, borderBottomWidth: 1, borderBottomColor: c.border }}>
          <BotAvatar size={40} />
          <View style={{ flex: 1 }}>
            <Text variant="title" accessibilityRole="header">GreenBot</Text>
            <Text variant="caption" color="textSecondary">{tr('Your carbon credit assistant')}</Text>
          </View>
          <IconButton icon={X} variant="surface" accessibilityLabel={tr('Close chat')} onPress={onClose} />
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={m => m.id}
            renderItem={({ item }) => <Bubble item={item} />}
            ListFooterComponent={loading ? <Typing /> : null}
            onContentSizeChange={scrollToBottom}
            contentContainerStyle={{ padding: t.space.lg }}
            keyboardShouldPersistTaps="handled"
          />

          {messages.length === 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm, paddingHorizontal: t.space.lg, paddingBottom: t.space.md }}>
              {SUGGESTIONS.map(s => (
                <Pressable
                  key={s}
                  onPress={() => send(tr(s))}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: t.radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.primarySoft : c.surface })}
                >
                  <Sparkles size={14} color={c.primary} />
                  <Text variant="label">{tr(s)}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm, paddingHorizontal: t.space.md, paddingTop: t.space.sm, paddingBottom: Math.max(insets.bottom, t.space.md), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={tr('Ask about bamboo credits…')}
              placeholderTextColor={c.textTertiary}
              selectionColor={c.primary}
              multiline
              maxLength={1000}
              editable={!loading}
              accessibilityLabel={tr('Message GreenBot')}
              maxFontSizeMultiplier={1.35}
              style={[t.type.body, { flex: 1, color: c.text, minHeight: 44, maxHeight: 120, paddingHorizontal: t.space.lg, paddingTop: 11, paddingBottom: 11, borderRadius: 22, backgroundColor: c.surfaceAlt }]}
            />
            <VoiceButton inModal disabled={loading} onText={text => setInput(prev => (prev.trim() ? `${prev.trim()} ${text}` : text))} />
            <IconButton icon={ArrowUp} variant="filled" disabled={!canSend} onPress={() => send()} accessibilityLabel={tr('Send message')} />
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** tr('Ask GreenBot') floating button + chat sheet. Render as a screen overlay. */
export default function ChatBot({ bottom = 20 }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FAB icon={Sprout} label={tr('Ask GreenBot')} variant="accent" bottom={bottom} onPress={() => setOpen(true)} />
      <ChatModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
