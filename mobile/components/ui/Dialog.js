import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { TriangleAlert, CircleHelp } from './icons';
import Text from './Text';
import Button from './Button';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';
import { tr } from '../../services/i18n';

const DialogContext = createContext(null);

/** Dimmed + blurred backdrop (blur on iOS; Android uses a solid scrim — reliable and fast). */
export function Backdrop({ onPress }) {
  const t = useTheme();
  // Plain animated style (NOT a layout animation): layout animations inside an
  // RN <Modal> mis-place views on Android and break touch targets.
  const o = useSharedValue(0);
  useEffect(() => { o.value = withTiming(1, { duration: t.motion.base }); }, []);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      {Platform.OS === 'ios' && <BlurView intensity={18} tint={t.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={tr('Close')}
        style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.overlay }]}
      />
    </Animated.View>
  );
}

function DialogCard({ dialog, onResolve }) {
  const t = useTheme();
  const c = t.colors;
  const [text, setText] = useState(dialog.defaultValue || '');
  const [error, setError] = useState('');
  const isPrompt = dialog.kind === 'prompt';
  const IconCmp = dialog.icon || (dialog.destructive ? TriangleAlert : isPrompt ? null : CircleHelp);

  useEffect(() => { if (dialog.destructive) feedback.warning(); }, []);

  // Pop-in via shared values (see Backdrop note — no layout animations in Modals)
  const p = useSharedValue(t.reducedMotion ? 1 : 0);
  useEffect(() => {
    if (!t.reducedMotion) p.value = withSpring(1, { damping: 18, stiffness: 260 });
  }, []);
  const cardAnim = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.5), transform: [{ scale: 0.92 + 0.08 * p.value }] }));

  const confirm = () => {
    if (isPrompt) {
      const value = text.trim();
      if (dialog.required && !value) { setError(dialog.requiredMessage || tr('This field is required.')); feedback.error(); return; }
      if (dialog.minLength && value.length < dialog.minLength) { setError(tr('Please write at least {{n}} characters.', { n: dialog.minLength })); feedback.error(); return; }
      onResolve(value);
    } else {
      onResolve(true);
    }
  };
  const cancel = () => onResolve(isPrompt ? null : false);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Backdrop onPress={dialog.kind === 'alert' ? confirm : cancel} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.space.xxl }} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[{ backgroundColor: c.surface, borderRadius: t.radius.xxl, padding: t.space.xxl, width: '100%', maxWidth: 420 }, t.elevation(3), cardAnim]}
        >
          {IconCmp && (
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: dialog.destructive ? c.errorSoft : c.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: t.space.lg }}>
              <IconCmp size={26} color={dialog.destructive ? c.error : c.primary} />
            </View>
          )}
          <Text variant="h3" accessibilityRole="header">{dialog.title}</Text>
          {!!dialog.message && <Text variant="body" color="textSecondary" style={{ marginTop: t.space.sm }}>{dialog.message}</Text>}

          {isPrompt && (
            <View style={{ marginTop: t.space.lg }}>
              <TextInput
                autoFocus
                value={text}
                onChangeText={v => { setText(v); if (error) setError(''); }}
                placeholder={dialog.placeholder}
                placeholderTextColor={c.textTertiary}
                multiline={dialog.multiline}
                maxLength={dialog.maxLength}
                accessibilityLabel={dialog.title}
                selectionColor={c.primary}
                style={[t.type.body, {
                  color: c.text, backgroundColor: c.surfaceAlt, borderRadius: t.radius.md,
                  borderWidth: error ? 2 : 1, borderColor: error ? c.error : c.border,
                  paddingHorizontal: t.space.lg, paddingVertical: t.space.md,
                  minHeight: dialog.multiline ? 104 : 52, textAlignVertical: dialog.multiline ? 'top' : 'center',
                }]}
              />
              {!!error && <Text variant="caption" color="error" style={{ marginTop: 6 }} accessibilityRole="alert">{error}</Text>}
            </View>
          )}

          <View style={{ marginTop: t.space.xxl, gap: t.space.sm }}>
            <Button
              title={dialog.confirmLabel || (isPrompt ? tr('Send') : tr('OK'))}
              variant={dialog.destructive ? 'destructive' : 'primary'}
              size="md"
              onPress={confirm}
            />
            {dialog.kind !== 'alert' && (
              <Button title={dialog.cancelLabel || tr('Cancel')} variant="ghost" size="md" onPress={cancel} />
            )}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * Promise-based dialogs that work identically on iOS and Android.
 *   const dialog = useDialog();
 *   if (await dialog.confirm({ title, message, confirmLabel, destructive })) …
 *   const reason = await dialog.prompt({ title, message, placeholder, required: true }); // null = cancelled
 *   await dialog.alert({ title, message });
 */
export function DialogProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const current = queue[0];
  const resolvers = useRef(new Map());
  const seq = useRef(0);

  const open = useCallback((kind, opts) => new Promise(resolve => {
    const id = ++seq.current;
    resolvers.current.set(id, resolve);
    setQueue(q => [...q, { ...opts, kind, id }]);
  }), []);

  const resolve = useCallback(value => {
    setQueue(q => {
      const [head, ...rest] = q;
      if (head) {
        resolvers.current.get(head.id)?.(value);
        resolvers.current.delete(head.id);
      }
      return rest;
    });
  }, []);

  const api = useMemo(() => ({
    confirm: opts => open('confirm', opts),
    prompt: opts => open('prompt', opts),
    alert: opts => open('alert', opts),
  }), [open]);

  return (
    <DialogContext.Provider value={api}>
      {children}
      <Modal
        visible={!!current}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => resolve(current?.kind === 'prompt' ? null : current?.kind === 'alert' ? true : false)}
      >
        {current && <DialogCard key={current.id} dialog={current} onResolve={resolve} />}
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used inside DialogProvider');
  return ctx;
}
