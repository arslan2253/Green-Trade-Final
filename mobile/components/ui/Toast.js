import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleCheck, CircleAlert, Info, TriangleAlert } from './icons';
import Text from './Text';
import { useTheme } from '../../theme';
import { feedback } from '../../services/feedback';

const ToastContext = createContext({ show: () => {} });

const ICONS = { success: CircleCheck, error: CircleAlert, warning: TriangleAlert, info: Info };

function ToastView({ toast, onDismiss }) {
  const t = useTheme();
  const c = t.colors;
  const IconCmp = ICONS[toast.type] || Info;
  const accent = { success: c.success, error: c.error, warning: c.warning, info: c.info }[toast.type] || c.info;
  return (
    <Animated.View
      entering={t.reducedMotion ? undefined : FadeInUp.springify().damping(16)}
      exiting={t.reducedMotion ? undefined : FadeOutUp.duration(t.motion.base)}
      layout={LinearTransition.duration(t.motion.base)}
      style={{ marginBottom: t.space.sm }}
    >
      <Pressable
        onPress={() => { toast.onPress?.(); onDismiss(toast.id); }}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${toast.title}${toast.message ? '. ' + toast.message : ''}`}
        style={[{
          flexDirection: 'row', alignItems: 'center', gap: t.space.md,
          backgroundColor: c.inverseSurface, borderRadius: t.radius.lg,
          paddingVertical: t.space.md, paddingHorizontal: t.space.lg, minHeight: 56,
        }, t.elevation(3)]}
      >
        <IconCmp size={22} color={t.isDark ? accent : c.onInverse} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" style={{ color: c.onInverse }} numberOfLines={2}>{toast.title}</Text>
          {!!toast.message && <Text variant="small" style={{ color: c.onInverse, opacity: 0.85 }} numberOfLines={3}>{toast.message}</Text>}
        </View>
        {!!toast.actionLabel && (
          <Pressable
            onPress={() => { toast.onAction?.(); onDismiss(toast.id); }}
            accessibilityRole="button"
            hitSlop={10}
            style={{ paddingHorizontal: t.space.sm, minHeight: 36, justifyContent: 'center' }}
          >
            <Text variant="label" style={{ color: t.isDark ? c.primary : c.accentSoft }}>{toast.actionLabel}</Text>
          </Pressable>
        )}
      </Pressable>
    </Animated.View>
  );
}

/**
 * const toast = useToast();
 * toast.success('Listed for sale', 'Buyers can now see your credit.');
 * toast.show({ type: 'error', title, message, actionLabel, onAction, duration })
 */
export function ToastProvider({ children }) {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const [toasts, setToasts] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback(id => setToasts(list => list.filter(x => x.id !== id)), []);

  const show = useCallback(opts => {
    const id = ++seq.current;
    const toast = { type: 'info', duration: 3200, ...opts, id };
    if (toast.haptic !== false) {
      if (toast.type === 'success') feedback.success();
      else if (toast.type === 'error') feedback.error();
      else if (toast.type === 'warning') feedback.warning();
      else feedback.notify();
    }
    setToasts(list => [...list.slice(-2), toast]); // max 3 stacked
    setTimeout(() => dismiss(id), toast.duration);
    return id;
  }, [dismiss]);

  const api = useMemo(() => ({
    show,
    dismiss,
    success: (title, message, extra) => show({ type: 'success', title, message, ...extra }),
    error: (title, message, extra) => show({ type: 'error', title, message, duration: 4500, ...extra }),
    info: (title, message, extra) => show({ type: 'info', title, message, ...extra }),
    warning: (title, message, extra) => show({ type: 'warning', title, message, ...extra }),
  }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', top: insets.top + t.space.sm, left: t.space.lg, right: t.space.lg, alignItems: 'center', zIndex: 1000 }}
      >
        <View style={{ width: '100%', maxWidth: 520 }} pointerEvents="box-none">
          {toasts.map(x => <ToastView key={x.id} toast={x} onDismiss={dismiss} />)}
        </View>
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
