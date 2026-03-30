import { useEffect, useMemo, useState } from 'react';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';
import { CustomersScreen } from '../features/customers/CustomersScreen';
import { InvoicesScreen } from '../features/invoices/InvoicesScreen';
import { ReportsScreen } from '../features/reports/ReportsScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { runMigrations, runScheduledBackupIfDue } from '../lib/db/tauriDb';

type Screen = 'dashboard' | 'customers' | 'invoices' | 'reports' | 'settings';

export function App(): JSX.Element {
  const [active, setActive] = useState<Screen>('dashboard');
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    runMigrations()
      .then(() => runScheduledBackupIfDue())
      .finally(() => setDbReady(true));
  }, []);

  const content = useMemo(() => {
    if (!dbReady) {
      return <p>Initializing local database and migrations...</p>;
    }

    switch (active) {
      case 'dashboard':
        return <DashboardScreen />;
      case 'customers':
        return <CustomersScreen />;
      case 'invoices':
        return <InvoicesScreen />;
      case 'reports':
        return <ReportsScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return null;
    }
  }, [active, dbReady]);

  return (
    <main className="shell">
      <header>
        <h1>North Parade Invoice Manager</h1>
      </header>
      <nav className="tabs">
        {(['dashboard', 'customers', 'invoices', 'reports', 'settings'] as Screen[]).map((screen) => (
          <button key={screen} onClick={() => setActive(screen)} className={active === screen ? 'active' : ''}>
            {screen}
          </button>
        ))}
      </nav>
      <section>{content}</section>
    </main>
  );
}
