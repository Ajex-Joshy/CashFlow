import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderKanban,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { NavPage, useFinance } from '../../context/FinanceContext';

interface NavItem {
  id: NavPage;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'expenses', label: 'Expenses', shortLabel: 'Expenses', icon: ArrowUpRight },
  { id: 'income', label: 'Income', shortLabel: 'Income', icon: ArrowDownLeft },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Ledger', icon: ListOrdered },
  { id: 'budgets', label: 'Budgets & Pacing', shortLabel: 'Budgets', icon: Target },
  { id: 'categories', label: 'Categories', shortLabel: 'Categories', icon: FolderKanban },
  { id: 'networth', label: 'Net Worth', shortLabel: 'Net Worth', icon: Landmark },
  { id: 'reports', label: 'Reports & Analytics', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<NavPage, { title: string; shortTitle: string; subtitle: string }> = {
  dashboard: {
    title: 'Financial Overview',
    shortTitle: 'Dashboard',
    subtitle: 'Real-time cash flow, period comparisons, and category velocity',
  },
  expenses: {
    title: 'Expense Management',
    shortTitle: 'Expenses',
    subtitle: 'Rapid daily expense logging, category attribution, and history',
  },
  income: {
    title: 'Income Tracking',
    shortTitle: 'Income',
    subtitle: 'Salary, freelance, dividends, and custom revenue streams',
  },
  transactions: {
    title: 'Transaction Ledger',
    shortTitle: 'Ledger',
    subtitle: 'Complete searchable history across all income and expense records',
  },
  budgets: {
    title: 'Monthly Budgets & Pacing',
    shortTitle: 'Budgets',
    subtitle: '50/30/20 macro allocations, category envelopes, and daily pacing',
  },
  categories: {
    title: 'Custom Categories',
    shortTitle: 'Categories',
    subtitle: 'Manage icons, colors, monthly targets, and safe category reassignment',
  },
  networth: {
    title: 'Net Worth & Balance Sheet',
    shortTitle: 'Net Worth',
    subtitle: 'Track your assets, liabilities, debt ratios, and financial runway',
  },
  reports: {
    title: 'Reports & Analytics',
    shortTitle: 'Reports',
    subtitle: 'Multi-period trends, month-over-month comparisons, and CSV exports',
  },
  settings: {
    title: 'Workspace Settings',
    shortTitle: 'Settings',
    subtitle: 'Currency, Indian numbering format, opening balance, and data controls',
  },
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    activePage,
    setActivePage,
    openAddExpense,
    openAddIncome,
    updateProfile,
    logoutUser,
  } = useFinance();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const pageMeta = PAGE_TITLES[activePage];
  const isDark = user?.theme === 'dark';

  const handleToggleTheme = () => {
    void updateProfile({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F5] dark:bg-[#0C0D10] text-stone-900 dark:text-stone-100">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className={`hidden lg:flex flex-col shrink-0 bg-white dark:bg-[#12141A] border-r border-stone-200/85 dark:border-stone-800/90 transition-all duration-200 select-none ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-stone-200/70 dark:border-stone-800/80">
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="flex items-center gap-2.5 text-left focus:outline-none group"
          >
            <div className="w-9 h-9 rounded-xl bg-stone-900 dark:bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            {!sidebarCollapsed && (
              <div>
                <span className="font-display font-bold text-base tracking-tight text-stone-900 dark:text-white block leading-none">
                  Ledgerly
                </span>
                <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500 block mt-0.5">
                  Cash-Flow OS
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Primary Quick Actions in Sidebar */}
        <div className="p-3 space-y-2 border-b border-stone-200/60 dark:border-stone-800/70">
          <button
            type="button"
            onClick={() => openAddExpense()}
            title="Add Expense (Shortcut: E)"
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-sm transition-all ${
              sidebarCollapsed ? 'px-0' : ''
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && (
              <>
                <span className="flex-1 text-left">Add Expense</span>
                <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-white/15 text-white/90 font-mono">
                  E
                </kbd>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => openAddIncome()}
            title="Add Income (Shortcut: I)"
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50/90 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/60 transition-all ${
              sidebarCollapsed ? 'px-0' : ''
            }`}
          >
            <ArrowDownLeft className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && (
              <>
                <span className="flex-1 text-left">Add Income</span>
                <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-emerald-200/60 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 font-mono">
                  I
                </kbd>
              </>
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-stone-900/5 dark:bg-white/10 text-stone-950 dark:text-white font-semibold'
                    : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-stone-800/50 hover:text-stone-900 dark:hover:text-stone-200'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-stone-400 dark:text-stone-500'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        <div className="p-3 border-t border-stone-200/70 dark:border-stone-800/80">
          <div
            className={`flex items-center justify-between gap-2 p-2 rounded-xl ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center justify-center text-xs font-bold shrink-0">
                  {(user?.fullName || 'U').slice(0, 2).toUpperCase()}
                </div>
              )}
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {user?.fullName}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {user?.email}
                  </p>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => void logoutUser()}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 sm:pb-28 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#FAF8F5]/90 dark:bg-[#0C0D10]/90 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/80 px-3 sm:px-8 py-2.5 sm:py-3.5 pt-safe">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium text-stone-400 dark:text-stone-500">
                  <span>Ledgerly</span>
                  <span>/</span>
                  <span className="text-stone-600 dark:text-stone-300 capitalize">
                    {activePage}
                  </span>
                </div>
                <h1 className="text-base sm:text-xl font-bold text-stone-900 dark:text-white truncate">
                  <span className="sm:hidden">{pageMeta.shortTitle || pageMeta.title}</span>
                  <span className="hidden sm:inline">{pageMeta.title}</span>
                </h1>
              </div>
            </div>

            {/* Header Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {installPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors"
                  title="Install Ledgerly as desktop or mobile App"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install App</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openAddIncome()}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 border border-emerald-200/80 dark:border-emerald-800/70 transition-colors"
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>Add Income</span>
              </button>

              <button
                type="button"
                onClick={() => openAddExpense()}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Add Expense</span>
                <span className="sm:hidden font-medium">Expense</span>
              </button>

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-2 rounded-xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Main Page Container */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#12141A] h-full flex flex-col border-r border-stone-200 dark:border-stone-800 z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-stone-900 dark:bg-emerald-600 text-white flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
                <span className="font-display font-bold text-base">Ledgerly</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 space-y-2 border-b border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAddExpense();
                }}
                className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-600 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Add Expense
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAddIncome();
                }}
                className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center gap-2"
              >
                <ArrowDownLeft className="w-4 h-4" /> Add Income
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActivePage(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-stone-900/5 dark:bg-white/10 text-stone-950 dark:text-white font-semibold'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{user?.fullName}</p>
                <p className="text-[11px] text-stone-500 truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar with Center Quick Add Action */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#12141A]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 px-3 pt-2 pb-safe-nav flex items-center justify-around shadow-elevated"
      >
        {/* 1. Home / Dashboard */}
        <button
          type="button"
          onClick={() => setActivePage('dashboard')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-xl text-[11px] font-medium transition-transform active:scale-95 ${
            activePage === 'dashboard'
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-700'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span>Home</span>
        </button>

        {/* 2. Expenses */}
        <button
          type="button"
          onClick={() => setActivePage('expenses')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-xl text-[11px] font-medium transition-transform active:scale-95 ${
            activePage === 'expenses'
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-700'
          }`}
        >
          <ArrowUpRight className="w-5 h-5 mb-0.5" />
          <span>Expenses</span>
        </button>

        {/* 3. Center Thumb-Zone Quick Add Expense Button */}
        <button
          type="button"
          onClick={() => openAddExpense()}
          aria-label="Add new expense"
          className="flex flex-col items-center justify-center -mt-6 group"
        >
          <div className="w-13 h-13 p-3 rounded-full bg-stone-900 dark:bg-emerald-600 text-white shadow-elevated hover:bg-stone-800 dark:hover:bg-emerald-500 transition-all duration-200 transform group-active:scale-90 flex items-center justify-center ring-4 ring-white dark:ring-[#12141A]">
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </div>
          <span className="text-[10px] font-semibold text-stone-700 dark:text-stone-300 mt-1">
            Add
          </span>
        </button>

        {/* 4. Transaction Ledger */}
        <button
          type="button"
          onClick={() => setActivePage('transactions')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-xl text-[11px] font-medium transition-transform active:scale-95 ${
            activePage === 'transactions'
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-700'
          }`}
        >
          <ListOrdered className="w-5 h-5 mb-0.5" />
          <span>Ledger</span>
        </button>

        {/* 5. More / Navigation Menu */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] py-1 px-2 rounded-xl text-[11px] font-medium transition-transform active:scale-95 ${
            mobileMenuOpen
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-stone-500 dark:text-stone-400 hover:text-stone-700'
          }`}
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
