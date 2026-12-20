/** What a page shows when it has nothing else to show yet. */

export const LoadingState = () => (
  <p className="state" role="status">
    Loading…
  </p>
);

export const EmptyState = ({ title, children }) => (
  <div className="state">
    <h2>{title}</h2>
    {children}
  </div>
);

export const ErrorState = ({ error, onRetry }) => (
  <div className="state state-error" role="alert">
    <h2>This didn&apos;t load</h2>
    <p>{error.message}</p>
    <button type="button" className="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);

/** Shows the right state for a useApiQuery result, or its data once there is some. */
export const QueryView = ({ query, children }) => {
  if (query.error) return <ErrorState error={query.error} onRetry={query.reload} />;
  if (!query.data) return <LoadingState />;
  return (
    <div className="query-view" aria-busy={query.isLoading}>
      {children(query.data, query.meta)}
    </div>
  );
};
