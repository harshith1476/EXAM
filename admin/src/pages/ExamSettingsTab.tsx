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
  title: string;
  questionCount: number;
  marksPerQuestion: number;
  timePerQuestionSec: number;
  violationLimit: number;
  requireSafeExamBrowser: boolean;
  isLocked: boolean;
  sectionWindows: SectionWindow[];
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

export function ExamSettingsTab() {
  const [config, setConfig] = useState<ExamConfig | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [availableSets, setAvailableSets] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const [examRes, secRes, qRes] = await Promise.all([
      apiFetch<{ exam: ExamConfig }>('/api/admin/exam'),
      apiFetch<{ sections: Array<{ name: string }> }>('/api/admin/sections'),
      apiFetch<{ sets: string[] }>('/api/admin/questions'),
    ]);
    setConfig(examRes.exam);
    setSections(secRes.sections.map((s) => s.name));
    setAvailableSets((qRes.sets || []).filter(Boolean).sort());
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  if (!config) return <p className="text-sm text-slate-500">Loading settings...</p>;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setError('');
    setMessage('');
    try {
      const res = await apiFetch<{ exam: ExamConfig }>('/api/admin/exam', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      setConfig(res.exam);
      setMessage('Exam settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }

  function addWindow(section: string) {
    if (!config) return;
    if (config.sectionWindows.some((w) => w.section === section)) return;
    const now = new Date();
    const later = new Date(now.getTime() + 60 * 60 * 1000);
    setConfig({
      ...config,
      sectionWindows: [
        ...config.sectionWindows,
        {
          section,
          setName: 'SET A',
          startTime: now.toISOString(),
          endTime: later.toISOString(),
          isAvailable: true,
        },
      ],
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Exam Settings</h2>
        <p className="text-sm text-slate-500">
          Times are entered in <strong>Asia/Kolkata (IST)</strong> and stored in UTC.
        </p>
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">Exam Title</label>
          <input
            type="text"
            value={config.title}
            onChange={(e) => setConfig({ ...config, title: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Question Count</label>
          <input
            type="number"
            value={config.questionCount}
            onChange={(e) => setConfig({ ...config, questionCount: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Marks Per Question</label>
          <input
            type="number"
            step="0.25"
            value={config.marksPerQuestion}
            onChange={(e) => setConfig({ ...config, marksPerQuestion: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Time Per Question (sec)</label>
          <input
            type="number"
            value={config.timePerQuestionSec}
            onChange={(e) => setConfig({ ...config, timePerQuestionSec: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Violation Limit (auto-submit)</label>
          <input
            type="number"
            value={config.violationLimit}
            onChange={(e) => setConfig({ ...config, violationLimit: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2 flex items-center gap-2">
          <input
            type="checkbox"
            id="seb"
            checked={config.requireSafeExamBrowser}
            onChange={(e) => setConfig({ ...config, requireSafeExamBrowser: e.target.checked })}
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
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-md hover:bg-slate-50"
              >
                + {sec}
              </button>
            ))}
          </div>
        </div>

        {config.sectionWindows.length === 0 ? (
          <p className="text-xs text-slate-500">
            No section windows configured yet. Add sections in the <strong>Sections</strong> tab (or upload a roster), then click a section button above to set its Start Time and End Time.
          </p>
        ) : (
          <div className="hidden sm:grid sm:grid-cols-5 gap-3 text-xs font-medium text-slate-500 pt-2">
            <span>Section</span>
            <span>Question Set</span>
            <span>Start Time (IST)</span>
            <span>End Time (IST)</span>
            <span>Status</span>
          </div>
        )}

        {config.sectionWindows.map((w, idx) => (
          <div key={w.section} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-center border-t border-slate-100 pt-3">
            <span className="font-semibold text-sm text-slate-800">{w.section}</span>
            <select
              value={w.setName || 'SET A'}
              onChange={(e) => {
                const next = [...config.sectionWindows];
                next[idx] = { ...w, setName: e.target.value };
                setConfig({ ...config, sectionWindows: next });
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
                const next = [...config.sectionWindows];
                next[idx] = { ...w, startTime: fromIstInput(e.target.value) };
                setConfig({ ...config, sectionWindows: next });
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="datetime-local"
              value={toIstInput(w.endTime)}
              onChange={(e) => {
                const next = [...config.sectionWindows];
                next[idx] = { ...w, endTime: fromIstInput(e.target.value) };
                setConfig({ ...config, sectionWindows: next });
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={w.isAvailable}
                onChange={(e) => {
                  const next = [...config.sectionWindows];
                  next[idx] = { ...w, isAvailable: e.target.checked };
                  setConfig({ ...config, sectionWindows: next });
                }}
              />
              Available
            </label>
          </div>
        ))}
      </div>

      <button
        type="submit"
        className="px-5 py-2.5 bg-[#113285] text-white rounded-lg text-sm font-medium hover:bg-blue-900"
      >
        Save Settings
      </button>
    </form>
  );
}
