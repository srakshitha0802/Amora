import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AdminPortal from './components/AdminPortal';
import './index.css';

function RootRouter() {
  const [pathname, setPathname] = React.useState(() => window.location.pathname);

  React.useEffect(() => {
    const handleLocationChange = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  if (pathname.startsWith('/admin')) {
    return <AdminPortal key="amora-admin-portal" />;
  }

  return <App key="amora-storefront-app" />;
}

createRoot(document.getElementById('root')!).render(<RootRouter />);
