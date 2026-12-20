import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setSessionEndedHandler } from '../api/client.js';
import { AuthContext } from './contexts.js';

const LOADING = { status: 'loading', user: null, endedBy: null };
const signedIn = (user) => ({ status: 'ready', user, endedBy: null });
// endedBy records why there is no user: "expired", "logout", or null for a
// visitor who has not logged in yet.
const signedOut = (endedBy) => ({ status: 'ready', user: null, endedBy });

/** Asks the API who is logged in, since the session cookie is hidden from scripts. */
const findSession = async () => {
  try {
    return signedIn((await api.get('/auth/me')).data);
  } catch (error) {
    return error.status === 401 ? signedOut(null) : { ...LOADING, status: 'error', error };
  }
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(LOADING);
  const restore = useCallback(() => findSession().then(setSession), []);

  useEffect(() => {
    setSessionEndedHandler(() =>
      setSession((current) => (current.user ? signedOut('expired') : current)),
    );
    restore();
    return () => setSessionEndedHandler(() => {});
  }, [restore]);

  const value = useMemo(
    () => ({
      ...session,
      retry: () => {
        setSession(LOADING);
        return restore();
      },
      login: async (credentials) => setSession(signedIn((await api.login(credentials)).data)),
      register: async (account) => setSession(signedIn((await api.register(account)).data)),
      logout: async () => {
        await api.logout();
        setSession(signedOut('logout'));
      },
    }),
    [session, restore],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
};
