import { useEffect, useState } from 'react';
import { API_BASE, apiFetch } from '../api';

interface ReportRow {
  rank: number;
  examId: string;
  examTitle: string;
  setName: string;
  regNo: string;
  name: string;
  section: string;
  score: number;
  correct: number;
  wrong: number;
  violations: number;
  violationLimit: number;
  violationsDisplay: string;
  timeTakenSec: number;
  submitType: string;
  resultType: 'Success' | 'Malpractice';
}

interface ReportResponse {
  exams: Array<{ _id: string; title: string }>;
  availableSets: string[];
  availableSections: string[];
  rows: ReportRow[];
  absentees: Array<{ regNo: string; name: string; section: string }>;
  summary: {
    count: number;
    average: number;
    highest: number;
    lowest: number;
    absenteeCount: number;
  };
  perQuestion: Array<{
    questionId: string;
    questionText: string;
    total: number;
    correct: number;
    percentCorrect: number;
  }>;
}

export function ReportsTab() {
  const [examId, setExamId] = useState('');
  const [section, setSection] = useState('');
  const [setName, setSetName] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState<ReportResponse | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const params = new URLSearchParams();
    if (examId) params.set('examId', examId);
    if (section) params.set('section', section);
    if (setName) params.set('setName', setName);
    const qs = params.toString();
    const res = await apiFetch<ReportResponse>(`/api/admin/reports${qs ? `?${qs}` : ''}`);
    setData(res);
  }

  useEffect(() => {
    setPage(1);
    load().catch((e) => setError(e.message));
  }, [examId, section, setName]);

  async function handleClearData(scope: 'attempts' | 'abandoned' | 'violations' | 'all') {
    const labelMap = {
      attempts: 'all submitted/active attempts',
      abandoned: 'all abandoned attempts',
      violations: 'all violation logs',
      all: 'ALL attempts and violation logs (Admin account preserved)',
    };
    if (!window.confirm(`Are you sure you want to delete ${labelMap[scope]}?`)) {
      return;
    }
    setError('');
    setMessage('');
    try {
      const res = await apiFetch<{ deleted: Record<string, number> }>('/api/admin/reports/clear', {
        method: 'DELETE',
        body: JSON.stringify({ scope, examId: examId || undefined }),
      });
      const summary = Object.entries(res.deleted)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      setMessage(`Cleared (${summary}).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear data');
    }
  }

  function exportUrl(format: 'xlsx' | 'csv') {
    const params = new URLSearchParams({ format });
    if (examId) params.set('examId', examId);
    if (section) params.set('section', section);
    if (setName) params.set('setName', setName);
    return `${API_BASE}/api/admin/reports/export?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Section Reports</h2>
          <p className="text-sm text-slate-500">
            All conducted exams and sets. Filter by exam, section, or set and export to Excel or CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportUrl('xlsx')}
            className="px-4 py-2 bg-[#113285] text-white rounded-lg text-sm font-medium hover:bg-blue-900"
          >
            Export Excel
          </a>
          <a
            href={exportUrl('csv')}
            className="px-4 py-2 border border-slate-300 bg-white rounded-lg text-sm font-medium hover:bg-slate-50"
          >
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => handleClearData('attempts')}
            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 cursor-pointer"
          >
            Clear Attempts
          </button>
          <button
            type="button"
            onClick={() => handleClearData('all')}
            className="px-4 py-2 border border-red-300 bg-red-50 text-red-700 rounded-lg text-sm font-medium hover:bg-red-100 cursor-pointer"
          >
            Clear All Data
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase text-slate-500">Exam</label>
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[180px]"
          >
            <option value="">All Exams</option>
            {(data?.exams || []).map((ex) => (
              <option key={ex._id} value={ex._id}>
                {ex.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase text-slate-500">Section</label>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[140px]"
          >
            <option value="">All Sections</option>
            {(data?.availableSections || []).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase text-slate-500">Set</label>
          <select
            value={setName}
            onChange={(e) => setSetName(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[120px]"
          >
            <option value="">All Sets</option>
            {(data?.availableSets || []).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {(examId || section || setName) && (
          <button
            type="button"
            onClick={() => {
              setExamId('');
              setSection('');
              setSetName('');
            }}
            className="self-end px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg cursor-pointer"
          >
            Clear Filters
          </button>
        )}
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Submitted</div>
              <div className="text-2xl font-bold">{data.summary.count}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Absentees</div>
              <div className="text-2xl font-bold text-amber-600">{data.summary.absenteeCount}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Average</div>
              <div className="text-2xl font-bold text-blue-600">{data.summary.average}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Highest</div>
              <div className="text-2xl font-bold text-emerald-600">{data.summary.highest}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Lowest</div>
              <div className="text-2xl font-bold text-red-600">{data.summary.lowest}</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-3 font-medium">Rank</th>
                  <th className="px-3 py-3 font-medium">Exam</th>
                  <th className="px-3 py-3 font-medium">Set</th>
                  <th className="px-3 py-3 font-medium">Reg. No</th>
                  <th className="px-3 py-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Section</th>
                  <th className="px-3 py-3 font-medium">Score</th>
                  <th className="px-3 py-3 font-medium">Correct</th>
                  <th className="px-3 py-3 font-medium">Wrong</th>
                  <th className="px-3 py-3 font-medium">Viol.</th>
                  <th className="px-3 py-3 font-medium">Time (s)</th>
                  <th className="px-3 py-3 font-medium">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows
                  .slice((page - 1) * pageSize, page * pageSize)
                  .map((r) => (
                  <tr key={`${r.examId}-${r.regNo}`}>
                    <td className="px-3 py-2.5 font-semibold">{r.rank}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{r.examTitle}</td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#113285] text-xs font-bold uppercase">
                        {r.setName}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs">{r.regNo}</td>
                    <td className="px-3 py-2.5">{r.name}</td>
                    <td className="px-3 py-2.5">{r.section}</td>
                    <td className="px-3 py-2.5 font-bold">{r.score}</td>
                    <td className="px-3 py-2.5 text-emerald-700">{r.correct}</td>
                    <td className="px-3 py-2.5 text-red-600">{r.wrong}</td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold">
                      {r.violationsDisplay ?? `${r.violations}/${r.violationLimit ?? 3}`}
                    </td>
                    <td className="px-3 py-2.5">{r.timeTakenSec}</td>
                    <td className="px-3 py-2.5">
                      {r.resultType === 'Malpractice' ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                          Malpractice
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                          Success
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={12} className="px-4 py-6 text-center text-slate-500">
                      No submitted attempts match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {data.rows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span>Rows per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded border border-slate-300 px-2 py-1 bg-white"
                >
                  {[10, 25, 50, 100].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
                <span>
                  Total: <strong>{data.rows.length}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(1)}
                  className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  First
                </button>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="px-2 font-semibold">
                  Page {page} of {Math.max(1, Math.ceil(data.rows.length / pageSize))}
                </span>
                <button
                  type="button"
                  disabled={page >= Math.ceil(data.rows.length / pageSize)}
                  onClick={() => setPage((p) => Math.min(Math.ceil(data.rows.length / pageSize), p + 1))}
                  className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
                <button
                  type="button"
                  disabled={page >= Math.ceil(data.rows.length / pageSize)}
                  onClick={() => setPage(Math.ceil(data.rows.length / pageSize))}
                  className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  Last
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
