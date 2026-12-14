import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useRefreshTick } from '../refresh.jsx';

const LABEL = {
  create: 'Added', update: 'Edited', delete: 'Deleted', import: 'Imported', login: 'Logged in', export: 'Exported', backup: 'Backup',
};
const COLOR = {
  create: 'bg-green-100 text-green-700',
  update: 'bg-blue-100 text-blue-700',
  delete: 'bg-red-100 text-red-700',
  import: 'bg-green-100 text-green-700',
  login: 'bg-slate-100 text-slate-600',
  export: 'bg-amber-100 text-amber-700',
  backup: 'bg-slate-100 text-slate-600',
};
const DOT = {
  create: 'bg-green-500', update: 'bg-blue-500', delete: 'bg-red-500', import: 'bg-green-500',
  login: 'bg-slate-400', export: 'bg-amber-500', backup: 'bg-slate-400',
};

const when = (d) =>
  new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function Change({ c }) {
  const e = (v) => v || '(empty)';
  if (c.from && c.to)
    return (
      <li>
        <b className="text-slate-700">{c.field}:</b> <s className="text-red-500/80">{c.from}</s>{' '}
        <span className="text-slate-400">→</span> <span className="text-green-700">{c.to}</span>
      </li>
    );
  if (c.to) return <li><b className="text-slate-700">{c.field}:</b> <span className="text-green-700">{c.to}</span></li>;
  if (c.from) return <li><b className="text-slate-700">{c.field}:</b> <s className="text-red-500/80">{c.from}</s></li>;
  return <li><b className="text-slate-700">{c.field}:</b> {e('')} → {e('')}</li>;
}

// entityId given  -> history of one project (compact).  Otherwise the full log with a filter.
export default function ActivityList({ entityId, pageSize = 30 }) {
  const tick = useRefreshTick();
  const [items, setItems] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [entity, setEntity] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchPage = useCallback(
    async (before) => {
      const qs = new URLSearchParams({ limit: String(pageSize) });
      if (entityId) qs.set('entityId', entityId);
      else if (entity) qs.set('entity', entity);
      if (before) qs.set('before', before);
      return api.activity(qs.toString());
    },
    [entityId, entity, pageSize]
  );

  useEffect(() => {
    let live = true;
    fetchPage()
      .then((r) => { if (live) { setItems(r.items); setHasMore(r.hasMore); setError(''); } })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [fetchPage, tick]);

  async function more() {
    setLoading(true);
    try {
      const r = await fetchPage(items[items.length - 1]._id);
      setItems((x) => [...x, ...r.items]);
      setHasMore(r.hasMore);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div>
      {!entityId && (
        <div className="mb-4 flex flex-wrap gap-2.5">
          <select
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#08a7bb] focus:ring-4 focus:ring-[#08a7bb]/15"
            value={entity}
            onChange={(e) => { setItems(null); setEntity(e.target.value); }}
          >
            <option value="">Everything</option>
            <option value="project">Projects</option>
            <option value="user">Users and logins</option>
            <option value="system">Imports, exports, backups</option>
            <option value="profit-distribution">Profit Distribution</option>
          </select>
        </div>
      )}

      {error && <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {!items && !error && <p className="text-sm text-slate-500">Loading...</p>}
      {items && items.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">Nothing recorded yet.</p>
      )}

      {items && items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">When</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Who</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">What</th>
                <th className="border-b border-slate-200 px-3.5 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a._id} className="cursor-default border-b border-slate-100 align-top transition-colors last:border-0 hover:bg-sky-50/60">
                  <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                    <span className="inline-flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${DOT[a.action] || 'bg-slate-400'}`} />
                      {when(a.createdAt)}
                    </span>
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#08a7bb] to-[#7a5cff] text-xs font-bold text-white">
                        {(a.userName || a.userEmail || '?').trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{a.userName || a.userEmail}</div>
                        {a.userName && <div className="truncate text-xs text-slate-500">{a.userEmail}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3.5 py-3">
                    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR[a.action] || 'bg-slate-100 text-slate-600'}`}>
                      {LABEL[a.action] || a.action}
                    </span>{' '}
                    {!entityId && <b className="ml-1 text-slate-800">{a.entityName}</b>}
                  </td>
                  <td className="min-w-[220px] px-3.5 py-3 text-slate-700">
                    <div>{a.summary}</div>
                    {a.changes?.length > 0 && (
                      <ul className="mt-2 space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        {a.changes.map((c, i) => <Change key={i} c={c} />)}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasMore && (
        <div className="mt-4 text-center">
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={loading}
            onClick={more}
          >
            {loading ? 'Loading...' : 'Load older'}
          </button>
        </div>
      )}
    </div>
  );
}