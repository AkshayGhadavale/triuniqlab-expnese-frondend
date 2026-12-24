import React, { useCallback, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { clearToken, getToken, getUser, hasRole } from './api.js';
import { RefreshContext } from './refresh.jsx';
import PullToRefresh from './components/PullToRefresh.jsx';
import InstallPrompt from './components/InstallPrompt.jsx';
import Logo from './components/Logo.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ProjectForm from './pages/ProjectForm.jsx';
import Admin from './pages/Admin.jsx';
import Activity from './pages/Activity.jsx';
import ImportExcel from './pages/ImportExcel.jsx';
import Account from './pages/Account.jsx';
import ProfitDistribution from './pages/ProfitDistribution.jsx';

const navLink = ({ isActive }) =>
  `whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/20 text-white shadow-inner' : 'text-white/70 hover:bg-white/10 hover:text-white'
  }`;

function Layout({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = getUser();
  const [tick, setTick] = useState(0);

  // Pull-to-refresh: bump the counter so the current page reloads its data.
  const onRefresh = useCallback(
    () => new Promise((done) => { setTick((t) => t + 1); setTimeout(done, 700); }),
    []
  );
  // Not on the project form: a refresh there could throw away what the user is typing.
  const noPull = pathname.startsWith('/projects/');

  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <RefreshContext.Provider value={tick}>
      <div className="min-h-screen bg-slate-200/70">
        <header className="sticky top-0 z-30 bg-gradient-to-r from-[#062d4d] via-[#0a4a73] to-[#0b7f94] shadow-lg shadow-[#062d4d]/20">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5">
            <Link to="/" className="shrink-0" aria-label="Dashboard">
              <Logo />
            </Link>

            {/* Nav: second row on mobile (scrollable), inline on desktop */}
            <nav className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto px-1 md:order-none md:mx-0 md:w-auto md:flex-1 md:px-0">
              <NavLink to="/" end className={navLink}>Dashboard</NavLink>
              {hasRole('member') && <NavLink to="/import" className={navLink}>Import</NavLink>}
              {hasRole('member') && <NavLink to="/profit-distribution" className={navLink}>Profit Distribution</NavLink>}
              {hasRole('admin') && <NavLink to="/activity" className={navLink}>Activity</NavLink>}
              {hasRole('admin') && <NavLink to="/admin" className={navLink}>Admin</NavLink>}
              <NavLink to="/account" className={navLink}>Account</NavLink>
            </nav>

            <div className="ml-auto flex items-center gap-2.5">
              {hasRole('member') && (
                <Link
                  to="/projects/new"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-[#062d4d] transition hover:-translate-y-px hover:shadow-lg"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                  New
                </Link>
              )}
              <div className="hidden items-center gap-2 sm:flex" title={user?.email}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#08a7bb] to-[#7a5cff] text-sm font-bold text-white ring-2 ring-white/30">
                  {initial}
                </span>
                <span className="flex flex-col leading-tight text-white">
                  <span className="max-w-[140px] truncate text-[13px] font-medium">{user?.name || user?.email}</span>
                  <span className="text-[11px] capitalize text-white/60">{user?.role}</span>
                </span>
              </div>
              <button
                className="rounded-xl border border-white/30 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-white/15"
                onClick={() => { clearToken(); navigate('/login'); }}
              >
                Log out
              </button>
            </div>
          </div>
        </header>

        <InstallPrompt />
        <PullToRefresh onRefresh={onRefresh} disabled={noPull}>
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
        </PullToRefresh>
      </div>
    </RefreshContext.Provider>
  );
}

function Protected({ children, min }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  if (min && !hasRole(min)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto my-12 max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-bold text-[#062d4d]">Something went wrong</h2>
          <p className="mt-2 text-sm text-slate-600">{this.state.error.message || 'An unexpected error occurred.'}</p>
          <button
            className="mt-4 rounded-xl bg-[#062d4d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a4a73]"
            onClick={() => window.location.assign('/')}
          >
            Reload app
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Protected><Dashboard /></Protected>} />
        <Route path="/projects/new" element={<Protected min="member"><ProjectForm /></Protected>} />
        <Route path="/projects/:id" element={<Protected><ProjectForm /></Protected>} />
        <Route path="/import" element={<Protected min="member"><ImportExcel /></Protected>} />
        <Route path="/profit-distribution" element={<Protected min="member"><ProfitDistribution /></Protected>} />
        <Route path="/activity" element={<Protected min="admin"><Activity /></Protected>} />
        <Route path="/admin" element={<Protected min="admin"><Admin /></Protected>} />
        <Route path="/account" element={<Protected><Account /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}