export const inr = (n) =>
  '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

export function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// yyyy-mm-dd for <input type="date">
export const toInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export function daysLeft(d) {
  if (!d) return null;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(d);
  end.setHours(0, 0, 0, 0);
  return Math.round((end - start) / 86400000);
}

export function totals(p) {
  const received = (p.payments || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const expenses = (p.expenses || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const value = Number(p.value) || 0;
  return { value, received, expenses, balance: value - received, profit: received - expenses };
}

export const STATUSES = ['Not Started', 'In Progress', 'Completed', 'On Hold'];
export const MODES = ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'];
export const CATEGORIES = [
  'Domain', 'Hosting', 'Theme / Plugin', 'Design', 'Freelancer', 'Software / Tools', 'Marketing', 'Other',
];

export const ALLOCATION_TYPES = ['percentage', 'fixed'];

export function distributionTotals(project) {
  const t = totals(project);
  return {
    value: t.value,
    received: t.received,
    expenses: t.expenses,
    profit: t.profit,
    balance: t.balance,
  };
}
