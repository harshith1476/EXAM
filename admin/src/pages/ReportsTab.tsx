import { useEffect, useState } from 'react';
import { API_BASE, apiFetch } from '../api';

interface ReportRow {
  rank: number;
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
  const [section, setSection] = useState('');
  const [data, setData] = useState<ReportResponse | null>(null);
  const [error, setError] = useState('');

  async function load() {
    const q = section ? `?section=${encodeURIComponent(section)}` : '';
    const res = await apiFetch<ReportResponse>(`/api/admin/reports${q}`);
    setData(res);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [section]);

  function exportUrl(format: 'xlsx' | 'csv') {
    const params = new URLSearchParams({ format });
    if (section) params.set('section', section);
    return `${API_BASE}/api/admin/reports/export?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Section Reports</h2>
          <p className="text-sm text-slate-500">Aggregated scores, ranks, absentees, and per-question accuracy.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={section}
            onChange={(e) => setSection(e.target.value.toUpperCase())}
            placeholder="Filter section (e.g. CSE-A)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-44"
          />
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
        </div>
      </div>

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
                  <th className="px-3 py-3 font-medium">Reg. No</th>
                  <th className="px-3 py-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Score</th>
                  <th className="px-3 py-3 font-medium">Correct</th>
                  <th className="px-3 py-3 font-medium">Wrong</th>
                  <th className="px-3 py-3 font-medium">Viol.</th>
                  <th className="px-3 py-3 font-medium">Time (s)</th>
                  <th className="px-3 py-3 font-medium">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((r) => (
                  <tr key={r.regNo}>
                    <td className="px-3 py-2.5 font-semibold">{r.rank}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{r.regNo}</td>
                    <td className="px-3 py-2.5">{r.name}</td>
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
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
