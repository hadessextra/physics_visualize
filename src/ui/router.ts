import { useCallback, useEffect, useState } from 'react';

export type AppRoute = '/kinematics/projectile' | '/sandbox';

export interface RouteEntry {
  readonly path: AppRoute;
  readonly label: string;
  readonly title: string;
}

export const APP_ROUTES: readonly RouteEntry[] = [
  {
    path: '/kinematics/projectile',
    label: 'Kinematics: Projectile',
    title: 'Kinematics // Projectile Motion',
  },
  {
    path: '/sandbox',
    label: 'Sandbox',
    title: 'Geometry // Sandbox',
  },
];

export const DEFAULT_ROUTE: AppRoute = '/kinematics/projectile';

export function resolveRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const match = APP_ROUTES.find((entry) => entry.path === normalized);
  return match ? match.path : DEFAULT_ROUTE;
}

/** Lightweight client-side History API router (works with Vite dev server and nginx SPA fallback). */
export function useAppRoute(): {
  readonly route: AppRoute;
  readonly navigate: (nextRoute: AppRoute) => void;
} {
  const [route, setRoute] = useState<AppRoute>(() => resolveRoute(window.location.pathname));

  useEffect(() => {
    const resolved = resolveRoute(window.location.pathname);
    if (window.location.pathname !== resolved) {
      window.history.replaceState(null, '', resolved);
    }

    const handlePopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState(null, '', nextRoute);
    }
    setRoute(nextRoute);
  }, []);

  return { route, navigate };
}
