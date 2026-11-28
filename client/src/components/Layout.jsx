import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">
            <span aria-hidden="true">🩸</span> Sweety
          </span>
          <nav aria-label="Main">
            <NavLink to="/" end>
              Readings
            </NavLink>
            <NavLink to="/reports">Reports</NavLink>
          </nav>
          <div className="user-box">
            <span className="user-name">{user.name}</span>
            <button type="button" className="btn btn-small" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
