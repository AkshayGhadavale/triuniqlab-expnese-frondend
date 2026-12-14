import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useRefreshTick } from '../refresh.jsx';
import Icon from '../components/Icon.jsx';

const size = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const when = (d) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const btnBase =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60';
const btnPrimary = `${btnBase} bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] text-white shadow-md shadow-[#7a5cff]/25 hover:-translate-y-px hover:shadow-lg`;
const btnGhost = `${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const th = 'whitespace-nowrap border-b border-slate-200 px-3.5 py-3';

export default function BackupPanel() {
  const tick = useRefreshTick();
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');

  const load = () => api.backupStatus().then(setS).catch((e) => setMsg({ ok: false, text: e.message }));
  useEffect(() => { load(); }, [tick]);

  async function act(key, fn, okText) {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: okText(r) }); await load(); }
    catch (e) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(''); }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-[#062d4d]">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-[#0b7f94]">
          <Icon name="database" size={18} />
        </span>
        Backup
      </h3>

      <div className="mb-3 flex flex-wrap gap-2.5">
        <button className={btnPrimary} disabled={!!busy} onClick={() => act('xlsx', () => api.download('/backup/excel', 'Tri_Unique_Labs_Backup.xlsx'), () => 'Excel file downloaded.')}>
          {busy === 'xlsx' ? 'Preparing...' : 'Download everything as Excel'}
        </button>
        <button className={btnGhost} disabled={!!busy} onClick={() => act('run', api.runBackup, (r) => `Backup saved: ${r.name} (${r.projects} projects)`)}>
          {busy === 'run' ? 'Saving...' : 'Back up database now'}
        </button>
      </div>

      {msg && (
        <div
          role="alert"
          className={`my-3 rounded-xl border px-4 py-3 text-sm ${
            msg.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {s && (
        <>
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${s.enabled ? 'bg-green-500' : 'bg-amber-500'}`} />
            <p>
              {s.enabled
                ? <>Automatic backup runs daily ({s.schedule}, {s.timeZone}) and keeps the last {s.keepDays} days on the server.</>
                : <>Automatic backup is turned off.</>}
              {' '}Also download the Excel file regularly and keep a copy somewhere other than this server.
            </p>
          </div>

          {s.files.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">No backup files yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                    <th className={th}>Backup file</th><th className={th}>Created</th><th className={th}>Size</th><th className={th}></th>
                  </tr>
                </thead>
                <tbody>
                  {s.files.slice(0, 10).map((f) => (
                    <tr key={f.name} className="cursor-default border-b border-slate-100 transition-colors last:border-0 hover:bg-sky-50/60">
                      <td className="px-3.5 py-3 font-medium text-slate-700">
                        <span className="inline-flex items-center gap-2">
                          <Icon name="file" size={16} className="text-slate-400" />
                          {f.name}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{when(f.modified)}</td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">{size(f.size)}</span>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <button className={btnGhost} disabled={!!busy} onClick={() => act('f' + f.name, () => api.download(`/backup/file/${f.name}`, f.name), () => 'Downloaded.')}>
                          {busy === 'f' + f.name ? 'Downloading...' : 'Download'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.files.length > 10 && <p className="mt-2 text-xs text-slate-500">Showing the newest 10 of {s.files.length}.</p>}
        </>
      )}
    </section>
  );
}