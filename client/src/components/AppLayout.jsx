import { useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { useNotify } from '../hooks/useNotify.js';
import { usePageTop } from '../hooks/usePageTop.js';

export const AppLayout = () => {
  const { user, logout } = useAuth();
  const notify = useNotify();
  const [isLeaving, setIsLeaving] = useState(false);
  const main = useRef(null);
  usePageTop(main);

  const handleLogout = async () => {
    setIsLeaving(true);
    try {
      await logout();
    } catch (error) {
      notify(`You are still logged in. ${error.message}`, 'error');
      setIsLeaving(false);
    }
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-bar">
        <span className="brand">
          <img src="/drone.svg" alt="" width="24" height="24" />
          DroneOps
        </span>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/fleet">Fleet</NavLink>
          <NavLink to="/flights">Flights</NavLink>
          <NavLink to="/maintenance">Maintenance</NavLink>
        </nav>
        <div className="account">
          <span className="account-name">{user.name}</span>
          <button
            type="button"
            className="button-plain"
            onClick={handleLogout}
            disabled={isLeaving}
          >
            Log out
          </button>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
};
