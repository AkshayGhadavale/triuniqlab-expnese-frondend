import React from 'react';
import ActivityList from '../components/ActivityList.jsx';

export default function Activity() {
  return (
    <div className="flex flex-col gap-5 text-slate-800">
      <header className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-5 py-5 text-white shadow-lg shadow-[#062d4d]/20 sm:px-7 sm:py-6">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative">
          <span className="text-xs uppercase tracking-[0.12em] opacity-70">Admin</span>
          <h2 className="mb-1.5 mt-1 text-2xl font-bold">Activity log</h2>
          <p className="max-w-2xl text-sm opacity-85">
            Who added, edited or deleted what, and when. Entries cannot be changed or deleted.
          </p>
        </div>
      </header>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <ActivityList />
      </div>
    </div>
  );
}