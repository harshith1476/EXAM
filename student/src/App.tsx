import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { apiFetch } from './api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ExamPage } from './pages/ExamPage';

interface StudentUser {
  id: string;
  regNo: string;
  name: string;
  section: string;
}

function LoginPage({ onAuth }: { onAuth: (u: StudentUser) => void }) {
  const [regNo, setRegNo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ student: StudentUser }>('/api/student/auth/login', {
        method: 'POST',
        body: JSON.stringify({ regNo, password }),
      });
      onAuth(res.student);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Student Login</h1>
        <p className="text-sm text-slate-500 mb-6">Sign in with your registration number and password.</p>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Registration Number</label>
            <input
              type="text"
              required
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              placeholder="e.g. 22CS001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">
          First time?{' '}
          <Link to="/register" className="text-indigo-600 hover:underline font-medium">
            Register here
          </Link>
        </p>
        </div>
      </div>
      <Footer />
    </div>
  );
}

function RegisterPage({ onAuth }: { onAuth: (u: StudentUser) => void }) {
  const [regNo, setRegNo] = useState('');
  const [name, setName] = useState('');
  const [section, setSection] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ student: StudentUser }>('/api/student/auth/register', {
        method: 'POST',
        body: JSON.stringify({ regNo, name, section, password }),
      });
      onAuth(res.student);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Student Registration</h1>
        <p className="text-sm text-slate-500 mb-6">Your registration number and section must match the admin roster.</p>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Registration Number</label>
            <input
              type="text"
              required
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              placeholder="e.g. 22CS001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Section</label>
            <input
              type="text"
              required
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="e.g. CSE-A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password (min 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm disabled:opacity-50"
          >
            {loading ? 'Registering...' : 'Register'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="text-indigo-600 hover:underline font-medium">
            Sign in
          </Link>
        </p>
        </div>
      </div>
      <Footer />
    </div>
  );
}

interface ExamStatusResponse {
  exam: {
    id: string;
    title: string;
    questionCount: number;
    marksPerQuestion: number;
    timePerQuestionSec: number;
    violationLimit: number;
    window: {
      setName?: string;
      startTime: string;
      endTime: string;
      isAvailable: boolean;
    } | null;
  } | null;
  attempt: {
    setName?: string;
    status: 'in_progress' | 'submitted';
    score: number;
  } | null;
  attempts?: Array<{
    _id: string;
    setName?: string;
    status: 'in_progress' | 'submitted';
    score: number;
    submittedAt?: string;
  }>;
}

function Dashboard({ user, onLogout }: { user: StudentUser; onLogout: () => void }) {
  const [status, setStatus] = useState<ExamStatusResponse | null>(null);
  const [mode, setMode] = useState<'dashboard' | 'rules' | 'exam' | 'result'>('dashboard');
  const [consent, setConsent] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [redirectSec, setRedirectSec] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<ExamStatusResponse>('/api/student/exam/status')
      .then((res) => {
        setStatus(res);
        if (res.attempt?.status === 'submitted') {
          setFinalScore(res.attempt.score);
          setMode('dashboard');
        } else if (res.attempt?.status === 'in_progress') {
          setMode('exam');
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mode !== 'result' || redirectSec === null) return;
    if (redirectSec <= 0) {
      setMode('dashboard');
      setRedirectSec(null);
      return;
    }
    const id = setTimeout(() => setRedirectSec((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [mode, redirectSec]);

  async function handleLogout() {
    await apiFetch('/api/student/auth/logout', { method: 'POST' });
    onLogout();
  }

  async function handleStartFullscreen() {
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    setMode('exam');
  }

  const fmtIst = (iso: string) =>
    new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header
        rightSlot={
          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
              {user.name} ({user.regNo}) — {user.section}
            </span>
            {mode !== 'exam' && (
              <button
                onClick={handleLogout}
                className="px-3.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                Logout
              </button>
            )}
          </div>
        }
      />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
        {mode === 'exam' && (
          <ExamPage
            regNo={user.regNo}
            onFinished={(score) => {
              setFinalScore(score);
              setStatus((prev) =>
                prev ? { ...prev, attempt: { status: 'submitted', score } } : prev
              );
              setRedirectSec(5);
              setMode('result');
            }}
          />
        )}

        {mode === 'result' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#113285] px-8 py-6 text-center text-white">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/15 mb-3">
                <span className="text-2xl">✓</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">Assessment Submitted</h2>
              <p className="text-xs text-blue-100 mt-1">
                {status?.exam?.title || 'Timed MCQ Assessment'} • Recorded Successfully
              </p>
            </div>
            <div className="p-8 text-center space-y-4">
              <div className="inline-flex flex-wrap justify-center gap-x-6 gap-y-1 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2">
                <span><strong className="text-slate-800">Name:</strong> {user.name}</span>
                <span><strong className="text-slate-800">Reg. No:</strong> {user.regNo}</span>
                <span><strong className="text-slate-800">Section:</strong> {user.section}</span>
              </div>
              <div className="py-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Final Score
                </p>
                <p className="text-5xl font-extrabold text-[#113285] mt-2">
                  {finalScore ?? 0}
                  {status?.exam && (
                    <span className="text-2xl font-medium text-slate-400">
                      {' '}
                      / {(status.exam.questionCount * status.exam.marksPerQuestion).toFixed(2)}
                    </span>
                  )}
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Your response has been saved.
                {redirectSec !== null && ` Returning to your dashboard in ${redirectSec}s...`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setRedirectSec(null);
                  setMode('dashboard');
                }}
                className="px-6 py-2.5 bg-[#113285] hover:bg-blue-900 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Go to Dashboard Now
              </button>
            </div>
          </div>
        )}

        {mode === 'rules' && status?.exam && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#113285] px-6 sm:px-8 py-5 text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-200">
                  Pre-Examination Instructions
                </p>
                <h2 className="text-xl font-bold mt-0.5">{status.exam.title} — Rules &amp; Consent</h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold">
                Section {user.section}
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Questions</div>
                  <div className="text-lg font-bold text-[#113285] mt-0.5">{status.exam.questionCount}</div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Per Question</div>
                  <div className="text-lg font-bold text-[#113285] mt-0.5">{status.exam.timePerQuestionSec}s</div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Total Marks</div>
                  <div className="text-lg font-bold text-[#113285] mt-0.5">
                    {(status.exam.questionCount * status.exam.marksPerQuestion).toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-red-600">Violation Limit</div>
                  <div className="text-lg font-bold text-red-700 mt-0.5">{status.exam.violationLimit}</div>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  {
                    num: '01',
                    title: 'Timed Sequential Questions',
                    desc: `The assessment contains ${status.exam.questionCount} MCQs with ${status.exam.timePerQuestionSec} seconds per question. Questions auto-advance when time expires.`,
                  },
                  {
                    num: '02',
                    title: 'No Back Navigation or Pause',
                    desc: 'You cannot return to previous questions or pause the server-authoritative timer. Refreshing or closing the tab will not stop the countdown.',
                  },
                  {
                    num: '03',
                    title: 'Strict Proctoring & Anti-Malpractice',
                    desc: `Do not switch tabs, exit fullscreen, minimize the window, or use copy/paste/shortcuts. Reaching ${status.exam.violationLimit} violation(s) will automatically submit your exam.`,
                  },
                  {
                    num: '04',
                    title: 'Single Attempt & Score-Only Result',
                    desc: 'Each student is allowed only one attempt. Your final score will be displayed immediately after submission.',
                  },
                ].map((rule) => (
                  <div
                    key={rule.num}
                    className="flex gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/70"
                  >
                    <span className="shrink-0 w-9 h-9 rounded-lg bg-[#113285] text-white text-xs font-bold flex items-center justify-center">
                      {rule.num}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{rule.title}</h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{rule.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl border-2 border-blue-100 bg-blue-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#113285]"
                />
                <span className="text-sm text-slate-800 leading-snug">
                  I have read and understood all instructions above. I agree to abide by the examination rules and consent to automated proctoring and violation logging.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMode('dashboard')}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                >
                  ← Back to Dashboard
                </button>
                <button
                  disabled={!consent}
                  onClick={handleStartFullscreen}
                  className="px-6 py-2.5 bg-[#113285] hover:bg-blue-900 text-white rounded-lg text-sm font-semibold shadow-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Start Exam in Fullscreen →
                </button>
              </div>
            </div>
          </div>
        )}

        {mode === 'dashboard' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#113285] px-6 sm:px-8 py-6 text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-200">
                  Candidate Examination Portal
                </p>
                <h2 className="text-2xl font-bold mt-1">Welcome, {user.name}</h2>
                <p className="text-xs text-blue-100 mt-1">
                  Reg. No: <span className="font-mono font-semibold text-white">{user.regNo}</span>
                  {' • '}
                  Section: <span className="font-semibold text-white">{user.section}</span>
                </p>
              </div>
              {status?.exam?.window?.isAvailable && (
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-300/40 text-emerald-100 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Exam Open
                </span>
              )}
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {!status?.exam ? (
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600 text-center">
                  No examination has been configured by the administrator yet.
                </div>
              ) : !status.exam.window ? (
                <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 text-center">
                  No examination window is currently scheduled for section <strong>{user.section}</strong>.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Scheduled Assessment
                      </p>
                      <div className="flex items-center gap-2.5 mt-0.5">
                        <h3 className="text-xl font-bold text-slate-900">{status.exam.title}</h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#113285] text-white text-xs font-bold uppercase tracking-wider">
                          {status.exam.window.setName || 'SET A'}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs bg-blue-50 border border-blue-200 text-[#113285] rounded-lg px-3.5 py-2 font-medium">
                      <div className="text-[10px] uppercase tracking-wider text-blue-600 font-semibold">
                        Exam Window (IST)
                      </div>
                      <div className="mt-0.5">
                        {fmtIst(status.exam.window.startTime)} — {fmtIst(status.exam.window.endTime)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Questions</div>
                      <div className="text-2xl font-extrabold text-[#113285] mt-1">{status.exam.questionCount}</div>
                      <div className="text-[11px] text-slate-500">Multiple Choice</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Time / Question</div>
                      <div className="text-2xl font-extrabold text-[#113285] mt-1">{status.exam.timePerQuestionSec}s</div>
                      <div className="text-[11px] text-slate-500">Auto-advance</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Marks / Question</div>
                      <div className="text-2xl font-extrabold text-[#113285] mt-1">{status.exam.marksPerQuestion}</div>
                      <div className="text-[11px] text-slate-500">No negative marks</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Total Marks</div>
                      <div className="text-2xl font-extrabold text-[#113285] mt-1">
                        {(status.exam.questionCount * status.exam.marksPerQuestion).toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500">Single attempt</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
                    {status.attempt?.status === 'submitted' ? (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                            ✓ Assessment Completed
                          </span>
                          <span className="text-sm font-bold text-[#113285]">
                            Score: {finalScore ?? status.attempt.score} /{' '}
                            {(status.exam.questionCount * status.exam.marksPerQuestion).toFixed(2)}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">
                          Your attempt has been submitted and recorded.
                        </span>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-slate-500">
                          Ensure a stable internet connection before proceeding to the instructions.
                        </p>
                        {status.exam.window.isAvailable ? (
                          <button
                            onClick={() => setMode('rules')}
                            className="px-6 py-2.5 bg-[#113285] hover:bg-blue-900 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
                          >
                            Proceed to Rules →
                          </button>
                        ) : (
                          <span className="px-4 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                            Exam is currently unavailable for your section
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {mode === 'dashboard' && status?.attempts && status.attempts.length > 0 && (
          <div className="mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-800">Your Exam Sets &amp; Results</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {status.attempts.map((a) => (
                <div key={a._id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#113285] text-xs font-bold uppercase">
                      {a.setName || 'SET A'}
                    </span>
                    <span className="text-slate-600 text-xs">
                      {a.submittedAt ? `Submitted: ${fmtIst(a.submittedAt)}` : 'In Progress'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {a.status === 'submitted' ? (
                      <>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                          ✓ Completed
                        </span>
                        <span className="font-bold text-[#113285]">
                          {a.score}
                          {status.exam && ` / ${(status.exam.questionCount * status.exam.marksPerQuestion).toFixed(2)}`}
                        </span>
                      </>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold">
                        In Progress
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    apiFetch<{ student: StudentUser }>('/api/student/auth/me')
      .then((res) => setUser(res.student))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage onAuth={setUser} />} />
        <Route path="/register" element={user ? <Navigate to="/" /> : <RegisterPage onAuth={setUser} />} />
        <Route
          path="/"
          element={user ? <Dashboard user={user} onLogout={() => setUser(null)} /> : <Navigate to="/login" />}
        />
      </Routes>
    </BrowserRouter>
  );
}
