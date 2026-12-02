import { useEffect, useRef, useState } from 'react';
import type { AppRoute } from './engine/types';
import { ARRIVED_WITH_AUTH_LINK, signOutNow, useAuthEvents, useAuthState } from './engine/auth';
import Landing from './views/Landing';
import Workspace from './Workspace';
import { ForgotView, LoginView, ResetView, SignupView } from './views/Auth';

const ROUTES: AppRoute[] = [
  'command', 'observatory', 'facilities', 'intelligence', 'strategy', 'marketplace',
  'portfolio', 'wallet', 'proof', 'achievements', 'alerts', 'settings',
];

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';
const AUTH_MODES: AuthMode[] = ['login', 'signup', 'forgot', 'reset'];

type View = { page: 'site' | 'app' | 'auth'; route: AppRoute; authMode: AuthMode };

function parseHash(): View {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h.startsWith('app/')) {
    const r = h.slice(4) as AppRoute;
    return { page: 'app', route: ROUTES.includes(r) ? r : 'command', authMode: 'login' };
  }
  if ((AUTH_MODES as string[]).includes(h)) {
    return { page: 'auth', route: 'command', authMode: h as AuthMode };
  }
  return { page: 'site', route: 'command', authMode: 'login' };
}

function go(hash: string) { window.location.hash = hash; }

export default function App() {
  const [view, setView] = useState(parseHash);
  const auth = useAuthState();
  const [confirmedBanner, setConfirmedBanner] = useState(false);
  const signingOut = useRef(false);

  useEffect(() => {
    const onHash = () => setView(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [view.page, view.route]);

  // Email-link arrivals: a recovery link opens the reset screen; a
  // confirmation link signs the user in and takes them to the console once.
  useAuthEvents((event, session) => {
    if (event === 'PASSWORD_RECOVERY') { go('/reset'); return; }
    const arrived = ARRIVED_WITH_AUTH_LINK && session;
    if (arrived && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
      const h = window.location.hash.replace(/^#\/?/, '');
      if (h === '' || h === 'login' || h === 'signup' || h.startsWith('access_token=')) {
        setConfirmedBanner(true);
        go('/app/command');
      }
    }
  });

  // The console requires a signed-in account. Unauthenticated visits to
  // #/app/* land on the sign-in page instead of an empty shell.
  useEffect(() => {
    if (!auth.ready || view.page !== 'app' || auth.session) return;
    if (signingOut.current) { signingOut.current = false; return; }
    go('/login');
  }, [auth.ready, auth.session, view.page]);

  if (!auth.ready) {
    return (
      <div className="auth-boot">
        <div className="auth-boot-card panel">
          <span className="brand-mark">Ł</span>
          <p>Restoring your session…</p>
        </div>
      </div>
    );
  }

  if (view.page === 'auth') {
    const common = {
      configured: auth.configured,
      onDone: () => { setConfirmedBanner(false); go(auth.session ? '/app/command' : '/login'); },
    };
    if (view.authMode === 'signup') return <SignupView {...common} />;
    if (view.authMode === 'forgot') return <ForgotView {...common} />;
    if (view.authMode === 'reset') return <ResetView {...common} hasSession={Boolean(auth.session)} />;
    return <LoginView {...common} banner={confirmedBanner} />;
  }

  if (view.page === 'app') {
    if (!auth.session) return null; // the guard above redirects to #/login
    return (
      <Workspace
        user={auth.user}
        notice={confirmedBanner ? 'Email confirmed — your account is active. Welcome to SilverHash.' : null}
        onNoticeDismiss={() => setConfirmedBanner(false)}
        route={view.route}
        onRoute={r => { go(`/app/${r}`); }}
        onSite={() => { go('/'); }}
        onSignOut={async () => {
          signingOut.current = true;
          setConfirmedBanner(false);
          await signOutNow();
          go('/');
        }}
      />
    );
  }

  // Public site: the console CTA goes to sign-up for visitors and straight
  // into the console for signed-in accounts.
  return <Landing onLaunch={() => { go(auth.session ? '/app/command' : '/signup'); }} />;
}
