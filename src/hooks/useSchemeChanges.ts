/** Data hook for the Scheme Change Impact Detector (Phase 7). */
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { changeApi } from '../services/changeApi';
import type { SchemeChangeCatalogue, SchemeChangeImpactResponse } from '../services/changeApi';
import { errorMessage } from './useSchemes';

export function useSchemeChanges(options: { reloadOnFocus?: boolean } = {}) {
  const [impact, setImpact] = useState<SchemeChangeImpactResponse | null>(null);
  const [catalogue, setCatalogue] = useState<SchemeChangeCatalogue | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (mode: 'get' | 'refresh' = 'get') => {
    if (mode === 'refresh') setRefreshing(true);
    else setLoading(true);
    try {
      const [impactData, catalogueData] = await Promise.all([
        mode === 'refresh' ? changeApi.refresh() : changeApi.impact(),
        changeApi.catalogue(),
      ]);
      setImpact(impactData);
      setCatalogue(catalogueData);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load scheme change updates.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!options.reloadOnFocus) void load();
  }, [load, options.reloadOnFocus]);

  useFocusEffect(
    useCallback(() => {
      if (options.reloadOnFocus) void load();
    }, [load, options.reloadOnFocus]),
  );

  const markRead = useCallback(async (id: string) => {
    await changeApi.markRead(id);
    setImpact((prev) =>
      prev
        ? {
            ...prev,
            unreadCount: Math.max(0, prev.unreadCount - 1),
            items: prev.items.map((item) =>
              item.id === id ? { ...item, status: 'read' as const } : item,
            ),
          }
        : prev,
    );
  }, []);

  const markAllRead = useCallback(async () => {
    await changeApi.markAllRead();
    setImpact((prev) =>
      prev
        ? { ...prev, unreadCount: 0, highCount: 0, items: prev.items.map((item) => ({ ...item, status: 'read' as const })) }
        : prev,
    );
  }, []);

  const dismiss = useCallback(async (id: string) => {
    await changeApi.dismiss(id);
    setImpact((prev) =>
      prev
        ? {
            ...prev,
            unreadCount: prev.items.some((item) => item.id === id && item.status === 'unread')
              ? Math.max(0, prev.unreadCount - 1)
              : prev.unreadCount,
            highCount: prev.items.some((item) => item.id === id && item.status === 'unread' && item.severity === 'high')
              ? Math.max(0, prev.highCount - 1)
              : prev.highCount,
            items: prev.items.map((item) =>
              item.id === id ? { ...item, status: 'dismissed' as const } : item,
            ),
          }
        : prev,
    );
  }, []);

  return {
    impact,
    catalogue,
    items: impact?.items ?? [],
    unreadCount: impact?.unreadCount ?? 0,
    highCount: impact?.highCount ?? 0,
    matchingEnabled: impact?.matchingEnabled ?? false,
    loading,
    refreshing,
    error,
    reload: () => load('get'),
    refresh: () => load('refresh'),
    markRead,
    markAllRead,
    dismiss,
  };
}
