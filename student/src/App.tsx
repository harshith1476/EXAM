import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { apiFetch, setAuthToken } from './api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ExamPage } from './pages/ExamPage';
import { ReviewPage } from './pages/ReviewPage';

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
      const res = await apiFetch<{ token?: string; student: StudentUser }>('/api/student/auth/login', {
        method: 'POST',
        body: JSON.stringify({ regNo, password }),
      });
      if (res.token) setAuthToken(res.token);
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
      const res = await apiFetch<{ token?: string; student: StudentUser }>('/api/student/auth/register', {
        method: 'POST',
        body: JSON.stringify({ regNo, name, section, password }),
      });
      if (res.token) setAuthToken(res.token);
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
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Section {section && <span className="ml-1.5 text-xs font-semibold text-[#113285]">(Selected: {section})</span>}
            </label>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 20 }, (_, i) => String(i + 1)).map((num) => {
                const active = section === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSection(num)}
                    className={`py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#113285] border-[#113285] text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:border-[#113285] hover:bg-blue-50'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            <input type="text" required value={section} onChange={() => {}} className="sr-only" tabIndex={-1} />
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

interface StudentExamItem {
  id: string;
  title: string;
  subjectName?: string;
  questionCount: number;
  marksPerQuestion: number;
  timePerQuestionSec: number;
  violationLimit: number;
  requireSafeExamBrowser?: boolean;
  window: {
    setName?: string;
    startTime: string;
    endTime: string;
    isAvailable: boolean;
  } | null;
  availabilityState?: 'open' | 'upcoming' | 'expired' | 'unavailable' | 'unscheduled';
  canReview?: boolean;
  attempt: {
    _id?: string;
    setName?: string;
    status: 'in_progress' | 'submitted';
    score: number;
    submittedAt?: string;
  } | null;
}

interface ExamStatusResponse {
  exams: StudentExamItem[];
  exam: StudentExamItem | null;
}

function Dashboard({ user, onLogout }: { user: StudentUser; onLogout: () => void }) {
  const [status, setStatus] = useState<ExamStatusResponse | null>(null);
  const [selectedExam, setSelectedExam] = useState<StudentExamItem | null>(null);
  const [mode, setMode] = useState<'dashboard' | 'rules' | 'exam' | 'result' | 'review'>('dashboard');
  const [consent, setConsent] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [redirectSec, setRedirectSec] = useState<number | null>(null);

  function loadStatus(autoResume = false) {
    apiFetch<ExamStatusResponse>('/api/student/exam/status')
      .then((res) => {
        setStatus(res);
        if (autoResume) {
          const active = (res.exams || []).find((e) => e.attempt?.status === 'in_progress');
          if (active) {
            setSelectedExam(active);
            setMode('exam');
          }
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    loadStatus(true);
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
    await apiFetch('/api/student/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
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
        {mode === 'review' && selectedExam && (
          <ReviewPage
            examId={selectedExam.id}
            onBack={() => setMode('dashboard')}
          />
        )}

        {mode === 'exam' && (
          <ExamPage
            regNo={user.regNo}
            examId={selectedExam?.id}
            onFinished={(score) => {
              setFinalScore(score);
              setRedirectSec(5);
              setMode('result');
              loadStatus(false);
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
                {selectedExam?.title || 'Timed MCQ Assessment'} • Recorded Successfully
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
                  {selectedExam && (
                    <span className="text-2xl font-medium text-slate-400">
                      {' '}
                      / {(selectedExam.questionCount * selectedExam.marksPerQuestion).toFixed(2)}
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
                  loadStatus(false);
                }}
                className="px-6 py-2.5 bg-[#113285] hover:bg-blue-900 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Go to Dashboard Now
              </button>
            </div>
          </div>
        )}

        {mode === 'rules' && selectedExam && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#113285] px-6 sm:px-8 py-5 text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-200">
                  Pre-Examination Instructions
                </p>
                <h2 className="text-xl font-bold mt-0.5">{selectedExam.title} — Rules &amp; Consent</h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold">
                {selectedExam.window?.setName || 'SET A'} • Section {user.section}
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Questions</div>
                  <div className="text-lg font-bold text-[#113285] mt-0.5">{selectedExam.questionCount}</div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Per Question</div>
                  <div className="text-lg font-bold text-[#113285] mt-0.5">{selectedExam.timePerQuestionSec}s</div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Total Marks</div>
                  <div className="text-lg font-bold text-[#113285] mt-0.5">
                    {(selectedExam.questionCount * selectedExam.marksPerQuestion).toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-center">
                  <div className="text-[11px] font-semibold uppercase text-red-600">Violation Limit</div>
                  <div className="text-lg font-bold text-red-700 mt-0.5">{selectedExam.violationLimit}</div>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  {
                    num: '01',
                    title: 'Timed Sequential Questions',
                    desc: `The assessment contains ${selectedExam.questionCount} MCQs with ${selectedExam.timePerQuestionSec} seconds per question. Questions auto-advance when time expires.`,
                  },
                  {
                    num: '02',
                    title: 'No Back Navigation or Pause',
                    desc: 'You cannot return to previous questions or pause the server-authoritative timer. Refreshing or closing the tab will not stop the countdown.',
                  },
                  {
                    num: '03',
                    title: 'Strict Proctoring & Anti-Malpractice',
                    desc: `Do not switch tabs, exit fullscreen, minimize the window, or use copy/paste/shortcuts. Reaching ${selectedExam.violationLimit} violation(s) will automatically submit your exam.`,
                  },
                  {
                    num: '04',
                    title: 'Single Attempt & Score-Only Result',
                    desc: 'Each student is allowed only one attempt per exam. Your final score will be displayed immediately after submission.',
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
                  onClick={() => {
                    setConsent(false);
                    setMode('dashboard');
                  }}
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
          <div className="space-y-6">
            {/* Candidate Welcome Banner */}
            <div className="bg-[#113285] rounded-2xl px-6 sm:px-8 py-6 text-white flex flex-wrap items-center justify-between gap-4 shadow-sm">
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
              <div className="px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-200">
                  Published Exams
                </div>
                <div className="text-2xl font-extrabold">{status?.exams?.length ?? 0}</div>
              </div>
            </div>

            {/* All Published Exam Cards */}
            {!status?.exams || status.exams.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                No examinations are currently assigned to your section.
              </div>
            ) : (
              <div className="space-y-4">
                {status.exams.map((ex) => {
                  const state = ex.availabilityState || 'unscheduled';
                  const isSubmitted = ex.attempt?.status === 'submitted';
                  const isInProgress = ex.attempt?.status === 'in_progress';

                  const badge = isSubmitted
                    ? { label: '✓ Completed', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' }
                    : isInProgress
                    ? { label: 'In Progress', cls: 'bg-amber-50 border-amber-200 text-amber-700' }
                    : state === 'open'
                    ? { label: '● Available', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' }
                    : state === 'upcoming'
                    ? { label: 'Upcoming', cls: 'bg-blue-50 border-blue-200 text-blue-700' }
                    : state === 'expired'
                    ? { label: 'Expired', cls: 'bg-slate-100 border-slate-200 text-slate-600' }
                    : { label: 'Unavailable', cls: 'bg-amber-50 border-amber-200 text-amber-800' };

                  return (
                    <div
                      key={ex.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-slate-900">{ex.title}</h3>
                            {ex.subjectName && (
                              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
                                {ex.subjectName}
                              </span>
                            )}
                            <span className="px-2.5 py-0.5 rounded-full bg-[#113285] text-white text-xs font-bold uppercase tracking-wider">
                              {ex.window?.setName || 'SET A'}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          {ex.window ? (
                            <p className="text-xs text-slate-500 mt-1">
                              Window (IST): {fmtIst(ex.window.startTime)} — {fmtIst(ex.window.endTime)}
                            </p>
                          ) : (
                            <p className="text-xs text-amber-700 mt-1">
                              Not scheduled for section {user.section}
                            </p>
                          )}
                        </div>

                        {isSubmitted ? (
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                Score
                              </div>
                              <div className="text-xl font-extrabold text-[#113285]">
                                {ex.attempt?.score} / {(ex.questionCount * ex.marksPerQuestion).toFixed(2)}
                              </div>
                            </div>
                            {ex.canReview && (
                              <button
                                onClick={() => {
                                  setSelectedExam(ex);
                                  setMode('review');
                                }}
                                className="px-4 py-2 rounded-lg border border-[#113285] text-[#113285] hover:bg-blue-50 text-xs font-semibold cursor-pointer"
                              >
                                Review Answers
                              </button>
                            )}
                          </div>
                        ) : isInProgress ? (
                          <button
                            onClick={() => {
                              setSelectedExam(ex);
                              setMode('exam');
                            }}
                            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-semibold cursor-pointer"
                          >
                            Resume Exam →
                          </button>
                        ) : state === 'open' ? (
                          <button
                            onClick={() => {
                              setSelectedExam(ex);
                              setConsent(false);
                              setMode('rules');
                            }}
                            className="px-5 py-2.5 bg-[#113285] hover:bg-blue-900 text-white rounded-lg text-sm font-semibold cursor-pointer"
                          >
                            Start Exam →
                          </button>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <span className="text-slate-500">Questions</span>
                          <div className="font-bold text-slate-900 text-sm">{ex.questionCount}</div>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <span className="text-slate-500">Time / Q</span>
                          <div className="font-bold text-slate-900 text-sm">{ex.timePerQuestionSec}s</div>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <span className="text-slate-500">Marks / Q</span>
                          <div className="font-bold text-slate-900 text-sm">{ex.marksPerQuestion}</div>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                          <span className="text-slate-500">Total Marks</span>
                          <div className="font-bold text-[#113285] text-sm">
                            {(ex.questionCount * ex.marksPerQuestion).toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
