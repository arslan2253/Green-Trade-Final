import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { notificationsApi, dmApi } from './api';
import { useSettings } from '../theme';
import { useToast } from '../components/ui';
import { localizedNotification } from './serverText';

// ─── Session: current user + actions, available to every screen ─────────────
const SessionContext = createContext({ user: null, setUser: () => {}, logout: () => {} });

export function SessionProvider({ user, setUser, onLoggedOut, children }) {
  const value = useMemo(() => ({ user, setUser, logout: onLoggedOut }), [user, setUser, onLoggedOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
export function useSession() {
  return useContext(SessionContext);
}

// ─── Badges: ONE poller for notification + message counts (was one per screen)
const BadgesContext = createContext({ notifications: 0, messages: 0, refresh: () => {} });
const POLL_MS = 30000;

export function BadgesProvider({ enabled = true, children }) {
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });
  const prevNotif = useRef(null);
  const latestTitle = useRef(null);
  const toast = useToast();
  const { settings } = useSettings();
  const alertsRef = useRef(settings.inAppAlerts);
  alertsRef.current = settings.inAppAlerts;

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const [n, m] = await Promise.all([
      notificationsApi.list().catch(() => null),
      dmApi.unread().catch(() => null),
    ]);
    const notifications = n?.unread_count ?? 0;
    const messages = m?.unread ?? 0;
    const newest = n?.notifications?.find(x => !x.is_read);
    // Gentle in-app heads-up when something new arrives (not on first load)
    if (prevNotif.current != null && notifications > prevNotif.current && alertsRef.current && newest && newest.id !== latestTitle.current) {
      // Rendered in the user's language when the server stored a key
      const { title, body } = localizedNotification(newest);
      toast.info(title, body);
    }
    if (n) prevNotif.current = notifications;
    if (newest) latestTitle.current = newest.id;
    setCounts(prev => (prev.notifications === notifications && prev.messages === messages ? prev : { notifications, messages }));
  }, [enabled, toast]);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [enabled, refresh]);

  const value = useMemo(() => ({ ...counts, refresh }), [counts, refresh]);
  return <BadgesContext.Provider value={value}>{children}</BadgesContext.Provider>;
}

export function useBadges() {
  return useContext(BadgesContext);
}
