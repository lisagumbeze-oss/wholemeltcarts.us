import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import {
  ensureSmartsuppOnStorefront,
  purgeSmartsuppFromAdminUI,
  maybeShowSmartsuppAfterLeavingAdmin,
  stopSmartsuppBrandObserver,
} from '../lib/smartsupp';

const ADMIN_ROUTE_RE = /^(\/[a-z]{2})?\/admin(\/|$)/i;

export default function AppRoot() {
  const { pathname } = useLocation();

  useEffect(() => {
    const isAdmin = ADMIN_ROUTE_RE.test(pathname);
    document.body.classList.toggle('admin-route', isAdmin);

    if (isAdmin) {
      purgeSmartsuppFromAdminUI();
      return;
    }

    ensureSmartsuppOnStorefront();
    maybeShowSmartsuppAfterLeavingAdmin();

    return () => {
      stopSmartsuppBrandObserver();
    };
  }, [pathname]);

  return <Outlet />;
}
