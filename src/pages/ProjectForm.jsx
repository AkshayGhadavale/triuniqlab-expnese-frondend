import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, hasRole } from '../api.js';
import ActivityList from '../components/ActivityList.jsx';
import Icon from '../components/Icon.jsx';
import { CATEGORIES, daysLeft, inr, MODES, STATUSES, toInput, totals } from '../utils.js';
import { useRefreshTick } from '../refresh.jsx';

const EMPTY = {
  name: '', clientName: '', clientContact: '', type: '', startDate: '', deliveryDate: '',
  status: 'Not Started', value: 0,
  domain: { name: '', platform: '', loginId: '', expiryDate: '' },
  hosting: { platform: '', loginId: '', expiryDate: '' },
  website: { cms: '', adminUrl: '', adminLoginId: '', passwordStoredIn: '' },
  payments: [], expenses: [], notes: '',
};

// Convert server dates into yyyy-mm-dd strings for the form.
function hydrate(p) {
  return {
    ...EMPTY, ...p,
    startDate: toInput(p.startDate), deliveryDate: toInput(p.deliveryDate),
    domain: { ...EMPTY.domain, ...p.domain, expiryDate: toInput(p.domain?.expiryDate) },
    hosting: { ...EMPTY.hosting, ...p.hosting, expiryDate: toInput(p.hosting?.expiryDate) },
    website: { ...EMPTY.website, ...p.website },
    payments: (p.payments || []).map((x) => ({ ...x, date: toInput(x.date) })),
    expenses: (p.expenses || []).map((x) => ({ ...x, date: toInput(x.date) })),
  };
}

// Empty date strings must be sent as null so Mongoose does not reject them.
const clean = (v) => (v === '' ? null : v);
function dehydrate(p) {
  return {
    ...p,
    startDate: clean(p.startDate), deliveryDate: clean(p.deliveryDate),
    value: Number(p.value) || 0,
    domain: { ...p.domain, expiryDate: clean(p.domain.expiryDate) },
    hosting: { ...p.hosting, expiryDate: clean(p.hosting.expiryDate) },
    payments: p.payments.map((x) => ({ ...x, date: clean(x.date), amount: Number(x.amount) || 0 })),
    expenses: p.expenses.map((x) => ({ ...x, date: clean(x.date), amount: Number(x.amount) || 0 })),
  };
}

/* ---------- shared Tailwind class strings ---------- */
// Every control is exactly h-11 so text, date and select inputs line up perfectly.
const inputCls =
  'block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#08a7bb] focus:bg-white focus:ring-4 focus:ring-[#08a7bb]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';
const cardCls = 'rounded-2xl border border-slate-300 bg-white p-5 shadow-md shadow-slate-900/5 sm:p-6';
const btnBase =
  'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60';
const btnPrimary = `${btnBase} bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] text-white shadow-md shadow-[#7a5cff]/25 hover:-translate-y-px hover:shadow-lg`;
const btnGhost = `${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const btnDanger = `${btnBase} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`;
const btnAdd = `${btnBase} border border-[#08a7bb]/40 bg-cyan-50 text-[#0b7f94] hover:bg-cyan-100`;

// 4-column grid used by every field group so edges line up across sections.
const grid = 'grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4';

// Row templates: header and rows share the same columns so headings sit exactly over inputs.
const PAY_COLS = 'md:grid-cols-[150px_150px_140px_minmax(0,1fr)_44px]';
const EXP_COLS = 'lg:grid-cols-[150px_160px_minmax(0,1fr)_140px_180px_44px]';

/* ---------- small components ---------- */

// Label row has a fixed height so a badge never pushes the input down.
function Field({ label, badge, children }) {
  return (
    <label className="block min-w-0 text-[13px] font-medium text-slate-600">
      <span className="mb-1.5 flex h-5 items-center justify-between gap-2">
        <span className="truncate">{label}</span>
        {badge}
      </span>
      {children}
    </label>
  );
}

function SectionTitle({ icon, title, children }) {
  return (
    <div className="-mx-5 -mt-5 mb-6 flex min-h-[40px] flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-slate-200 border-l-4 border-l-[#08a7bb] bg-gradient-to-r from-slate-100 to-cyan-50 px-5 py-3.5 sm:-mx-6 sm:-mt-6 sm:px-6">
      <h3 className="flex items-center gap-2.5 text-[15px] font-semibold text-[#062d4d]">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#0b7f94] shadow-sm ring-1 ring-slate-200">
          <Icon name={icon} size={18} />
        </span>
        {title}
      </h3>
      {children}
    </div>
  );
}

function SubHeading({ children }) {
  return (
    <h4 className="mb-3 mt-7 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0b7f94] first-of-type:mt-0 after:h-px after:flex-1 after:bg-slate-300">
      {children}
    </h4>
  );
}

// Column heading (desktop) / mini label (mobile) for list rows.
function ListHeader({ cols, bp, labels }) {
  return (
    <div className={`hidden gap-3 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${bp === 'md' ? 'md:grid' : 'lg:grid'} ${cols}`}>
      {labels.map((l, i) => <span key={i}>{l}</span>)}
    </div>
  );
}

function Cell({ label, bp, className = '', children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <span className={`mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${bp === 'md' ? 'md:hidden' : 'lg:hidden'}`}>
        {label}
      </span>
      {children}
    </div>
  );
}

function RemoveButton({ onClick, label, bp }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`col-span-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:hidden ${bp === 'md' ? 'md:col-span-1 md:w-11' : 'lg:col-span-1 lg:w-11'}`}
    >
      <span className="text-lg leading-none">×</span>
      <span className={`text-xs font-semibold ${bp === 'md' ? 'md:hidden' : 'lg:hidden'}`}>Remove</span>
    </button>
  );
}

const rowCls =
  'grid grid-cols-2 items-end gap-3 rounded-xl border border-slate-300 bg-slate-100 p-3 [&_input]:bg-white [&_select]:bg-white';

export default function ProjectForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [p, setP] = useState(EMPTY);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [distributions, setDistributions] = useState(null);
  const readOnly = !hasRole('member'); // viewers can look but not change
  const isAdmin = hasRole('admin');
  const tick = useRefreshTick();

  useEffect(() => {
    if (!id) return;
    api.getProject(id).then((d) => setP(hydrate(d))).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [id]);

  // Load profit distributions (member+ only)
  useEffect(() => {
    if (!id || readOnly) return;
    api.listProfitDistributions(id).then((d) => setDistributions(d)).catch(() => setDistributions(null));
  }, [id, tick, readOnly]);

  const set = (key) => (e) => setP((s) => ({ ...s, [key]: e.target.value }));
  const setIn = (group, key) => (e) => setP((s) => ({ ...s, [group]: { ...s[group], [key]: e.target.value } }));
  const setRow = (list, i, key, val) =>
    setP((s) => ({ ...s, [list]: s[list].map((r, idx) => (idx === i ? { ...r, [key]: val } : r)) }));
  const addRow = (list, row) => setP((s) => ({ ...s, [list]: [...s[list], row] }));
  const delRow = (list, i) => setP((s) => ({ ...s, [list]: s[list].filter((_, idx) => idx !== i) }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const body = dehydrate(p);
      if (id) await api.updateProject(id, body);
      else await api.createProject(body);
      navigate('/');
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${p.name}" permanently? This cannot be undone.`)) return;
    try { await api.deleteProject(id); navigate('/'); } catch (err) { setError(err.message); }
  }

  if (loading) return <p className="text-slate-500">Loading...</p>;
  const t = totals(p);
  const dd = daysLeft(p.domain.expiryDate);
  const hd = daysLeft(p.hosting.expiryDate);

  const expiryBadge = (d) =>
    d === null ? null : (
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none ${d <= 30 ? 'bg-red-100 text-red-700' : d <= 60 ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
        {d < 0 ? 'Expired' : `${d} days left`}
      </span>
    );

  const summary = [
    { label: 'Project Value', val: t.value, bar: 'bg-[#08a7bb]' },
    { label: 'Received', val: t.received, bar: 'bg-green-600' },
    { label: 'Balance Due', val: t.balance, bar: 'bg-amber-500' },
    { label: 'Expenses', val: t.expenses, bar: 'bg-red-500' },
    { label: 'Profit', val: t.profit, bar: 'bg-[#7a5cff]' },
  ];

  return (
    <form onSubmit={save} className="flex flex-col gap-6 text-slate-800">
      {/* Page header */}
      <div className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-5 py-5 text-white shadow-lg shadow-[#062d4d]/20 sm:px-7">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative min-w-0">
          <span className="text-xs uppercase tracking-[0.12em] opacity-70">{id ? 'Edit project' : 'Create project'}</span>
          <h2 className="mt-0.5 truncate text-xl font-bold sm:text-2xl">{id ? p.name || 'Edit project' : 'New project'}</h2>
        </div>
        <div className="relative flex flex-wrap items-center gap-2.5">
          {id && isAdmin && <button type="button" className={btnDanger} onClick={remove}>Delete</button>}
          <button type="button" className={`${btnBase} border border-white/30 bg-white/10 text-white hover:bg-white/20`} onClick={() => navigate('/')}>
            {readOnly ? 'Back' : 'Cancel'}
          </button>
          {!readOnly && (
            <button className={`${btnBase} bg-white text-[#062d4d] hover:-translate-y-px hover:shadow-lg`} disabled={saving}>
              {saving ? 'Saving...' : 'Save project'}
            </button>
          )}
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {summary.map((s, i) => (
          <div
            key={s.label}
            className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-4 py-3.5 ${i === summary.length - 1 ? 'col-span-2 md:col-span-1' : ''}`}
          >
            <span className={`absolute inset-y-0 left-0 w-1 ${s.bar}`} />
            <span className="block text-[11px] uppercase tracking-wider text-slate-500">{s.label}</span>
            <b className={`mt-0.5 block text-lg tabular-nums ${s.label === 'Profit' && s.val < 0 ? 'text-red-700' : 'text-[#062d4d]'}`}>{inr(s.val)}</b>
          </div>
        ))}
      </div>

      {readOnly && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You have read-only access. Ask an admin if you need to edit projects.
        </div>
      )}

      <fieldset disabled={readOnly} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
        {/* Project & client */}
        <section className={cardCls}>
          <SectionTitle icon="folder" title="Project & client" />
          <div className={grid}>
            <Field label="Project name *"><input className={inputCls} value={p.name} onChange={set('name')} required /></Field>
            <Field label="Client name"><input className={inputCls} value={p.clientName} onChange={set('clientName')} /></Field>
            <Field label="Client phone / email"><input className={inputCls} value={p.clientContact} onChange={set('clientContact')} /></Field>
            <Field label="Project type"><input className={inputCls} value={p.type} onChange={set('type')} placeholder="Business website, e-commerce..." /></Field>
            <Field label="Start date"><input className={inputCls} type="date" value={p.startDate} onChange={set('startDate')} /></Field>
            <Field label="Delivery date"><input className={inputCls} type="date" value={p.deliveryDate} onChange={set('deliveryDate')} /></Field>
            <Field label="Status">
              <select className={inputCls} value={p.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            </Field>
            <Field label="Project value (₹)"><input className={inputCls} type="number" min="0" value={p.value} onChange={set('value')} /></Field>
          </div>
        </section>

        {/* Domain / hosting / website */}
        <section className={cardCls}>
          <SectionTitle icon="globe" title="Domain, hosting & website details" />
          <p className="mb-6 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            <Icon name="lock" size={14} className="text-amber-700" />
            <span>Never type passwords here. Only write where the password is kept (e.g. Bitwarden).</span>
          </p>

          <SubHeading>Domain</SubHeading>
          <div className={grid}>
            <Field label="Domain name"><input className={inputCls} value={p.domain.name} onChange={setIn('domain', 'name')} /></Field>
            <Field label="Registrar / platform"><input className={inputCls} value={p.domain.platform} onChange={setIn('domain', 'platform')} placeholder="GoDaddy, Namecheap..." /></Field>
            <Field label="Login ID / email"><input className={inputCls} value={p.domain.loginId} onChange={setIn('domain', 'loginId')} /></Field>
            <Field label="Expiry date" badge={expiryBadge(dd)}>
              <input className={inputCls} type="date" value={p.domain.expiryDate} onChange={setIn('domain', 'expiryDate')} />
            </Field>
          </div>

          <SubHeading>Hosting</SubHeading>
          <div className={grid}>
            <Field label="Hosting platform"><input className={inputCls} value={p.hosting.platform} onChange={setIn('hosting', 'platform')} placeholder="Hostinger, Netlify, AWS..." /></Field>
            <Field label="Login ID / email"><input className={inputCls} value={p.hosting.loginId} onChange={setIn('hosting', 'loginId')} /></Field>
            <Field label="Expiry date" badge={expiryBadge(hd)}>
              <input className={inputCls} type="date" value={p.hosting.expiryDate} onChange={setIn('hosting', 'expiryDate')} />
            </Field>
          </div>

          <SubHeading>Website</SubHeading>
          <div className={grid}>
            <Field label="Platform / CMS"><input className={inputCls} value={p.website.cms} onChange={setIn('website', 'cms')} placeholder="WordPress, React..." /></Field>
            <Field label="Admin URL"><input className={inputCls} value={p.website.adminUrl} onChange={setIn('website', 'adminUrl')} /></Field>
            <Field label="Admin login ID"><input className={inputCls} value={p.website.adminLoginId} onChange={setIn('website', 'adminLoginId')} /></Field>
            <Field label="Password stored in"><input className={inputCls} value={p.website.passwordStoredIn} onChange={setIn('website', 'passwordStoredIn')} placeholder="Bitwarden vault (not the password)" /></Field>
          </div>
        </section>

        {/* Payments */}
        <section className={cardCls}>
          <SectionTitle icon="cash" title="Client payments received">
            <button type="button" className={btnAdd} onClick={() => addRow('payments', { date: toInput(new Date()), amount: 0, mode: 'UPI', note: '' })}>
              + Add payment
            </button>
          </SectionTitle>
          {p.payments.length > 0 && <ListHeader bp="md" cols={PAY_COLS} labels={['Date', 'Amount (₹)', 'Mode', 'Reference / note', '']} />}
          <div className="flex flex-col gap-3">
            {p.payments.map((r, i) => (
              <div key={r._id || i} className={`${rowCls} md:items-center ${PAY_COLS}`}>
                <Cell bp="md" label="Date">
                  <input className={inputCls} type="date" value={r.date || ''} onChange={(e) => setRow('payments', i, 'date', e.target.value)} />
                </Cell>
                <Cell bp="md" label="Amount (₹)">
                  <input className={inputCls} type="number" min="0" placeholder="0" value={r.amount} onChange={(e) => setRow('payments', i, 'amount', e.target.value)} />
                </Cell>
                <Cell bp="md" label="Mode">
                  <select className={inputCls} value={r.mode || ''} onChange={(e) => setRow('payments', i, 'mode', e.target.value)}>
                    <option value="">Mode</option>{MODES.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </Cell>
                <Cell bp="md" label="Reference / note">
                  <input className={inputCls} placeholder="Reference / note" value={r.note || ''} onChange={(e) => setRow('payments', i, 'note', e.target.value)} />
                </Cell>
                <RemoveButton bp="md" label="Remove payment" onClick={() => delRow('payments', i)} />
              </div>
            ))}
            {p.payments.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">No payments yet.</p>}
          </div>
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
            Total received <b className="text-base tabular-nums text-green-700">{inr(t.received)}</b>
          </div>
        </section>

        {/* Expenses */}
        <section className={cardCls}>
          <SectionTitle icon="receipt" title="Project expenses">
            <button type="button" className={btnAdd} onClick={() => addRow('expenses', { date: toInput(new Date()), category: 'Domain', description: '', amount: 0, paidVia: '' })}>
              + Add expense
            </button>
          </SectionTitle>
          {p.expenses.length > 0 && <ListHeader bp="lg" cols={EXP_COLS} labels={['Date', 'Category', 'Description', 'Amount (₹)', 'Paid via / to', '']} />}
          <div className="flex flex-col gap-3">
            {p.expenses.map((r, i) => (
              <div key={r._id || i} className={`${rowCls} lg:items-center ${EXP_COLS}`}>
                <Cell bp="lg" label="Date">
                  <input className={inputCls} type="date" value={r.date || ''} onChange={(e) => setRow('expenses', i, 'date', e.target.value)} />
                </Cell>
                <Cell bp="lg" label="Category">
                  <select className={inputCls} value={r.category || ''} onChange={(e) => setRow('expenses', i, 'category', e.target.value)}>
                    <option value="">Category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Cell>
                <Cell bp="lg" label="Description" className="col-span-2 lg:col-span-1">
                  <input className={inputCls} placeholder="Description" value={r.description || ''} onChange={(e) => setRow('expenses', i, 'description', e.target.value)} />
                </Cell>
                <Cell bp="lg" label="Amount (₹)">
                  <input className={inputCls} type="number" min="0" placeholder="0" value={r.amount} onChange={(e) => setRow('expenses', i, 'amount', e.target.value)} />
                </Cell>
                <Cell bp="lg" label="Paid via / to">
                  <input className={inputCls} placeholder="Paid via / to" value={r.paidVia || ''} onChange={(e) => setRow('expenses', i, 'paidVia', e.target.value)} />
                </Cell>
                <RemoveButton bp="lg" label="Remove expense" onClick={() => delRow('expenses', i)} />
              </div>
            ))}
            {p.expenses.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">No expenses yet.</p>}
          </div>
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
            Total expenses <b className="text-base tabular-nums text-red-700">{inr(t.expenses)}</b>
          </div>
        </section>

        {/* Notes */}
        <section className={cardCls}>
          <SectionTitle icon="note" title="Notes" />
          <textarea className={`${inputCls} !h-auto min-h-[96px] py-2.5`} rows="3" value={p.notes} onChange={set('notes')} />
        </section>

        {/* Profit Distribution */}
        {id && distributions && (
          <section className={cardCls}>
            <SectionTitle icon="cash" title="Profit Distribution" />
            <div className="mb-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="block text-[11px] uppercase tracking-wider text-slate-500">Gross Profit</span>
                <b className="mt-1 block text-2xl tabular-nums text-[#7a5cff]">{inr(distributions.profitInfo?.profit || 0)}</b>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="block text-[11px] uppercase tracking-wider text-slate-500">Distributed</span>
                <b className="mt-1 block text-2xl tabular-nums text-amber-600">{inr(distributions.distributions?.reduce((s, d) => s + d.totalAllocated, 0) || 0)}</b>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="block text-[11px] uppercase tracking-wider text-slate-500">Paid</span>
                <b className="mt-1 block text-2xl tabular-nums text-green-600">{inr(distributions.distributions?.reduce((s, d) => s + d.totalPaid, 0) || 0)}</b>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="block text-[11px] uppercase tracking-wider text-slate-500">Available</span>
                <b className="mt-1 block text-2xl tabular-nums text-[#08a7bb]">{inr(distributions.profitInfo?.availableProfit || 0)}</b>
              </div>
            </div>

            {distributions.distributions && distributions.distributions.length > 0 ? (
              <div className="space-y-3">
                {distributions.distributions.map((d) => {
                  const distStatus =
                    (d.totalPaid || 0) <= 0 ? 'pending' : (d.totalPaid >= d.totalAllocated ? 'paid' : 'partial');
                  return (
                  <div key={d._id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                          #{d._id.slice(-6)}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none ${
                          distStatus === 'paid' ? 'bg-green-100 text-green-700' :
                          distStatus === 'partial' ? 'bg-amber-100 text-amber-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {distStatus}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">{new Date(d.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3 text-sm">
                      <div><span className="text-slate-500">Total Allocated:</span> <b className="ml-2 text-[#7a5cff]">{inr(d.totalAllocated)}</b></div>
                      <div><span className="text-slate-500">Paid:</span> <b className="ml-2 text-green-600">{inr(d.totalPaid)}</b></div>
                      <div><span className="text-slate-500">Pending:</span> <b className="ml-2 text-amber-600">{inr(d.totalPending)}</b></div>
                    </div>
                    {d.allocations && d.allocations.length > 0 && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-sm text-slate-600 hover:text-slate-800">View allocations ({d.allocations.length})</summary>
                        <div className="mt-2 space-y-2">
                          {d.allocations.map((a, idx) => (
                            <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-sm ring-1 ring-slate-200">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{a.userName || 'Unknown'}</span>
                                <span className="text-slate-400">({a.userEmail})</span>
                              </div>
                              <div className="flex items-center gap-4 text-slate-600">
                                <span>Allocated: <b className="text-[#7a5cff]">{inr(a.allocatedAmount)}</b></span>
                                <span>Paid: <b className="text-green-600">{inr(a.paidAmount)}</b></span>
                                <span>Pending: <b className="text-amber-600">{inr(a.pendingAmount)}</b></span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">
                No profit distributions yet.
              </p>
            )}

            {isAdmin && distributions.profitInfo && distributions.profitInfo.availableProfit > 0 && distributions.members && distributions.members.length > 0 && (
              <div className="mt-6 pt-4 border-t border-slate-200">
                <p className="mb-3 text-sm font-medium text-slate-700">Quick Create Distribution</p>
                <p className="mb-3 text-sm text-slate-600">
                  Available: <b className="text-[#08a7bb]">{inr(distributions.profitInfo.availableProfit)}</b>
                </p>
                <Link to={`/profit-distribution?project=${id}`} className={btnPrimary}>
                  Open Full Distribution Page
                </Link>
              </div>
            )}
          </section>
        )}
      </fieldset>

      {!readOnly && (
        <div className="flex justify-end gap-2.5">
          <button type="button" className={btnGhost} onClick={() => navigate('/')}>Cancel</button>
          <button className={btnPrimary} disabled={saving}>{saving ? 'Saving...' : 'Save project'}</button>
        </div>
      )}

      {id && isAdmin && (
        <section className={cardCls}>
          <SectionTitle icon="history" title="History (who changed what)" />
          <ActivityList entityId={id} pageSize={15} />
        </section>
      )}
    </form>
  );
}