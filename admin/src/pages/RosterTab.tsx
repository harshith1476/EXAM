import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';

interface RosterItem {
  _id: string;
  regNo: string;
  name: string;
  section: string;
}

export function RosterTab() {
  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  async function load() {
    const params = new URLSearchParams();
    if (sectionFilter) params.set('section', sectionFilter);
    if (search) params.set('q', search);
    const res = await apiFetch<{ roster: RosterItem[] }>(`/api/admin/roster?${params.toString()}`);
    setRoster(res.roster);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [sectionFilter]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ imported: number; skipped: number }>('/api/admin/roster/upload', {
        method: 'POST',
        body: formData,
      });
      setMessage(`Imported ${res.imported} students (${res.skipped} skipped).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/admin/roster/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Student Roster</h2>
          <p className="text-sm text-slate-500">
            Upload CSV/Excel with columns: <code>regNo</code>, <code>name</code>, <code>section</code>.
          </p>
        </div>
        <label className="px-4 py-2 bg-[#113285] text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-blue-900">
          {uploading ? 'Uploading...' : 'Upload CSV / Excel'}
          <input type="file" accept=".csv,.xlsx,.xls" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reg. no or name..."
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-64"
        />
        <input
          type="text"
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value.toUpperCase())}
          placeholder="Filter section (e.g. CSE-A)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-48"
        />
        <button
          onClick={() => load()}
          className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium bg-white hover:bg-slate-50"
        >
          Search
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Reg. No</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {roster.map((r) => (
              <tr key={r._id}>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold">{r.regNo}</td>
                <td className="px-4 py-2.5">{r.name}</td>
                <td className="px-4 py-2.5">{r.section}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    onClick={() => handleDelete(r._id)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            {roster.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No roster entries found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
