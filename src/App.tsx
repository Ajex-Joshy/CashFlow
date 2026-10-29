import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { AppShell } from './components/layout/AppShell';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { IncomePage } from './pages/IncomePage';
import { TransactionsPage } from './pages/TransactionsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { NetWorthPage } from './pages/NetWorthPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ExpenseModal } from './components/modals/ExpenseModal';
import { IncomeModal } from './components/modals/IncomeModal';
import { AssetModal } from './components/modals/AssetModal';
import { LiabilityModal } from './components/modals/LiabilityModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const MainWorkspace: React.FC = () => {
  const { user, activePage, loading, error, refreshBootstrap } = useFinance();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0C0D10] p-6 sm:p-10 space-y-6">
        <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
          <div className="h-12 w-64 rounded-2xl bg-stone-200/80 dark:bg-stone-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-stone-200/70 dark:bg-stone-800/70"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0C0D10] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 p-6 text-center shadow-elevated">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-base font-bold text-stone-900 dark:text-white">
            Unable to Load Financial Workspace
          </h1>
          <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void refreshBootstrap()}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600"
          >
            <RefreshCw className="w-4 h-4" />
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthPage />
        <ToastContainer />
      </>
    );
  }

  return (
    <AppShell>
      {activePage === 'dashboard' && <DashboardPage />}
      {activePage === 'expenses' && <ExpensesPage />}
      {activePage === 'income' && <IncomePage />}
      {activePage === 'transactions' && <TransactionsPage />}
      {activePage === 'categories' && <CategoriesPage />}
      {activePage === 'budgets' && <BudgetsPage />}
      {activePage === 'networth' && <NetWorthPage />}
      {activePage === 'reports' && <ReportsPage />}
      {activePage === 'settings' && <SettingsPage />}

      {/* Global Quick-Entry Modals */}
      <ErrorBoundary>
        <ExpenseModal />
      </ErrorBoundary>
      <ErrorBoundary>
        <IncomeModal />
      </ErrorBoundary>
      <ErrorBoundary>
        <AssetModal />
      </ErrorBoundary>
      <ErrorBoundary>
        <LiabilityModal />
      </ErrorBoundary>
      <ToastContainer />
    </AppShell>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <MainWorkspace />
      </FinanceProvider>
    </ErrorBoundary>
  );
}

export default App;
