import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpDown,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  MoreHorizontal,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import api, { getErrorMessage } from "./api";

const DashboardChart = lazy(() => import("./DashboardChart.jsx"));

const SERVICES = [
  { key: "reels", name: "Reels", short: "Reels" },
  { key: "carousel", name: "Carousel", short: "Carousel" },
  { key: "staticPost", name: "Static Post", short: "Static" },
  { key: "story", name: "Story", short: "Story" },
  { key: "gmbPost", name: "GMB Post", short: "GMB" },
  { key: "adVideos", name: "Ad Videos", short: "Ad videos" },
];
const SERVICE_KEYS = new Set(SERVICES.map(({ key }) => key));
const planServiceOptions = (services = {}) => [
  ...SERVICES,
  ...Object.entries(services)
    .filter(([key]) => !SERVICE_KEYS.has(key))
    .map(([key, value]) => ({
      key,
      name: value.name || key,
      short: value.name || key,
    })),
];
const today = new Date();
const localMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
const topbarDate = today.toLocaleDateString("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dateValue = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const monthLabel = (month) => {
  const [year, value] = month.split("-").map(Number);
  return new Date(year, value - 1, 1).toLocaleDateString("en", {
    month: "long",
    year: "numeric",
  });
};
const moneyless = (value) => new Intl.NumberFormat("en-IN").format(value ?? 0);
const quotationUrl = (clientId) => `/api/clients/${clientId}/quotation`;

function App() {
  return (
    <BrowserRouter>
      <AppRoot />
    </BrowserRouter>
  );
}

function AppRoot() {
  const [token, setToken] = useState(sessionStorage.getItem("vande-token"));
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [theme, setTheme] = useState(
    () => localStorage.getItem("vande-theme") ?? "light",
  );
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem("vande-theme", theme);
  }, [theme]);

  const notify = useCallback((message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      setToken(null);
      setUser(null);
      setAuthLoading(false);
      notify("Your session expired. Please sign in again.", "error");
    };
    window.addEventListener("vande-session-expired", handleExpired);
    return () =>
      window.removeEventListener("vande-session-expired", handleExpired);
  }, [notify]);

  useEffect(() => {
    const loadAuth = async () => {
      try {
        if (token) {
          const response = await api.get("/auth/me");
          setUser(response.data.user);
        }
      } catch (error) {
        if (error.response?.status !== 401)
          notify(getErrorMessage(error), "error");
        if (error.response?.status === 401) {
          setToken(null);
          setUser(null);
        }
      } finally {
        setAuthLoading(false);
      }
    };
    loadAuth();
  }, [token, notify]);

  const onAuthenticated = (result) => {
    sessionStorage.setItem("vande-token", result.token);
    setToken(result.token);
    setUser(result.user);
    notify(`Welcome, ${result.user.name.split(" ")[0]}.`);
    navigate("/");
  };

  const signOut = () => {
    sessionStorage.removeItem("vande-token");
    setToken(null);
    setUser(null);
  };
  const toggleTheme = () =>
    setTheme((current) => (current === "dark" ? "light" : "dark"));

  if (authLoading) return <LoadingPage />;
  if (!token || !user) {
    return (
      <>
        <AuthPage
          onAuthenticated={onAuthenticated}
          theme={theme}
          onThemeChange={toggleTheme}
        />
        <Toast toast={toast} />
      </>
    );
  }

  return (
    <>
      <div className="app-shell">
        <Sidebar user={user} onSignOut={signOut} />
        <main className="main-area">
          <Topbar
            user={user}
            theme={theme}
            onThemeChange={toggleTheme}
          />
          <div className="page-wrap">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route
                path="/clients"
                element={<ClientsPage notify={notify} />}
              />
              <Route
                path="/clients/:id"
                element={<ClientDetailsPage notify={notify} />}
              />
              <Route
                path="/worksheet"
                element={<WorksheetPage notify={notify} />}
              />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
      <Toast toast={toast} />
    </>
  );
}

function LoadingPage() {
  return (
    <div className="loading-screen">
      <img className="loading-logo" src="/logo-transparent.png" alt="Vande Digital" />
      <LoaderCircle className="spin" size={20} />
    </div>
  );
}

function AuthPage({ onAuthenticated, theme, onThemeChange }) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/login", form);
      onAuthenticated(data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <img src="/logo-transparent.png" alt="Vande Digital" />
      </div>
      <button
        type="button"
        className="top-icon theme-toggle auth-theme-toggle"
        title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        onClick={onThemeChange}
      >
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <div className="auth-card">
        <div className="auth-eyebrow">
          <span className="dot" /> INTERNAL WORKSPACE
        </div>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to pick up where your team left off.</p>
        <form className="stack-form" onSubmit={submit}>
          <label>
            Work email
            <input
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={(event) =>
                setForm({ ...form, email: event.target.value })
              }
              placeholder="you@vandedigital.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
              placeholder="Enter your password"
            />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="button button-primary button-wide" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={17} /> : null}
            Sign in
          </button>
        </form>
        <div className="auth-foot">
          <span>Secure team access</span>
          <span>Vande Digital · Internal</span>
        </div>
      </div>
      <div className="auth-side-note">
        <Sparkles size={16} /> Everything your team needs, in one place.
      </div>
    </div>
  );
}

function Sidebar({ user, onSignOut }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const links = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/clients", label: "Clients", icon: Users },
    { to: "/worksheet", label: "Monthly worksheet", icon: ClipboardList },
    { to: "/reports", label: "Reports", icon: BarChart3 },
  ];
  return (
    <>
      <button
        className="mobile-menu"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle menu"
      >
        <Menu size={21} />
      </button>
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo-wrap">
            <img
              className="sidebar-logo"
              src="/logo-transparent.png"
              alt="Vande Digital"
            />
          </div>
        </div>
        <div className="workspace-switch">
          <div className="workspace-icon">
            <BriefcaseBusiness size={15} />
          </div>
          <div>
            <b>Vande Digital</b>
            <span>Internal workspace</span>
          </div>
          <ChevronDown size={14} className="workspace-chevron" />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "Monthly worksheet" && (
                <span className="nav-badge">LIVE</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">
              <Activity size={17} />
            </div>
            <div>
              <b>All caught up?</b>
              <span>Keep the good work going.</span>
            </div>
          </div>
          <div className="profile-row">
            <div className="avatar">
              {user.name
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>
            <div className="profile-info">
              <b>{user.name}</b>
              <span>Team member</span>
            </div>
            <button
              className="icon-button signout-button"
              onClick={onSignOut}
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}
    </>
  );
}

function Topbar({ user, theme, onThemeChange }) {
  return (
    <header className="topbar">
      <div className="breadcrumbs">
        <span>Vande Digital</span>
        <ChevronRight size={14} />
        <b>Workspace</b>
      </div>
      <div className="topbar-right">
        <span className="top-date">
          <CalendarDays size={15} />
          {topbarDate}
        </span>
        <button
          className="top-icon theme-toggle"
          title={
            theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
          aria-label={
            theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
          onClick={onThemeChange}
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <button className="top-icon" title="Notifications">
          <Bell size={17} />
          <i />
        </button>
        <div className="top-avatar" title={user.name}>
          {user.name.slice(0, 1).toUpperCase()}
        </div>
      </div>
    </header>
  );
}

function PageHeading({ eyebrow, title, description, actions }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  );
}

function MonthControl({ value, onChange }) {
  const shift = (amount) => {
    const [year, month] = value.split("-").map(Number);
    const shifted = new Date(year, month - 1 + amount, 1);
    onChange(
      `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`,
    );
  };
  return (
    <div className="month-control">
      <button
        className="icon-button"
        aria-label="Previous month"
        onClick={() => shift(-1)}
      >
        <ChevronLeft size={17} />
      </button>
      <label className="month-value">
        <CalendarDays size={15} />
        <span>{monthLabel(value)}</span>
        <input
          type="month"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-label="Select month"
        />
      </label>
      <button
        className="icon-button"
        aria-label="Next month"
        onClick={() => shift(1)}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  );
}

function EmptyState({
  icon: Icon = ClipboardList,
  title,
  description,
  action,
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={22} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="inline-error">
      <span>{message}</span>
      {onRetry && (
        <button className="text-button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

function Toast({ toast }) {
  if (!toast) return null;
  const Icon = toast.type === "error" ? X : Check;
  return (
    <div className={`toast ${toast.type === "error" ? "toast-error" : ""}`}>
      <Icon size={17} />
      {toast.message}
    </div>
  );
}

function MetricCard({
  label,
  value,
  meta,
  icon: Icon,
  accent,
  progress,
  trend,
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <div className={`metric-icon ${accent ?? ""}`}>
          <Icon size={18} />
        </div>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-bottom">
        {progress != null ? (
          <div className="mini-track">
            <i style={{ width: `${Math.min(progress, 100)}%` }} />
          </div>
        ) : null}
        <span>{trend ?? meta}</span>
      </div>
    </div>
  );
}

function DashboardPage() {
  const [month, setMonth] = useState(localMonth);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/dashboard", { params: { month } });
      setDashboard(data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [month]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeading
        eyebrow="OVERVIEW"
        title={
          <>
            Good work starts with{" "}
            <span className="title-highlight">clarity.</span>
          </>
        }
        description="Here’s how your client work is progressing this month."
        actions={
          <MonthControl
            value={month}
            onChange={(value) => {
              setLoading(true);
              setMonth(value);
            }}
          />
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? (
        <LoadingInline />
      ) : (
        dashboard && (
          <>
            <div className="metric-grid">
              <MetricCard
                label="Active clients"
                value={moneyless(dashboard.activeClients)}
                meta="Currently in your roster"
                icon={Users}
                accent="accent-yellow"
              />
              <MetricCard
                label="Monthly target"
                value={moneyless(dashboard.totalTarget)}
                meta="Across all active clients"
                icon={ClipboardList}
                accent="accent-blue"
              />
              <MetricCard
                label="Completed"
                value={moneyless(dashboard.totalCompleted)}
                meta="Pieces of work delivered"
                icon={Check}
                accent="accent-green"
              />
              <MetricCard
                label="Still to go"
                value={moneyless(dashboard.totalRemaining)}
                progress={dashboard.percentage}
                trend={`${dashboard.percentage}% of monthly target`}
                icon={Activity}
                accent="accent-purple"
              />
            </div>
            <div className="dashboard-grid">
              <section className="panel progress-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Client progress</h2>
                    <p>Monthly work at a glance</p>
                  </div>
                  <span className="period-pill">{monthLabel(month)}</span>
                </div>
                {dashboard.clients.length ? (
                  <div className="client-progress-list">
                    {dashboard.clients.slice(0, 7).map((client, index) => (
                      <div
                        className="client-progress-row"
                        key={client.clientId}
                      >
                        <div className={`client-initial initial-${index % 5}`}>
                          {client.businessName.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="client-progress-info">
                          <div>
                            <b>{client.businessName}</b>
                            <span>{client.clientName}</span>
                          </div>
                          <div className="progress-track">
                            <i style={{ width: `${client.percentage}%` }} />
                          </div>
                        </div>
                        <div className="progress-count">
                          <b>
                            {moneyless(client.completed)}
                            <span> / {moneyless(client.target)}</span>
                          </b>
                          <small>{client.percentage}%</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Users}
                    title="No active clients yet"
                    description="Add a client to see monthly progress here."
                  />
                )}
                {dashboard.clients.length > 7 && (
                  <div className="panel-footnote">
                    Showing 7 of {dashboard.clients.length} clients
                  </div>
                )}
              </section>
              <section className="panel service-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Service breakdown</h2>
                    <p>Completed vs. remaining</p>
                  </div>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-done" />
                      Done
                    </span>
                    <span>
                      <i className="legend-remaining" />
                      Remaining
                    </span>
                  </div>
                </div>
                {dashboard.services.some((service) => service.target) ? (
                  <>
                    <div className="service-chart">
                      <Suspense fallback={<div className="chart-loading" />}>
                        <DashboardChart data={dashboard.services} />
                      </Suspense>
                    </div>
                    <div className="service-summary-list">
                      {dashboard.services
                        .filter((item) => item.target > 0)
                        .slice(0, 4)
                        .map((service) => (
                          <div key={service.service}>
                            <span>{service.name}</span>
                            <b>
                              {service.completed}
                              <small> / {service.target}</small>
                            </b>
                          </div>
                        ))}
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon={BarChart3}
                    title="No work planned"
                    description="Monthly service targets will appear here."
                  />
                )}
              </section>
            </div>
            <section className="panel recent-panel">
              <div className="panel-heading">
                <div>
                  <h2>Workload snapshot</h2>
                  <p>Client goals for {monthLabel(month)}</p>
                </div>
                <NavLink className="text-link" to="/worksheet">
                  Open worksheet <ChevronRight size={15} />
                </NavLink>
              </div>
              {dashboard.clients.length ? (
                <div className="snapshot-table-wrap">
                  <table className="snapshot-table">
                    <thead>
                      <tr>
                        <th>CLIENT</th>
                        <th>TARGET</th>
                        <th>COMPLETED</th>
                        <th>REMAINING</th>
                        <th>PROGRESS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.clients.slice(0, 5).map((client) => (
                        <tr key={client.clientId}>
                          <td>
                            <b>{client.businessName}</b>
                            <small>{client.clientName}</small>
                          </td>
                          <td>{moneyless(client.target)}</td>
                          <td>
                            <span className="completed-text">
                              {moneyless(client.completed)}
                            </span>
                          </td>
                          <td>{moneyless(client.remaining)}</td>
                          <td>
                            <div className="table-progress">
                              <div className="progress-track">
                                <i style={{ width: `${client.percentage}%` }} />
                              </div>
                              <small>{client.percentage}%</small>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="Your client overview will show here"
                  description="Add clients and monthly targets to get started."
                />
              )}
            </section>
          </>
        )
      )}
    </>
  );
}

function LoadingInline() {
  return (
    <div className="loading-inline">
      <LoaderCircle className="spin" size={21} />
      <span>Loading your workspace…</span>
    </div>
  );
}

function ClientsPage({ notify }) {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("active");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/clients", {
        params: { search, status: filter === "all" ? undefined : filter },
      });
      setClients(data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [search, filter]);
  useEffect(() => {
    load();
  }, [load]);

  const saveClient = async (form) => {
    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (key === "defaultServices")
          payload.append(key, JSON.stringify(value));
        else if (key === "customServices")
          payload.append(
            key,
            JSON.stringify(
              value.map(({ localKey: _localKey, ...service }) => service),
            ),
          );
        else if (value !== undefined && value !== null)
          payload.append(key, value);
      });
      if (editing) await api.put(`/clients/${editing._id}`, payload);
      else await api.post("/clients", payload);
      notify(
        editing ? "Client details updated." : "Client added to your roster.",
      );
      setFormOpen(false);
      setEditing(null);
      load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), "error");
    } finally {
      setSaving(false);
    }
  };

  const archiveClient = async (client) => {
    if (
      !window.confirm(
        `Move ${client.businessName} to inactive clients? Historical plans and updates will be kept.`,
      )
    )
      return;
    try {
      await api.delete(`/clients/${client._id}`);
      notify(`${client.businessName} moved to inactive.`);
      load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), "error");
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="CLIENT MANAGEMENT"
        title="Your clients"
        description="Keep client details, service expectations, and renewal dates in one place."
        actions={
          <button
            className="button button-primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={17} /> Add client
          </button>
        }
      />
      <div className="panel client-list-panel">
        <div className="list-toolbar">
          <div className="tabs">
            <button
              className={filter === "active" ? "selected" : ""}
              onClick={() => {
                setLoading(true);
                setFilter("active");
              }}
            >
              Active
            </button>
            <button
              className={filter === "inactive" ? "selected" : ""}
              onClick={() => {
                setLoading(true);
                setFilter("inactive");
              }}
            >
              Inactive
            </button>
            <button
              className={filter === "all" ? "selected" : ""}
              onClick={() => {
                setLoading(true);
                setFilter("all");
              }}
            >
              All clients
            </button>
          </div>
          <div className="toolbar-search">
            <Search size={16} />
            <input
              placeholder="Search clients…"
              value={search}
              onChange={(event) => {
                setLoading(true);
                setSearch(event.target.value);
              }}
            />
            <kbd>⌘ K</kbd>
          </div>
        </div>
        {error && <ErrorState message={error} onRetry={load} />}
        {loading ? (
          <LoadingInline />
        ) : clients.length ? (
          <div className="responsive-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>BUSINESS / CLIENT</th>
                  <th>CONTACT</th>
                  <th>RENEWAL DATE</th>
                  <th>MONTHLY SERVICES</th>
                  <th>STATUS</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client._id}>
                    <td>
                      <div className="business-cell">
                        <div className="business-mark">
                          {client.businessName.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <NavLink
                            to={`/clients/${client._id}`}
                            className="business-name"
                          >
                            {client.businessName}
                          </NavLink>
                          <span>{client.clientName}</span>
                        </div>
                      </div>
                    </td>
                    <td className="muted-cell">
                      {client.contactNumber || "—"}
                    </td>
                    <td>
                      {client.renewalDateDay ? (
                        <span className="date-cell">
                          <CalendarDays size={14} />
                          {client.renewalDateDay}
                          {ordinal(client.renewalDateDay)} of each month
                        </span>
                      ) : (
                        <span className="muted-cell">Not set</span>
                      )}
                    </td>
                    <td>
                      <div className="service-tags">
                        {[
                          ...SERVICES.filter(
                            ({ key }) =>
                              (client.defaultServices?.[key]?.targetQuantity ??
                                0) > 0,
                          ),
                          ...(client.customServices ?? [])
                            .filter((service) => service.targetQuantity > 0)
                            .map((service) => ({
                              key: `custom_${service._id}`,
                              short: service.name,
                            })),
                        ]
                          .slice(0, 3)
                          .map((service) => (
                            <span key={service.key}>{service.short}</span>
                          ))}
                        {[
                          ...Object.values(client.defaultServices ?? {}),
                          ...(client.customServices ?? []),
                        ].filter((service) => service.targetQuantity > 0)
                          .length > 3 && (
                          <span>
                            +
                            {[
                              ...Object.values(client.defaultServices ?? {}),
                              ...(client.customServices ?? []),
                            ].filter((service) => service.targetQuantity > 0)
                              .length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill status-${client.status}`}>
                        {client.status}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <NavLink
                          to={`/clients/${client._id}`}
                          className="icon-button"
                          title="View details"
                        >
                          <ChevronRight size={17} />
                        </NavLink>
                        <button
                          className="icon-button"
                          title="Edit client"
                          onClick={() => {
                            setEditing(client);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                        {client.status === "active" && (
                          <button
                            className="icon-button danger-hover"
                            title="Move to inactive"
                            onClick={() => archiveClient(client)}
                          >
                            <MoreHorizontal size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title={search ? "No matching clients" : "Your client list is ready"}
            description={
              search
                ? "Try another name or contact number."
                : "Add your first client to start tracking work."
            }
            action={
              !search && (
                <button
                  className="button button-primary"
                  onClick={() => setFormOpen(true)}
                >
                  <Plus size={16} /> Add your first client
                </button>
              )
            }
          />
        )}
        <div className="table-footer">
          <span>
            {clients.length} {clients.length === 1 ? "client" : "clients"}
          </span>
          <span>Client details stay in sync with your monthly worksheet</span>
        </div>
      </div>
      {formOpen && (
        <ClientFormModal
          client={editing}
          saving={saving}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSave={saveClient}
        />
      )}
    </>
  );
}

function ordinal(day) {
  if (day > 3 && day < 21) return "th";
  return ["th", "st", "nd", "rd"][day % 10] ?? "th";
}

function ClientFormModal({ client, onClose, onSave, saving }) {
  const defaultServices = useMemo(
    () =>
      Object.fromEntries(
        SERVICES.map(({ key }) => [
          key,
          {
            targetQuantity: client?.defaultServices?.[key]?.targetQuantity ?? 0,
            description: client?.defaultServices?.[key]?.description ?? "",
          },
        ]),
      ),
    [client],
  );
  const [form, setForm] = useState({
    businessName: client?.businessName ?? "",
    clientName: client?.clientName ?? "",
    contactNumber: client?.contactNumber ?? "",
    renewalDateDay: client?.renewalDateDay ?? "",
    additionalNotes: client?.additionalNotes ?? "",
    status: client?.status ?? "active",
    defaultServices,
    customServices:
      client?.customServices?.map((service, index) => ({
        ...service,
        localKey: service._id ?? `custom-${index}`,
      })) ?? [],
    quotation: null,
  });
  const setField = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setService = (key, field, value) =>
    setForm((current) => ({
      ...current,
      defaultServices: {
        ...current.defaultServices,
        [key]: { ...current.defaultServices[key], [field]: value },
      },
    }));
  const setCustomService = (index, field, value) =>
    setForm((current) => ({
      ...current,
      customServices: current.customServices.map((service, itemIndex) =>
        itemIndex === index ? { ...service, [field]: value } : service,
      ),
    }));
  const submit = (event) => {
    event.preventDefault();
    const values = { ...form };
    values.customServices = form.customServices.map(
      ({ localKey: _localKey, ...service }) => service,
    );
    if (!values.quotation) delete values.quotation;
    onSave(values);
  };
  return (
    <Modal onClose={onClose} wide>
      <div className="modal-heading">
        <div>
          <div className="eyebrow">
            {client ? "CLIENT DETAILS" : "NEW CLIENT"}
          </div>
          <h2>{client ? "Edit client" : "Add a client"}</h2>
          <p>Set up the details and service defaults for this account.</p>
        </div>
        <button className="icon-button" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <form className="client-form" onSubmit={submit}>
        <div className="form-section-title">
          <span>01</span>Business information
        </div>
        <div className="form-grid">
          <label>
            Business name *
            <input
              required
              maxLength={160}
              value={form.businessName}
              onChange={(event) => setField("businessName", event.target.value)}
              placeholder="e.g. Navshe"
            />
          </label>
          <label>
            Client name *
            <input
              required
              maxLength={120}
              value={form.clientName}
              onChange={(event) => setField("clientName", event.target.value)}
              placeholder="Primary contact"
            />
          </label>
          <label>
            Contact number
            <input
              maxLength={40}
              value={form.contactNumber}
              onChange={(event) =>
                setField("contactNumber", event.target.value)
              }
              placeholder="+91 98765 43210"
            />
          </label>
          <label>
            Renewal day
            <input
              type="number"
              min="1"
              max="31"
              value={form.renewalDateDay}
              onChange={(event) =>
                setField("renewalDateDay", event.target.value)
              }
              placeholder="Day of month (1–31)"
            />
          </label>
          <label className="full-span">
            Quotation document{" "}
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) =>
                setField("quotation", event.target.files?.[0] ?? null)
              }
            />
            {client?.quotationPath && !form.quotation && (
              <small className="field-note">
                An existing quotation is on file. Uploading a new file will
                replace the active copy.
              </small>
            )}
          </label>
          <label className="full-span">
            Additional notes
            <textarea
              rows="2"
              maxLength={3000}
              value={form.additionalNotes}
              onChange={(event) =>
                setField("additionalNotes", event.target.value)
              }
              placeholder="Anything your team should know…"
            />
          </label>
          <label>
            Status
            <select
              value={form.status}
              onChange={(event) => setField("status", event.target.value)}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        <div className="form-section-title service-form-title">
          <span>02</span>Default monthly services{" "}
          <small>
            Copied to a new month’s plan. Existing months stay unchanged.
          </small>
        </div>
        <div className="service-form-list">
          {SERVICES.map(({ key, name }) => (
            <div className="service-form-row" key={key}>
              <b>{name}</b>
              <input
                aria-label={`${name} target quantity`}
                type="number"
                min="0"
                value={form.defaultServices[key].targetQuantity}
                onChange={(event) =>
                  setService(
                    key,
                    "targetQuantity",
                    event.target.value === "" ? "" : Number(event.target.value),
                  )
                }
              />
              <input
                aria-label={`${name} description`}
                value={form.defaultServices[key].description}
                maxLength={500}
                onChange={(event) =>
                  setService(key, "description", event.target.value)
                }
                placeholder="Format or service notes (optional)"
              />
            </div>
          ))}
        </div>
        <div className="custom-service-heading">
          <div>
            <b>Custom services</b>
            <span>
              Tracked separately for this client in each monthly plan.
            </span>
          </div>
          <button
            type="button"
            className="button button-secondary"
            onClick={() =>
              setForm((current) => ({
                ...current,
                customServices: [
                  ...current.customServices,
                  {
                    localKey: globalThis.crypto.randomUUID(),
                    name: "",
                    targetQuantity: 0,
                    description: "",
                  },
                ],
              }))
            }
          >
            <Plus size={15} /> Add custom service
          </button>
        </div>
        {form.customServices.length > 0 && (
          <div className="custom-service-list">
            {form.customServices.map((service, index) => (
              <div className="custom-service-row" key={service.localKey}>
                <input
                  aria-label="Custom service name"
                  required
                  maxLength={80}
                  value={service.name}
                  onChange={(event) =>
                    setCustomService(index, "name", event.target.value)
                  }
                  placeholder="Service name"
                />
                <input
                  aria-label={`${service.name || "Custom service"} target quantity`}
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={service.targetQuantity}
                  onChange={(event) =>
                    setCustomService(
                      index,
                      "targetQuantity",
                      event.target.value === ""
                        ? ""
                        : Number(event.target.value),
                    )
                  }
                  placeholder="Monthly target"
                />
                <input
                  aria-label={`${service.name || "Custom service"} notes`}
                  maxLength={500}
                  value={service.description}
                  onChange={(event) =>
                    setCustomService(index, "description", event.target.value)
                  }
                  placeholder="Format or service notes (optional)"
                />
                <button
                  type="button"
                  className="icon-button danger-hover"
                  title={`Remove ${service.name || "custom service"}`}
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      customServices: current.customServices.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    }))
                  }
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button button-quiet"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button button-primary" disabled={saving}>
            {saving ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <Check size={16} />
            )}
            {client ? "Save changes" : "Add client"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ClientDetailsPage({ notify }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quotationLoading, setQuotationLoading] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .get(`/clients/${id}`)
      .then(({ data }) => {
        if (active) setClient(data.data);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);
  const download = async () => {
    setQuotationLoading(true);
    try {
      const response = await api.get(quotationUrl(id), {
        responseType: "blob",
      });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${client.businessName}-quotation`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      notify(getErrorMessage(requestError), "error");
    } finally {
      setQuotationLoading(false);
    }
  };
  if (loading) return <LoadingInline />;
  if (error || !client)
    return (
      <>
        <button className="back-link" onClick={() => navigate("/clients")}>
          <ArrowLeft size={16} /> All clients
        </button>
        <ErrorState message={error || "Client not found."} />
      </>
    );
  const defaults =
    client.defaultServices instanceof Map
      ? Object.fromEntries(client.defaultServices)
      : (client.defaultServices ?? {});
  return (
    <>
      <button className="back-link" onClick={() => navigate("/clients")}>
        <ArrowLeft size={16} /> All clients
      </button>
      <PageHeading
        eyebrow="CLIENT PROFILE"
        title={client.businessName}
        description={`${client.clientName}${client.contactNumber ? ` · ${client.contactNumber}` : ""}`}
        actions={
          <span className={`status-pill status-${client.status}`}>
            {client.status}
          </span>
        }
      />
      <div className="detail-grid">
        <section className="panel detail-main">
          <div className="panel-heading">
            <div>
              <h2>Service defaults</h2>
              <p>Starting targets for new monthly plans</p>
            </div>
          </div>
          <div className="detail-service-list">
            {[
              ...SERVICES,
              ...(client.customServices ?? []).map((service) => ({
                key: `custom_${service._id}`,
                name: service.name,
                targetQuantity: service.targetQuantity,
                description: service.description,
              })),
            ].map(({ key, name, targetQuantity, description }) => (
              <div key={key}>
                <div>
                  <b>{name}</b>
                  <span>
                    {(description ?? defaults[key]?.description) ||
                      "No format notes"}
                  </span>
                </div>
                <strong>
                  {targetQuantity ?? defaults[key]?.targetQuantity ?? 0}
                  <small> / month</small>
                </strong>
              </div>
            ))}
          </div>
        </section>
        <div className="detail-side">
          <section className="panel detail-card">
            <div className="detail-card-label">RENEWAL DAY</div>
            <div className="detail-card-value">
              {client.renewalDateDay
                ? `${client.renewalDateDay}${ordinal(client.renewalDateDay)}`
                : "Not set"}
            </div>
            <p>Each month</p>
          </section>
          <section className="panel detail-card">
            <div className="detail-card-label">QUOTATION</div>
            {client.quotationPath ? (
              <>
                <div className="quotation-file">
                  <FileText size={19} />
                  <div>
                    <b>Client quotation</b>
                    <span>PDF or DOCX</span>
                  </div>
                </div>
                <button
                  className="button button-secondary button-wide"
                  onClick={download}
                  disabled={quotationLoading}
                >
                  {quotationLoading ? (
                    <LoaderCircle size={16} className="spin" />
                  ) : (
                    <ArrowDownToLine size={16} />
                  )}{" "}
                  Download file
                </button>
              </>
            ) : (
              <p className="muted">No quotation uploaded yet.</p>
            )}
          </section>
        </div>
        {client.additionalNotes && (
          <section className="panel detail-notes">
            <div className="panel-heading">
              <div>
                <h2>Additional notes</h2>
                <p>Internal context for this client</p>
              </div>
            </div>
            <p>{client.additionalNotes}</p>
          </section>
        )}
      </div>
    </>
  );
}

function WorksheetPage({ notify }) {
  const [month, setMonth] = useState(localMonth);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sorting, setSorting] = useState([{ id: "clientName", desc: false }]);
  const [history, setHistory] = useState(null);
  const [dailyForm, setDailyForm] = useState(null);
  const [targetPlan, setTargetPlan] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/monthly-plans", { params: { month } });
      setRows(data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [month]);
  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        const query = search.trim().toLowerCase();
        return (
          !query ||
          row.client.businessName.toLowerCase().includes(query) ||
          row.client.clientName.toLowerCase().includes(query) ||
          row.client.contactNumber?.toLowerCase().includes(query)
        );
      }),
    [rows, search],
  );
  const worksheetServices = useMemo(
    () =>
      planServiceOptions(Object.assign({}, ...rows.map((row) => row.services))),
    [rows],
  );

  const columns = useMemo(
    () => [
      {
        id: "serial",
        header: "S.NO",
        cell: ({ row }) => (
          <span className="serial-number">
            {String(row.index + 1).padStart(2, "0")}
          </span>
        ),
        enableSorting: false,
      },
      {
        id: "businessName",
        accessorFn: (row) => row.client.businessName,
        header: "BUSINESS NAME",
        cell: ({ row }) => (
          <NavLink
            to={`/clients/${row.original.clientId}`}
            className="sheet-business"
          >
            {row.original.client.businessName}
          </NavLink>
        ),
      },
      {
        id: "clientName",
        accessorFn: (row) => row.client.clientName,
        header: "CLIENT NAME",
        cell: ({ row }) => (
          <span className="sheet-muted">{row.original.client.clientName}</span>
        ),
      },
      {
        id: "contactNumber",
        accessorFn: (row) => row.client.contactNumber,
        header: "CONTACT",
        cell: ({ row }) => (
          <span className="sheet-muted">
            {row.original.client.contactNumber || "—"}
          </span>
        ),
        enableSorting: false,
      },
      {
        id: "renewalDateDay",
        accessorFn: (row) => row.client.renewalDateDay,
        header: "RENEWAL",
        cell: ({ row }) =>
          row.original.client.renewalDateDay
            ? `${row.original.client.renewalDateDay}${ordinal(row.original.client.renewalDateDay)}`
            : "—",
        enableSorting: false,
      },
      ...worksheetServices.map(({ key, name }) => ({
        id: key,
        header: name.toUpperCase(),
        accessorFn: (row) => row.services[key]?.completedQuantity ?? 0,
        cell: ({ row }) => (
          <button
            className="sheet-progress"
            onClick={() => setHistory({ row: row.original, service: key })}
            title={`Open ${name} history`}
          >
            <b>
              {moneyless(row.original.services[key]?.completedQuantity ?? 0)}
            </b>
            <span>/</span>
            <span>
              {moneyless(row.original.services[key]?.targetQuantity ?? 0)}
            </span>
          </button>
        ),
        enableSorting: false,
      })),
      {
        id: "quotation",
        header: "QUOTE",
        cell: ({ row }) =>
          row.original.client.quotationPath ? (
            <button
              className="quotation-icon"
              title="Download quotation"
              onClick={() =>
                downloadQuote(
                  row.original.clientId,
                  row.original.client.businessName,
                  notify,
                )
              }
            >
              <Download size={15} />
            </button>
          ) : (
            <span className="muted-cell">—</span>
          ),
        enableSorting: false,
      },
    ],
    [notify, worksheetServices],
  );
  // TanStack Table uses a mutable instance that is intentionally not compiler-memoized.
  // oxlint-disable-next-line react/incompatible-library
  const table = useReactTable({
    data: filteredRows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const exportCsv = () => {
    const headers = [
      "S.No",
      "Business Name",
      "Client Name",
      "Contact Number",
      "Renewal Date",
      ...worksheetServices.map(({ name }) => name),
      "Quotation",
    ];
    const csvRows = table
      .getRowModel()
      .rows.map(({ original }, index) => [
        index + 1,
        original.client.businessName,
        original.client.clientName,
        original.client.contactNumber ?? "",
        original.client.renewalDateDay ?? "",
        ...worksheetServices.map(
          ({ key }) =>
            `${original.services[key]?.completedQuantity ?? 0}/${original.services[key]?.targetQuantity ?? 0}`,
        ),
        original.client.quotationPath ? "Available" : "",
      ]);
    downloadCsv(`${month}-work-sheet.csv`, [headers, ...csvRows]);
  };
  const onDailySaved = async () => {
    setDailyForm(null);
    await load();
    if (history) setHistory({ ...history });
  };

  return (
    <>
      <PageHeading
        eyebrow="MONTHLY WORKSHEET"
        title="The work, in one view."
        description="Your spreadsheet-style home for client deliverables and daily progress."
        actions={
          <MonthControl
            value={month}
            onChange={(value) => {
              setLoading(true);
              setMonth(value);
            }}
          />
        }
      />
      <div className="worksheet-toolbar panel">
        <div className="toolbar-left">
          <div className="toolbar-search worksheet-search">
            <Search size={16} />
            <input
              placeholder="Search clients…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <span className="toolbar-separator" />
          <span className="month-caption">
            <CalendarDays size={14} />
            {monthLabel(month)}
          </span>
        </div>
        <div className="toolbar-right">
          <select
            className="plan-client-select"
            aria-label="Choose a client to edit monthly targets"
            value=""
            onChange={(event) =>
              setTargetPlan(
                rows.find((row) => row.clientId === event.target.value) ?? null,
              )
            }
          >
            <option value="">Edit targets…</option>
            {rows.map((row) => (
              <option value={row.clientId} key={row.clientId}>
                {row.client.businessName}
              </option>
            ))}
          </select>
          <button className="button button-secondary" onClick={exportCsv}>
            <Download size={16} /> Export CSV
          </button>
          <button
            className="button button-primary"
            onClick={() => setDailyForm({})}
          >
            <Plus size={16} /> Daily update
          </button>
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      <section className="panel sheet-panel">
        {loading ? (
          <LoadingInline />
        ) : filteredRows.length ? (
          <div className="sheet-scroll">
            <table className="sheet-table">
              <thead>
                <tr>
                  {table.getHeaderGroups()[0].headers.map((header) => (
                    <th
                      key={header.id}
                      className={
                        header.id === "businessName" ? "sticky-business" : ""
                      }
                    >
                      <button
                        className={
                          header.column.getCanSort()
                            ? "sort-heading"
                            : "plain-heading"
                        }
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        {header.column.getCanSort() &&
                          (header.column.getIsSorted() ? (
                            <ArrowUpDown size={12} />
                          ) : (
                            <ArrowUpDown size={12} className="sort-muted" />
                          ))}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={
                          cell.column.id === "businessName"
                            ? "sticky-business"
                            : ""
                        }
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title={
              search ? "No clients match your search" : "No active clients yet"
            }
            description={
              search
                ? "Try another business or client name."
                : "Add active clients to populate the monthly work sheet."
            }
            action={
              !search && (
                <NavLink to="/clients" className="button button-primary">
                  <Plus size={16} /> Add a client
                </NavLink>
              )
            }
          />
        )}
        <div className="sheet-footer">
          <div>
            <span className="live-dot" />
            Live monthly plan
          </div>
          <span>Click any progress cell to view daily updates</span>
        </div>
      </section>
      <div className="sheet-note">
        <Sparkles size={15} />
        <span>
          Each month has its own saved targets. Past plans and updates remain
          untouched.
        </span>
        <span className="note-month">{monthLabel(month)}</span>
      </div>
      {dailyForm && (
        <DailyUpdateModal
          month={month}
          rows={rows}
          onClose={() => setDailyForm(null)}
          onSaved={onDailySaved}
          notify={notify}
        />
      )}
      {history && (
        <HistoryModal
          history={history}
          month={month}
          notify={notify}
          onClose={() => setHistory(null)}
          onChanged={load}
        />
      )}
      {targetPlan && (
        <TargetModal
          plan={targetPlan}
          month={month}
          onClose={() => setTargetPlan(null)}
          notify={notify}
          onSaved={load}
        />
      )}
    </>
  );
}

async function downloadQuote(clientId, businessName, notify) {
  try {
    const response = await api.get(quotationUrl(clientId), {
      responseType: "blob",
    });
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${businessName}-quotation`;
    anchor.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    notify(getErrorMessage(error), "error");
  }
}

function DailyUpdateModal({ month, rows, onClose, onSaved, notify, initial }) {
  const [clientId, setClientId] = useState(initial?.clientId ?? "");
  const [service, setService] = useState(initial?.service ?? "reels");
  const [date, setDate] = useState(initial?.date ?? dateValue());
  const [completedQuantity, setCompletedQuantity] = useState(
    initial?.completedQuantity ?? 1,
  );
  const [remark, setRemark] = useState(initial?.remark ?? "");
  const [busy, setBusy] = useState(false);
  const row = rows.find((item) => item.clientId === clientId);
  const servicePlan = row?.services[service];
  const serviceOptions = planServiceOptions(row?.services);
  const remaining = servicePlan
    ? Math.max(0, servicePlan.targetQuantity - servicePlan.completedQuantity)
    : 0;
  const submit = async (event) => {
    event.preventDefault();
    const quantity = Number(completedQuantity);
    if (
      quantity > remaining &&
      !window.confirm(
        `This update is ${quantity - remaining} above the remaining target. The full quantity will be recorded. Continue?`,
      )
    )
      return;
    setBusy(true);
    try {
      await api.post("/daily-updates", {
        clientId,
        service,
        date,
        completedQuantity: quantity,
        remark,
      });
      notify("Daily update added. Progress has been recalculated.");
      await onSaved();
    } catch (error) {
      notify(getErrorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose}>
      <div className="modal-heading">
        <div>
          <div className="eyebrow">DAILY PROGRESS</div>
          <h2>Add a daily update</h2>
          <p>Record completed quantities, not individual tasks.</p>
        </div>
        <button className="icon-button" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <form className="stack-form modal-form" onSubmit={submit}>
        <label>
          Client *
          <select
            required
            value={clientId}
            onChange={(event) => {
              setClientId(event.target.value);
              setService("reels");
            }}
          >
            <option value="">Select a client</option>
            {rows.map((item) => (
              <option key={item.clientId} value={item.clientId}>
                {item.client.businessName} · {item.client.clientName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Service *
          <select
            value={service}
            onChange={(event) => setService(event.target.value)}
          >
            {serviceOptions.map(({ key, name }) => (
              <option value={key} key={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {servicePlan && (
          <div className="target-hint">
            <span>Remaining target for {monthLabel(month)}</span>
            <b>
              {remaining} <small>of {servicePlan.targetQuantity}</small>
            </b>
          </div>
        )}
        <div className="form-grid">
          <label>
            Date *
            <input
              type="date"
              required
              value={date}
              min={`${month}-01`}
              max={`${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()}`}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label>
            Completed quantity *
            <input
              type="number"
              min="1"
              step="1"
              required
              value={completedQuantity}
              onChange={(event) => setCompletedQuantity(event.target.value)}
            />
          </label>
        </div>
        <label>
          Remark{" "}
          <textarea
            rows="3"
            maxLength={1000}
            value={remark}
            onChange={(event) => setRemark(event.target.value)}
            placeholder="Optional context about this update…"
          />
        </label>
        <div className="update-note">
          <Check size={15} />
          This will be saved as a separate entry under your account.
        </div>
        <div className="modal-actions">
          <button
            type="button"
            className="button button-quiet"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="button button-primary"
            disabled={busy || !rows.length}
          >
            {busy ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <Check size={16} />
            )}
            Save update
          </button>
        </div>
      </form>
    </Modal>
  );
}

function HistoryModal({ history, month, notify, onClose, onChanged }) {
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const { row, service } = history;
  const serviceData = row.services[service];
  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/daily-updates", {
        params: { clientId: row.clientId, month, service },
      });
      setUpdates(data.data);
    } catch (error) {
      notify(getErrorMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }, [month, notify, row.clientId, service]);
  useEffect(() => {
    load();
  }, [load]);
  const deleteUpdate = async (update) => {
    if (
      !window.confirm(
        "Delete this daily update? Monthly progress will be recalculated.",
      )
    )
      return;
    try {
      setLoading(true);
      await api.delete(`/daily-updates/${update._id}`);
      notify("Daily update deleted.");
      await load();
      onChanged();
    } catch (error) {
      notify(getErrorMessage(error), "error");
    }
  };
  const saveEdit = async (event) => {
    event.preventDefault();
    const othersCompleted =
      updates.reduce((sum, item) => sum + item.completedQuantity, 0) -
      editing.completedQuantity;
    const remaining = Math.max(0, serviceData.targetQuantity - othersCompleted);
    if (
      Number(editing.completedQuantity) > remaining &&
      !window.confirm(
        `This edit will put the service ${Number(editing.completedQuantity) - remaining} above target. Keep the full quantity?`,
      )
    )
      return;
    setBusy(true);
    setLoading(true);
    try {
      await api.put(`/daily-updates/${editing._id}`, editing);
      notify("Daily update edited and totals recalculated.");
      setEditing(null);
      await load();
      onChanged();
    } catch (error) {
      notify(getErrorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };
  const total = updates.reduce((sum, item) => sum + item.completedQuantity, 0);
  return (
    <Modal onClose={onClose} wide>
      <div className="modal-heading history-heading">
        <div>
          <div className="eyebrow">
            {monthLabel(month).toUpperCase()} · SERVICE HISTORY
          </div>
          <h2>
            {row.client.businessName}{" "}
            <span className="title-muted">
              /{" "}
              {serviceData.name ??
                SERVICES.find((item) => item.key === service)?.name ??
                service}
            </span>
          </h2>
          <p>{row.client.clientName}</p>
        </div>
        <button className="icon-button" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <div className="history-summary">
        <div>
          <span>TOTAL COMPLETED</span>
          <b>
            {moneyless(total)}
            <small> pieces</small>
          </b>
        </div>
        <div>
          <span>MONTHLY TARGET</span>
          <b>
            {moneyless(serviceData.targetQuantity)}
            <small> pieces</small>
          </b>
        </div>
        <div>
          <span>REMAINING</span>
          <b>
            {moneyless(Math.max(0, serviceData.targetQuantity - total))}
            <small> pieces</small>
          </b>
        </div>
        <div className="history-track">
          <div className="progress-track">
            <i
              style={{
                width: `${serviceData.targetQuantity ? Math.min(100, (total / serviceData.targetQuantity) * 100) : 0}%`,
              }}
            />
          </div>
          <small>
            {serviceData.targetQuantity
              ? Math.min(
                  100,
                  Math.round((total / serviceData.targetQuantity) * 100),
                )
              : 0}
            % complete
          </small>
        </div>
      </div>
      <div className="history-list-head">
        <span>DAILY ENTRIES</span>
        <span>
          {updates.length} {updates.length === 1 ? "entry" : "entries"}
        </span>
      </div>
      {loading ? (
        <LoadingInline />
      ) : updates.length ? (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>DATE</th>
                <th>QTY</th>
                <th>REMARK</th>
                <th>UPDATED BY</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {updates.map((update) => (
                <tr key={update._id}>
                  <td>
                    {new Date(update.date).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
                  </td>
                  <td>
                    <span className="quantity-badge">
                      +{update.completedQuantity}
                    </span>
                  </td>
                  <td>
                    {update.remark || <span className="muted-cell">—</span>}
                  </td>
                  <td>{update.updatedBy?.name ?? "Team member"}</td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="icon-button"
                        title="Edit update"
                        onClick={() =>
                          setEditing({
                            _id: update._id,
                            date:
                              update.date.toISOString?.().slice(0, 10) ??
                              new Date(update.date).toISOString().slice(0, 10),
                            completedQuantity: update.completedQuantity,
                            remark: update.remark ?? "",
                          })
                        }
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon-button danger-hover"
                        title="Delete update"
                        onClick={() => deleteUpdate(update)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={Activity}
          title="No daily updates yet"
          description="New progress entries for this service will appear here."
        />
      )}
      {editing && (
        <div className="edit-update-box">
          <div className="edit-update-heading">
            <b>Edit daily entry</b>
            <button className="icon-button" onClick={() => setEditing(null)}>
              <X size={16} />
            </button>
          </div>
          <form className="edit-update-form" onSubmit={saveEdit}>
            <label>
              Date
              <input
                type="date"
                min={`${month}-01`}
                max={`${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()}`}
                required
                value={editing.date}
                onChange={(event) =>
                  setEditing({ ...editing, date: event.target.value })
                }
              />
            </label>
            <label>
              Completed quantity
              <input
                type="number"
                min="1"
                step="1"
                required
                value={editing.completedQuantity}
                onChange={(event) =>
                  setEditing({
                    ...editing,
                    completedQuantity: event.target.value,
                  })
                }
              />
            </label>
            <label className="remark-edit">
              Remark
              <input
                value={editing.remark}
                onChange={(event) =>
                  setEditing({ ...editing, remark: event.target.value })
                }
              />
            </label>
            <button className="button button-primary" disabled={busy}>
              {busy ? (
                <LoaderCircle size={15} className="spin" />
              ) : (
                <Check size={15} />
              )}
              Save edit
            </button>
          </form>
        </div>
      )}
    </Modal>
  );
}

function TargetModal({ plan, month, onClose, notify, onSaved }) {
  const [services, setServices] = useState(() =>
    Object.fromEntries(
      Object.entries(plan.services).map(([key, config]) => [
        key,
        { ...config },
      ]),
    ),
  );
  const [busy, setBusy] = useState(false);
  const update = (service, field, value) =>
    setServices((current) => ({
      ...current,
      [service]: { ...current[service], [field]: value },
    }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.put(`/monthly-plans/${plan._id}`, { services });
      notify(`Targets updated for ${monthLabel(month)}.`);
      onSaved();
      onClose();
    } catch (error) {
      notify(getErrorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose}>
      <div className="modal-heading">
        <div>
          <div className="eyebrow">MONTHLY PLAN</div>
          <h2>Edit targets</h2>
          <p>
            {plan.client.businessName} · {monthLabel(month)}
          </p>
        </div>
        <button className="icon-button" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <form className="stack-form target-form" onSubmit={submit}>
        {planServiceOptions(services).map(({ key, name }) => (
          <div className="target-edit-row" key={key}>
            <label>
              {name}
              <input
                type="number"
                min="0"
                step="1"
                required
                value={services[key].targetQuantity}
                onChange={(event) =>
                  update(key, "targetQuantity", event.target.value)
                }
              />
            </label>
            <label>
              Notes
              <input
                value={services[key].description}
                maxLength={500}
                onChange={(event) =>
                  update(key, "description", event.target.value)
                }
                placeholder="Optional format notes"
              />
            </label>
          </div>
        ))}
        <div className="modal-actions">
          <button
            type="button"
            className="button button-quiet"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <Check size={16} />
            )}
            Save monthly targets
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReportsPage() {
  const [month, setMonth] = useState(localMonth);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/reports/monthly", { params: { month } });
      setReport(data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [month]);
  useEffect(() => {
    load();
  }, [load]);
  const reportServices = report?.serviceDefinitions ?? SERVICES;
  const exportCsv = () => {
    if (!report) return;
    const headers = [
      "Client",
      ...reportServices.flatMap(({ name }) => [
        `${name} Target`,
        `${name} Completed`,
        `${name} Remaining`,
      ]),
      "Total Target",
      "Total Completed",
      "Total Remaining",
      "Completion %",
    ];
    const records = report.rows.map((row) => [
      row.businessName,
      ...reportServices.flatMap(({ key }) => [
        row.services[key]?.target ?? 0,
        row.services[key]?.completed ?? 0,
        row.services[key]?.remaining ?? 0,
      ]),
      row.target,
      row.completed,
      row.remaining,
      row.percentage,
    ]);
    downloadCsv(`${month}-monthly-report.csv`, [headers, ...records]);
  };

  return (
    <>
      <PageHeading
        eyebrow="REPORTS"
        title="Progress, made visible."
        description="Monthly client and service performance, ready to share with your team."
        actions={
          <MonthControl
            value={month}
            onChange={(value) => {
              setLoading(true);
              setMonth(value);
            }}
          />
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? (
        <LoadingInline />
      ) : (
        report && (
          <>
            <div className="report-stats">
              <div>
                <span>MONTHLY TARGET</span>
                <b>{moneyless(report.totals.target)}</b>
              </div>
              <div>
                <span>COMPLETED</span>
                <b className="completed-text">
                  {moneyless(report.totals.completed)}
                </b>
              </div>
              <div>
                <span>REMAINING</span>
                <b>{moneyless(report.totals.remaining)}</b>
              </div>
              <div>
                <span>COMPLETION</span>
                <b>{report.totals.percentage}%</b>
                <div className="mini-track">
                  <i style={{ width: `${report.totals.percentage}%` }} />
                </div>
              </div>
            </div>
            <section className="panel report-panel">
              <div className="panel-heading">
                <div>
                  <h2>Monthly client report</h2>
                  <p>
                    Client-by-client target, delivered, and remaining quantities
                  </p>
                </div>
                <button className="button button-secondary" onClick={exportCsv}>
                  <Download size={16} /> Export CSV
                </button>
              </div>
              {report.rows.length ? (
                <div className="report-table-wrap">
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th>CLIENT</th>
                        {reportServices.map(({ key, name }) => (
                          <th key={key}>
                            {name.toUpperCase()}
                            <small>T / C / R</small>
                          </th>
                        ))}
                        <th>
                          OVERALL<small>T / C / R</small>
                        </th>
                        <th>DONE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((row) => (
                        <tr key={row.clientId}>
                          <td>
                            <b>{row.businessName}</b>
                            <small>{row.clientName}</small>
                          </td>
                          {reportServices.map(({ key }) => (
                            <td key={key}>
                              <span className="report-quantity">
                                {row.services[key]?.target ?? 0}
                                <i>/</i>
                                <b>{row.services[key]?.completed ?? 0}</b>
                                <i>/</i>
                                {row.services[key]?.remaining ?? 0}
                              </span>
                            </td>
                          ))}
                          <td>
                            <span className="report-quantity overall-quantity">
                              {row.target}
                              <i>/</i>
                              <b>{row.completed}</b>
                              <i>/</i>
                              {row.remaining}
                            </span>
                          </td>
                          <td>
                            <div className="report-progress">
                              <div className="progress-track">
                                <i style={{ width: `${row.percentage}%` }} />
                              </div>
                              <small>{row.percentage}%</small>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>TOTAL</td>
                        {reportServices.map(({ key }) => (
                          <td key={key}>
                            <span className="report-quantity">
                              {report.services[key]?.target ?? 0}
                              <i>/</i>
                              <b>{report.services[key]?.completed ?? 0}</b>
                              <i>/</i>
                              {report.services[key]?.remaining ?? 0}
                            </span>
                          </td>
                        ))}
                        <td>
                          <span className="report-quantity overall-quantity">
                            {report.totals.target}
                            <i>/</i>
                            <b>{report.totals.completed}</b>
                            <i>/</i>
                            {report.totals.remaining}
                          </span>
                        </td>
                        <td>{report.totals.percentage}%</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title="No monthly plans to report"
                  description="Once you add clients and set monthly targets, reports will appear here."
                />
              )}
            </section>
            <section className="panel service-report-panel">
              <div className="panel-heading">
                <div>
                  <h2>Service-wise report</h2>
                  <p>Performance across your service categories</p>
                </div>
              </div>
              <div className="service-report-grid">
                {reportServices.map(({ key, name }, index) => {
                  const data = report.services[key] ?? {
                    target: 0,
                    completed: 0,
                    remaining: 0,
                  };
                  const percent = data.target
                    ? Math.min(
                        100,
                        Math.round((data.completed / data.target) * 100),
                      )
                    : 0;
                  return (
                    <div className="service-report-card" key={key}>
                      <div className="service-report-title">
                        <span className={`service-color-dot color-${index}`} />
                        {name}
                        <b>{percent}%</b>
                      </div>
                      <div className="progress-track">
                        <i style={{ width: `${percent}%` }} />
                      </div>
                      <div className="service-report-values">
                        <span>
                          Done <b>{data.completed}</b>
                        </span>
                        <span>
                          Left <b>{data.remaining}</b>
                        </span>
                        <span>
                          Target <b>{data.target}</b>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )
      )}
    </>
  );
}

function downloadCsv(filename, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((field) => `"${String(field ?? "").replaceAll('"', '""')}"`)
        .join(","),
    )
    .join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function Modal({ children, onClose, wide = false }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    document.body.classList.add("modal-open");
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.body.classList.remove("modal-open");
    };
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </section>
    </div>
  );
}

export default App;
