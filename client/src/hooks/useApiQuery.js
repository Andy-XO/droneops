import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

/**
 * Loads a GET address and reloads when it changes. The previous data stays
 * available while new data loads, so lists do not flash empty between filters.
 * A null path loads nothing.
 */
export const useApiQuery = (path) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ request: null });
  const request = `${attempt} ${path}`;

  useEffect(() => {
    if (path === null) return undefined;
    const controller = new AbortController();
    const finish = (outcome) => {
      if (!controller.signal.aborted) setResult({ request, ...outcome });
    };

    api.get(path, { signal: controller.signal }).then(finish, (error) => finish({ error }));

    return () => controller.abort();
  }, [path, request]);

  return {
    data: result.data,
    meta: result.meta,
    error: result.request === request ? result.error : undefined,
    isLoading: result.request !== request,
    reload: useCallback(() => setAttempt((count) => count + 1), []),
  };
};
