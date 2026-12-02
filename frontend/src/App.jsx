import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect, useId, useRef, useState } from 'react';
import { checkHealth } from './health.js';
import { AuthProvider, useAuth } from './Auth.jsx';
import { AuthPage } from './AuthPages.jsx';
import { Board, Dashboard } from './Boards.jsx';
import { Landing } from './Landing.jsx';
import { useAppTheme } from './theme.js';
import { ErrorMessage, Page, WorkspaceLoading, useOperation } from './ui.jsx';

export function HealthCheck() {
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  async function run() {
    if (pending.current) return;
    pending.current = true;
    setState('loading');
    setMessage('');
    try {
      await checkHealth();
      if (mounted.current) {
        setState('success');
        setMessage('Java API is reachable. Authentication and database connectivity are not checked.');
      }
    } catch (error) {
      if (mounted.current) {
        setState('error');
        setMessage(error.message);
      }
    } finally { pending.current = false; }
  }
  return <section className="connection">
    <div><h2>Java API connection</h2><p>Check that this frontend can reach the Java server through /api.</p></div>
    <button type="button" disabled={state === 'loading'} onClick={run}>
      {state === 'loading' ? 'Checking connection…' : 'Check connection'}
    </button>
    {state === 'loading' && <progress aria-label="Checking Java API connection" />}
    <p className={`connection-result ${state}`} role="status" aria-live="polite" aria-atomic="true">{message}</p>
  </section>;
}


const AUTH_ROUTES = new Set(['/login', '/register', '/forgot-password', '/reset-password', '/auth/reset-password', '/auth/callback']);

function BrandMark() {
  return <span className="brand__mark" aria-hidden="true"><i /><i /><i /></span>;
}

function Protected({ children }) {
  const auth = useAuth();
  const location = useLocation();
  if (auth.loading) return <Page title="Loading your workspace" className="workspace-start"><WorkspaceLoading label="Checking your session…" /></Page>;
  if (!auth.session) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (auth.recovery) return <Navigate to="/reset-password" replace />;
  // User-scoped views unmount on account change / logout / auth failure.
  return <div key={`${auth.generation}:${location.pathname}`}>{children}</div>;
}
function LogoutDisclosure({ pending, onConfirm }) {
  const [open, setOpen] = useState(false);
  const group = useRef(null);
  const trigger = useRef(null);
  const actionId = useId();

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event) {
      if (!group.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  return <div className="app-header__logout" ref={group} onKeyDown={(event) => {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
  }} onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} className="app-header__logout-icon" type="button" aria-label="Log out options"
      aria-expanded={open} aria-controls={actionId} onClick={(event) => {
        // Some browsers don't focus a button on click; keep Escape and Tab in reach.
        event.currentTarget.focus();
        setOpen((value) => !value);
      }}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M9 16H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h4M8 10h8m-3-3 3 3-3 3" /></svg>
    </button>
    <button id={actionId} className="app-header__logout-action" type="button" hidden={!open}
      aria-disabled={pending || undefined} onClick={() => { if (!pending) onConfirm(); }}>
      {pending ? 'Logging out…' : 'Log out'}
    </button>
  </div>;
}

function ThemeToggle({ scheme, toggle }) {
  const dark = scheme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return <button className="app-header__theme" type="button" aria-label={label} title={label} onClick={toggle}>
    <svg viewBox="0 0 20 20" aria-hidden="true">
      {dark ? <><circle cx="10" cy="10" r="3.5" /><path d="M10 2v2m0 12v2M2 10h2m12 0h2M4.3 4.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4m-8.6 8.6-1.4 1.4" /></>
        : <path d="M16.9 12A7.2 7.2 0 0 1 8 3.1a7 7 0 1 0 8.9 8.9Z" />}
    </svg>
  </button>;
}

function Shell({ theme }) {
  const auth = useAuth();
  const op = useOperation();
  const { pathname } = useLocation();
  const onAuth = AUTH_ROUTES.has(pathname.replace(/\/+$/, '').toLowerCase());
  function signOut() {
    void op.run(async () => {
      const { error } = await auth.client.auth.signOut();
      if (error) throw error;
    });
  }
  return <>
    <a className="skip-link" href="#content">Skip to main content</a>
    <header className={`app-header${onAuth ? ' app-header--auth' : ''}`}>
      <Link className="brand" to="/"><BrandMark />Kanban</Link>
      <div className="app-header__actions">
        {onAuth ? <nav aria-label="Account"><Link className="app-header__back" to="/">Back to home</Link></nav>
          : auth.session ? <LogoutDisclosure key={`${auth.generation}:${pathname}`} pending={op.pending} onConfirm={signOut} />
            : !auth.loading && <Link className="app-header__login" to="/login">Log in</Link>}
        <ThemeToggle {...theme} />
      </div>
    </header>
    <ErrorMessage error={op.error} />
    <Routes>
      <Route path="/preview" element={<Navigate to="/" replace />} />
      <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
      <Route path="/boards/:boardId" element={<Protected><Board /></Protected>} />
      <Route path="/login" element={<AuthPage key="login" kind="login" />} />
      <Route path="/register" element={<AuthPage key="register" kind="register" />} />
      <Route path="/forgot-password" element={<AuthPage key="forgot" kind="forgot" />} />
      <Route path="/reset-password" element={<AuthPage key="reset" kind="reset" />} />
      <Route path="/auth/reset-password" element={<AuthPage key="reset-alias" kind="reset" />} />
      <Route path="/auth/callback" element={<AuthPage key="callback" kind="callback" />} />
      <Route path="*" element={<Page title="Page not found"><p>This page does not exist.</p><Link to="/dashboard">Return to my boards</Link></Page>} />
    </Routes>
    <footer className={`app-footer${onAuth ? ' app-footer--auth' : ''}`}>Personal Kanban · Your boards, one task at a time</footer>
  </>;
}
export function App({ authClient }) {
  const { pathname } = useLocation();
  const theme = useAppTheme(/^\/(?:preview\/*)?$/i.test(pathname));
  return <AuthProvider {...(authClient !== undefined ? { client: authClient } : {})}>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="*" element={<Shell theme={theme} />} />
    </Routes>
  </AuthProvider>;
}
