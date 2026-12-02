import { useEffect, useRef, useState } from 'react';
import type { AppRoute } from './engine/types';
import { ARRIVED_WITH_AUTH_LINK, signOutNow, useAuthEvents, useAuthState } from './engine/auth';
import { MarketingShell, navigate } from './components/marketing';
import { BrandMark } from './components/brand';
import Home from './views/marketing/Home';
import HowItWorks from './views/marketing/HowItWorks';
import MiningPlans from './views/marketing/MiningPlans';
import Mining from './views/marketing/Mining';
import Pricing from './views/marketing/Pricing';
import Calculator from './views/marketing/Calculator';
import Transparency from './views/marketing/Transparency';
import Infrastructure from './views/marketing/Infrastructure';
import Security from './views/marketing/Security';
import About from './views/marketing/About';
import Support from './views/marketing/Support';
import Legal from './views/marketing/Legal';
import Workspace from './Workspace';
import { ForgotView, LoginView, ResetView, SignupView } from './views/Auth';

const ROUTES: AppRoute[] = [
  'command', 'observatory', 'facilities', 'intelligence', 'strategy', 'marketplace',
  'portfolio', 'wallet', 'proof', 'achievements', 'alerts', 'settings',
];

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';
const AUTH_MODES: AuthMode[] = ['login', 'signup', 'forgot', 'reset'];

type MarketingPage =
  | 'home' | 'how-it-works' | 'mining-plans' | 'mining' | 'pricing' | 'calculator' | 'transparency'
  | 'infrastructure' | 'security' | 'about' | 'support' | 'legal' | 'not-found';

// Clean marketing paths. vercel.json / render.yaml rewrite every request to
// index.html, so these resolve client-side; unknown paths get a 404 view.
const MARKETING_PATHS: Record<string, MarketingPage> = {
  '/': 'home',
  '/how-it-works': 'how-it-works',
  '/mining-plans': 'mining-plans',
  '/mining': 'mining',
  '/pricing': 'pricing',
  '/plans': 'mining-plans',
  '/fees': 'pricing',
  '/calculator': 'calculator',
  '/transparency': 'transparency',
  '/infrastructure': 'infrastructure',
  '/security': 'security',
  '/about': 'about',
  '/support': 'support',
  '/contact': 'support',
  '/legal': 'legal',
};

type View = { page: 'site' | 'app' | 'auth'; route: AppRoute; authMode: AuthMode; mktPage: MarketingPage };

function parseLocation(): View {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h.startsWith('app/')) {
    const r = h.slice(4) as AppRoute;
    return { page: 'app', route: ROUTES.includes(r) ? r : 'command', authMode: 'login', mktPage: 'home' };
  }
  if ((AUTH_MODES as string[]).includes(h)) {
    return { page: 'auth', route: 'command', authMode: h as AuthMode, mktPage: 'home' };
  }
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const mktPage = MARKETING_PATHS[path] ?? 'not-found';
  return { page: 'site', route: 'command', authMode: 'login', mktPage };
}

function go(hash: string) { window.location.hash = hash; }

export default function App() {
  const [view, setView] = useState(parseLocation);
  const auth = useAuthState();
  const [confirmedBanner, setConfirmedBanner] = useState(false);
  const signingOut = useRef(false);

  useEffect(() => {
    const sync = () => setView(parseLocation());
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [view.page, view.route, view.mktPage]);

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

  // The console requires a signed-in account.
  useEffect(() => {
    if (!auth.ready || view.page !== 'app' || auth.session) return;
    if (signingOut.current) { signingOut.current = false; return; }
    go('/login');
  }, [auth.ready, auth.session, view.page]);

  if (!auth.ready) {
    return (
      <div className="auth-boot">
        <div className="auth-boot-card panel">
          <BrandMark size={40} />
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
    if (!auth.session) return null;
    return (
      <Workspace
        user={auth.user}
        notice={confirmedBanner ? 'Email confirmed — your account is active. Welcome to SilverHash.' : null}
        onNoticeDismiss={() => setConfirmedBanner(false)}
        route={view.route}
        onRoute={r => { go(`/app/${r}`); }}
        onSite={() => { navigate('/'); }}
        onSignOut={async () => {
          signingOut.current = true;
          setConfirmedBanner(false);
          await signOutNow();
          navigate('/');
        }}
      />
    );
  }

  const page = view.mktPage;
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  return (
    <MarketingShell path={path}>
      {page === 'home' && <Home />}
      {page === 'how-it-works' && <HowItWorks />}
      {page === 'mining-plans' && <MiningPlans />}
      {page === 'mining' && <Mining />}
      {page === 'pricing' && <Pricing />}
      {page === 'calculator' && <Calculator />}
      {page === 'transparency' && <Transparency />}
      {page === 'infrastructure' && <Infrastructure />}
      {page === 'security' && <Security />}
      {page === 'about' && <About />}
      {page === 'support' && <Support />}
      {page === 'legal' && <Legal />}
      {page === 'not-found' && (
        <section className="sh-band">
          <div className="sh-wrap narrow" style={{ textAlign: 'center' }}>
            <span className="sh-eyebrow" style={{ justifyContent: 'center' }}>404</span>
            <h1 className="sh-h1" style={{ margin: '0 auto', maxWidth: '18ch' }}>This page isn&apos;t published</h1>
            <p className="sh-lede" style={{ margin: '16px auto 0', maxWidth: '52ch' }}>
              The address you requested doesn&apos;t match any live page. We don&apos;t fabricate
              content for missing routes — here&apos;s where you can go instead.
            </p>
            <div className="sh-hero-cta" style={{ justifyContent: 'center' }}>
              <a className="btn primary" href="/">Back to home</a>
              <a className="btn secondary" href="#/signup">Create account</a>
            </div>
          </div>
        </section>
      )}
    </MarketingShell>
  );
}
