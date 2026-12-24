import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, hasRole } from '../api.js';
import { useRefreshTick } from '../refresh.jsx';
import { inr, fmtDate } from '../utils.js';
import Icon from '../components/Icon.jsx';

const inputCls =
  'block h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#08a7bb] focus:bg-white focus:ring-4 focus:ring-[#08a7bb]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

const cardCls = 'rounded-2xl border border-slate-300 bg-white p-5 shadow-md shadow-slate-900/5 sm:p-6';

const btnBase =
  'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60';
const btnPrimary = `${btnBase} bg-gradient-to-r from-[#08a7bb] to-[#7a5cff] text-white shadow-md shadow-[#7a5cff]/25 hover:-translate-y-px hover:shadow-lg`;
const btnGhost = `${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const btnDanger = `${btnBase} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`;
const btnAdd = `${btnBase} border border-[#08a7bb]/40 bg-cyan-50 text-[#0b7f94] hover:bg-cyan-100`;

const grid = 'grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4';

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

function RemoveButton({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="col-span-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:hidden md:col-span-1 md:w-11"
    >
      <span className="text-lg leading-none">×</span>
      <span className="text-xs font-semibold md:hidden">Remove</span>
    </button>
  );
}

const ALLOC_COLS = 'md:grid-cols-[150px_minmax(0,1fr)_140px_140px_44px]';

function AllocHeader({ cols, bp, labels }) {
  return (
    <div className={`hidden gap-3 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${bp === 'md' ? 'md:grid' : 'lg:grid'} ${cols}`}>
      {labels.map((l, i) => <span key={i}>{l}</span>)}
    </div>
  );
}

function AllocCell({ label, bp, className = '', children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <span className={`mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${bp === 'md' ? 'md:hidden' : 'lg:hidden'}`}>
        {label}
      </span>
      {children}
    </div>
  );
}

const allocRowCls = 'grid grid-cols-2 items-end gap-3 rounded-xl border border-slate-300 bg-slate-100 p-3 [&_input]:bg-white [&_select]:bg-white';

export default function ProfitDistribution() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get('project') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [editingDist, setEditingDist] = useState(null);
  const [paidDrafts, setPaidDrafts] = useState({});
  const formRef = useRef(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [expandedDistributions, setExpandedDistributions] = useState(new Set());
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const isAdmin = hasRole('admin');
  const canEdit = isAdmin;
  const readOnly = !hasRole('member');

  const tick = useRefreshTick();

  // Sync URL param with state
  useEffect(() => {
    const projectParam = searchParams.get('project');
    if (projectParam && projectParam !== selectedProjectId) {
      setSelectedProjectId(projectParam);
    }
  }, [searchParams, selectedProjectId]);

  // Load all projects
  useEffect(() => {
    api.listProjects().then((d) => {
      setProjects(d);
      setError('');
    }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [tick]);

  // Load distribution data when project changes
  useEffect(() => {
    if (!selectedProjectId) {
      setData(null);
      setAllocations([]);
      return;
    }
    setLoading(true);
    api.listProfitDistributions(selectedProjectId).then((d) => {
      setData(d);
      setError('');
    }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [selectedProjectId, tick]);

  // Compute available profit
  const availableProfit = data?.profitInfo?.availableProfit || 0;
  const overAllocated = data?.profitInfo?.overAllocated || 0;
  const effectiveAvailable = editingDist ? availableProfit + (editingDist.totalAllocated || 0) : availableProfit;
  const projectProfit = data?.profitInfo?.profit || 0;
  const alreadyAllocated = data?.profitInfo?.alreadyAllocated || 0;

  // Calculate from allocations (not stored totals which can be stale)
  const totalDistributed = data?.distributions?.reduce((sum, d) =>
    sum + (d.allocations?.reduce((s, a) => s + (a.allocatedAmount || 0), 0) || 0), 0) || 0;
  const totalPaid = data?.distributions?.reduce((sum, d) =>
    sum + (d.allocations?.reduce((s, a) => s + (a.paidAmount || 0), 0) || 0), 0) || 0;
  const totalPending = data?.distributions?.reduce((sum, d) =>
    sum + (d.allocations?.reduce((s, a) => s + (a.pendingAmount || 0), 0) || 0), 0) || 0;

  // Unique members who have actually received at least one payout across all distributions
  const allAllocatedMembers = new Set();
  data?.distributions?.forEach(d => {
    d.allocations?.forEach(a => {
      if ((a.paidAmount || 0) > 0) allAllocatedMembers.add(a.userId);
    });
  });
  const totalMembersPaid = allAllocatedMembers.size;

  // Per-member totals across ALL distributions
  const memberSummary = [];
  const memberMap = new Map();
  data?.distributions?.forEach(d => {
    d.allocations?.forEach(a => {
      const key = a.userId;
      if (!memberMap.has(key)) {
        memberMap.set(key, {
          userId: a.userId,
          userName: a.userName || a.userEmail || 'Unknown',
          totalAllocated: 0,
          totalPaid: 0,
          totalPending: 0,
        });
      }
      const m = memberMap.get(key);
      m.totalAllocated += a.allocatedAmount || 0;
      m.totalPaid += a.paidAmount || 0;
      m.totalPending += a.pendingAmount || 0;
    });
  });
  memberMap.forEach(v => memberSummary.push(v));
  memberSummary.sort((a, b) => b.totalAllocated - a.totalAllocated);

  // Current allocation total
  const currentAllocTotal = allocations.reduce((sum, a) => sum + (Number(a.allocatedAmount) || 0), 0);
  const remainingAvailable = effectiveAvailable - currentAllocTotal;

  const selectedProject = projects.find(p => p._id === selectedProjectId);

  async function handleAddMember() {
    if (!newMemberEmail.trim()) return;
    try {
      setError('');
      // Find user by email
      const users = await api.listUsers();
      const user = users.find(u => u.email.toLowerCase() === newMemberEmail.trim().toLowerCase());
      if (!user) throw new Error('User not found with that email');
      await api.addProjectMember(selectedProjectId, user.id);
      setNewMemberEmail('');
      // Refresh
      const d = await api.listProfitDistributions(selectedProjectId);
      setData(d);
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleRemoveMember(userId) {
    if (!window.confirm('Remove this member from the project?')) return;
    try {
      setError('');
      await api.removeProjectMember(selectedProjectId, userId);
      const d = await api.listProfitDistributions(selectedProjectId);
      setData(d);
    } catch (e) {
      setError(e.message);
    }
  }

  function addAllocation() {
    const members = data?.members || [];
    if (members.length === 0) {
      setError('Add members to the project first');
      return;
    }
    setAllocations(prev => [...prev, {
      _id: `temp-${Date.now()}`,
      userId: members[0].userId,
      userName: members[0].name,
      userEmail: members[0].email,
      type: 'fixed',
      value: 0,
      allocatedAmount: 0,
      paidAmount: 0,
      pendingAmount: 0,
      status: 'pending',
      notes: '',
    }]);
  }

  function updateAllocation(index, key, value) {
    setAllocations(prev => prev.map((a, i) => {
      if (i !== index) return a;
      if (key === 'value' || key === 'type') {
        const type = key === 'type' ? value : a.type;
        const val = key === 'value' ? Number(value) : Number(a.value);
        const allocatedAmount = type === 'percentage' ? Math.round((effectiveAvailable * (val || 0)) / 100) : (val || 0);
        return { ...a, [key]: value, allocatedAmount, pendingAmount: Math.max(0, allocatedAmount - (a.paidAmount || 0)) };
      }
      return { ...a, [key]: value };
    }));
  }

  function removeAllocation(index) {
    setAllocations(prev => prev.filter((_, i) => i !== index));
  }

  function getMemberName(userId) {
    const member = (data?.members || []).find(m => m.userId === userId);
    return member?.name || member?.email || 'Unknown';
  }

  async function handleSave() {
    if (allocations.length === 0) {
      setError('Add at least one allocation');
      return;
    }
    // Validate all allocations have userId and value
    for (const a of allocations) {
      if (!a.userId) { setError('Select a member for each allocation'); return; }
      if (!a.value || Number(a.value) <= 0) { setError('Enter a valid value for each allocation'); return; }
    }
    if (currentAllocTotal > effectiveAvailable) {
      setError(`Total allocated (${inr(currentAllocTotal)}) exceeds available profit (${inr(effectiveAvailable)})`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const mapped = allocations.map(a => ({
        _id: a._id && !String(a._id).startsWith('temp-') ? a._id : undefined,
        userId: a.userId,
        type: a.type,
        value: Number(a.value),
        paidAmount: a.paidAmount || 0,
        notes: a.notes || '',
      }));
      if (editingDist) {
        await api.updateProfitDistribution(editingDist._id, {
          allocations: mapped,
          replaceAllocations: true,
        });
      } else {
        await api.createProfitDistribution({
          projectId: selectedProjectId,
          allocations: mapped,
        });
      }
      // Refresh
      const d = await api.listProfitDistributions(selectedProjectId);
      setData(d);
      setAllocations([]);
      setEditingDist(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  // Quick equal split - auto-create allocations for selected members
  function handleEqualSplit() {
    if (selectedMemberIds.length === 0) return;
    const perMember = Math.floor(availableProfit / selectedMemberIds.length);
    if (perMember <= 0) {
      setError('Not enough profit to divide among selected members');
      return;
    }
    const memberList = members.filter(m => selectedMemberIds.includes(m.userId));
    const newAllocations = memberList.map((m, i) => ({
      _id: `temp-${Date.now()}-${i}`,
      userId: m.userId,
      userName: m.name,
      userEmail: m.email,
      type: 'fixed',
      value: perMember,
      allocatedAmount: perMember,
      paidAmount: 0,
      pendingAmount: perMember,
      status: 'pending',
      notes: '',
    }));
    // Handle remainder - add to first member
    const remainder = availableProfit - (perMember * selectedMemberIds.length);
    if (remainder > 0 && newAllocations.length > 0) {
      newAllocations[0].value += remainder;
      newAllocations[0].allocatedAmount += remainder;
      newAllocations[0].pendingAmount += remainder;
    }
    setAllocations(newAllocations);
    setSelectedMemberIds([]); // Clear selection after split
  }

  function toggleDistributionDetail(distId) {
    setExpandedDistributions(prev => {
      const next = new Set(prev);
      if (next.has(distId)) next.delete(distId);
      else next.add(distId);
      return next;
    });
  }

  async function handlePaymentUpdate(distId, allocId, paidAmount) {
    try {
      setError('');
      const dist = data?.distributions?.find(d => d._id === distId);
      if (!dist) return;
      const alloc = dist.allocations.find(a => a._id === allocId);
      if (!alloc) return;
      const newPaid = Math.max(0, Number(paidAmount) || 0);
      if (newPaid > alloc.allocatedAmount) {
        setError('Paid amount cannot exceed allocated amount');
        return;
      }
      await api.updateProfitDistribution(distId, {
        allocations: [{ _id: allocId, paidAmount: newPaid }],
      });
      const d = await api.listProfitDistributions(selectedProjectId);
      setData(d);
    } catch (e) {
      setError(e.message);
    }
  }

  function handleEditDistribution(dist) {
    setEditingDist({ _id: dist._id, totalAllocated: dist.totalAllocated || 0 });
    setAllocations(dist.allocations.map(a => ({
      _id: a._id,
      userId: a.userId,
      userName: a.userName,
      userEmail: a.userEmail,
      type: a.type || 'fixed',
      value: a.value,
      allocatedAmount: a.allocatedAmount,
      paidAmount: a.paidAmount,
      pendingAmount: a.pendingAmount,
      status: a.status,
      notes: a.notes || '',
    })));
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }

  function commitPaidDraft(distId, alloc) {
    const key = `${distId}:${alloc._id}`;
    if (!(key in paidDrafts)) return;
    const val = paidDrafts[key];
    setPaidDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (Number(val) !== Number(alloc.paidAmount)) {
      handlePaymentUpdate(distId, alloc._id, val);
    }
  }

  async function handleDeleteDistribution(distId) {
    if (!window.confirm('Delete this distribution? This cannot be undone.')) return;
    try {
      setError('');
      await api.deleteProfitDistribution(distId);
      const d = await api.listProfitDistributions(selectedProjectId);
      setData(d);
    } catch (e) {
      setError(e.message);
    }
  }

  if (loading) return <p className="text-slate-500">Loading...</p>;

  const members = data?.members || [];
  const distributions = data?.distributions || [];

  return (
    <div className="flex flex-col gap-6 text-slate-800">
      {/* Page header */}
      <div className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#062d4d] via-[#0a4a73] to-[#0b7f94] px-5 py-5 text-white shadow-lg shadow-[#062d4d]/20 sm:px-7">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#7a5cff]/40 blur-3xl" />
        <div className="relative min-w-0">
          <span className="text-xs uppercase tracking-[0.12em] opacity-70">Profit Distribution</span>
          <h2 className="mt-0.5 truncate text-xl font-bold sm:text-2xl">Distribute Project Profits</h2>
        </div>
        <div className="relative flex flex-wrap items-center gap-2.5">
          <button type="button" className={`${btnBase} border border-white/30 bg-white/10 text-white hover:bg-white/20`} onClick={() => navigate('/')}>
            Back
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {overAllocated > 0 && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Warning: Existing distributions exceed current project profit by <b>{inr(overAllocated)}</b> (due to updated payments or expenses).
        </div>
      )}

      {/* Project Selector */}
      <section className={cardCls}>
        <SectionTitle icon="folder" title="Select Project" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Project *">
            <select
              className={inputCls}
              value={selectedProjectId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedProjectId(val);
                const newParams = new URLSearchParams(searchParams);
                if (val) newParams.set('project', val);
                else newParams.delete('project');
                setSearchParams(newParams, { replace: true });
              }}
              disabled={readOnly}
            >
              <option value="">Select a project</option>
              {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </Field>
          {selectedProjectId && (
            <>
              <Field label="Project Profit" badge={<span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none bg-green-100 text-green-700">{inr(projectProfit)}</span>}>
                <input className={inputCls} type="text" value={inr(projectProfit)} readOnly />
              </Field>
              <Field label="Already Distributed" badge={<span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none bg-amber-100 text-amber-700">{inr(alreadyAllocated)}</span>}>
                <input className={inputCls} type="text" value={inr(alreadyAllocated)} readOnly />
              </Field>
              <Field label="Available for Distribution" badge={<span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none bg-[#08a7bb] text-white">{inr(availableProfit)}</span>}>
                <input className={inputCls} type="text" value={inr(availableProfit)} readOnly />
              </Field>
            </>
          )}
        </div>
      </section>

      {selectedProjectId && (
        <>
          {/* Project Members */}
          <section className={cardCls}>
            <SectionTitle icon="users" title="Project Members">
              {canEdit && (
                <div className="flex items-center gap-2">
                  <input
                    className={`${inputCls} flex-1 max-w-xs`}
                    type="email"
                    placeholder="Member email"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddMember()}
                  />
                  <button type="button" className={btnAdd} onClick={handleAddMember} disabled={!newMemberEmail.trim()}>
                    + Add Member
                  </button>
                </div>
              )}
            </SectionTitle>
            {members.length > 0 ? (
              <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {members.map((m, i) => {
                  const isSelected = selectedMemberIds.includes(m.userId);
                  return (
                    <li key={i} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                      isSelected ? 'border-cyan-400 bg-cyan-50 ring-2 ring-cyan-200' : 'border-slate-200 bg-white'
                    }`}>
                      <div className="flex items-center gap-2 min-w-0">
                        {canEdit && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedMemberIds(prev => [...prev, m.userId]);
                              } else {
                                setSelectedMemberIds(prev => prev.filter(id => id !== m.userId));
                              }
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                            title="Select for equal split"
                          />
                        )}
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#08a7bb] to-[#7a5cff] text-sm font-bold text-white">
                          {(m.name || m.email || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <b className="block truncate text-sm">{m.name || '-'}</b>
                          <div className="truncate text-xs text-slate-500">{m.email}</div>
                        </div>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.userId)}
                          className="shrink-0 rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 p-1.5"
                          aria-label="Remove member"
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">
                No members added yet. {canEdit ? 'Add members by email above.' : 'Contact an admin to add members.'}
              </p>
            )}
          </section>

          {/* New / Edit Distribution Form */}
          {canEdit && (availableProfit > 0 || editingDist) && members.length > 0 && (
            <section ref={formRef} className={cardCls}>
              <SectionTitle icon="cash" title={editingDist ? 'Edit Distribution' : 'Create New Distribution'}>
                {editingDist && (
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => { setEditingDist(null); setAllocations([]); }}
                  >
                    Cancel edit
                  </button>
                )}
              </SectionTitle>

              {/* Quick Equal Split */}
              <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-cyan-50 to-blue-50 border border-cyan-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-700">Quick Equal Split</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Select members below, then click to auto-divide {inr(availableProfit)} equally
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`${btnBase} bg-gradient-to-r from-cyan-600 to-blue-600 text-white hover:from-cyan-700 hover:to-blue-700`}
                    onClick={handleEqualSplit}
                    disabled={selectedMemberIds.length === 0}
                  >
                    Divide Equally Among {selectedMemberIds.length} Member{selectedMemberIds.length !== 1 ? 's' : ''}
                  </button>
                </div>
              </div>

              <p className="mb-4 text-sm text-slate-600">
                Available profit: <b className="text-[#08a7bb]">{inr(effectiveAvailable)}</b>
                {currentAllocTotal > 0 && (
                  <> · This distribution: <b className="text-[#7a5cff]">{inr(currentAllocTotal)}</b> · Remaining: <b className="text-amber-600">{inr(remainingAvailable)}</b></>
                )}
              </p>

              {/* Member Selection + Allocation Rows */}
              {allocations.length > 0 && (
                <AllocHeader bp="md" cols={ALLOC_COLS} labels={['Member', 'Amount (₹)', 'Allocated (₹)', 'Notes', '']} />
              )}
              <div className="flex flex-col gap-3">
                {allocations.map((a, i) => (
                  <div key={a._id} className={`${allocRowCls} md:items-center ${ALLOC_COLS}`}>
                    <AllocCell bp="md" label="Member">
                      <select
                        className={inputCls}
                        value={a.userId}
                        onChange={(e) => updateAllocation(i, 'userId', e.target.value)}
                      >
                        {members.map(m => <option key={m.userId} value={m.userId}>{m.name || m.email}</option>)}
                      </select>
                    </AllocCell>
                    <AllocCell bp="md" label="Amount (₹)">
                      <input
                        className={inputCls}
                        type="number"
                        min={1}
                        max={a.type === 'percentage' ? 100 : effectiveAvailable}
                        step={1}
                        placeholder="e.g. 50000"
                        value={a.value}
                        onChange={(e) => updateAllocation(i, 'value', e.target.value)}
                      />
                    </AllocCell>
                    <AllocCell bp="md" label="Allocated (₹)">
                      <input className={inputCls} type="text" value={inr(a.allocatedAmount)} readOnly />
                    </AllocCell>
                    <AllocCell bp="md" label="Notes">
                      <input
                        className={inputCls}
                        placeholder="Notes"
                        value={a.notes}
                        onChange={(e) => updateAllocation(i, 'notes', e.target.value)}
                      />
                    </AllocCell>
                    <RemoveButton label="Remove allocation" onClick={() => removeAllocation(i)} />
                  </div>
                ))}
                {allocations.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">
                    <p className="font-medium text-slate-600 mb-1">No allocations yet</p>
                    <p className="text-xs">Use "Quick Equal Split" above or click "+ Add allocation" to start manually</p>
                  </div>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <button type="button" className={btnAdd} onClick={addAllocation}>
                  + Add allocation
                </button>
                <button className={btnPrimary} disabled={saving || allocations.length === 0 || currentAllocTotal > effectiveAvailable} onClick={handleSave}>
                  {saving ? 'Saving...' : editingDist ? 'Update Distribution' : 'Save Distribution'}
                </button>
              </div>
            </section>
          )}

          {/* Distribution History */}
          <section className={cardCls}>
            <SectionTitle icon="history" title="Distribution History" />
            {distributions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Date</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Total Allocated</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Paid</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Pending</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Members</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Notes</th>
                      {canEdit && <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Actions</th>}
                    </tr>
                  </thead>
                    <tbody>
                      {distributions.map(d => (
                        <React.Fragment key={d._id}>
                          <tr className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => toggleDistributionDetail(d._id)}>
                            <td className="whitespace-nowrap px-3.5 py-3">{fmtDate(d.createdAt)}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums font-medium">{inr(d.allocations?.reduce((s, a) => s + (a.allocatedAmount || 0), 0) || 0)}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">{inr(d.allocations?.reduce((s, a) => s + (a.paidAmount || 0), 0) || 0)}</td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-amber-600">{inr(d.allocations?.reduce((s, a) => s + (a.pendingAmount || 0), 0) || 0)}</td>
                          <td className="whitespace-nowrap px-3.5 py-3">
                            <span className="inline-flex items-center gap-1">
                              <span>{d.allocations.length} member{d.allocations.length !== 1 ? 's' : ''}</span>
                              <Icon name={expandedDistributions.has(d._id) ? 'up' : 'down'} size={14} className="text-slate-400" />
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-slate-500">{d.notes || '-'}</td>
                          {canEdit && (
                            <td className="whitespace-nowrap px-3.5 py-3">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleEditDistribution(d); }}
                                  className="text-blue-600 hover:underline text-sm"
                                  title="Edit distribution"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); handleDeleteDistribution(d._id); }}
                                  className="text-red-600 hover:underline text-sm"
                                  title="Delete distribution"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                        {expandedDistributions.has(d._id) && (
                          <tr className="bg-slate-50/50">
                            <td colSpan={canEdit ? 7 : 6} className="px-0 py-0">
                              <div className="p-4 border-t border-slate-200">
                                <div className="overflow-x-auto">
                                  <table className="w-full border-collapse text-sm">
                                    <thead>
                                      <tr className="bg-white text-left text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-2">Member</th>
                                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-2 text-right">Allocated</th>
                                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-2 text-right">Paid</th>
                                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-2 text-right">Pending</th>
                                        <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-2">Status</th>
                                        {canEdit && <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-2">Update Payment</th>}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {d.allocations.map(a => (
                                        <tr key={a._id} className="border-b border-slate-100">
                                          <td className="whitespace-nowrap px-3.5 py-2">{a.userName || a.userEmail}</td>
                                          <td className="whitespace-nowrap px-3.5 py-2 text-right tabular-nums">{inr(a.allocatedAmount)}</td>
                                          <td className="whitespace-nowrap px-3.5 py-2 text-right tabular-nums text-green-700">{inr(a.paidAmount)}</td>
                                          <td className="whitespace-nowrap px-3.5 py-2 text-right tabular-nums text-amber-600">{inr(a.pendingAmount)}</td>
                                          <td className="whitespace-nowrap px-3.5 py-2">
                                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                              a.status === 'paid' ? 'bg-green-100 text-green-700' :
                                              a.status === 'partial' ? 'bg-amber-100 text-amber-700' :
                                              'bg-slate-100 text-slate-600'
                                            }`}>
                                              <span className={`h-1.5 w-1.5 rounded-full ${a.status === 'paid' ? 'bg-green-500' : a.status === 'partial' ? 'bg-amber-500' : 'bg-slate-400'}`} />
                                              {a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                                            </span>
                                          </td>
                                          {canEdit && (
                                            <td className="whitespace-nowrap px-3.5 py-2">
                                              <input
                                                type="number"
                                                min={0}
                                                max={a.allocatedAmount}
                                                step={1}
                                                value={paidDrafts[`${d._id}:${a._id}`] ?? a.paidAmount}
                                                onChange={(e) => setPaidDrafts(prev => ({ ...prev, [`${d._id}:${a._id}`]: e.target.value }))}
                                                onBlur={() => commitPaidDraft(d._id, a)}
                                                onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                                                className={`${inputCls} w-28 text-right`}
                                                placeholder="Paid amt"
                                              />
                                            </td>
                                          )}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">
                No distributions recorded yet.
              </p>
            )}

            {/* Allocation Details - All Distributions */}
            {distributions.length > 0 && (
              <div className="mt-6">
                <h4 className="mb-3 text-[13px] font-semibold text-slate-700">All Distribution Details</h4>
                {distributions.map((dist, distIndex) => (
                  <div key={dist._id} className="mb-6">
                    <div className="mb-2 flex items-center gap-2 text-sm">
                      <span className="font-semibold text-slate-700">{dist.projectName || 'Distribution'}</span>
                      <span className="text-slate-500">{fmtDate(dist.createdAt)}</span>
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600">
                        {dist.allocations.length} member{dist.allocations.length !== 1 ? 's' : ''}
                      </span>
                      <span className="ml-auto text-right tabular-nums text-[#08a7bb]">{inr(dist.totalAllocated)}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Member</th>
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Type</th>
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Value</th>
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Allocated</th>
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Paid</th>
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Pending</th>
                            <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dist.allocations.map(a => (
                            <tr key={a._id} className="border-b border-slate-100">
                              <td className="whitespace-nowrap px-3.5 py-3">{a.userName || a.userEmail}</td>
                              <td className="whitespace-nowrap px-3.5 py-3">
                                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.type === 'percentage' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                                  {a.type === 'percentage' ? 'Percentage' : 'Fixed'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-3">
                                {a.type === 'percentage' ? `${a.value}%` : inr(a.value)}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">{inr(a.allocatedAmount)}</td>
                              <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">
                                {isAdmin ? (
                                  <input
                                    type="number"
                                    min={0}
                                    max={a.allocatedAmount}
                                    step={1}
                                    value={paidDrafts[`${dist._id}:${a._id}`] ?? a.paidAmount}
                                    onChange={(e) => setPaidDrafts(prev => ({ ...prev, [`${dist._id}:${a._id}`]: e.target.value }))}
                                    onBlur={() => commitPaidDraft(dist._id, a)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                                    className={`${inputCls} w-28 text-right`}
                                  />
                                ) : (
                                  inr(a.paidAmount)
                                )}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-amber-600">{inr(a.pendingAmount)}</td>
                              <td className="whitespace-nowrap px-3.5 py-3">
                                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  a.status === 'paid' ? 'bg-green-100 text-green-700' :
                                  a.status === 'partial' ? 'bg-amber-100 text-amber-700' :
                                  'bg-slate-100 text-slate-600'
                                }`}>
                                  {a.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Summary Cards */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <div className={`${cardCls} relative overflow-hidden p-4`}>
              <span className="absolute inset-y-0 left-0 w-1 bg-[#08a7bb]" />
              <span className="text-xs uppercase tracking-wider text-slate-500">Project Profit</span>
              <b className="mt-0.5 block text-xl text-[#062d4d]">{inr(projectProfit)}</b>
            </div>
            <div className={`${cardCls} relative overflow-hidden p-4`}>
              <span className="absolute inset-y-0 left-0 w-1 bg-amber-500" />
              <span className="text-xs uppercase tracking-wider text-slate-500">Total Distributed</span>
              <b className="mt-0.5 block text-xl text-[#062d4d]">{inr(totalDistributed)}</b>
            </div>
            <div className={`${cardCls} relative overflow-hidden p-4`}>
              <span className="absolute inset-y-0 left-0 w-1 bg-green-600" />
              <span className="text-xs uppercase tracking-wider text-slate-500">Total Paid</span>
              <b className="mt-0.5 block text-xl text-[#062d4d]">{inr(totalPaid)}</b>
            </div>
            <div className={`${cardCls} relative overflow-hidden p-4`}>
              <span className="absolute inset-y-0 left-0 w-1 bg-amber-500" />
              <span className="text-xs uppercase tracking-wider text-slate-500">Total Pending</span>
              <b className="mt-0.5 block text-xl text-[#062d4d]">{inr(totalPending)}</b>
            </div>
            <div className={`${cardCls} relative overflow-hidden p-4`}>
              <span className="absolute inset-y-0 left-0 w-1 bg-[#7a5cff]" />
              <span className="text-xs uppercase tracking-wider text-slate-500">Members Paid</span>
              <b className="mt-0.5 block text-xl text-[#062d4d]">{totalMembersPaid}</b>
            </div>
          </section>

          {/* Per-Member Total Summary */}
          {memberSummary.length > 0 && (
            <section className={cardCls}>
              <SectionTitle icon="users" title="Member-wise Total Summary" />
              <p className="mb-3 text-sm text-slate-600">
                Total each member has been allocated / paid / pending across <b>all distributions</b>
              </p>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Member</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Total Allocated</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Total Paid</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3 text-right">Total Pending</th>
                      <th className="whitespace-nowrap border-b border-slate-200 px-3.5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {memberSummary.map(m => (
                      <tr key={m.userId} className="border-b border-slate-100">
                        <td className="whitespace-nowrap px-3.5 py-3 font-medium">{m.userName}</td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums">{inr(m.totalAllocated)}</td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-green-700">{inr(m.totalPaid)}</td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-amber-600">{inr(m.totalPending)}</td>
                        <td className="whitespace-nowrap px-3.5 py-3">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            m.totalPending === 0 ? 'bg-green-100 text-green-700' :
                            m.totalPaid > 0 ? 'bg-amber-100 text-amber-700' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${
                              m.totalPending === 0 ? 'bg-green-500' :
                              m.totalPaid > 0 ? 'bg-amber-500' : 'bg-slate-400'
                            }`} />
                            {m.totalPending === 0 ? 'Fully Paid' : m.totalPaid > 0 ? 'Partially Paid' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}