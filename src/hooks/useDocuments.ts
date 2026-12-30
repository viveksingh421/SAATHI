import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  documentApi,
  type CategoriesResponse,
  type DocumentDto,
  type DocumentListParams,
  type DocumentSummary,
} from '../services/documentApi';
import { errorMessage } from './usePortfolio';

export type DocumentsState = {
  items: DocumentDto[];
  summary: DocumentSummary | null;
  categories: CategoriesResponse | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

/** Loads the vault list (with server-side category/status/search filters) and category metadata. */
export function useDocuments(params: DocumentListParams = {}, options: { reloadOnFocus?: boolean } = {}): DocumentsState {
  const [items, setItems] = useState<DocumentDto[]>([]);
  const [summary, setSummary] = useState<DocumentSummary | null>(null);
  const [categories, setCategories] = useState<CategoriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { category, status, q } = params;
  const reloadOnFocus = options.reloadOnFocus ?? false;

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [list, cats] = await Promise.all([
        documentApi.list({ category, status, q }),
        documentApi.categories(),
      ]);
      setItems(list.items);
      setSummary(list.summary);
      setCategories(cats);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your document vault. Check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [category, status, q]);

  useEffect(() => {
    if (!reloadOnFocus) void reload();
  }, [reload, reloadOnFocus]);

  useFocusEffect(
    useCallback(() => {
      if (reloadOnFocus) void reload();
    }, [reload, reloadOnFocus]),
  );

  return { items, summary, categories, loading, error, reload };
}

/** Loads one document (used by the detail screen). */
export function useDocument(documentId: string) {
  const [document, setDocument] = useState<DocumentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    try {
      setDocument(await documentApi.get(documentId));
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load this document. Check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { document, setDocument, loading, error, reload };
}
