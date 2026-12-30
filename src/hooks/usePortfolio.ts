import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { portfolioApi, type PortfolioView } from '../services/portfolioApi';
import { ApiError } from '../services/apiClient';

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof ApiError ? error.message : fallback;
}

/** Loads the signed-in user's portfolio. Reloads when the screen regains focus. */
export function usePortfolio(options: { reloadOnFocus?: boolean } = {}) {
  const [view, setView] = useState<PortfolioView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setView(await portfolioApi.get());
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your portfolio. Check your connection and try again.'));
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

  return { view, setView, loading, error, reload: load };
}
