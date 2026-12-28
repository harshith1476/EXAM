import { useEffect, useState } from 'react';
import { apiFetch } from '../api';

interface MonitorRow {
  regNo: string;
  name: string;
  section: string;
  status: 'not_started' | 'in_progress' | 'submitted';
  currentIndex: number | null;
  violationCount: number;
  score: number | null;
  submitType: string | null;
}

interface MonitorSummary {
  total: number;
  notStarted: number;
  inProgress: number;
  submitted: number;
  totalViolations: number;
}

export function LiveMonitorTab() {
  const [section, setSection] = useState('');
  const [summary, setSummary] = useState<MonitorSummary | null>(null);
  const [rows, setRows] = useState<MonitorRow[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const q = section ? `?section=${encodeURIComponent(section)}` : '';
    const res = await apiFetch<{ summary: MonitorSummary; rows: MonitorRow[] }>(`/api/admin/monitor${q}`);
    setSummary(res.summary);
    setRows(res.rows);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
    const id = setInterval(() => {
      load().catch(() => {});
    }, 5000);
    return () => clearInterval(id);
  }, [section]);

  async function handleResetPassword(regNo: string) {
    const newPassword = window.prompt(`Enter new password (min 6 chars) for ${regNo}:`);
    if (!newPassword) return;
    const reason = window.prompt('Enter reason for password reset (saved to audit log):');
    if (!reason) return;
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/admin/monitor/reset-password', {
        method: 'POST',
        body: JSON.stringify({ regNo, newPassword, reason }),
      });
      setMessage(`Password reset for ${regNo}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  }

  async function handleResetAttempt(regNo: string) {
    const reason = window.prompt(`Enter reason to reset attempt for ${regNo} (saved to audit log):`);
    if (!reason) return;
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/admin/monitor/reset-attempt', {
        method: 'POST',
        body: JSON.stringify({ regNo, reason }),
      });
      setMessage(`Attempt reset for ${regNo}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Live Monitor</h2>
          <p className="text-sm text-slate-500">Auto-refreshes every 5 seconds.</p>
        </div>
        <input
          type="text"
          value={section}
          onChange={(e) => setSection(e.target.value.toUpperCase())}
          placeholder="Filter section (e.g. CSE-A)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-48"
        />
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Roster</div>
            <div className="text-2xl font-bold text-slate-900">{summary.total}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Not Started</div>
            <div className="text-2xl font-bold text-slate-600">{summary.notStarted}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">In Progress</div>
            <div className="text-2xl font-bold text-blue-600">{summary.inProgress}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Submitted</div>
            <div className="text-2xl font-bold text-emerald-600">{summary.submitted}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Violations</div>
            <div className="text-2xl font-bold text-red-600">{summary.totalViolations}</div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Reg. No</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Violations</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.regNo}>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold">{r.regNo}</td>
                <td className="px-4 py-2.5">{r.name}</td>
                <td className="px-4 py-2.5">{r.section}</td>
                <td className="px-4 py-2.5">
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-2.5">{r.violationCount}</td>
                <td className="px-4 py-2.5">{r.score ?? '—'}</td>
                <td className="px-4 py-2.5 text-right space-x-3 text-xs">
                  <button
                    onClick={() => handleResetPassword(r.regNo)}
                    className="text-indigo-600 hover:underline"
                  >
                    Reset Password
                  </button>
                  <button
                    onClick={() => handleResetAttempt(r.regNo)}
                    className="text-red-600 hover:underline"
                  >
                    Reset Attempt
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
