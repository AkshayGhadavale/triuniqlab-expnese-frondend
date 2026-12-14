import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { inr } from '../utils.js';
import Icon from '../components/Icon.jsx';

const btnBase =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60';
const btnPrimary = `${btnBase} bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] text-white shadow-md shadow-[#7a5cff]/25 hover:-translate-y-px hover:shadow-lg disabled:hover:translate-y-0`;
const th = 'whitespace-nowrap border-b border-slate-200 px-3.5 py-3';
const td = 'whitespace-nowrap px-3.5 py-3';

export default function ImportExcel() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  function choose(f) {
    setFile(f || null);
    setPreview(null);
    setDone(null);
    setError('');
  }
  const pick = (e) => choose(e.target.files[0]);
  function drop(e) {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) choose(f);
  }

  async function check() {
    setBusy(true); setError(''); setDone(null);
    try { setPreview(await api.importExcel(file, true)); }
    catch (e) { setError(e.message); setPreview(null); }
    finally { setBusy(false); }
  }

  async function doImport() {
    setBusy(true); setError('');
    try { setDone(await api.importExcel(file, false)); setPreview(null); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const newCount = preview ? preview.items.filter((i) => i.result === 'new').length : 0;
  const rows = (done || preview)?.items || [];

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      <header className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-5 py-5 text-white shadow-lg shadow-[#062d4d]/20 sm:px-7 sm:py-6">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative">
          <span className="text-xs uppercase tracking-[0.12em] opacity-70">Tools</span>
          <h2 className="mb-1.5 mt-1 text-2xl font-bold">Import from Excel</h2>
          <p className="max-w-3xl text-sm leading-relaxed opacity-85">
            Upload the Tri Unique Labs Excel workbook (.xlsx). Every project tab with a Project Name is read,
            including its client details, domain / hosting details, payments and expenses. Projects whose
            name already exists are skipped, so importing the same file twice is safe.
          </p>
        </div>
      </header>

      {/* Upload */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={drop}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition ${
            drag ? 'border-[#08a7bb] bg-cyan-50' : 'border-slate-300 bg-slate-50 hover:border-[#08a7bb] hover:bg-cyan-50/50'
          }`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0b7f94] shadow-sm">
            <Icon name={file ? 'sheet' : 'upload'} size={24} />
          </span>
          {file ? (
            <>
              <b className="max-w-full truncate text-sm text-slate-800">{file.name}</b>
              <span className="text-xs text-slate-500">{Math.max(1, Math.round(file.size / 1024))} KB · click to choose a different file</span>
            </>
          ) : (
            <>
              <b className="text-sm text-slate-700">Drop your .xlsx file here, or click to browse</b>
              <span className="text-xs text-slate-500">Only Excel workbooks (.xlsx) are supported</span>
            </>
          )}
          <input ref={inputRef} className="hidden" type="file" accept=".xlsx" onChange={pick} />
        </div>

        <div className="mt-4 flex justify-end">
          <button className={btnPrimary} disabled={!file || busy} onClick={check}>
            {busy && !preview && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
                <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
            {busy && !preview ? 'Checking...' : 'Check file'}
          </button>
        </div>

        {error && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      </div>

      {/* Success */}
      {done && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <Icon name="checkCircle" size={18} className="text-green-600" />
          <span>
            Imported <b>{done.created}</b> new project(s). {done.skippedDuplicates} already existed and were skipped.
          </span>
          <button className="font-semibold text-[#0b7f94] underline underline-offset-2 hover:text-[#08a7bb]" onClick={() => navigate('/')}>
            Go to Dashboard
          </button>
        </div>
      )}

      {/* Preview / result table */}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th className={th}>Tab</th><th className={th}>Project</th><th className={th}>Client</th>
                <th className={`${th} text-right`}>Value</th><th className={`${th} text-right`}>Received</th>
                <th className={`${th} text-right`}>Expenses</th><th className={th}>Payments</th>
                <th className={th}>Expense rows</th><th className={th}>Result</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i, n) => (
                <tr key={n} className="cursor-default border-b border-slate-100 transition-colors last:border-0 hover:bg-sky-50/60">
                  <td className={`${td} text-slate-500`}>{i.sheet}</td>
                  <td className={td}><b>{i.name}</b></td>
                  <td className={td}>{i.clientName || '-'}</td>
                  <td className={`${td} text-right tabular-nums`}>{inr(i.value)}</td>
                  <td className={`${td} text-right tabular-nums`}>{inr(i.received)}</td>
                  <td className={`${td} text-right tabular-nums`}>{inr(i.expenses)}</td>
                  <td className={td}>{i.payments}</td>
                  <td className={td}>{i.expenseRows}</td>
                  <td className={td}>
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${i.result === 'duplicate' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                      {i.result === 'duplicate' ? 'Already exists' : i.result === 'imported' ? 'Imported' : 'New'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Import action */}
      {preview && (
        preview.items.length === 0 ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            No projects found. Fill the Project Name (cell C4) in at least one project tab.
          </div>
        ) : (
          <div className="flex justify-end">
            <button className={btnPrimary} disabled={busy || newCount === 0} onClick={doImport}>
              {busy ? 'Importing...' : newCount === 0 ? 'Nothing new to import' : `Import ${newCount} new project(s)`}
            </button>
          </div>
        )
      )}
    </div>
  );
}