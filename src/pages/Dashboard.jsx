import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, hasRole } from '../api.js';
import { useRefreshTick } from '../refresh.jsx';
import { daysLeft, fmtDate, inr, STATUSES, totals } from '../utils.js';
import Glyph from '../components/Icon.jsx';

/* ---------- small helpers ---------- */

// Safe number: anything non-finite becomes 0 so one bad value can never poison a total with NaN.
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// Normalise an id that may be a string, a number, an ObjectId-like ({ $oid }), or a populated object ({ _id }).
function idOf(v, depth = 0) {
  if (v === null || v === undefined || depth > 3) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object') {
    if (v.$oid !== undefined) return String(v.$oid);
    const s = typeof v.toString === 'function' ? v.toString() : '';
    if (s && s !== '[object Object]') return s;
    if (v._id !== undefined) return idOf(v._id, depth + 1);
    if (v.id !== undefined) return idOf(v.id, depth + 1);
  }
  return '';
}

// Accept either a bare array or a wrapped list.
function toList(d) {
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.distributions)) return d.distributions;
  return [];
}

function Days({ date }) {
  const d = daysLeft(date);
  if (d === null) return <span className="text-slate-400">-</span>;
  const cls =
    d <= 30 ? 'bg-red-100 text-red-700' : d <= 60 ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700';
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {d < 0 ? `Expired ${-d}d ago` : `${d} days`}
    </span>
  );
}

function statusClass(s = '') {
  const k = s.toLowerCase().replace(/\s+/g, '');
  if (['completed', 'active', 'live', 'delivered'].includes(k)) return 'bg-green-100 text-green-700';
  if (['inprogress', 'development', 'ongoing'].includes(k)) return 'bg-blue-100 text-blue-700';
  if (['onhold', 'pending', 'planning'].includes(k)) return 'bg-amber-100 text-amber-700';
  if (['cancelled', 'canceled', 'lost'].includes(k)) return 'bg-red-100 text-red-700';
  return 'bg-slate-100 text-slate-600';
}

const Icon = ({ d, size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/*
 * Distribution field names live here so they are easy to verify/adjust in one place.
 *  - ALLOCATED_FIELD is the field the original Dashboard already used.
 *  - PAID_FIELD is NOT confirmed against the schema yet. If distribution records do not carry it,
 *    Total Paid / Pending Payout show "-" instead of a made-up number.
 */
const ALLOCATED_FIELD = 'totalAllocated';
const PAID_FIELD = 'totalPaid';

// Helper to compute allocated/paid from allocations array (fallback if stored fields are stale)
function computeFromAllocations(dist) {
  const allocs = dist?.allocations || [];
  let allocated = 0, paid = 0;
  for (const a of allocs) {
    allocated += num(a.allocatedAmount);
    paid += num(a.paidAmount);
  }
  return { allocated, paid };
}

const KPI_ROW_1 = [
  { key: 'projects', label: 'Projects', bar: 'bg-[#062d4d]', chip: 'bg-slate-100 text-[#062d4d]', icon: 'M3 7h18M3 12h18M3 17h12' },
  { key: 'value', label: 'Total Value', money: true, bar: 'bg-[#08a7bb]', chip: 'bg-cyan-50 text-[#08a7bb]', icon: 'M12 3v18M16 7H10a3 3 0 000 6h4a3 3 0 010 6H8' },
  { key: 'received', label: 'Received', money: true, bar: 'bg-green-600', chip: 'bg-green-50 text-green-600', icon: 'M5 13l4 4L19 7' },
  { key: 'balance', label: 'Balance Due', money: true, bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-500', icon: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { key: 'expenses', label: 'Expenses', money: true, bar: 'bg-red-500', chip: 'bg-red-50 text-red-500', icon: 'M5 12h14M13 6l6 6-6 6' },
  { key: 'profit', label: 'Profit', money: true, bar: 'bg-[#7a5cff]', chip: 'bg-violet-50 text-[#7a5cff]', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
];

const KPI_ROW_2 = [
  { key: 'allocated', label: 'Total Allocated', money: true, bar: 'bg-orange-500', chip: 'bg-orange-50 text-orange-500', icon: 'M12 5v14M19 12H5' },
  { key: 'paid', label: 'Total Paid', money: true, needsPaid: true, bar: 'bg-teal-600', chip: 'bg-teal-50 text-teal-600', icon: 'M5 13l4 4L19 7' },
  { key: 'pending', label: 'Pending Payout', money: true, needsPaid: true, bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-500', icon: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { key: 'unallocated', label: 'Unallocated Profit', money: true, bar: 'bg-sky-600', chip: 'bg-sky-50 text-sky-600', icon: 'M12 3v18M16 7H10a3 3 0 000 6h4a3 3 0 010 6H8' },
];

const card = 'rounded-2xl border border-slate-200 bg-white';

/* ---------- page ---------- */

export default function Dashboard() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [distributions, setDistributions] = useState([]);
  const [errors, setErrors] = useState({ projects: '', distributions: '' });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  // { type: 'expenses'|'payments', all: boolean, projectId: string } - project data is derived from live state
  const [detailModal, setDetailModal] = useState(null);

  const tick = useRefreshTick(); // changes when the user pulls down to refresh

  useEffect(() => {
    api.listProjects()
      .then((d) => { setProjects(d); setErrors((e) => ({ ...e, projects: '' })); })
      .catch((e) => setErrors((p) => ({ ...p, projects: e.message })));
  }, [tick]);

  useEffect(() => {
    if (!hasRole('member')) {
      setDistributions([]);
      return;
    }
    api.getAllProfitDistributions()
      .then((d) => { setDistributions(toList(d)); setErrors((e) => ({ ...e, distributions: '' })); })
      .catch((e) => setErrors((p) => ({ ...p, distributions: 'Distributions: ' + e.message })));
  }, [tick]);

  useEffect(() => {
    if (!detailModal) return;
    const onKey = (e) => { if (e.key === 'Escape') setDetailModal(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailModal]);

  const errorText = [errors.projects, errors.distributions].filter(Boolean).join(' | ');

  const rows = useMemo(
    () =>
      (projects || [])
        .filter((p) => !status || p.status === status)
        .filter((p) =>
          [p.name, p.clientName, p.domain?.name].join(' ').toLowerCase().includes(q.toLowerCase())
        ),
    [projects, q, status]
  );

  // Allocated / paid per project. projectId may be a string, ObjectId string or populated object.
  // Records sharing the same distribution _id are counted once so nothing is double counted.
  const { byProject, hasPaidData } = useMemo(() => {
    const map = {};
    const seen = new Set();
    let paidKnown = false;
    distributions.forEach((d) => {
      const ownId = idOf(d?._id ?? d?.id);
      if (ownId) {
        if (seen.has(ownId)) return;
        seen.add(ownId);
      }
      const pid = idOf(d?.projectId);
      if (!pid) return;
      const e = (map[pid] = map[pid] || { allocated: 0, paid: 0 });

      // Compute from allocations array (accurate) instead of stored fields (can be stale)
      const computed = computeFromAllocations(d);
      e.allocated += computed.allocated;
      e.paid += computed.paid;

      // Also check stored fields as fallback
      if (d[PAID_FIELD] !== undefined && d[PAID_FIELD] !== null) {
        paidKnown = true;
      }
      if (computed.paid > 0) paidKnown = true;
    });
    return { byProject: map, hasPaidData: paidKnown };
  }, [distributions]);

  function finance(p) {
    const x = totals(p) || {};
    const dist = byProject[idOf(p._id)] || { allocated: 0, paid: 0 };
    const profit = num(x.profit);
    return {
      value: num(x.value),
      received: num(x.received),
      balance: num(x.balance),
      expenses: num(x.expenses),
      profit,
      netProfit: profit - dist.allocated,
      allocated: dist.allocated,
      paid: dist.paid,
      pending: dist.allocated - dist.paid,
      unallocated: profit - dist.allocated,
    };
  }

  const sum = useMemo(() => {
    const t = { value: 0, received: 0, balance: 0, expenses: 0, profit: 0, netProfit: 0, allocated: 0, paid: 0, pending: 0, unallocated: 0 };
    (projects || []).forEach((p) => {
      const f = finance(p);
      Object.keys(t).forEach((k) => { t[k] += f[k]; });
    });
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, byProject]);

  // Upcoming / expired renewals (<= 60 days), soonest first.
  const renewals = useMemo(() => {
    const list = [];
    (projects || []).forEach((p) => {
      [['Domain', p.domain?.expiryDate, p.domain?.name], ['Hosting', p.hosting?.expiryDate, p.hosting?.platform]]
        .forEach(([kind, date, label]) => {
          const d = daysLeft(date);
          if (d !== null && d <= 60) list.push({ id: p._id, project: p.name, kind, label, date, d });
        });
    });
    return list.sort((a, b) => a.d - b.d);
  }, [projects]);

  if (!projects) {
    return errorText ? (
      <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorText}</div>
    ) : (
      <p className="text-slate-500">Loading...</p>
    );
  }

  const collected = sum.value > 0 ? Math.min(100, Math.round((sum.received / sum.value) * 100)) : 0;
  const profitMargin = sum.value > 0 ? Math.round((sum.profit / sum.value) * 100) : 0;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const allPayments = projects.flatMap((p) => (p.payments || []).map((pay) => ({ ...pay, project: p.name })));
  const allExpenses = projects.flatMap((p) => (p.expenses || []).map((exp) => ({ ...exp, project: p.name })));
  const allBalances = projects
    .map((p) => {
      const f = finance(p);
      return f.balance > 0 ? { project: p.name, balance: f.balance, value: f.value, received: f.received, clientName: p.clientName, _id: p._id } : null;
    })
    .filter(Boolean);

  // Modal content is derived from current state so it stays correct after a refresh.
  const modalProject = detailModal
    ? detailModal.all
      ? detailModal.type === 'balance'
        ? { name: 'Balance Due', balances: allBalances }
        : { name: 'All Projects', payments: allPayments, expenses: allExpenses }
      : projects.find((p) => idOf(p._id) === detailModal.projectId) || null
    : null;
  const isAll = !!detailModal?.all;

  function openAllDetails(type) {
    setDetailModal({ type, all: true, projectId: '' });
  }

  function renderKpi(k) {
    const raw = k.key === 'projects' ? projects.length : sum[k.key];
    const unavailable = k.needsPaid && !hasPaidData;
    const isClickable = ['received', 'expenses', 'balance'].includes(k.key);
    const modalType = k.key === 'received' ? 'payments' : k.key;
    return (
      <div
        key={k.key}
        role={isClickable ? 'button' : undefined}
        tabIndex={isClickable ? 0 : undefined}
        onClick={isClickable ? () => openAllDetails(modalType) : undefined}
        onKeyDown={isClickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAllDetails(modalType); } } : undefined}
        className={`${card} relative flex flex-col gap-1 overflow-hidden p-4 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/10 ${isClickable ? 'cursor-pointer' : ''}`}
      >
        <span className={`absolute inset-y-0 left-0 w-1 ${k.bar}`} />
        <div className={`mb-1.5 grid h-9 w-9 place-items-center rounded-[10px] ${k.chip}`}>
          <Icon d={k.icon} />
        </div>
        <span className="text-xs uppercase tracking-wider text-slate-500">{k.label}</span>
        <b className="text-xl text-[#062d4d]">{unavailable ? '-' : k.money ? inr(raw) : raw}</b>
        {isClickable && <span className="text-xs text-slate-400">Click for details</span>}
        {unavailable && <span className="text-xs text-slate-400">No payout data</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      {errorText && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorText}</div>}

      {/* Hero */}
      <header className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-5 py-5 text-white shadow-xl shadow-[#062d4d]/20 sm:px-7 sm:py-6">
        <div className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative">
          <span className="text-xs uppercase tracking-[0.12em] opacity-70">Project Dashboard</span>
          <h1 className="mb-1.5 mt-1 text-2xl font-bold sm:text-[26px]">{greet}</h1>
          <p className="text-sm opacity-85">
            {projects.length} project{projects.length === 1 ? '' : 's'} tracked
            {renewals.length > 0 && (
              <> · <b>{renewals.length}</b> renewal{renewals.length === 1 ? '' : 's'} need attention</>
            )}
          </p>
        </div>
        <div className="relative flex flex-wrap items-center gap-3.5">
          {hasRole('admin') && (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-semibold text-[#062d4d] transition hover:-translate-y-px hover:shadow-lg"
              onClick={() => api.download('/backup/excel', 'Tri_Unique_Labs_Backup.xlsx').catch((e) => setErrors((p) => ({ ...p, projects: e.message })))}
            >
              <Icon size={16} d="M12 3v12M7 10l5 5 5-5M5 21h14" />
              Export to Excel
            </button>
          )}
        </div>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        {KPI_ROW_1.map(renderKpi)}
      </section>
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-5">
        {KPI_ROW_2.map(renderKpi)}
      </section>

      {/* Insights */}
      <section className="grid gap-3.5 md:grid-cols-2">
        <div className={`${card} p-[18px]`}>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-[15px] font-semibold">Payment collected</h3>
            <b>{collected}%</b>
          </div>
          <div className="mb-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-[#08a7bb] to-green-600 transition-all duration-700" style={{ width: `${collected}%` }} />
          </div>
          <p className="text-xs text-slate-500">{inr(sum.received)} received of {inr(sum.value)}</p>
        </div>
        <div className={`${card} p-[18px]`}>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-[15px] font-semibold">Profit margin</h3>
            <b>{profitMargin}%</b>
          </div>
          <div className="mb-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-green-700 to-green-500 transition-all duration-700" style={{ width: `${Math.max(0, Math.min(100, profitMargin))}%` }} />
          </div>
          <p className="text-xs text-slate-500">
            {inr(sum.profit)} profit on {inr(sum.value)} value · {inr(sum.allocated)} allocated, {inr(sum.unallocated)} unallocated
          </p>
        </div>
      </section>

      {/* Renewals */}
      {renewals.length > 0 && (
        <section className="rounded-2xl border border-orange-200 bg-gradient-to-b from-orange-50 to-white p-[18px]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <Glyph name="bell" size={18} />
              </span>
              <span>Renewals due <span className="ml-1 text-xs font-normal text-slate-500">next 60 days</span></span>
            </h3>
            <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">{renewals.length}</span>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {renewals.map((r, i) => (
              <li
                key={`${r.id}-${r.kind}-${i}`}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/projects/${r.id}`)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/projects/${r.id}`); } }}
                className="flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition hover:-translate-y-px hover:border-[#08a7bb]"
              >
                <div className="min-w-0">
                  <b className="block truncate text-sm">{r.project}</b>
                  <div className="truncate text-xs text-slate-500">
                    {r.kind}{r.label ? ` · ${r.label}` : ''} · {fmtDate(r.date)}
                  </div>
                </div>
                <Days date={r.date} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2.5">
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-slate-400 focus-within:border-[#08a7bb] focus-within:ring-4 focus-within:ring-[#08a7bb]/15">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            className="flex-1 bg-transparent py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            placeholder="Search project, client or domain..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select
          className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#08a7bb]"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
              {['Project', 'Client', 'Status'].map((h) => <th key={h} className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">{h}</th>)}
              {['Value', 'Received', 'Balance', 'Expenses', 'Gross Profit', 'Net Profit', 'Allocated', 'Unallocated'].map((h) => <th key={h} className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">{h}</th>)}
              {['Domain', 'Domain Expiry', 'Hosting', 'Hosting Expiry'].map((h) => <th key={h} className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const f = finance(p);
              const pct = f.value > 0 ? Math.min(100, Math.round((f.received / f.value) * 100)) : 0;
              const pid = idOf(p._id);
              return (
                <tr
                  key={pid}
                  onClick={(e) => {
                    // Don't navigate if clicking on interactive elements
                    if (e.target.closest('button, a, input, select')) return;
                    navigate(`/projects/${p._id}`);
                  }}
                  className="cursor-pointer border-b border-slate-100 transition-colors last:border-0 hover:bg-sky-50"
                >
                  <td className="whitespace-nowrap px-3.5 py-3"><b>{p.name}</b></td>
                  <td className="whitespace-nowrap px-3.5 py-3">{p.clientName || '-'}</td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusClass(p.status)}`}>{p.status}</span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">{inr(f.value)}</td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setDetailModal({ type: 'payments', all: false, projectId: pid }); }}
                      className="w-full text-right font-mono tabular-nums text-green-700 hover:underline"
                    >
                      {inr(f.received)}
                    </button>
                    <div className="ml-auto mt-1 h-1 w-full overflow-hidden rounded bg-slate-100">
                      <div className="h-full bg-[#08a7bb]" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className={`whitespace-nowrap px-3.5 py-3 text-right tabular-nums ${f.balance > 0 ? 'font-semibold text-amber-600' : ''}`}>{inr(f.balance)}</td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setDetailModal({ type: 'expenses', all: false, projectId: pid }); }}
                      className="w-full text-right font-mono tabular-nums text-red-700 hover:underline"
                    >
                      {inr(f.expenses)}
                    </button>
                  </td>
                  <td className={`whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums ${f.profit < 0 ? 'text-red-700' : 'text-green-700'}`}>{inr(f.profit)}</td>
                  <td className={`whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums ${f.netProfit < 0 ? 'text-red-700' : 'text-green-700'}`}>{inr(f.netProfit)}</td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-orange-600">{inr(f.allocated)}</td>
                  <td className={`whitespace-nowrap px-3.5 py-3 text-right tabular-nums ${f.unallocated < 0 ? 'font-semibold text-red-700' : 'text-slate-700'}`}>{inr(f.unallocated)}</td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    {p.domain?.name || '-'}
                    <div className="text-xs text-slate-500">{p.domain?.platform}</div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3"><Days date={p.domain?.expiryDate} /></td>
                  <td className="whitespace-nowrap px-3.5 py-3">{p.hosting?.platform || '-'}</td>
                  <td className="whitespace-nowrap px-3.5 py-3"><Days date={p.hosting?.expiryDate} /></td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan="15" className="p-7 text-center text-slate-500">
                  {hasRole('member') ? 'No projects found. Click "+ New" to create one.' : 'No projects found.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Detail Modal for Payments/Expenses */}
      {detailModal && modalProject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4 py-8"
          onClick={() => setDetailModal(null)}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-lg font-semibold text-[#062d4d]">
                {detailModal.type === 'payments' ? 'Payments Received' : detailModal.type === 'balance' ? 'Balance Due' : 'Expenses'} · {modalProject.name}
              </h3>
              <button onClick={() => setDetailModal(null)} className="text-2xl leading-none text-slate-400 hover:text-slate-600">×</button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-5">
              {detailModal.type === 'payments' ? (
                modalProject.payments?.length > 0 ? (
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                        {isAll && <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Project</th>}
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Date</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Amount</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Mode</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Reference / Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalProject.payments.map((pay, i) => (
                        <tr key={i} className="border-b border-slate-100">
                          {isAll && <td className="whitespace-nowrap px-3.5 py-3 text-sm font-medium text-[#08a7bb]">{pay.project}</td>}
                          <td className="whitespace-nowrap px-3.5 py-3">{fmtDate(pay.date)}</td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">{inr(pay.amount)}</td>
                          <td className="whitespace-nowrap px-3.5 py-3">
                            <span className="inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">{pay.mode || '-'}</span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{pay.note || '-'}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-semibold">
                        {isAll && <td />}
                        <td className="whitespace-nowrap px-3.5 py-3">Total</td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">{inr(modalProject.payments.reduce((s, p) => s + num(p.amount), 0))}</td>
                        <td colSpan="2" />
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <p className="py-8 text-center text-slate-500">No payments recorded.</p>
                )
              ) : detailModal.type === 'balance' ? (
                modalProject.balances?.length > 0 ? (
                  <div>
                    <p className="mb-3 text-sm text-slate-600">Projects with remaining balance due</p>
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                          <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Project</th>
                          <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Client</th>
                          <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Project Value</th>
                          <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Received</th>
                          <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Balance Due</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalProject.balances.map((b, i) => (
                          <tr key={i} className="border-b border-slate-100 cursor-pointer hover:bg-sky-50" onClick={() => setDetailModal({ type: 'payments', all: false, projectId: b._id })}>
                            <td className="whitespace-nowrap px-3.5 py-3 font-medium">{b.project}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{b.clientName || '-'}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">{inr(b.value)}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">{inr(b.received)}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums font-semibold text-amber-600">{inr(b.balance)}</td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50 font-semibold">
                          <td colSpan="2" className="whitespace-nowrap px-3.5 py-3">Total</td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">{inr(modalProject.balances.reduce((s, b) => s + num(b.value), 0))}</td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">{inr(modalProject.balances.reduce((s, b) => s + num(b.received), 0))}</td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-amber-600">{inr(modalProject.balances.reduce((s, b) => s + num(b.balance), 0))}</td>
                        </tr>
                      </tbody>
                    </table>
                    <p className="mt-3 text-xs text-slate-500">Click a project to view its payments.</p>
                  </div>
                ) : (
                  <p className="py-8 text-center text-slate-500">No balance due.</p>
                )
              ) : (
                modalProject.expenses?.length > 0 ? (
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                        {isAll && <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Project</th>}
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Date</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Category</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Description</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Amount</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Paid Via / To</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalProject.expenses.map((exp, i) => (
                        <tr key={i} className="border-b border-slate-100">
                          {isAll && <td className="whitespace-nowrap px-3.5 py-3 text-sm font-medium text-red-600">{exp.project}</td>}
                          <td className="whitespace-nowrap px-3.5 py-3">{fmtDate(exp.date)}</td>
                          <td className="whitespace-nowrap px-3.5 py-3">
                            <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">{exp.category || '-'}</span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{exp.description || '-'}</td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-red-700">{inr(exp.amount)}</td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{exp.paidVia || '-'}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-semibold">
                        {isAll && <td />}
                        <td className="whitespace-nowrap px-3.5 py-3">Total</td>
                        {/* spans Category + Description so the amount sits under the Amount column */}
                        <td colSpan="2" />
                        <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-red-700">{inr(modalProject.expenses.reduce((s, e) => s + num(e.amount), 0))}</td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <p className="py-8 text-center text-slate-500">No expenses recorded.</p>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}