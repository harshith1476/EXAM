import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';

interface QuestionItem {
  _id: string;
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export function QuestionsTab() {
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [options, setOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const res = await apiFetch<{ questions: QuestionItem[] }>('/api/admin/questions');
    setQuestions(res.questions);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  function resetForm() {
    setEditingId(null);
    setText('');
    setOptions(['', '', '', '']);
    setCorrectIndex(0);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      if (editingId) {
        await apiFetch(`/api/admin/questions/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ text, options, correctIndex }),
        });
        setMessage('Question updated.');
      } else {
        await apiFetch('/api/admin/questions', {
          method: 'POST',
          body: JSON.stringify({ text, options, correctIndex }),
        });
        setMessage('Question added.');
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ imported: number; skipped: number }>('/api/admin/questions/upload', {
        method: 'POST',
        body: formData,
      });
      setMessage(`Imported ${res.imported} questions (${res.skipped} skipped).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      e.target.value = '';
    }
  }

  function startEdit(q: QuestionItem) {
    setEditingId(q._id);
    setText(q.text);
    setOptions([...q.options] as [string, string, string, string]);
    setCorrectIndex(q.correctIndex);
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Question Bank ({questions.length})</h2>
          <p className="text-sm text-slate-500">
            Upload CSV/Excel (<code>text, optionA, optionB, optionC, optionD, correct</code>) or add manually.
          </p>
        </div>
        <label className="px-4 py-2 bg-[#113285] text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-blue-900">
          Upload CSV / Excel
          <input type="file" accept=".csv,.xlsx,.xls" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="font-semibold text-sm text-slate-800">
          {editingId ? 'Edit Question' : 'Add New Question'}
        </h3>
        <textarea
          required
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter question text..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="radio"
                name="correctOption"
                checked={correctIndex === idx}
                onChange={() => setCorrectIndex(idx)}
                title="Mark as correct answer"
              />
              <input
                type="text"
                required
                value={opt}
                onChange={(e) => {
                  const next = [...options] as [string, string, string, string];
                  next[idx] = e.target.value;
                  setOptions(next);
                }}
                placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="px-4 py-2 bg-[#113285] text-white rounded-lg text-sm font-medium hover:bg-blue-900"
          >
            {editingId ? 'Update Question' : 'Add Question'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {questions.map((q, i) => (
          <div key={q._id} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-4">
              <p className="text-sm font-medium text-slate-900">
                <span className="text-slate-400 mr-2">#{i + 1}</span>
                {q.text}
              </p>
              <div className="flex items-center gap-3 shrink-0 text-xs">
                <button
                  onClick={() => setPreviewIdx(previewIdx === i ? null : i)}
                  className="text-indigo-600 hover:underline"
                >
                  {previewIdx === i ? 'Hide' : 'Preview'}
                </button>
                <button onClick={() => startEdit(q)} className="text-slate-600 hover:underline">
                  Edit
                </button>
                <button onClick={() => handleDelete(q._id)} className="text-red-600 hover:underline">
                  Delete
                </button>
              </div>
            </div>
            {previewIdx === i && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {q.options.map((opt, idx) => (
                  <div
                    key={idx}
                    className={`px-3 py-2 rounded-lg border ${
                      idx === q.correctIndex
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
