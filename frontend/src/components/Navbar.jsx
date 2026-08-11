import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header style={styles.header}>
      <div className="container" style={styles.inner}>
        <Link to={user ? '/dashboard' : '/'} style={styles.brand}>
          <span style={styles.mark}>TG</span>
          <span style={styles.brandText}>TourGuard</span>
        </Link>

        <nav style={styles.nav}>
          {user ? (
            <>
              <Link to="/dashboard" style={styles.link}>Dashboard</Link>
              <Link to="/history" style={styles.link}>History</Link>
              <Link to="/reports" style={styles.link}>Reports</Link>
              {user.role === 'admin' && (
                <Link to="/admin" style={styles.linkAdmin}>Admin</Link>
              )}
              <Link to="/profile" style={styles.link}>Profile</Link>
              <button onClick={handleLogout} className="btn btn-ghost" style={{ padding: '8px 16px' }}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" style={styles.link}>Log in</Link>
              <Link to="/register" className="btn btn-primary" style={{ padding: '8px 18px' }}>
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

const styles = {
  header: {
    borderBottom: '1px solid var(--line)',
    background: 'rgba(246,241,231,0.9)',
    backdropFilter: 'blur(6px)',
    position: 'sticky',
    top: 0,
    zIndex: 20,
  },
  inner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 68,
  },
  brand: { display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' },
  mark: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 34,
    height: 34,
    borderRadius: 9,
    background: 'var(--ink)',
    color: 'var(--sand)',
    fontFamily: 'var(--font-display)',
    fontWeight: 700,
    fontSize: 14,
  },
  brandText: { fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, color: 'var(--ink)' },
  nav: { display: 'flex', alignItems: 'center', gap: 22 },
  link: { textDecoration: 'none', color: 'var(--ink-soft)', fontWeight: 500, fontSize: 14.5 },
  linkAdmin: { textDecoration: 'none', color: 'var(--sos)', fontWeight: 700, fontSize: 14.5 },
};
