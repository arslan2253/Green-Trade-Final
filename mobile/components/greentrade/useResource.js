import { useState, useCallback, useRef, useEffect } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Fetch-on-focus data hook.
 *   const { data, loading, refreshing, error, reload, refresh } = useResource(api.fn, 'items');
 *
 * - `select` is a response key ('plots') or a function (res => res.something).
 * - `loading` is true only until the first successful/failed load (→ skeletons);
 *   `refreshing` is true during pull-to-refresh (→ spinner), so lists never blank out.
 * - Refocusing the screen refreshes silently.
 */
export default function useResource(fetcher, select, initial = []) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const alive = useRef(true);
  const sequence = useRef(0);
  const loadedOnce = useRef(false);
  const selectRef = useRef(select);
  selectRef.current = select;

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const run = useCallback(async mode => {
    const id = ++sequence.current;
    if (mode === 'refresh') setRefreshing(true);
    else if (!loadedOnce.current) setLoading(true);
    try {
      const response = await fetcher();
      if (!alive.current || id !== sequence.current) return;
      const sel = selectRef.current;
      setData(typeof sel === 'function' ? sel(response) : (response?.[sel] ?? initial));
      setError('');
    } catch (e) {
      if (alive.current && id === sequence.current) setError(e.message);
    } finally {
      if (alive.current && id === sequence.current) {
        loadedOnce.current = true;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [fetcher]);

  const reload = useCallback(() => run('silent'), [run]);
  const refresh = useCallback(() => run('refresh'), [run]);

  useFocusEffect(useCallback(() => { run('silent'); }, [run]));

  return { data, setData, loading, refreshing, error, reload, refresh };
}
