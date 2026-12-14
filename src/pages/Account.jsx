import React, { useState } from 'react';
import { api, getUser } from '../api.js';
import Icon from '../components/Icon.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#08a7bb] focus:ring-4 focus:ring-[#08a7bb]/15';

export default function Account() {
  const user = getUser();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    try {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      setMsg({ ok: true, text: 'Password changed.' });
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  }

  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 text-slate-800">
      {/* Profile */}
      <div className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] p-5 text-white shadow-lg shadow-[#062d4d]/20 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#08a7bb] to-[#7a5cff] text-2xl font-bold ring-4 ring-white/25">
            {initial}
          </span>
          <div className="min-w-0">
            <span className="text-xs uppercase tracking-[0.12em] opacity-70">My account</span>
            <h2 className="truncate text-xl font-bold">{user?.name || '-'}</h2>
            <p className="truncate text-sm opacity-85">{user?.email}</p>
            <span className="mt-1.5 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold capitalize">
              {user?.role}
            </span>
          </div>
        </div>
      </div>

      {/* Change password */}
      <form className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submit}>
        <h3 className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-[#062d4d]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-[#0b7f94]">
            <Icon name="key" size={18} />
          </span>
          Change password
        </h3>
        <div className="flex flex-col gap-4">
          <label className="block text-[13px] font-medium text-slate-600">
            <span className="mb-1.5 block">Current password</span>
            <input className={inputCls} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </label>
          <label className="block text-[13px] font-medium text-slate-600">
            <span className="mb-1.5 block">New password (min 8 characters)</span>
            <input className={inputCls} type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
          </label>
        </div>
        {msg && (
          <div
            role="alert"
            className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
              msg.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {msg.text}
          </div>
        )}
        <button className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#7a5cff]/30 transition hover:-translate-y-px hover:shadow-xl sm:w-auto">
          Update password
        </button>
      </form>
    </div>
  );
}