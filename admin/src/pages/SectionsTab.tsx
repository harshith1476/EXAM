import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';

interface SectionItem {
  _id: string;
  name: string;
}

export function SectionsTab() {
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await apiFetch<{ sections: SectionItem[] }>('/api/admin/sections');
    setSections(res.sections);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/admin/sections', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add section');
    }
  }

  async function handleDelete(id: string) {
    setError('');
    try {
      await apiFetch(`/api/admin/sections/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete section');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Manage Sections</h2>
        <p className="text-sm text-slate-500">Create or remove sections (e.g. CSE-A, CSE-B).</p>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      <form onSubmit={handleAdd} className="flex gap-3 max-w-md">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Section name (e.g. CSE-A)"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-[#113285] text-white rounded-lg text-sm font-medium hover:bg-blue-900"
        >
          Add Section
        </button>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {sections.map((s) => (
          <div
            key={s._id}
            className="flex items-center justify-between px-4 py-2.5 bg-white border border-slate-200 rounded-lg"
          >
            <span className="font-semibold text-sm text-slate-800">{s.name}</span>
            <button
              onClick={() => handleDelete(s._id)}
              className="text-xs text-red-600 hover:underline"
            >
              Delete
            </button>
          </div>
        ))}
        {sections.length === 0 && (
          <p className="text-sm text-slate-500 col-span-full">No sections yet.</p>
        )}
      </div>
    </div>
  );
}
