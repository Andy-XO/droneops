import { useSearchParams } from 'react-router';

/**
 * Keeps filters in the address bar, so refreshing, sharing and the back button
 * keep them. Takes the default values, plus the allowed values for any filter
 * that has a fixed set: an address edited by hand falls back to the default.
 */
export const useFilters = (defaults, allowed = {}) => {
  const [params, setParams] = useSearchParams();

  const filters = Object.fromEntries(
    Object.entries(defaults).map(([name, fallback]) => {
      const value = params.get(name) ?? fallback;
      return [name, allowed[name] && !allowed[name].includes(value) ? fallback : value];
    }),
  );

  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  // Changing a filter returns to the first page, because the old page number
  // may not exist in the new results.
  const setFilters = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('page');
        for (const [name, value] of Object.entries(changes)) {
          if (value === defaults[name]) next.delete(name);
          else next.set(name, value);
        }
        return next;
      },
      { replace: true },
    );

  const setPage = (nextPage, options) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (nextPage === 1) next.delete('page');
      else next.set('page', nextPage);
      return next;
    }, options);

  return { filters, page, setFilters, setPage };
};
