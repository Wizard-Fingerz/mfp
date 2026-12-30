import { useState } from "react";
import { usePlanner } from "./store.tsx";
import { TextInput, SelectInput } from "./components/ui.tsx";
import Dashboard from "./views/Dashboard.tsx";
import Cooperative from "./views/Cooperative.tsx";
import Budget from "./views/Budget.tsx";
import Expenses from "./views/Expenses.tsx";
import Wedding from "./views/Wedding.tsx";
import Goals from "./views/Goals.tsx";
import Simulator from "./views/Simulator.tsx";
import Relocation from "./views/Relocation.tsx";
import Scenarios from "./views/Scenarios.tsx";
import Login from "./views/Login.tsx";

const PAGES = [
  { name: "Dashboard", Icon: IconDashboard, View: Dashboard },
  { name: "Cooperative", Icon: IconBank, View: Cooperative },
  { name: "Budget", Icon: IconPie, View: Budget },
  { name: "Expenses", Icon: IconReceipt, View: Expenses },
  { name: "Wedding", Icon: IconHeart, View: Wedding },
  { name: "Goals", Icon: IconTarget, View: Goals },
  { name: "Simulator", Icon: IconCalc, View: Simulator },
  { name: "Relocation", Icon: IconTruck, View: Relocation },
  { name: "Scenarios", Icon: IconCompare, View: Scenarios },
];

const iconProps = {
  className: "h-5 w-5",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
};

function IconDashboard() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  );
}
function IconBank() {
  return (
    <svg {...iconProps}>
      <path d="M3 9l9-6 9 6" />
      <path d="M5 9v10M9.5 9v10M14.5 9v10M19 9v10" />
      <path d="M3 19h18" />
    </svg>
  );
}
function IconPie() {
  return (
    <svg {...iconProps}>
      <path d="M21 12a9 9 0 1 1-9-9" />
      <path d="M12 3v9h9" />
    </svg>
  );
}
function IconReceipt() {
  return (
    <svg {...iconProps}>
      <path d="M5 3h14v18l-2.3-1.6L14.5 21l-2.5-1.6L9.5 21l-2.2-1.6L5 21z" />
      <path d="M9 8h6M9 12h6" />
    </svg>
  );
}
function IconHeart() {
  return (
    <svg {...iconProps}>
      <path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z" />
    </svg>
  );
}
function IconTarget() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </svg>
  );
}
function IconCalc() {
  return (
    <svg {...iconProps}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />
    </svg>
  );
}
function IconTruck() {
  return (
    <svg {...iconProps}>
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </svg>
  );
}
function IconCompare() {
  return (
    <svg {...iconProps}>
      <path d="M8 3v18M16 3v18M3 8h5M3 16h5M16 8h5M16 16h5" />
    </svg>
  );
}

export default function App() {
  const { loaded, ui, setUi, toast, saveState, authenticated, logout } = usePlanner();
  const page = PAGES[ui.tab] ?? PAGES[0];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Show login page if not authenticated
  if (!authenticated) {
    return <Login />;
  }

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          role="button"
          aria-label="Close menu"
          tabIndex={0}
        />
      )}

      {/* Dark green sidebar - fixed on desktop, slide-in on mobile */}
      <aside
        className={`fixed left-0 top-0 z-40 h-screen w-64 flex-shrink-0 bg-emerald-900 text-white transition-transform lg:translate-x-0 lg:z-20 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2.5 px-6 border-b border-emerald-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
            <svg {...iconProps} className="h-4.5 w-4.5">
              <path d="M12 2v20M17 6.5c-.8-1.5-2.7-2.5-5-2.5-2.8 0-5 1.6-5 3.8 0 5.4 10 2.7 10 8.2 0 2.2-2.2 3.8-5 3.8-2.3 0-4.2-1-5-2.5" />
            </svg>
          </div>
          <h1 className="text-base font-bold tracking-tight">My Financial Planner</h1>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <ul className="space-y-2">
            {PAGES.map((p, i) => (
              <li key={p.name}>
                <button
                  onClick={() => {
                    setUi({ tab: i });
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    i === ui.tab
                      ? "bg-emerald-800 text-white"
                      : "text-emerald-100 hover:bg-emerald-800/50"
                  }`}
                >
                  <p.Icon />
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-emerald-800 p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-emerald-700 flex items-center justify-center text-sm font-medium">
              A
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">Adewale</div>
              <div className="text-xs text-emerald-300 truncate">{getGreeting()}</div>
            </div>
            <button
              onClick={logout}
              className="text-xs text-emerald-300 hover:text-white underline"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area - margin-left on desktop, none on mobile */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        {/* Top bar - fixed with search, notifications, profile */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between bg-white border-b border-slate-200 px-3 lg:px-6">
          <div className="flex items-center gap-2 lg:gap-4">
            {/* Hamburger menu button - mobile only */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 truncate">{page.name}</h2>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 lg:gap-4">
            {/* Search bar - hidden on mobile */}
            <div className="hidden md:flex items-center bg-slate-100 rounded-lg px-3 py-2">
              <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search transactions, goals, loans..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ml-2 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none w-40 lg:w-64"
              />
            </div>
            {/* Notifications - hidden on mobile */}
            <button className="hidden sm:block p-2 rounded-lg hover:bg-slate-100 relative">
              <svg className="h-5 w-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.788 6 10v4.159c0 .538.214 1.055.858 1.59 1.395L6 17h9" />
              </svg>
              <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full" />
            </button>
            {/* Month/View selectors - hidden on mobile */}
            <div className="hidden sm:flex items-center gap-2">
              <TextInput
                type="month"
                aria-label="Month"
                className="!w-auto text-sm"
                value={ui.month}
                onChange={(e) => setUi({ month: e.target.value })}
              />
              <SelectInput
                aria-label="View"
                className="!w-auto text-sm"
                value={ui.year ? "Year" : "Month"}
                onChange={(e) => setUi({ year: e.target.value === "Year" })}
              >
                <option>Month</option>
                <option>Year</option>
              </SelectInput>
            </div>
            <SaveBadge state={saveState} />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {!loaded ? (
            <div className="flex items-center justify-center py-24 text-slate-500">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" />
              <span className="ml-3">Loading your planner…</span>
            </div>
          ) : (
            <page.View />
          )}
        </main>
      </div>

      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-30 rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.kind === "ok" ? "bg-emerald-700 text-white" : "bg-red-700 text-white"
          }`}
          role="alert"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

function SaveBadge({ state }: { state: string }) {
  const map: Record<string, [string, string]> = {
    idle: ["", ""],
    saving: ["Saving…", "text-slate-400"],
    saved: ["Saved", "text-emerald-700"],
    error: ["Offline — kept locally", "text-red-600"],
  };
  const [label, cls] = map[state] ?? ["", ""];
  if (!label) return null;
  return <span className={`text-xs ${cls}`}>{label}</span>;
}
