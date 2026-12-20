import { useCallback, useEffect, useState } from 'react';
import { NotifyContext } from './contexts.js';

const SUCCESS_VISIBLE_MS = 6000;

/** Shows one message at a time. Confirmations fade; problems stay until dismissed. */
export const NotifyProvider = ({ children }) => {
  const [notice, setNotice] = useState(null);
  const notify = useCallback((message, kind = 'success') => setNotice({ message, kind }), []);

  useEffect(() => {
    if (notice?.kind !== 'success') return undefined;
    const timer = setTimeout(() => setNotice(null), SUCCESS_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <NotifyContext value={notify}>
      {children}
      {/* Always present, because screen readers only announce changes inside a
          region that already exists. */}
      <div className="notice-region" role="status">
        {notice && (
          <div className={`notice notice-${notice.kind}`}>
            <span>{notice.message}</span>
            <button type="button" className="button-plain" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </div>
        )}
      </div>
    </NotifyContext>
  );
};
