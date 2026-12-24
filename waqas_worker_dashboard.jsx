'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  ListChecks,
  Cpu,
  History,
  ShieldCheck,
  Menu,
  X,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Activity,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Search,
  DollarSign,
  Server,
  Terminal,
  ExternalLink,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

/**
 * WAQAS WORKER — Production Frontend Dashboard (Next.js App Router Compatible)
 *
 * Architecture Note:
 * - Zero hardcoded API keys, secrets, or plaintext passwords.
 * - Zero simulated API responses or fake task completion timers.
 * - All data is loaded from and mutated through backend Route Handlers:
 *     GET    /api/diagnostics
 *     GET    /api/workers
 *     POST   /api/workers
 *     PATCH  /api/workers/[id]
 *     DELETE /api/workers/[id]
 *     GET    /api/tasks
 *     POST   /api/tasks/[id]/assign
 *     POST   /api/tasks/[id]/retry
 *     GET    /api/earnings
 *     GET    /api/logs
 *     GET    /api/automation
 *     PATCH  /api/automation
 *     POST   /api/automation/sync
 */

const STATUS_STYLES = {
  Active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  Disabled: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40',
  queued: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  assigned: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  processing: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  submitted: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  retry: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
};

function BrandLogo() {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-700 shadow-[0_0_24px_rgba(245,158,11,0.25)]">
        <svg viewBox="0 0 32 32" className="h-6 w-6 text-zinc-950" fill="none">
          <path
            d="M5 9L10.5 23L16 12L21.5 23L27 9"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="7" r="2.2" fill="currentColor" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="text-sm font-extrabold tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-600">
          WAQAS WORKER
        </div>
        <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400">
          PR.SOCIAL Engine
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const key = String(status || 'Pending');
  const cls = STATUS_STYLES[key] || 'bg-zinc-800 text-zinc-300 border-zinc-700';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {key}
    </span>
  );
}

function StatCard({ title, value, subtitle, icon: Icon, accent = 'gold' }) {
  return (
    <div className="rounded-2xl border border-amber-500/20 bg-zinc-950/90 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition hover:border-amber-400/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-white">{value}</p>
          {subtitle ? <p className="mt-1 text-xs text-zinc-400">{subtitle}</p> : null}
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
            accent === 'gold'
              ? 'border-amber-400/30 bg-amber-500/10 text-amber-300'
              : 'border-zinc-700 bg-zinc-900 text-zinc-300'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg rounded-2xl border border-amber-500/30 bg-zinc-950 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-base font-bold text-amber-200">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

async function fetchJson(url, options) {
  const res = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `Request failed (${res.status})`);
  }
  return data;
}

export default function WaqasWorkerDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Live backend state
  const [workers, setWorkers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [logs, setLogs] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);
  const [automation, setAutomation] = useState({
    auto_fetch_enabled: false,
    max_retries: 3,
    updated_at: null,
  });

  // UI & request states
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [diagLoading, setDiagLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState('all');
  const [logLevelFilter, setLogLevelFilter] = useState('all');

  // Add Worker Modal state (no plaintext password field)
  const [addWorkerOpen, setAddWorkerOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPlatform, setNewPlatform] = useState('instagram');
  const [newCredentialRef, setNewCredentialRef] = useState('');
  const [newStatus, setNewStatus] = useState('Active');
  const [submittingWorker, setSubmittingWorker] = useState(false);

  // Task assignment modal state
  const [assignModalTask, setAssignModalTask] = useState(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const data = await fetchJson('/api/diagnostics');
      setDiagnostics(data);
    } catch (err) {
      setDiagnostics({
        timestamp: new Date().toISOString(),
        error: err.message,
        prsocial_health: { ok: false, error: err.message },
        prsocial_auth: { ok: false, error: err.message },
        supabase: { ok: false, error: err.message },
      });
    } finally {
      setDiagLoading(false);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    const results = await Promise.allSettled([
      fetchJson('/api/workers'),
      fetchJson('/api/tasks'),
      fetchJson('/api/earnings'),
      fetchJson('/api/logs'),
      fetchJson('/api/automation'),
    ]);

    const errors = [];

    if (results[0].status === 'fulfilled') {
      setWorkers(results[0].value.workers || []);
    } else {
      errors.push(`Workers: ${results[0].reason?.message || 'Failed to load'}`);
    }

    if (results[1].status === 'fulfilled') {
      setTasks(results[1].value.tasks || []);
    } else {
      errors.push(`Tasks: ${results[1].reason?.message || 'Failed to load'}`);
    }

    if (results[2].status === 'fulfilled') {
      setEarnings(results[2].value.earnings || []);
    } else {
      errors.push(`Earnings: ${results[2].reason?.message || 'Failed to load'}`);
    }

    if (results[3].status === 'fulfilled') {
      setLogs(results[3].value.logs || []);
    } else {
      errors.push(`Logs: ${results[3].reason?.message || 'Failed to load'}`);
    }

    if (results[4].status === 'fulfilled' && results[4].value.settings) {
      setAutomation(results[4].value.settings);
    }

    if (errors.length > 0) {
      setErrorBanner(errors.join(' • '));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAllData();
    loadDiagnostics();
  }, [loadAllData, loadDiagnostics]);

  const handleAddWorker = async (e) => {
    e.preventDefault();
    if (!newUsername.trim()) return;
    setSubmittingWorker(true);
    setErrorBanner(null);
    try {
      await fetchJson('/api/workers', {
        method: 'POST',
        body: JSON.stringify({
          username: newUsername.trim(),
          platform: newPlatform,
          credential_ref: newCredentialRef.trim() || null,
          status: newStatus,
        }),
      });
      setNewUsername('');
      setNewCredentialRef('');
      setNewStatus('Active');
      setAddWorkerOpen(false);
      await loadAllData();
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setSubmittingWorker(false);
    }
  };

  const handleUpdateWorkerStatus = async (workerId, status) => {
    setErrorBanner(null);
    try {
      await fetchJson(`/api/workers/${encodeURIComponent(workerId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAllData();
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const handleDeleteWorker = async (workerId) => {
    setErrorBanner(null);
    try {
      await fetchJson(`/api/workers/${encodeURIComponent(workerId)}`, {
        method: 'DELETE',
      });
      await loadAllData();
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setErrorBanner(null);
    try {
      await fetchJson('/api/automation/sync', { method: 'POST' });
      await Promise.all([loadAllData(), loadDiagnostics()]);
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleAutomation = async () => {
    setErrorBanner(null);
    try {
      const nextEnabled = !automation.auto_fetch_enabled;
      const res = await fetchJson('/api/automation', {
        method: 'PATCH',
        body: JSON.stringify({ auto_fetch_enabled: nextEnabled }),
      });
      setAutomation(res.settings || { ...automation, auto_fetch_enabled: nextEnabled });
      await loadAllData();
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const handleAssignTask = async (e) => {
    e.preventDefault();
    if (!assignModalTask || !selectedWorkerId) return;
    setAssigning(true);
    setErrorBanner(null);
    try {
      await fetchJson(`/api/tasks/${encodeURIComponent(assignModalTask.id)}/assign`, {
        method: 'POST',
        body: JSON.stringify({ worker_id: selectedWorkerId }),
      });
      setAssignModalTask(null);
      setSelectedWorkerId('');
      await loadAllData();
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleRetryTask = async (taskId) => {
    setErrorBanner(null);
    try {
      await fetchJson(`/api/tasks/${encodeURIComponent(taskId)}/retry`, {
        method: 'POST',
      });
      await loadAllData();
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  // Derived metrics from real DB records only
  const metrics = useMemo(() => {
    const activeWorkers = workers.filter((w) => w.status === 'Active').length;
    const totalCompleted = workers.reduce(
      (sum, w) => sum + Number(w.completed_tasks || 0),
      0
    );
    const earningsTotal = earnings.reduce(
      (sum, e) => sum + Number(e.amount || 0),
      0
    );
    const workersEarnings = workers.reduce(
      (sum, w) => sum + Number(w.total_earnings || 0),
      0
    );
    const totalEarnings = earningsTotal > 0 ? earningsTotal : workersEarnings;
    const queuedTasks = tasks.filter((t) =>
      ['queued', 'assigned', 'processing', 'retry'].includes(t.status)
    ).length;
    const failedTasks = tasks.filter((t) => t.status === 'failed').length;

    return {
      activeWorkers,
      totalWorkers: workers.length,
      totalCompleted,
      totalEarnings,
      queuedTasks,
      failedTasks,
    };
  }, [workers, tasks, earnings]);

  const earningsChartData = useMemo(() => {
    const map = new Map();
    for (const row of earnings) {
      const day = row.recorded_at
        ? new Date(row.recorded_at).toISOString().slice(0, 10)
        : 'Unknown';
      map.set(day, (map.get(day) || 0) + Number(row.amount || 0));
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({ date, amount: Number(amount.toFixed(2)) }));
  }, [earnings]);

  const taskStatusChartData = useMemo(() => {
    const counts = {};
    for (const t of tasks) {
      const k = t.status || 'queued';
      counts[k] = (counts[k] || 0) + 1;
    }
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [tasks]);

  const filteredWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter(
      (w) =>
        String(w.username || '').toLowerCase().includes(q) ||
        String(w.platform || '').toLowerCase().includes(q) ||
        String(w.status || '').toLowerCase().includes(q)
    );
  }, [workers, searchQuery]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesStatus =
        taskStatusFilter === 'all' || t.status === taskStatusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        String(t.external_task_id || '').toLowerCase().includes(q) ||
        String(t.target_url || '').toLowerCase().includes(q) ||
        String(t.platform || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [tasks, taskStatusFilter, searchQuery]);

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (logLevelFilter !== 'all' && l.level !== logLevelFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(l.message || '').toLowerCase().includes(q) ||
        String(l.source || '').toLowerCase().includes(q)
      );
    });
  }, [logs, logLevelFilter, searchQuery]);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'workers', label: 'Worker Accounts', icon: Users },
    { id: 'tasks', label: 'Task Queue', icon: ListChecks },
    { id: 'automation', label: 'Automation Engine', icon: Cpu },
    { id: 'history', label: 'History & Earnings', icon: History },
    { id: 'admin', label: 'Admin Console', icon: ShieldCheck },
  ];

  const apiConnected = Boolean(
    diagnostics?.prsocial_health?.ok && diagnostics?.prsocial_auth?.ok
  );
  const dbConnected = Boolean(diagnostics?.supabase?.ok);

  return (
    <div className="min-h-screen bg-[#070709] text-zinc-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-amber-500/20 bg-zinc-950 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-800/80 px-5">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'border border-amber-400/40 bg-gradient-to-r from-amber-500/20 to-transparent text-amber-200 shadow-[inset_0_0_16px_rgba(245,158,11,0.12)]'
                    : 'text-zinc-400 hover:bg-zinc-900/90 hover:text-zinc-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-amber-400' : 'text-zinc-500'}`}
                />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Connection Status Footer */}
        <div className="border-t border-zinc-800/80 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">PR.SOCIAL API</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                apiConnected ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {diagLoading ? 'Checking' : apiConnected ? 'Connected' : 'Offline'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Supabase DB</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                dbConnected ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {diagLoading ? 'Checking' : dbConnected ? 'Connected' : 'Error'}
            </span>
          </div>
          <a
            href="https://api.pr.social/docs/worker"
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs text-amber-300 hover:border-amber-500/40"
          >
            <span>Worker API Docs</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#070709]/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 hover:border-amber-500/40 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-white sm:text-base">
                {navItems.find((n) => n.id === activeTab)?.label || 'Dashboard'}
              </h1>
              <p className="hidden text-xs text-zinc-400 sm:block">
                Live Supabase & PR.SOCIAL Worker Automation Control
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setAddWorkerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-400 to-amber-500 px-3 py-2 text-xs font-bold text-zinc-950 shadow-[0_0_20px_rgba(245,158,11,0.2)] transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Add Worker</span>
            </button>
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:border-amber-500/50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{syncing ? 'Syncing...' : 'Sync API'}</span>
            </button>
          </div>
        </header>

        {/* Global Error Banner (Real Errors Only) */}
        {errorBanner && (
          <div className="mx-4 mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200 lg:mx-6">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-rose-300 hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Workspace Body */}
        <main className="flex-1 space-y-6 p-4 lg:p-6">
          {/* Search & Filter Strip */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search workers, tasks, URLs, logs..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-500 focus:border-amber-500/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <button
                type="button"
                onClick={loadDiagnostics}
                disabled={diagLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-zinc-300 hover:border-amber-500/40"
              >
                <Activity className="h-3.5 w-3.5 text-amber-400" />
                {diagLoading ? 'Running Diagnostics...' : 'Run API Diagnostics'}
              </button>
              <button
                type="button"
                onClick={loadAllData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-zinc-300 hover:border-amber-500/40"
              >
                <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                Refresh DB
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Active Workers"
              value={`${metrics.activeWorkers} / ${metrics.totalWorkers}`}
              subtitle="Authorized accounts in Supabase"
              icon={Users}
            />
            <StatCard
              title="Tasks Completed"
              value={metrics.totalCompleted.toLocaleString()}
              subtitle={`${metrics.queuedTasks} active in queue`}
              icon={CheckCircle2}
            />
            <StatCard
              title="Total Earnings"
              value={`$${metrics.totalEarnings.toFixed(2)}`}
              subtitle="Recorded ledger balance"
              icon={DollarSign}
            />
            <StatCard
              title="Failed Tasks"
              value={metrics.failedTasks.toLocaleString()}
              subtitle={
                automation.auto_fetch_enabled
                  ? 'Auto-fetch engine enabled'
                  : 'Auto-fetch engine paused'
              }
              icon={AlertTriangle}
              accent="neutral"
            />
          </section>

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-amber-200">Earnings Timeline</h2>
                      <p className="text-xs text-zinc-400">Aggregated from Supabase earnings</p>
                    </div>
                  </div>
                  {earningsChartData.length === 0 ? (
                    <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
                      No earnings records in Supabase yet.
                    </div>
                  ) : (
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={earningsChartData}>
                          <defs>
                            <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45} />
                              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} />
                          <YAxis stroke="#a1a1aa" fontSize={11} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#09090b',
                              borderColor: 'rgba(245,158,11,0.4)',
                              borderRadius: '12px',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="amount"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            fill="url(#goldFill)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                  <div className="mb-4">
                    <h2 className="text-sm font-bold text-amber-200">Task Status Breakdown</h2>
                    <p className="text-xs text-zinc-400">Live counts from worker_tasks</p>
                  </div>
                  {taskStatusChartData.length === 0 ? (
                    <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
                      No tasks synced yet. Trigger Sync API to fetch live tasks.
                    </div>
                  ) : (
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={taskStatusChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="status" stroke="#a1a1aa" fontSize={11} />
                          <YAxis stroke="#a1a1aa" fontSize={11} allowDecimals={false} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#09090b',
                              borderColor: 'rgba(245,158,11,0.4)',
                              borderRadius: '12px',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="count" fill="#eab308" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Diagnostics Card */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-amber-400" />
                    <h2 className="text-sm font-bold text-amber-200">
                      Live Connection Diagnostics
                    </h2>
                  </div>
                  <span className="text-xs text-zinc-500">
                    {diagnostics?.timestamp
                      ? `Checked: ${new Date(diagnostics.timestamp).toLocaleString()}`
                      : 'Pending'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-xs">
                    <div className="font-semibold text-zinc-200">PR.SOCIAL Health</div>
                    <div className="mt-1 text-zinc-400">
                      {diagnostics?.prsocial_health?.ok
                        ? 'Reachable (200 OK)'
                        : diagnostics?.prsocial_health?.error || 'Not verified'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-xs">
                    <div className="font-semibold text-zinc-200">PR.SOCIAL Auth</div>
                    <div className="mt-1 text-zinc-400">
                      {diagnostics?.prsocial_auth?.ok
                        ? `Authenticated (${diagnostics.prsocial_auth.count ?? 0} services)`
                        : diagnostics?.prsocial_auth?.error || 'Check PRSOCIAL_API_KEY'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-xs">
                    <div className="font-semibold text-zinc-200">Supabase Database</div>
                    <div className="mt-1 text-zinc-400">
                      {diagnostics?.supabase?.ok
                        ? 'Connected & RLS ready'
                        : diagnostics?.supabase?.error || 'Check Supabase env vars'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WORKERS TAB */}
          {activeTab === 'workers' && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 p-4">
                <div>
                  <h2 className="text-sm font-bold text-amber-200">Worker Accounts</h2>
                  <p className="text-xs text-zinc-400">
                    Token/vault references only — plaintext passwords are never accepted or stored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddWorkerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Worker Username
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900/70 text-xs uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Username</th>
                      <th className="px-4 py-3">Platform</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Completed</th>
                      <th className="px-4 py-3">Earnings</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {filteredWorkers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-zinc-500">
                          {loading ? 'Loading workers...' : 'No worker accounts found.'}
                        </td>
                      </tr>
                    ) : (
                      filteredWorkers.map((w) => (
                        <tr key={w.id} className="hover:bg-zinc-900/40">
                          <td className="px-4 py-3 font-medium text-white">@{w.username}</td>
                          <td className="px-4 py-3 text-zinc-300 capitalize">
                            {w.platform || 'instagram'}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={w.status} />
                          </td>
                          <td className="px-4 py-3 text-zinc-300">
                            {Number(w.completed_tasks || 0)}
                          </td>
                          <td className="px-4 py-3 font-medium text-amber-300">
                            ${Number(w.total_earnings || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <select
                                aria-label={`Status for ${w.username}`}
                                value={w.status}
                                onChange={(e) => handleUpdateWorkerStatus(w.id, e.target.value)}
                                className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
                              >
                                <option value="Active">Active</option>
                                <option value="Pending">Pending</option>
                                <option value="Failed">Failed</option>
                                <option value="Disabled">Disabled</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => handleDeleteWorker(w.id)}
                                className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                                aria-label={`Delete ${w.username}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TASKS TAB */}
          {activeTab === 'tasks' && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 p-4">
                <div>
                  <h2 className="text-sm font-bold text-amber-200">Task Queue</h2>
                  <p className="text-xs text-zinc-400">
                    Assign eligible tasks to workers or trigger retries via backend routes.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-zinc-500" />
                  <select
                    value={taskStatusFilter}
                    onChange={(e) => setTaskStatusFilter(e.target.value)}
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
                  >
                    <option value="all">All Statuses</option>
                    <option value="queued">Queued</option>
                    <option value="assigned">Assigned</option>
                    <option value="processing">Processing</option>
                    <option value="submitted">Submitted</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                    <option value="retry">Retry</option>
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900/70 text-xs uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Task ID</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Retries</th>
                      <th className="px-4 py-3">Reward</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {filteredTasks.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-zinc-500">
                          {loading ? 'Loading tasks...' : 'No tasks match the current filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredTasks.map((t) => (
                        <tr key={t.id} className="hover:bg-zinc-900/40">
                          <td className="px-4 py-3 font-mono text-xs text-amber-200">
                            {t.external_task_id || t.id}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-xs text-zinc-300">
                            {t.target_url || '—'}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={t.status} />
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-400">
                            {Number(t.retry_count || 0)}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-amber-300">
                            ${Number(t.reward || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setAssignModalTask(t);
                                  setSelectedWorkerId(workers[0]?.id || '');
                                }}
                                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                              >
                                Assign
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRetryTask(t.id)}
                                className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-amber-500/40"
                              >
                                Retry
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AUTOMATION TAB */}
          {activeTab === 'automation' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4">
                <h2 className="text-sm font-bold text-amber-200">Scheduler Controls</h2>
                <p className="text-xs text-zinc-400">
                  Controls persistent settings in Supabase `automation_settings` and triggers real
                  server-side PR.SOCIAL synchronization.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleToggleAutomation}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold ${
                      automation.auto_fetch_enabled
                        ? 'border border-amber-500/40 bg-amber-500/15 text-amber-200'
                        : 'bg-emerald-500 text-zinc-950'
                    }`}
                  >
                    {automation.auto_fetch_enabled ? (
                      <>
                        <Pause className="h-4 w-4" />
                        Pause Auto-Fetch
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        Enable Auto-Fetch
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={syncing}
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:border-amber-500/40 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                    {syncing ? 'Syncing...' : 'Run Sync Now'}
                  </button>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Auto-Fetch State</span>
                    <span className="font-semibold text-amber-200">
                      {automation.auto_fetch_enabled ? 'ENABLED' : 'PAUSED'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Max Retries</span>
                    <span className="font-semibold text-zinc-200">
                      {automation.max_retries ?? 3}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Last Updated</span>
                    <span className="font-semibold text-zinc-300">
                      {automation.updated_at
                        ? new Date(automation.updated_at).toLocaleString()
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-amber-400" />
                    <h2 className="text-sm font-bold text-amber-200">Automation Logs</h2>
                  </div>
                  <select
                    value={logLevelFilter}
                    onChange={(e) => setLogLevelFilter(e.target.value)}
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
                  >
                    <option value="all">All Levels</option>
                    <option value="info">Info</option>
                    <option value="success">Success</option>
                    <option value="warn">Warn</option>
                    <option value="error">Error</option>
                  </select>
                </div>
                <div className="max-h-80 space-y-2 overflow-y-auto font-mono text-xs">
                  {filteredLogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-zinc-500">
                      No logs recorded yet.
                    </div>
                  ) : (
                    filteredLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-lg border border-zinc-800/80 bg-zinc-900/70 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <span className="uppercase text-amber-300">
                            [{log.level}] {log.source}
                          </span>
                          <span>
                            {log.created_at
                              ? new Date(log.created_at).toLocaleTimeString()
                              : ''}
                          </span>
                        </div>
                        <div className="mt-1 text-zinc-200">{log.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* HISTORY & EARNINGS TAB */}
          {activeTab === 'history' && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 overflow-hidden">
              <div className="border-b border-zinc-800 p-4">
                <h2 className="text-sm font-bold text-amber-200">Earnings Ledger</h2>
                <p className="text-xs text-zinc-400">
                  Verified earnings entries stored in Supabase `earnings`.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900/70 text-xs uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Recorded At</th>
                      <th className="px-4 py-3">Worker ID</th>
                      <th className="px-4 py-3">Task ID</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {earnings.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-xs text-zinc-500">
                          No earnings entries recorded yet.
                        </td>
                      </tr>
                    ) : (
                      earnings.map((e) => (
                        <tr key={e.id} className="hover:bg-zinc-900/40">
                          <td className="px-4 py-3 text-xs text-zinc-300">
                            {e.recorded_at ? new Date(e.recorded_at).toLocaleString() : '—'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                            {e.worker_id || '—'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                            {e.task_id || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-amber-300">
                            ${Number(e.amount || 0).toFixed(2)} {e.currency || 'USD'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ADMIN CONSOLE TAB */}
          {activeTab === 'admin' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    <Clock className="h-4 w-4 text-amber-400" />
                    System Health
                  </div>
                  <div className="mt-2 text-lg font-bold text-white">
                    {apiConnected && dbConnected ? 'Operational' : 'Attention Required'}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Derived from live `/api/diagnostics` probe.
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    <Server className="h-4 w-4 text-amber-400" />
                    Worker API Auth
                  </div>
                  <div className="mt-2 text-lg font-bold text-white">
                    {diagnostics?.prsocial_auth?.ok ? 'Verified' : 'Unverified'}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Server-side `PRSOCIAL_API_KEY` only.
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    <XCircle className="h-4 w-4 text-amber-400" />
                    Recent Errors
                  </div>
                  <div className="mt-2 text-lg font-bold text-white">
                    {logs.filter((l) => l.level === 'error').length}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Recorded in Supabase `task_logs`.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
                <h2 className="mb-3 text-sm font-bold text-amber-200">
                  Raw Diagnostics Payload
                </h2>
                <pre className="max-h-80 overflow-auto rounded-xl border border-zinc-800 bg-black p-4 text-xs text-amber-100/90">
                  {JSON.stringify(diagnostics ?? { status: 'pending' }, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add Worker Modal */}
      <Modal
        open={addWorkerOpen}
        onClose={() => setAddWorkerOpen(false)}
        title="Add Worker Account"
      >
        <form onSubmit={handleAddWorker} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Worker Username
            </label>
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. waqas_worker_01"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Platform
              </label>
              <select
                value={newPlatform}
                onChange={(e) => setNewPlatform(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="x">X (Twitter)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
                <option value="Disabled">Disabled</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Vault / Token Reference (Optional)
            </label>
            <input
              type="text"
              value={newCredentialRef}
              onChange={(e) => setNewCredentialRef(e.target.value)}
              placeholder="vault://worker-oauth-ref"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              Never enter account passwords. Only non-secret vault references are stored.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddWorkerOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingWorker}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {submittingWorker ? 'Saving...' : 'Save Worker'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Task Modal */}
      <Modal
        open={Boolean(assignModalTask)}
        onClose={() => setAssignModalTask(null)}
        title={`Assign Task ${assignModalTask?.external_task_id || ''}`}
      >
        <form onSubmit={handleAssignTask} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Select Authorized Worker
            </label>
            <select
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  @{w.username} ({w.status})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssignModalTask(null)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning || !selectedWorkerId}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {assigning ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
