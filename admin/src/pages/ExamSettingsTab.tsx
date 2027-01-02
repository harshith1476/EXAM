import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';

interface SectionWindow {
  section: string;
  setName?: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

interface ExamConfig {
  _id?: string;
  title: string;
  subjectName: string;
  questionCount: number;
  marksPerQuestion: number;
  timePerQuestionSec: number;
  violationLimit: number;
  requireSafeExamBrowser: boolean;
  isLocked?: boolean;
  sectionWindows: SectionWindow[];
  createdAt?: string;
}

function toIstInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
}

function fromIstInput(localStr: string): string {
  if (!localStr) return new Date().toISOString();
  const ms = new Date(`${localStr}:00.000Z`).getTime() - 5.5 * 60 * 60 * 1000;
  return new Date(ms).toISOString();
}

function fmtIst(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}

function defaultForm(): ExamConfig {
  return {
    title: '',
    subjectName: '',
    questionCount: 40,
    marksPerQuestion: 0.5,
    timePerQuestionSec: 30,
    violationLimit: 3,
    requireSafeExamBrowser: false,
    sectionWindows: [],
  };
}

function getExamStatus(exam: ExamConfig): 'published' | 'upcoming' | 'expired' | 'draft' {
  if (!exam.sectionWindows.length) return 'draft';
  const now = Date.now();
  const hasOpen = exam.sectionWindows.some(
    (w) => w.isAvailable && now >= new Date(w.startTime).getTime() && now <= new Date(w.endTime).getTime()
  );
  if (hasOpen) return 'published';
  const hasUpcoming = exam.sectionWindows.some(
    (w) => w.isAvailable && now < new Date(w.startTime).getTime()
  );
  if (hasUpcoming) return 'upcoming';
  return 'expired';
}

export function ExamSettingsTab() {
  const [exams, setExams] = useState<ExamConfig[]>([]);
  const [form, setForm] = useState<ExamConfig>(defaultForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [availableSets, setAvailableSets] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const [examRes, secRes, qRes] = await Promise.all([
      apiFetch<{ exams?: ExamConfig[]; exam?: ExamConfig }>('/api/admin/exam'),
      apiFetch<{ sections: Array<{ name: string }> }>('/api/admin/sections'),
      apiFetch<{ sets: string[] }>('/api/admin/questions'),
    ]);
    const list = examRes.exams ?? (examRes.exam ? [examRes.exam] : []);
    setExams(list);
    setSections(secRes.sections.map((s) => s.name));
    setAvailableSets((qRes.sets || []).filter(Boolean).sort());
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function handleSaveNew(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        subjectName: form.subjectName.trim(),
        questionCount: form.questionCount,
        marksPerQuestion: form.marksPerQuestion,
        timePerQuestionSec: form.timePerQuestionSec,
        violationLimit: form.violationLimit,
        requireSafeExamBrowser: form.requireSafeExamBrowser,
        sectionWindows: form.sectionWindows,
      };
      const res = await apiFetch<{ exam: ExamConfig }>('/api/admin/exam', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMessage(`Published new exam: "${res.exam.title}"`);
      setEditingId(null);
      setForm(defaultForm());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create exam');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateExisting() {
    if (!editingId || saving) return;
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        subjectName: form.subjectName.trim(),
        questionCount: form.questionCount,
        marksPerQuestion: form.marksPerQuestion,
        timePerQuestionSec: form.timePerQuestionSec,
        violationLimit: form.violationLimit,
        requireSafeExamBrowser: form.requireSafeExamBrowser,
        sectionWindows: form.sectionWindows,
      };
      const res = await apiFetch<{ exam: ExamConfig }>(`/api/admin/exam/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setMessage(`Updated exam: "${res.exam.title}"`);
      setEditingId(null);
      setForm(defaultForm());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update exam');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(exam: ExamConfig) {
    setEditingId(exam._id || null);
    setForm({
      title: exam.title,
      subjectName: exam.subjectName || '',
      questionCount: exam.questionCount,
      marksPerQuestion: exam.marksPerQuestion,
      timePerQuestionSec: exam.timePerQuestionSec,
      violationLimit: exam.violationLimit,
      requireSafeExamBrowser: exam.requireSafeExamBrowser,
      sectionWindows: exam.sectionWindows.map((w) => ({ ...w })),
    });
    setMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(exam: ExamConfig) {
    if (!exam._id) return;
    if (!window.confirm(`Delete exam "${exam.title}"? This will remove it from the Student Portal.`)) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await apiFetch(`/api/admin/exam/${exam._id}`, { method: 'DELETE' });
      setMessage(`Deleted exam: "${exam.title}"`);
      if (editingId === exam._id) {
        setEditingId(null);
        setForm(defaultForm());
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete exam');
    }
  }

  function addWindow(section: string) {
    if (form.sectionWindows.some((w) => w.section === section)) return;
    const now = new Date();
    const later = new Date(now.getTime() + 60 * 60 * 1000);
    setForm({
      ...form,
      sectionWindows: [
        ...form.sectionWindows,
        {
          section,
          setName: availableSets[0] || 'SET A',
          startTime: now.toISOString(),
          endTime: later.toISOString(),
          isAvailable: true,
        },
      ],
    });
  }

  function removeWindow(section: string) {
    setForm({
      ...form,
      sectionWindows: form.sectionWindows.filter((w) => w.section !== section),
    });
  }

  const stats = {
    total: exams.length,
    published: exams.filter((e) => getExamStatus(e) === 'published').length,
    upcoming: exams.filter((e) => getExamStatus(e) === 'upcoming').length,
    expired: exams.filter((e) => getExamStatus(e) === 'expired').length,
  };

  return (
    <div className="space-y-8">
      {/* Header & Summary KPIs */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Exam Settings &amp; Publishing</h2>
          <p className="text-sm text-slate-500">
            Every click on <strong>Save as New Exam</strong> publishes a separate exam to the Student Portal. Times are entered in <strong>Asia/Kolkata (IST)</strong> and stored in UTC.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold uppercase text-slate-500">Total Exams</div>
            <div className="text-2xl font-extrabold text-[#113285] mt-1">{stats.total}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold uppercase text-emerald-600">Open Now</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.published}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold uppercase text-blue-600">Upcoming</div>
            <div className="text-2xl font-extrabold text-blue-700 mt-1">{stats.upcoming}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-semibold uppercase text-slate-500">Expired</div>
            <div className="text-2xl font-extrabold text-slate-600 mt-1">{stats.expired}</div>
          </div>
        </div>
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      {/* Create / Edit Form */}
      <form onSubmit={handleSaveNew} className="space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">
              {editingId ? 'Editing Existing Exam' : 'Create & Publish New Exam'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(defaultForm());
                }}
                className="text-xs text-slate-600 hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Exam Title</label>
            <input
              type="text"
              required
              placeholder="e.g. CLA-1, Linux MCQ, Python MCQ"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Subject</label>
            <input
              type="text"
              required
              list="subject-options"
              placeholder="Select or type subject"
              value={form.subjectName}
              onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <datalist id="subject-options">
              <option value="Operating Systems" />
              <option value="Cloud Computing" />
              <option value="Big Data Analytics" />
              <option value="Natural Language Processing" />
              <option value="Machine Learning" />
              <option value="MLOps" />
              <option value="Artificial Intelligence" />
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Question Count</label>
            <input
              type="number"
              required
              min={1}
              value={form.questionCount}
              onChange={(e) => setForm({ ...form, questionCount: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Marks Per Question</label>
            <input
              type="number"
              required
              step="0.25"
              min={0.25}
              value={form.marksPerQuestion}
              onChange={(e) => setForm({ ...form, marksPerQuestion: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Time Per Question (sec)</label>
            <input
              type="number"
              required
              min={5}
              value={form.timePerQuestionSec}
              onChange={(e) => setForm({ ...form, timePerQuestionSec: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Violation Limit (auto-submit)</label>
            <input
              type="number"
              required
              min={1}
              value={form.violationLimit}
              onChange={(e) => setForm({ ...form, violationLimit: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <input
              type="checkbox"
              id="seb"
              checked={form.requireSafeExamBrowser}
              onChange={(e) => setForm({ ...form, requireSafeExamBrowser: e.target.checked })}
            />
            <label htmlFor="seb" className="text-sm text-slate-700">
              Require Safe Exam Browser (SEB)
            </label>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-sm text-slate-800">Section-Wise Windows (IST)</h3>
            <div className="flex flex-wrap gap-2">
              {sections.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => addWindow(sec)}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  + {sec}
                </button>
              ))}
            </div>
          </div>

          {form.sectionWindows.length === 0 ? (
            <p className="text-xs text-slate-500">
              No section windows added yet. Click a section button above (e.g. <code>+ CSE-A</code>) to assign its Question Set, Start Time, and End Time.
            </p>
          ) : (
            <div className="hidden sm:grid sm:grid-cols-6 gap-3 text-xs font-medium text-slate-500 pt-2">
              <span>Section</span>
              <span>Question Set</span>
              <span>Start Time (IST)</span>
              <span>End Time (IST)</span>
              <span>Status</span>
              <span className="text-right">Action</span>
            </div>
          )}

          {form.sectionWindows.map((w, idx) => (
            <div key={w.section} className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-center border-t border-slate-100 pt-3">
              <span className="font-semibold text-sm text-slate-800">{w.section}</span>
              <select
                value={w.setName || 'SET A'}
                onChange={(e) => {
                  const next = [...form.sectionWindows];
                  next[idx] = { ...w, setName: e.target.value };
                  setForm({ ...form, sectionWindows: next });
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold uppercase"
              >
                {[...new Set([...availableSets, w.setName || 'SET A'])].map((setOpt) => (
                  <option key={setOpt} value={setOpt}>
                    {setOpt}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={toIstInput(w.startTime)}
                onChange={(e) => {
                  const next = [...form.sectionWindows];
                  next[idx] = { ...w, startTime: fromIstInput(e.target.value) };
                  setForm({ ...form, sectionWindows: next });
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="datetime-local"
                value={toIstInput(w.endTime)}
                onChange={(e) => {
                  const next = [...form.sectionWindows];
                  next[idx] = { ...w, endTime: fromIstInput(e.target.value) };
                  setForm({ ...form, sectionWindows: next });
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={w.isAvailable}
                  onChange={(e) => {
                    const next = [...form.sectionWindows];
                    next[idx] = { ...w, isAvailable: e.target.checked };
                    setForm({ ...form, sectionWindows: next });
                  }}
                />
                Available
              </label>
              <button
                type="button"
                onClick={() => removeWindow(w.section)}
                className="text-xs text-red-600 hover:underline text-right cursor-pointer"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#113285] text-white rounded-lg text-sm font-semibold hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save as New Exam'}
          </button>
          {editingId && (
            <button
              type="button"
              disabled={saving}
              onClick={handleUpdateExisting}
              className="px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              Update Existing Exam
            </button>
          )}
        </div>
      </form>

      {/* Published Exams List */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-slate-900">Published Exams ({exams.length})</h3>
        {exams.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
            No exams created yet. Fill in the form above and click <strong>Save as New Exam</strong>.
          </div>
        ) : (
          <div className="space-y-3">
            {exams.map((ex) => {
              const st = getExamStatus(ex);
              const badgeCls =
                st === 'published'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : st === 'upcoming'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200';

              return (
                <div
                  key={ex._id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <h4 className="text-base font-bold text-slate-900">{ex.title}</h4>
                      {ex.subjectName && (
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
                          {ex.subjectName}
                        </span>
                      )}
                      <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold uppercase ${badgeCls}`}>
                        {st === 'published' ? 'Open' : st}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => startEdit(ex)}
                        className="text-[#113285] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ex)}
                        className="text-red-600 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-x-5 gap-y-1">
                    <span>Questions: <strong>{ex.questionCount}</strong></span>
                    <span>Marks/Q: <strong>{ex.marksPerQuestion}</strong></span>
                    <span>Total: <strong>{(ex.questionCount * ex.marksPerQuestion).toFixed(2)}</strong></span>
                    <span>Time/Q: <strong>{ex.timePerQuestionSec}s</strong></span>
                    <span>Violations: <strong>{ex.violationLimit}</strong></span>
                  </div>
                  {ex.sectionWindows.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {ex.sectionWindows.map((w) => (
                        <span
                          key={w.section}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700"
                        >
                          <strong className="text-[#113285]">{w.section}</strong>
                          <span>• {w.setName || 'SET A'}</span>
                          <span className="text-slate-400">|</span>
                          <span>{fmtIst(w.startTime)} – {fmtIst(w.endTime)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
