import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setToken, setUser } from '../api.js';

function Logo() {
  return (
    <a
      className="group inline-flex items-center gap-2.5 rounded-2xl border border-white/25 bg-white/10 py-2 pl-2.5 pr-3.5 text-white no-underline backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
      href="https://triuniqlabs.com/"
      target="_blank"
      rel="noopener"
      aria-label="Made by TriUniq Labs (opens triuniqlabs.com)"
    >
      <svg className="rounded-[10px] bg-white p-[3px]" viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
        <defs>
          <linearGradient id="tqg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#08a7bb" />
            <stop offset="1" stopColor="#7a5cff" />
          </linearGradient>
        </defs>
        <g className="origin-[20px_24px] animate-[spin_14s_linear_infinite] group-hover:[animation-duration:4s] motion-reduce:animate-none">
          <path d="M20 5 L35 32 H5 Z" fill="none" stroke="url(#tqg)" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="20" cy="5" r="3.6" fill="#08a7bb" />
          <circle cx="35" cy="32" r="3.6" fill="#7a5cff" />
          <circle className="animate-pulse motion-reduce:animate-none" cx="5" cy="32" r="3.6" fill="#ffc51c" />
        </g>
        <circle cx="20" cy="24" r="2.2" fill="#062d4d" />
      </svg>
      <span className="flex flex-col leading-none">
        <strong className="text-[17px]">
          Tri<em className="not-italic text-[#ffc51c]">Uniq</em>
        </strong>
        <small className="mt-[3px] text-[9px] tracking-[0.35em] opacity-75">LABS</small>
      </span>
    </a>
  );
}

const field =
  'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#08a7bb] focus:ring-4 focus:ring-[#08a7bb]/15';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token, ...user } = await api.login(email, password);
      setToken(token);
      setUser(user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-4 py-10">
      {/* decorative glows */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#7a5cff]/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-[#08a7bb]/40 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        <form
          onSubmit={submit}
          className="rounded-3xl border border-white/40 bg-white p-7 shadow-2xl shadow-black/30 sm:p-9"
        >
          <h1 className="text-2xl font-bold tracking-wide text-[#062d4d]">Welcome back</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">TRI UNIQUE LABS · Project, payment and domain manager</p>

          <label className="mb-4 block text-[13px] font-medium text-slate-600">
            Email
            <div className="relative mt-1.5">
              <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" />
              </svg>
              <input
                className={field}
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="email"
              />
            </div>
          </label>

          <label className="mb-4 block text-[13px] font-medium text-slate-600">
            Password
            <div className="relative mt-1.5">
              <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" />
              </svg>
              <input
                className={`${field} pr-16`}
                type={showPw ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#08a7bb] hover:text-[#0b7f94]"
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#7a5cff]/30 transition hover:-translate-y-px hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-[#7a5cff]/25 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
          >
            {busy && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
                <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
            {busy ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-white/60">
          © {new Date().getFullYear()} TriUniq Labs · All rights reserved
        </p>
      </div>
    </div>
  );
}