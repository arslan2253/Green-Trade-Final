import { useBadges } from './session';

// Back-compat shim: counts now come from the single BadgesProvider poller
// instead of every mounted screen polling on its own.
export function useUnreadCount() {
  const { notifications, refresh } = useBadges();
  return { unreadCount: notifications, refresh };
}
