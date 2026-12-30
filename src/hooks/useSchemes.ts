/** Data hooks for the scheme catalogue, recommendations, bookmarks and recently viewed. */
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { schemeApi } from '../services/schemeApi';
import { ApiError } from '../services/apiClient';
import type {
  Scheme,
  SchemeListResponse,
  SchemeQueryParams,
  SchemeRecommendations,
  SavedSchemesResponse,
} from '../types/models';

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof ApiError ? error.message : fallback;
}

function paramsKey(params: SchemeQueryParams): string {
  return JSON.stringify(params);
}

/** Catalogue search + filtering. Debounces the query so typing does not spam the API. */
export function useSchemeCatalogue(params: SchemeQueryParams, options: { debounceMs?: number } = {}) {
  const { debounceMs = 300 } = options;
  const [data, setData] = useState<SchemeListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState(paramsKey(params));
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setKey(paramsKey(params)), debounceMs);
    return () => clearTimeout(timer);
  }, [params, debounceMs]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    schemeApi
      .list(params)
      .then((response) => {
        if (cancelled) return;
        setData(response);
        setError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(errorMessage(e, 'Could not load schemes. Check your connection and try again.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { data, items: data?.items ?? [], total: data?.total ?? 0, loading, error, reload };
}

/** Consent-gated, personalised recommendations. Reloads when the screen regains focus. */
export function useSchemeRecommendations(options: { reloadOnFocus?: boolean } = {}) {
  const [data, setData] = useState<SchemeRecommendations | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await schemeApi.recommended());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your recommendations.'));
    } finally {
      setLoading(false);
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

  return { data, loading, error, reload: load };
}

/** Bookmarked schemes for the signed-in user. */
export function useSavedSchemes() {
  const [schemeIds, setSchemeIds] = useState<string[]>([]);
  const [items, setItems] = useState<Scheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response: SavedSchemesResponse = await schemeApi.saved();
      setSchemeIds(response.schemeIds);
      setItems(response.items);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your saved schemes.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { schemeIds, items, loading, error, reload: load };
}

/** Recently viewed scheme detail screens, newest first. */
export function useRecentlyViewed() {
  const [items, setItems] = useState<Scheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await schemeApi.recentlyViewed();
      setItems(response.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { items, loading, loaded };
}

/** Schemes with a known upcoming deadline, soonest first. */
export function useUpcomingDeadlines() {
  const [items, setItems] = useState<Scheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await schemeApi.deadlines();
      setItems(response.items);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load deadlines.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { items, loading, error, reload: load };
}
