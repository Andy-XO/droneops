import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { ErrorState, LoadingState } from './states.jsx';

/** Waits until we know whether there is a session, then picks what to show. */
const WhenSessionKnown = ({ children }) => {
  const { status, error, retry } = useAuth();
  if (status === 'loading') return <LoadingState />;
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  return children;
};

const SignedInOnly = () => {
  const { user, endedBy } = useAuth();
  const location = useLocation();
  if (user) return <Outlet />;
  // Returns here after logging in, unless the user chose to leave.
  const state = endedBy === 'logout' ? null : { from: location };
  return <Navigate to="/login" replace state={state} />;
};

const SignedOutOnly = () => {
  const { user } = useAuth();
  const { state } = useLocation();
  return user ? <Navigate to={state?.from ?? '/'} replace /> : <Outlet />;
};

export const RequireAuth = () => (
  <WhenSessionKnown>
    <SignedInOnly />
  </WhenSessionKnown>
);

export const GuestOnly = () => (
  <WhenSessionKnown>
    <SignedOutOnly />
  </WhenSessionKnown>
);
