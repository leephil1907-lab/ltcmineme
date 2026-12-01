import { useEffect, useState } from 'react';
import type { AppRoute } from './engine/types';
import Landing from './views/Landing';
import Workspace from './Workspace';

const ROUTES: AppRoute[] = [
  'command', 'observatory', 'facilities', 'intelligence', 'strategy', 'marketplace',
  'portfolio', 'wallet', 'proof', 'achievements', 'alerts', 'settings',
];

function parseHash(): { page: 'site' | 'app'; route: AppRoute } {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h.startsWith('app/')) {
    const r = h.slice(4) as AppRoute;
    return { page: 'app', route: ROUTES.includes(r) ? r : 'command' };
  }
  return { page: 'site', route: 'command' };
}

export default function App() {
  const [view, setView] = useState(parseHash);

  useEffect(() => {
    const onHash = () => setView(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [view.page, view.route]);

  if (view.page === 'app') {
    return (
      <Workspace
        route={view.route}
        onRoute={r => { window.location.hash = `/app/${r}`; }}
        onSite={() => { window.location.hash = '/'; }}
      />
    );
  }
  return <Landing onLaunch={() => { window.location.hash = '/app/command'; }} />;
}