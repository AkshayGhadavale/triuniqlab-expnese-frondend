import React, { useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import { useRefreshTick } from '../refresh.jsx';
import BackupPanel from './BackupPanel.jsx';
import { fmtDate } from '../utils.js';
import Icon from '../components/Icon.jsx';

const ROLE_HELP = {
  admin: 'Everything: users, reminders, delete projects',
  member: 'Add, edit and import projects',
  viewer: 'Read only',
};

/* ---------- shared Tailwind class strings ---------- */
const cardCls = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#08a7bb] focus:ring-4 focus:ring-[#08a7bb]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60';
const btnPrimary = `${btnBase} bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] text-white shadow-md shadow-[#7a5cff]/25 hover:-translate-y-px hover:shadow-lg`;
const btnGhost = `${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const btnDanger = `${btnBase} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`;

const Badge = ({ tone, children }) => {
  const t = {
    green: 'bg-green-100 text-green-700',
    red: 'bg-red-100 text-red-700',
    amber: 'bg-amber-100 text-amber-700',
  }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
};

function SectionTitle({ icon, title, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#062d4d]">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-[#0b7f94]">
          <Icon name={icon} size={18} />
        </span>
        {title}
      </h3>
      {children}
    </div>
  );
}

const Alert = ({ ok, children }) => (
  <div
    role="alert"
    className={`my-3 rounded-xl border px-4 py-3 text-sm ${
      ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'
    }`}
  >
    {children}
  </div>
);

function Users() {
  const me = getUser();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member' });
  const [error, setError] = useState('');

  const load = () => api.listUsers().then(setUsers).catch((e) => setError(e.message));
  const tick = useRefreshTick();
  useEffect(() => { load(); }, [tick]);

  async function act(fn) {
    setError('');
    try { await fn(); await load(); } catch (e) { setError(e.message); }
  }
  async function add(e) {
    e.preventDefault();
    await act(async () => {
      await api.createUser(form);
      setForm({ name: '', email: '', password: '', role: 'member' });
    });
  }

  const th = 'whitespace-nowrap border-b border-slate-200 px-3.5 py-3';

  return (
    <section className={cardCls}>
      <SectionTitle icon="users" title="Team members">
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{users.length}</span>
      </SectionTitle>
      {error && <Alert>{error}</Alert>}

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className={th}>Name</th><th className={th}>Email</th><th className={th}>Role</th><th className={th}>Status</th><th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === me?.id;
              return (
                <tr key={u.id} className="cursor-default border-b border-slate-100 transition-colors last:border-0 hover:bg-sky-50/60">
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#08a7bb] to-[#7a5cff] text-xs font-bold text-white">
                        {(u.name || u.email || '?').trim().charAt(0).toUpperCase()}
                      </span>
                      <span className="font-medium">
                        {u.name || '-'}{self && <span className="ml-1 text-xs font-normal text-slate-400">(you)</span>}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{u.email}</td>
                  <td className="px-3.5 py-3">
                    <select
                      className={`${inputCls} !w-auto !py-1.5 capitalize`}
                      value={u.role}
                      disabled={self}
                      onChange={(e) => act(() => api.updateUser(u.id, { role: e.target.value }))}
                    >
                      {Object.keys(ROLE_HELP).map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </td>
                  <td className="px-3.5 py-3"><Badge tone={u.active ? 'green' : 'red'}>{u.active ? 'Active' : 'Disabled'}</Badge></td>
                  <td className="px-3.5 py-3">
                    {!self && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button className={btnGhost} onClick={() => act(() => api.updateUser(u.id, { active: !u.active }))}>
                          {u.active ? 'Disable' : 'Enable'}
                        </button>
                        <button className={btnGhost} onClick={() => {
                          const pw = window.prompt(`New password for ${u.email} (min 8 characters):`);
                          if (pw) act(() => api.updateUser(u.id, { password: pw }));
                        }}>Reset password</button>
                        <button className={btnDanger} onClick={() => {
                          if (window.confirm(`Delete ${u.email}?`)) act(() => api.deleteUser(u.id));
                        }}>Delete</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form onSubmit={add} className="mt-6 rounded-xl bg-slate-50 p-4">
        <h4 className="mb-3 text-sm font-semibold text-[#062d4d]">Add a team member</h4>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-[13px] font-medium text-slate-600"><span className="mb-1.5 block">Name</span>
            <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="block text-[13px] font-medium text-slate-600"><span className="mb-1.5 block">Email *</span>
            <input className={inputCls} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className="block text-[13px] font-medium text-slate-600"><span className="mb-1.5 block">Password * (min 8)</span>
            <input className={inputCls} type="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label className="block text-[13px] font-medium text-slate-600"><span className="mb-1.5 block">Role</span>
            <select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {Object.entries(ROLE_HELP).map(([r, h]) => <option key={r} value={r}>{r} - {h}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className={btnPrimary}>Add user</button>
          <p className="text-xs text-slate-500">Share the password with them privately; they can change it under Account.</p>
        </div>
      </form>
    </section>
  );
}

function Reminders() {
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.reminderStatus().then(setS).catch((e) => setMsg({ ok: false, text: e.message }));
  const tick = useRefreshTick();
  useEffect(() => { load(); }, [tick]);

  async function go(fn, label) {
    setBusy(true); setMsg(null);
    try {
      const r = await fn();
      const parts = Object.entries(r.results || {}).map(([ch, v]) => `${ch}: ${v.ok ? 'sent' : 'failed - ' + v.error}`);
      setMsg({ ok: r.sent !== false && !parts.some((p) => p.includes('failed')), text: [label, r.message, ...parts].filter(Boolean).join(' | ') });
      await load();
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  }

  if (!s) {
    return (
      <section className={cardCls}>
        <SectionTitle icon="bell" title="Expiry reminders" />
        <p className="text-sm text-slate-500">Loading...</p>
      </section>
    );
  }

  const chan = (c, name, icon) => (
    <li className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
      <Icon name={icon} size={16} className="text-slate-500" />
      <b className="text-slate-700">{name}</b>
      {c.configured ? (
        <>
          <Badge tone="green">Set up</Badge>
          {c.recipients.length
            ? <span className="text-slate-600">to {c.recipients.join(', ')}</span>
            : <Badge tone="amber">no recipients</Badge>}
        </>
      ) : (
        <Badge tone="amber">Not set up (add the settings in server/.env)</Badge>
      )}
    </li>
  );

  return (
    <section className={cardCls}>
      <SectionTitle icon="bell" title="Expiry reminders" />
      <ul className="flex flex-col gap-2">
        {chan(s.email, 'Email', 'mail')}
        {chan(s.whatsapp, 'WhatsApp', 'chat')}
        <li className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
          <Icon name="repeat" size={16} className="text-slate-500" />
          <span>
            Runs daily ({s.schedule}, {s.timeZone}). Reminder at {s.days.join(', ')} days left, and once after expiry.
          </span>
          {!s.enabled && <Badge tone="red">disabled</Badge>}
        </li>
      </ul>

      <div className="my-4 flex flex-wrap gap-2.5">
        <button className={btnPrimary} disabled={busy} onClick={() => go(api.runReminders, 'Run now:')}>Send due reminders now</button>
        <button className={btnGhost} disabled={busy} onClick={() => go(api.testReminders, 'Test:')}>Send test message</button>
      </div>
      {msg && <Alert ok={msg.ok}>{msg.text}</Alert>}

      <h4 className="mb-2 mt-5 text-sm font-semibold text-[#062d4d]">
        Waiting to be sent <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">{s.pending.length}</span>
      </h4>
      {s.pending.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-sm text-slate-400">Nothing due right now.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {s.pending.map((p, i) => (
            <li key={i} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700">{p.text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Admin() {
  return (
    <div className="flex flex-col gap-5 text-slate-800">
      <header className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-5 py-5 text-white shadow-lg shadow-[#062d4d]/20 sm:px-7 sm:py-6">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative">
          <span className="text-xs uppercase tracking-[0.12em] opacity-70">Settings</span>
          <h2 className="mb-1.5 mt-1 text-2xl font-bold">Admin</h2>
          <p className="text-sm opacity-85">Manage your team, expiry reminders and backups.</p>
        </div>
      </header>
      <Users />
      <Reminders />
      <BackupPanel />
    </div>
  );
}