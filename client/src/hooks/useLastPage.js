import { useEffect } from 'react';

/**
 * Moves to the last page when the address is past it, which happens after
 * completing or deleting the only record there.
 */
export const useLastPage = ({ meta, isLoading }, page, setPage) => {
  const lastPage = meta?.totalPages;

  useEffect(() => {
    // While loading, meta still describes the previous list.
    if (!isLoading && lastPage > 0 && page > lastPage) setPage(lastPage, { replace: true });
  });
};
